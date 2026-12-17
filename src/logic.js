/* Scarecrow Stand: game rules. No drawing or sound here, so it runs in tests too. */
(function () {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const C = isNode ? require('./config.js') : window.SS.config;

  const DOWN = Math.PI / 2;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Small seeded random number maker, so a game can be replayed in tests.
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // How hard each day (wave) is.
  function difficulty(wave) {
    const w = Math.max(0, wave - 1);
    return {
      diveInterval: Math.max(0.8, 2.8 - 0.2 * w),
      maxDivers: Math.min(6, 2 + Math.floor(w / 2)),
      diveSpeed: Math.min(270, 150 + 12 * w),
      pineconeSpeed: Math.min(310, 170 + 12 * w),
      pineconesPerDive: Math.min(4, 1 + Math.floor(w / 2)),
      swaySpeed: Math.min(1.7, 0.8 + 0.08 * w),
      ravenChance: Math.min(0.45, 0.22 + 0.03 * w),
      escortChance: Math.min(0.95, 0.45 + 0.1 * w)
    };
  }

  function radiusOf(kind) {
    return kind === 'raven' ? C.RAVEN_RADIUS : C.BIRD_RADIUS;
  }

  function slotX(state, bird) {
    return C.WIDTH / 2 + (bird.col - (C.COLS - 1) / 2) * C.COL_SPACING + state.formation.offsetX;
  }

  function slotY(bird) {
    return C.FORMATION_TOP + bird.row * C.ROW_SPACING;
  }

  function emit(state, event) {
    state.events.push(event);
  }

  function drainEvents(state) {
    const events = state.events;
    state.events = [];
    return events;
  }

  function createFormation(state) {
    const birds = [];
    C.ROWS.forEach(function (row, r) {
      row.cols.forEach(function (c) {
        const bird = {
          id: state.nextId++,
          kind: row.kind,
          row: r,
          col: c,
          x: 0,
          y: 0,
          mode: 'entering',
          enterDelay: r * 0.15 + Math.abs(c - (C.COLS - 1) / 2) * 0.05,
          heading: -DOWN,
          speed: 0,
          phase: 'loop',
          turnDir: 1,
          loopLeft: 0,
          leaderId: null,
          offset: null,
          escortsStarted: 0,
          escortsDowned: 0,
          firesLeft: 0,
          fireTimer: 0,
          flap: (r * 3 + c) * 0.37
        };
        bird.x = slotX(state, bird);
        bird.y = slotY(bird) - C.ENTRY_HEIGHT;
        birds.push(bird);
      });
    });
    state.birds = birds;
  }

  function newGame(seed) {
    const state = {
      mode: 'playing',
      time: 0,
      score: 0,
      lives: C.START_LIVES,
      wave: 1,
      nextExtra: C.FIRST_EXTRA_LIFE,
      rng: createRng(seed === undefined ? 1 : seed),
      player: { x: C.WIDTH / 2, y: C.PLAYER_Y, state: 'alive', timer: 0, invuln: 0 },
      shot: null,
      birds: [],
      pinecones: [],
      formation: { phase: 0, offsetX: 0 },
      diveTimer: difficulty(1).diveInterval,
      introTimer: C.WAVE_INTRO_TIME,
      nextSide: 1,
      nextId: 1,
      events: [],
      stats: { shots: 0, hits: 0 }
    };
    createFormation(state);
    return state;
  }

  function togglePause(state) {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
    return state.mode;
  }

  function addScore(state, points) {
    state.score += points;
    while (state.score >= state.nextExtra) {
      state.nextExtra += C.EXTRA_LIFE_EVERY;
      if (state.lives < C.MAX_LIVES) {
        state.lives += 1;
        emit(state, { type: 'extraLife', lives: state.lives });
      }
    }
  }

  function birdPoints(bird) {
    const inFlight = bird.mode === 'diving' || bird.mode === 'returning';
    if (bird.kind === 'raven' && bird.mode === 'diving' && bird.escortsStarted > 0) {
      return C.RAVEN_ESCORT_BONUS[Math.min(bird.escortsDowned, C.RAVEN_ESCORT_BONUS.length - 1)];
    }
    return C.POINTS[bird.kind][inFlight ? 'diving' : 'formation'];
  }

  function findBird(state, id) {
    for (const b of state.birds) if (b.id === id) return b;
    return null;
  }

  function releaseEscorts(state, leader) {
    for (const other of state.birds) {
      if (other.leaderId === leader.id) {
        other.leaderId = null;
        other.offset = null;
        other.phase = leader.phase;
        other.heading = leader.heading;
        other.loopLeft = leader.loopLeft;
        other.turnDir = leader.turnDir;
      }
    }
  }

  function hitBird(state, bird, byShot) {
    const points = byShot ? birdPoints(bird) : 0;
    const escorted = bird.kind === 'raven' && bird.mode === 'diving' && bird.escortsStarted > 0;
    if (bird.leaderId !== null) {
      const leader = findBird(state, bird.leaderId);
      if (leader && leader.mode === 'diving') leader.escortsDowned += 1;
    }
    releaseEscorts(state, bird);
    state.birds = state.birds.filter(function (b) { return b !== bird; });
    if (points) addScore(state, points);
    emit(state, {
      type: 'birdDown',
      kind: bird.kind,
      x: bird.x,
      y: bird.y,
      points: points,
      bonus: escorted && byShot
    });
  }

  function killPlayer(state) {
    const p = state.player;
    p.state = 'dying';
    p.timer = C.DEATH_TIME;
    state.lives -= 1;
    state.shot = null;
    emit(state, { type: 'playerHit', x: p.x, y: p.y });
  }

  function updatePlayer(state, input, dt) {
    const p = state.player;
    if (p.state === 'alive') {
      if (typeof input.targetX === 'number') {
        const step = C.PLAYER_TOUCH_SPEED * dt;
        p.x += clamp(input.targetX - p.x, -step, step);
      } else {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        p.x += dir * C.PLAYER_SPEED * dt;
      }
      p.x = clamp(p.x, C.PLAYER_MIN_X, C.PLAYER_MAX_X);
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (input.fire && !state.shot) {
        state.shot = { x: p.x, y: p.y - C.SHOT_START_OFFSET };
        state.stats.shots += 1;
        emit(state, { type: 'throw', x: p.x });
      }
    } else if (p.state === 'dying') {
      p.timer -= dt;
      if (p.timer <= 0) {
        if (state.lives <= 0) {
          state.mode = 'gameover';
          emit(state, { type: 'gameOver', score: state.score, wave: state.wave });
        } else {
          p.state = 'waiting';
          p.timer = C.RESPAWN_MAX_WAIT;
        }
      }
    } else if (p.state === 'waiting') {
      p.timer -= dt;
      const busy = state.pinecones.length > 0 || state.birds.some(function (b) { return b.mode === 'diving'; });
      if (!busy || p.timer <= 0) {
        p.state = 'alive';
        p.x = C.WIDTH / 2;
        p.invuln = C.RESPAWN_INVULN;
        emit(state, { type: 'respawn' });
      }
    }
  }

  function updateShot(state, dt) {
    if (!state.shot) return;
    state.shot.y -= C.SHOT_SPEED * dt;
    if (state.shot.y < -12) state.shot = null;
  }

  function moveToward(b, tx, ty, step) {
    const dx = tx - b.x;
    const dy = ty - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= step) {
      b.x = tx;
      b.y = ty;
      return true;
    }
    b.x += (dx / dist) * step;
    b.y += (dy / dist) * step;
    return false;
  }

  function sendHome(state, b) {
    b.mode = 'returning';
    b.x = slotX(state, b);
    b.y = -C.OFFSCREEN;
    b.leaderId = null;
    b.offset = null;
    b.escortsStarted = 0;
    b.escortsDowned = 0;
    b.firesLeft = 0;
    b.phase = 'loop';
    b.heading = DOWN;
  }

  function tryFire(state, b, d, dt) {
    const p = state.player;
    if (b.firesLeft <= 0 || p.state !== 'alive') return;
    if (b.y < C.FIRE_MIN_Y || b.y > p.y - C.FIRE_MIN_GAP) return;
    b.fireTimer -= dt;
    if (b.fireTimer > 0) return;
    b.firesLeft -= 1;
    b.fireTimer = 0.3 + state.rng() * 0.35;
    const vy = d.pineconeSpeed;
    const time = (p.y - b.y) / vy;
    const aimX = p.x + (state.rng() - 0.5) * 40;
    const vx = clamp((aimX - b.x) / time, -C.PINECONE_MAX_VX, C.PINECONE_MAX_VX);
    state.pinecones.push({ x: b.x, y: b.y + 10, vx: vx, vy: vy });
    emit(state, { type: 'drop', x: b.x, y: b.y });
  }

  function updateDiver(state, b, d, dt, leader) {
    if (b.leaderId !== null) {
      if (leader && leader.mode === 'diving') {
        b.x = clamp(leader.x + b.offset.x, C.EDGE, C.WIDTH - C.EDGE);
        b.y = leader.y + b.offset.y;
        b.heading = leader.heading;
        b.phase = leader.phase;
        b.speed = leader.speed;
        b.loopLeft = leader.loopLeft;
        b.turnDir = leader.turnDir;
        tryFire(state, b, d, dt);
        if (b.y > C.HEIGHT + C.OFFSCREEN) sendHome(state, b);
        return;
      }
      b.leaderId = null;
      b.offset = null;
    }

    if (b.phase === 'loop') {
      b.speed = (Math.PI * C.LOOP_RADIUS) / C.LOOP_TIME;
      if (b.loopLeft <= dt) {
        b.heading = DOWN;
        b.phase = 'dive';
        b.loopLeft = 0;
      } else {
        b.heading += b.turnDir * (Math.PI / C.LOOP_TIME) * dt;
        b.loopLeft -= dt;
      }
    } else {
      b.speed = d.diveSpeed;
      const p = state.player;
      if (b.y < p.y - 70) {
        const target = clamp(Math.atan2(p.y - b.y, p.x - b.x), DOWN - C.MAX_DIVE_ANGLE, DOWN + C.MAX_DIVE_ANGLE);
        const maxTurn = C.DIVE_TURN_RATE * dt;
        b.heading += clamp(target - b.heading, -maxTurn, maxTurn);
      }
    }

    b.x += Math.cos(b.heading) * b.speed * dt;
    b.y += Math.sin(b.heading) * b.speed * dt;

    if (b.phase === 'dive') {
      if (b.x < C.EDGE) {
        b.x = C.EDGE;
        b.heading = Math.PI - b.heading;
      } else if (b.x > C.WIDTH - C.EDGE) {
        b.x = C.WIDTH - C.EDGE;
        b.heading = Math.PI - b.heading;
      }
    } else {
      b.x = clamp(b.x, C.EDGE, C.WIDTH - C.EDGE);
    }

    tryFire(state, b, d, dt);
    if (b.y > C.HEIGHT + C.OFFSCREEN) sendHome(state, b);
  }

  function updateBird(state, b, d, dt, leader) {
    b.flap += dt * (b.mode === 'formation' ? 3 : 10);
    const sx = slotX(state, b);
    const sy = slotY(b);
    if (b.mode === 'entering') {
      if (b.enterDelay > 0) {
        b.enterDelay -= dt;
        b.x = sx;
        return;
      }
      if (moveToward(b, sx, sy, C.ENTRY_SPEED * dt)) b.mode = 'formation';
    } else if (b.mode === 'formation') {
      b.x = sx;
      b.y = sy;
    } else if (b.mode === 'returning') {
      if (moveToward(b, sx, sy, C.RETURN_SPEED * dt)) b.mode = 'formation';
    } else if (b.mode === 'diving') {
      updateDiver(state, b, d, dt, leader);
    }
  }

  function updateBirds(state, d, dt) {
    const birds = state.birds.slice();
    for (const b of birds) if (b.leaderId === null) updateBird(state, b, d, dt, null);
    for (const b of birds) {
      if (b.leaderId !== null) updateBird(state, b, d, dt, findBird(state, b.leaderId));
    }
  }

  function updatePinecones(state, dt) {
    for (const pc of state.pinecones) {
      pc.x += pc.vx * dt;
      pc.y += pc.vy * dt;
    }
    state.pinecones = state.pinecones.filter(function (pc) {
      return pc.y < C.HEIGHT + 10 && pc.x > -10 && pc.x < C.WIDTH + 10;
    });
  }

  function checkCollisions(state) {
    if (state.shot) {
      const s = state.shot;
      for (const b of state.birds) {
        if (b.y < -10) continue;
        const r = radiusOf(b.kind) + C.SHOT_RADIUS;
        const dx = b.x - s.x;
        const dy = b.y - s.y;
        if (dx * dx + dy * dy < r * r) {
          state.shot = null;
          state.stats.hits += 1;
          hitBird(state, b, true);
          break;
        }
      }
    }

    const p = state.player;
    if (p.state !== 'alive' || p.invuln > 0) return;

    for (const pc of state.pinecones) {
      if (Math.abs(pc.x - p.x) < C.PLAYER_HALF_W + C.PINECONE_RADIUS &&
          Math.abs(pc.y - p.y) < C.PLAYER_HALF_H + C.PINECONE_RADIUS) {
        state.pinecones = state.pinecones.filter(function (o) { return o !== pc; });
        killPlayer(state);
        return;
      }
    }

    for (const b of state.birds) {
      if (b.mode !== 'diving' && b.mode !== 'returning') continue;
      const r = radiusOf(b.kind) + C.PLAYER_HIT_RADIUS;
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      if (dx * dx + dy * dy < r * r) {
        hitBird(state, b, false);
        killPlayer(state);
        return;
      }
    }
  }

  function startDive(state, b, d) {
    const middle = (C.COLS - 1) / 2;
    b.mode = 'diving';
    b.phase = 'loop';
    b.heading = -DOWN;
    b.loopLeft = C.LOOP_TIME;
    b.turnDir = b.col < middle ? -1 : b.col > middle ? 1 : state.rng() < 0.5 ? -1 : 1;
    b.firesLeft = d.pineconesPerDive;
    b.fireTimer = 0.2 + state.rng() * 0.4;
    b.leaderId = null;
    b.offset = null;
    b.escortsStarted = 0;
    b.escortsDowned = 0;
  }

  function launchDive(state, d) {
    d = d || difficulty(state.wave);
    const ready = state.birds.filter(function (b) { return b.mode === 'formation'; });
    if (!ready.length) return null;
    const ravens = ready.filter(function (b) { return b.kind === 'raven'; });
    let pool = ready.filter(function (b) { return b.kind !== 'raven'; });

    if (ravens.length && (!pool.length || state.rng() < d.ravenChance)) {
      const leader = ravens[Math.floor(state.rng() * ravens.length)];
      let escorts = [];
      if (state.rng() < d.escortChance) {
        const rooks = ready.filter(function (b) { return b.kind === 'rook' && Math.abs(b.col - leader.col) <= 1; });
        rooks.sort(function (a, b) {
          return Math.abs(b.col - leader.col) - Math.abs(a.col - leader.col) || a.col - b.col;
        });
        escorts = rooks.slice(0, 2);
      }
      startDive(state, leader, d);
      leader.escortsStarted = escorts.length;
      for (const e of escorts) {
        startDive(state, e, d);
        e.leaderId = leader.id;
        e.offset = { x: e.x - leader.x, y: e.y - leader.y };
        e.turnDir = leader.turnDir;
      }
      emit(state, { type: 'dive', kind: 'raven', escorts: escorts.length });
      return leader;
    }

    state.nextSide = -state.nextSide;
    const cols = pool.map(function (b) { return b.col; });
    const edge = state.nextSide < 0 ? Math.min.apply(null, cols) : Math.max.apply(null, cols);
    const atEdge = pool.filter(function (b) { return b.col === edge; });
    const bird = atEdge[Math.floor(state.rng() * atEdge.length)];
    startDive(state, bird, d);
    emit(state, { type: 'dive', kind: bird.kind, escorts: 0 });
    return bird;
  }

  function scheduleDives(state, d, dt) {
    if (state.introTimer > 0 || state.player.state !== 'alive') return;
    const alive = state.birds.length;
    if (!alive) return;
    const few = alive <= C.FEW_BIRDS;
    const maxDivers = few ? alive : d.maxDivers;
    state.diveTimer -= dt * (few ? 2 : 1);
    if (state.diveTimer > 0) return;
    const diving = state.birds.filter(function (b) { return b.mode === 'diving'; }).length;
    if (diving < maxDivers) launchDive(state, d);
    state.diveTimer = d.diveInterval * (0.7 + state.rng() * 0.6);
  }

  function checkWaveClear(state) {
    if (state.birds.length) return;
    state.wave += 1;
    state.pinecones = [];
    state.shot = null;
    state.introTimer = C.WAVE_INTRO_TIME;
    state.diveTimer = difficulty(state.wave).diveInterval;
    createFormation(state);
    emit(state, { type: 'waveClear', wave: state.wave });
  }

  function update(state, input, dt) {
    if (state.mode !== 'playing') return state;
    input = input || {};
    const d = difficulty(state.wave);
    state.time += dt;
    if (state.introTimer > 0) state.introTimer = Math.max(0, state.introTimer - dt);
    state.formation.phase += dt * d.swaySpeed;
    state.formation.offsetX = C.SWAY_AMPLITUDE * Math.sin(state.formation.phase);

    updatePlayer(state, input, dt);
    if (state.mode !== 'playing') return state;
    updateShot(state, dt);
    updateBirds(state, d, dt);
    updatePinecones(state, dt);
    checkCollisions(state);
    scheduleDives(state, d, dt);
    checkWaveClear(state);
    return state;
  }

  const api = {
    createRng: createRng,
    difficulty: difficulty,
    newGame: newGame,
    update: update,
    togglePause: togglePause,
    drainEvents: drainEvents,
    launchDive: launchDive,
    birdPoints: birdPoints,
    radiusOf: radiusOf,
    slotX: slotX,
    slotY: slotY
  };

  if (isNode) module.exports = api;
  else window.SS.logic = api;
})();
