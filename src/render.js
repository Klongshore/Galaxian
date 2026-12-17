/* Scarecrow Stand: everything drawn on the canvas. All art is drawn in code. */
(function () {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const C = isNode ? require('./config.js') : window.SS.config;

  const PALETTE = {
    crow: { body: '#2b2f3a', wing: '#414a5c', beak: '#e8b04a', eye: '#f5e663', scale: 1 },
    rook: { body: '#3a3352', wing: '#5a4f7a', beak: '#e6dccb', eye: '#ffffff', scale: 1.05 },
    raven: { body: '#140f18', wing: '#2e2338', beak: '#a9b0ba', eye: '#ff5a4a', scale: 1.3 }
  };

  const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

  // ---------- effects: feathers, straw and score pop-ups ----------

  function createEffects(rand) {
    rand = rand || Math.random;
    let parts = [];
    let popups = [];
    let shake = 0;

    function spawn(event) {
      if (event.type === 'birdDown') {
        const color = PALETTE[event.kind] ? PALETTE[event.kind].wing : '#333';
        const count = event.kind === 'raven' ? 16 : 10;
        for (let i = 0; i < count; i++) {
          const a = rand() * Math.PI * 2;
          const s = 40 + rand() * 90;
          parts.push({ kind: 'feather', x: event.x, y: event.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
            life: 1 + rand() * 0.6, max: 1.6, rot: rand() * 6, spin: (rand() - 0.5) * 8, color: color });
        }
        if (event.points >= 100 || event.bonus) {
          popups.push({ x: event.x, y: event.y, text: String(event.points), life: 1.2, big: !!event.bonus });
        }
      } else if (event.type === 'playerHit') {
        shake = 0.4;
        for (let i = 0; i < 28; i++) {
          const a = -Math.PI * rand();
          const s = 60 + rand() * 160;
          parts.push({ kind: 'straw', x: event.x, y: event.y - 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
            life: 1.2 + rand() * 0.5, max: 1.7, rot: rand() * 6, spin: (rand() - 0.5) * 10,
            color: rand() < 0.7 ? '#e9c45a' : '#b8453a' });
        }
      } else if (event.type === 'extraLife') {
        popups.push({ x: C.WIDTH / 2, y: C.HEIGHT / 2 + 40, text: 'EXTRA SCARECROW!', life: 1.8, big: true });
      }
    }

    function update(dt) {
      for (const p of parts) {
        p.life -= dt;
        p.vy += (p.kind === 'feather' ? 40 : 260) * dt;
        p.vx *= p.kind === 'feather' ? 0.96 : 0.99;
        p.x += p.vx * dt + (p.kind === 'feather' ? Math.sin(p.life * 6) * 0.4 : 0);
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
      }
      parts = parts.filter(function (p) { return p.life > 0; });
      for (const p of popups) {
        p.life -= dt;
        p.y -= 30 * dt;
      }
      popups = popups.filter(function (p) { return p.life > 0; });
      shake = Math.max(0, shake - dt);
    }

    function clear() {
      parts = [];
      popups = [];
      shake = 0;
    }

    return {
      spawn: spawn,
      update: update,
      clear: clear,
      particles: function () { return parts; },
      popups: function () { return popups; },
      shake: function () { return shake; }
    };
  }

  // ---------- background ----------

  let background = null;

  function makeBackground(doc) {
    const cv = doc.createElement('canvas');
    cv.width = C.WIDTH;
    cv.height = C.HEIGHT;
    const g = cv.getContext('2d');

    const sky = g.createLinearGradient(0, 0, 0, C.HEIGHT);
    sky.addColorStop(0, '#22183a');
    sky.addColorStop(0.4, '#5a3466');
    sky.addColorStop(0.7, '#c4604a');
    sky.addColorStop(0.84, '#f2a55a');
    sky.addColorStop(1, '#f6c978');
    g.fillStyle = sky;
    g.fillRect(0, 0, C.WIDTH, C.HEIGHT);

    // long dusk clouds
    g.fillStyle = 'rgba(255, 180, 150, 0.16)';
    [[70, 250, 120, 8], [330, 300, 150, 7], [190, 380, 170, 6], [400, 430, 90, 5]].forEach(function (c) {
      g.beginPath();
      g.ellipse(c[0], c[1], c[2], c[3], 0, 0, Math.PI * 2);
      g.fill();
    });

    // setting sun
    const glow = g.createRadialGradient(350, 520, 20, 350, 520, 160);
    glow.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
    glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
    g.fillStyle = glow;
    g.fillRect(150, 340, 330, 300);
    g.fillStyle = '#ffd27a';
    g.beginPath();
    g.arc(350, 522, 46, 0, Math.PI * 2);
    g.fill();

    // far hills
    g.fillStyle = '#6a3a5c';
    g.beginPath();
    g.moveTo(0, 545);
    g.quadraticCurveTo(90, 500, 190, 530);
    g.quadraticCurveTo(300, 560, 380, 520);
    g.quadraticCurveTo(440, 500, 480, 525);
    g.lineTo(480, 640);
    g.lineTo(0, 640);
    g.fill();

    // barn on the hill
    g.fillStyle = '#4a2440';
    g.fillRect(52, 500, 36, 26);
    g.beginPath();
    g.moveTo(48, 502);
    g.lineTo(70, 484);
    g.lineTo(92, 502);
    g.fill();
    g.fillStyle = '#ffcf7a';
    g.fillRect(66, 508, 8, 8);

    // near field
    g.fillStyle = '#3d2a2e';
    g.fillRect(0, 556, C.WIDTH, 84);

    // corn rows
    for (let x = 4; x < C.WIDTH; x += 14) {
      const h = 22 + ((x * 7) % 11);
      g.strokeStyle = '#5a6a2a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, 640);
      g.lineTo(x + 1, 640 - h - 40);
      g.stroke();
      g.strokeStyle = '#7c8c36';
      g.beginPath();
      g.moveTo(x + 1, 640 - h - 20);
      g.quadraticCurveTo(x + 8, 640 - h - 30, x + 11, 640 - h - 18);
      g.moveTo(x, 640 - h - 30);
      g.quadraticCurveTo(x - 7, 640 - h - 40, x - 9, 640 - h - 28);
      g.stroke();
      g.fillStyle = '#e0b84e';
      g.fillRect(x - 1, 640 - h - 46, 3, 7);
    }

    // fence
    g.fillStyle = '#2a1c1f';
    for (let x = 10; x < C.WIDTH; x += 60) g.fillRect(x, 600, 5, 40);
    g.fillRect(0, 610, C.WIDTH, 3);
    g.fillRect(0, 624, C.WIDTH, 3);

    return cv;
  }

  // ---------- characters ----------

  function drawBird(g, kind, x, y, heading, flap, scaleExtra) {
    const pal = PALETTE[kind];
    const s = pal.scale * (scaleExtra || 1);
    const w = Math.sin(flap);
    g.save();
    g.translate(x, y);
    g.rotate(heading - Math.PI / 2);
    g.scale(s, s);

    // wings
    g.fillStyle = pal.wing;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(side * 4, -3);
      g.quadraticCurveTo(side * 12, -6 + w * 6, side * 17, -2 + w * 9);
      g.quadraticCurveTo(side * 12, 3 + w * 3, side * 4, 5);
      g.closePath();
      g.fill();
    }
    // tail
    g.fillStyle = pal.body;
    g.beginPath();
    g.moveTo(-3, -7);
    g.lineTo(-5, -15);
    g.lineTo(0, -13);
    g.lineTo(5, -15);
    g.lineTo(3, -7);
    g.closePath();
    g.fill();
    // body and head
    g.beginPath();
    g.ellipse(0, 0, 6.5, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, 8, 5.5, 0, Math.PI * 2);
    g.fill();
    // raven crest
    if (kind === 'raven') {
      g.beginPath();
      g.moveTo(-3, 4);
      g.lineTo(-5, 0);
      g.lineTo(-1, 3);
      g.lineTo(0, -1);
      g.lineTo(1, 3);
      g.lineTo(5, 0);
      g.lineTo(3, 4);
      g.fill();
    }
    // rook pale face patch
    if (kind === 'rook') {
      g.fillStyle = '#8f86a8';
      g.beginPath();
      g.arc(0, 11, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    // beak
    g.fillStyle = pal.beak;
    g.beginPath();
    g.moveTo(-2.2, 12);
    g.lineTo(0, 18);
    g.lineTo(2.2, 12);
    g.closePath();
    g.fill();
    // eyes
    g.fillStyle = pal.eye;
    g.fillRect(-3.4, 7.5, 2, 2);
    g.fillRect(1.4, 7.5, 2, 2);
    g.restore();
  }

  function drawScarecrow(g, x, y, t) {
    g.save();
    g.translate(x, y);
    // cart
    g.fillStyle = '#7a4a2a';
    g.fillRect(-20, 6, 40, 9);
    g.fillStyle = '#e2bd56';
    g.fillRect(-18, 2, 36, 5);
    g.fillStyle = '#2a1c1f';
    g.beginPath();
    g.arc(-12, 17, 5, 0, Math.PI * 2);
    g.arc(12, 17, 5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8a6a4a';
    g.beginPath();
    g.arc(-12, 17, 2, 0, Math.PI * 2);
    g.arc(12, 17, 2, 0, Math.PI * 2);
    g.fill();
    // post and arms
    g.fillStyle = '#5a3a22';
    g.fillRect(-2, -14, 4, 18);
    g.fillRect(-19, -10, 38, 3);
    // straw at the hands
    g.strokeStyle = '#e9c45a';
    g.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(side * 18, -9);
        g.lineTo(side * (22 + i), -12 + i * 3 + Math.sin(t * 5 + i) * 0.8);
        g.stroke();
      }
    }
    // patched shirt
    g.fillStyle = '#b8453a';
    g.fillRect(-8, -12, 16, 15);
    g.fillStyle = '#7d2e28';
    g.fillRect(-8, -6, 16, 2);
    g.fillRect(-2, -12, 2, 15);
    g.fillStyle = '#4f6b8a';
    g.fillRect(2, -3, 5, 5);
    // head
    g.fillStyle = '#d8b77a';
    g.beginPath();
    g.arc(0, -19, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a2a20';
    g.fillRect(-4, -21, 2, 2);
    g.fillRect(2, -21, 2, 2);
    g.fillRect(-3, -16, 6, 1);
    // hat
    g.fillStyle = '#c9962f';
    g.beginPath();
    g.ellipse(0, -25, 12, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-6, -32, 12, 7);
    g.fillStyle = '#7d2e28';
    g.fillRect(-6, -27, 12, 2);
    g.restore();
  }

  function drawAcorn(g, x, y) {
    g.fillStyle = '#a8662e';
    g.beginPath();
    g.ellipse(x, y + 1, 3.5, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5c3a1c';
    g.beginPath();
    g.ellipse(x, y - 3, 4.5, 2.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 0.5, y - 7, 1.5, 3);
  }

  function drawPinecone(g, x, y, t) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(t * 9 + x) * 0.3);
    g.fillStyle = '#6b4424';
    g.beginPath();
    g.ellipse(0, 0, 3.6, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3e2614';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-3, -2);
    g.lineTo(3, 1);
    g.moveTo(-3, 2);
    g.lineTo(3, -1);
    g.stroke();
    g.restore();
  }

  function drawHat(g, x, y, s) {
    g.fillStyle = '#c9962f';
    g.beginPath();
    g.ellipse(x, y, 8 * s, 2.2 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 4 * s, y - 5 * s, 8 * s, 5 * s);
    g.fillStyle = '#7d2e28';
    g.fillRect(x - 4 * s, y - 2 * s, 8 * s, 1.4 * s);
  }

  function drawCorn(g, x, y) {
    g.fillStyle = '#e8c04a';
    g.beginPath();
    g.ellipse(x, y, 3, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6f8a32';
    g.beginPath();
    g.moveTo(x, y + 7);
    g.quadraticCurveTo(x - 7, y + 2, x - 4, y - 6);
    g.quadraticCurveTo(x - 2, y + 2, x, y + 7);
    g.fill();
  }

  // ---------- text and buttons ----------

  function text(g, str, x, y, size, color, align, stroke) {
    g.font = 'bold ' + size + 'px ' + FONT;
    g.textAlign = align || 'center';
    g.textBaseline = 'middle';
    if (stroke) {
      g.lineWidth = Math.max(3, size / 5);
      g.strokeStyle = stroke;
      g.lineJoin = 'round';
      g.strokeText(str, x, y);
    }
    g.fillStyle = color;
    g.fillText(str, x, y);
  }

  const BUTTONS = {
    pause: { x: C.WIDTH - 40, y: 8, w: 32, h: 28 },
    mute: { x: C.WIDTH - 78, y: 8, w: 32, h: 28 }
  };

  function hitButton(x, y) {
    for (const name of Object.keys(BUTTONS)) {
      const b = BUTTONS[name];
      if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) return name;
    }
    return null;
  }

  function drawButtons(g, paused, muted) {
    for (const name of Object.keys(BUTTONS)) {
      const b = BUTTONS[name];
      g.fillStyle = 'rgba(20, 12, 30, 0.45)';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.fillStyle = '#f6e2b0';
      if (name === 'pause') {
        if (paused) {
          g.beginPath();
          g.moveTo(b.x + 11, b.y + 6);
          g.lineTo(b.x + 23, b.y + 14);
          g.lineTo(b.x + 11, b.y + 22);
          g.fill();
        } else {
          g.fillRect(b.x + 10, b.y + 7, 4, 14);
          g.fillRect(b.x + 18, b.y + 7, 4, 14);
        }
      } else {
        g.beginPath();
        g.moveTo(b.x + 7, b.y + 11);
        g.lineTo(b.x + 11, b.y + 11);
        g.lineTo(b.x + 16, b.y + 6);
        g.lineTo(b.x + 16, b.y + 22);
        g.lineTo(b.x + 11, b.y + 17);
        g.lineTo(b.x + 7, b.y + 17);
        g.fill();
        g.strokeStyle = '#f6e2b0';
        g.lineWidth = 2;
        g.beginPath();
        if (muted) {
          g.moveTo(b.x + 19, b.y + 10);
          g.lineTo(b.x + 26, b.y + 18);
          g.moveTo(b.x + 26, b.y + 10);
          g.lineTo(b.x + 19, b.y + 18);
        } else {
          g.arc(b.x + 17, b.y + 14, 6, -0.8, 0.8);
          g.moveTo(b.x + 22, b.y + 6);
          g.arc(b.x + 17, b.y + 14, 10, -0.8, 0.8);
        }
        g.stroke();
      }
    }
  }

  // ---------- screens ----------

  function drawBackground(g) {
    if (!background) background = makeBackground(g.canvas.ownerDocument || document);
    g.drawImage(background, 0, 0);
  }

  function drawHud(g, state, best) {
    text(g, 'SCORE', 12, 16, 12, '#f6c978', 'left');
    text(g, String(state.score), 12, 34, 20, '#fff6e0', 'left', '#22183a');
    text(g, 'BEST', 190, 16, 12, '#f6c978', 'center');
    text(g, String(Math.max(best, state.score)), 190, 34, 20, '#fff6e0', 'center', '#22183a');
    const extra = Math.max(0, state.lives - (state.player.state === 'alive' ? 1 : 0));
    for (let i = 0; i < Math.min(extra, 6); i++) drawHat(g, 18 + i * 22, C.HEIGHT - 10, 1.1);
    const corn = Math.min(state.wave, 10);
    for (let i = 0; i < corn; i++) drawCorn(g, C.WIDTH - 12 - i * 11, C.HEIGHT - 14);
    if (state.wave > 10) text(g, 'DAY ' + state.wave, C.WIDTH - 130, C.HEIGHT - 14, 12, '#fff6e0', 'right', '#22183a');
  }

  function drawGame(g, state, fx, best, muted) {
    const t = state.time;
    for (const b of state.birds) {
      const heading = b.mode === 'diving' ? b.heading : Math.PI / 2;
      const bob = b.mode === 'formation' ? Math.sin(t * 2 + b.col * 0.7) * 1.5 : 0;
      drawBird(g, b.kind, b.x, b.y + bob, heading, b.flap);
    }
    for (const pc of state.pinecones) drawPinecone(g, pc.x, pc.y, t);
    if (state.shot) drawAcorn(g, state.shot.x, state.shot.y);

    const p = state.player;
    if (p.state === 'alive') {
      const blink = p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0;
      if (!blink) {
        drawScarecrow(g, p.x, p.y, t);
        if (!state.shot) drawAcorn(g, p.x, p.y - 32);
      }
    }

    for (const part of fx.particles()) {
      g.save();
      g.globalAlpha = Math.min(1, part.life / 0.4);
      g.translate(part.x, part.y);
      g.rotate(part.rot);
      g.fillStyle = part.color;
      if (part.kind === 'feather') {
        g.beginPath();
        g.ellipse(0, 0, 1.6, 4.5, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillRect(-4, -0.75, 8, 1.5);
      }
      g.restore();
    }
    for (const pop of fx.popups()) {
      g.globalAlpha = Math.min(1, pop.life / 0.4);
      text(g, pop.text, pop.x, pop.y, pop.big ? 20 : 14, pop.big ? '#ffd27a' : '#fff6e0', 'center', '#22183a');
      g.globalAlpha = 1;
    }

    drawHud(g, state, best);
    drawButtons(g, state.mode === 'paused', muted);

    if (state.introTimer > 0 && state.mode === 'playing') {
      g.globalAlpha = Math.min(1, state.introTimer / 0.5);
      text(g, 'DAY ' + state.wave, C.WIDTH / 2, 380, 34, '#ffd27a', 'center', '#22183a');
      text(g, state.wave === 1 ? 'Keep the crows out of the corn!' : 'Here they come again', C.WIDTH / 2, 416, 15, '#fff6e0', 'center', '#22183a');
      g.globalAlpha = 1;
    }
    if (p.state === 'waiting' && state.mode === 'playing') {
      text(g, 'GET READY', C.WIDTH / 2, 400, 24, '#ffd27a', 'center', '#22183a');
    }
  }

  function overlay(g) {
    g.fillStyle = 'rgba(20, 12, 30, 0.62)';
    g.fillRect(0, 0, C.WIDTH, C.HEIGHT);
  }

  function drawScoreList(g, entries, top, highlight) {
    text(g, 'TOP SCORES', C.WIDTH / 2, top, 16, '#f6c978', 'center', '#22183a');
    if (!entries.length) {
      text(g, 'No scores yet', C.WIDTH / 2, top + 26, 14, '#fff6e0', 'center');
      return;
    }
    entries.forEach(function (e, i) {
      const y = top + 26 + i * 22;
      const color = i === highlight ? '#ffd27a' : '#fff6e0';
      text(g, (i + 1) + '.', 140, y, 15, color, 'right');
      text(g, String(e.score), 250, y, 15, color, 'right');
      text(g, e.date, 270, y, 13, color, 'left');
    });
  }

  function drawTitle(g, ui) {
    const t = ui.time;
    text(g, 'SCARECROW', C.WIDTH / 2, 70, 44, '#ffd27a', 'center', '#22183a');
    text(g, 'STAND', C.WIDTH / 2, 116, 44, '#ffd27a', 'center', '#22183a');
    text(g, 'Keep the crows out of the corn', C.WIDTH / 2, 152, 15, '#fff6e0', 'center', '#22183a');

    const rows = [
      ['raven', 'RAVEN', '80', '160 in flight, up to 1000 with escorts'],
      ['rook', 'ROOK', '50', '100 in flight'],
      ['crow', 'CROW', '30', '60 in flight']
    ];
    rows.forEach(function (r, i) {
      const y = 196 + i * 40;
      drawBird(g, r[0], 70, y + Math.sin(t * 2 + i) * 2, Math.PI / 2, t * 4 + i);
      text(g, r[1], 100, y - 7, 14, '#f6c978', 'left', '#22183a');
      text(g, r[2] + ' pts, ' + r[3], 100, y + 10, 12, '#fff6e0', 'left', '#22183a');
    });

    drawScoreList(g, ui.scores, 330, -1);

    if (Math.floor(t * 2) % 2 === 0) {
      text(g, ui.touch ? 'TAP TO START' : 'PRESS ENTER OR TAP TO START', C.WIDTH / 2, 494, 18, '#ffd27a', 'center', '#22183a');
    }
    const help = ui.touch
      ? 'Drag to move, hold to throw acorns'
      : 'Arrows or A/D move, Space throws, P pause, M mute';
    text(g, help, C.WIDTH / 2, 524, 12, '#fff6e0', 'center', '#22183a');
    drawScarecrow(g, C.WIDTH / 2 + Math.sin(t) * 60, C.PLAYER_Y, t);
    drawButtons(g, false, ui.muted);
  }

  function drawPaused(g) {
    overlay(g);
    text(g, 'PAUSED', C.WIDTH / 2, 290, 36, '#ffd27a', 'center', '#22183a');
    text(g, 'Press P or tap to carry on', C.WIDTH / 2, 330, 15, '#fff6e0', 'center');
  }

  function drawGameOver(g, state, ui) {
    overlay(g);
    text(g, 'THE CROWS', C.WIDTH / 2, 150, 36, '#ffd27a', 'center', '#22183a');
    text(g, 'GOT THE CORN', C.WIDTH / 2, 192, 36, '#ffd27a', 'center', '#22183a');
    text(g, 'Score ' + state.score + ', reached day ' + state.wave, C.WIDTH / 2, 236, 17, '#fff6e0', 'center');
    if (ui.lastRank === 0) text(g, 'New best score!', C.WIDTH / 2, 262, 17, '#ffd27a', 'center');
    else if (ui.lastRank > 0) text(g, 'Number ' + (ui.lastRank + 1) + ' on your list', C.WIDTH / 2, 262, 17, '#ffd27a', 'center');
    drawScoreList(g, ui.scores, 310, ui.lastRank);
    if (ui.canRestart && Math.floor(ui.time * 2) % 2 === 0) {
      text(g, ui.touch ? 'TAP TO PLAY AGAIN' : 'PRESS ENTER OR TAP TO PLAY AGAIN', C.WIDTH / 2, 470, 17, '#ffd27a', 'center', '#22183a');
    }
  }

  function draw(g, ui) {
    g.save();
    const shake = ui.fx ? ui.fx.shake() : 0;
    if (shake > 0) g.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
    drawBackground(g);
    if (ui.screen === 'title' || !ui.state) {
      drawTitle(g, ui);
    } else {
      drawGame(g, ui.state, ui.fx, ui.best, ui.muted);
      if (ui.state.mode === 'paused') drawPaused(g);
      if (ui.state.mode === 'gameover') drawGameOver(g, ui.state, ui);
    }
    g.restore();
  }

  const api = {
    draw: draw,
    createEffects: createEffects,
    hitButton: hitButton,
    BUTTONS: BUTTONS,
    PALETTE: PALETTE
  };
  if (isNode) module.exports = api;
  else window.SS.render = api;
})();
