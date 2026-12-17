'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { C, logic, STEP, run, settled, birdsOf, fixedRng } = require('./helpers.js');

function aimShotAt(state, bird) {
  state.shot = { x: bird.x, y: bird.y + 2 };
}

test('a new game, when created, starts playing on day 1 with 3 lives and no score', () => {
  const s = logic.newGame(1);
  assert.equal(s.mode, 'playing');
  assert.equal(s.wave, 1);
  assert.equal(s.lives, 3);
  assert.equal(s.score, 0);
  assert.equal(s.player.state, 'alive');
  assert.equal(s.shot, null);
});

test('a new game, when created, lines up 3 ravens, 7 rooks and 18 crows flying in', () => {
  const s = logic.newGame(1);
  assert.equal(s.birds.length, 28);
  assert.equal(birdsOf(s, 'raven').length, 3);
  assert.equal(birdsOf(s, 'rook').length, 7);
  assert.equal(birdsOf(s, 'crow').length, 18);
  assert.ok(s.birds.every((b) => b.mode === 'entering' && b.y < 0));
});

test('birds flying in, after a few seconds, all sit in their formation slots', () => {
  const s = settled();
  assert.ok(s.birds.every((b) => b.mode === 'formation'));
  for (const b of s.birds) {
    assert.equal(b.y, logic.slotY(b));
    assert.equal(b.x, logic.slotX(s, b));
  }
});

test('the formation, as time passes, sways side to side within its limit', () => {
  const s = settled();
  const seen = [];
  for (let i = 0; i < 400; i++) {
    run(s, STEP);
    seen.push(s.formation.offsetX);
  }
  assert.ok(Math.max(...seen) > 10);
  assert.ok(Math.min(...seen) < -10);
  assert.ok(seen.every((v) => Math.abs(v) <= C.SWAY_AMPLITUDE + 1e-9));
});

test('the cart, when right is held, moves right and stops at the edge', () => {
  const s = settled();
  const start = s.player.x;
  run(s, 0.5, { right: true });
  assert.ok(s.player.x > start);
  run(s, 5, { right: true });
  assert.equal(s.player.x, C.PLAYER_MAX_X);
});

test('the cart, when left is held, moves left and stops at the edge', () => {
  const s = settled();
  run(s, 5, { left: true });
  assert.equal(s.player.x, C.PLAYER_MIN_X);
});

test('the cart, when given a touch position, glides to it', () => {
  const s = settled();
  run(s, 2, { targetX: 100 });
  assert.equal(s.player.x, 100);
});

test('the cart, when fire is pressed with no acorn in the air, throws one', () => {
  const s = settled();
  logic.update(s, { fire: true }, STEP);
  assert.ok(s.shot);
  assert.equal(s.shot.x, s.player.x);
  assert.ok(logic.drainEvents(s).some((e) => e.type === 'throw'));
});

test('an acorn in the air, when fire is pressed again, is the only acorn', () => {
  const s = settled();
  s.birds = [];
  s.birds.push({ id: 999, kind: 'crow', row: 0, col: 0, x: -500, y: -500, mode: 'formation', flap: 0, leaderId: null });
  logic.update(s, { fire: true }, STEP);
  const first = s.shot;
  logic.update(s, { fire: true }, STEP);
  assert.equal(s.shot, first);
  assert.equal(s.stats.shots, 1);
});

test('an acorn, when it leaves the top of the screen, is gone and a new one can be thrown', () => {
  const s = settled();
  s.player.x = C.PLAYER_MIN_X;
  s.birds = s.birds.filter((b) => b.col > 2);
  logic.update(s, { fire: true }, STEP);
  run(s, 2);
  assert.equal(s.shot, null);
  logic.update(s, { fire: true }, STEP);
  assert.ok(s.shot);
});

test('a crow in formation, when hit, falls and is worth 30', () => {
  const s = settled();
  const crow = birdsOf(s, 'crow')[0];
  aimShotAt(s, crow);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 30);
  assert.ok(!s.birds.includes(crow));
  assert.equal(s.shot, null);
  const ev = logic.drainEvents(s).find((e) => e.type === 'birdDown');
  assert.equal(ev.kind, 'crow');
  assert.equal(ev.points, 30);
});

test('a rook in formation, when hit, is worth 50 and a raven 80', () => {
  const s = settled();
  aimShotAt(s, birdsOf(s, 'rook')[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 50);
  aimShotAt(s, birdsOf(s, 'raven')[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 130);
});

test('points for birds in flight are double their formation points', () => {
  for (const kind of ['crow', 'rook', 'raven']) {
    const bird = { kind, mode: 'diving', escortsStarted: 0, escortsDowned: 0 };
    assert.equal(logic.birdPoints(bird), C.POINTS[kind].formation * 2);
    bird.mode = 'returning';
    assert.equal(logic.birdPoints(bird), C.POINTS[kind].diving);
  }
});

test('a lone crow at the edge, when a dive starts with no ravens chosen, is the one that dives', () => {
  const s = settled();
  s.rng = fixedRng(0.99); // never picks a raven
  const bird = logic.launchDive(s);
  assert.equal(bird.mode, 'diving');
  assert.notEqual(bird.kind, 'raven');
  const cols = s.birds.filter((b) => b.kind !== 'raven').map((b) => b.col);
  assert.ok(bird.col === Math.min(...cols) || bird.col === Math.max(...cols));
});

test('dives, when launched one after another, take turns between the two sides', () => {
  const s = settled();
  s.rng = fixedRng(0.99);
  const a = logic.launchDive(s);
  const b = logic.launchDive(s);
  assert.ok((a.col < 4) !== (b.col < 4));
});

test('a raven, when it dives with escorts, takes the two rooks beside it', () => {
  const s = settled();
  s.rng = fixedRng(0.01); // picks a raven and always takes escorts
  const leader = logic.launchDive(s);
  assert.equal(leader.kind, 'raven');
  const escorts = s.birds.filter((b) => b.leaderId === leader.id);
  assert.equal(escorts.length, 2);
  assert.equal(leader.escortsStarted, 2);
  assert.deepEqual(escorts.map((e) => e.col).sort(), [leader.col - 1, leader.col + 1].sort());
  assert.ok(escorts.every((e) => e.kind === 'rook' && e.mode === 'diving'));
});

test('escorts, while their raven dives, keep their place beside it', () => {
  const s = settled();
  s.rng = fixedRng(0.01);
  const leader = logic.launchDive(s);
  const escorts = s.birds.filter((b) => b.leaderId === leader.id);
  const offsets = escorts.map((e) => ({ x: e.x - leader.x, y: e.y - leader.y }));
  run(s, 0.3);
  escorts.forEach((e, i) => {
    assert.ok(Math.abs(e.y - leader.y - offsets[i].y) < 1e-6);
  });
});

function ravenWithEscorts() {
  const s = settled();
  s.rng = fixedRng(0.01);
  const leader = logic.launchDive(s);
  s.rng = fixedRng(0.5);
  s.player.invuln = 1000;
  run(s, 0.2);
  const escorts = s.birds.filter((b) => b.leaderId === leader.id);
  return { s, leader, escorts };
}

test('an escorted raven, when hit before either escort, is worth 250', () => {
  const { s, leader } = ravenWithEscorts();
  aimShotAt(s, leader);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 250);
});

test('an escorted raven, when hit after one escort is downed, is worth 500', () => {
  const { s, leader, escorts } = ravenWithEscorts();
  aimShotAt(s, escorts[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 100);
  aimShotAt(s, leader);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 600);
});

test('an escorted raven, when hit after both escorts are downed, is worth 1000', () => {
  const { s, leader, escorts } = ravenWithEscorts();
  for (const e of escorts) {
    aimShotAt(s, e);
    logic.update(s, {}, STEP);
  }
  aimShotAt(s, leader);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 1200);
  const ev = logic.drainEvents(s).filter((e) => e.type === 'birdDown').pop();
  assert.equal(ev.points, 1000);
  assert.equal(ev.bonus, true);
});

test('a raven diving alone, when hit, is worth 160', () => {
  const s = settled();
  s.rng = fixedRng(0.01);
  // take the rooks away so the raven has no escorts
  s.birds = s.birds.filter((b) => b.kind !== 'rook');
  const leader = logic.launchDive(s);
  assert.equal(leader.escortsStarted, 0);
  run(s, 0.1);
  aimShotAt(s, leader);
  logic.update(s, {}, STEP);
  assert.equal(s.score, 160);
});

test('escorts, when their raven is downed, carry on diving on their own', () => {
  const { s, leader, escorts } = ravenWithEscorts();
  aimShotAt(s, leader);
  logic.update(s, {}, STEP);
  for (const e of escorts) {
    assert.equal(e.leaderId, null);
    assert.equal(e.mode, 'diving');
  }
  const before = escorts.map((e) => e.y);
  run(s, 1);
  escorts.forEach((e, i) => assert.ok(e.y > before[i] || e.mode !== 'diving'));
});

test('a diving bird, after its opening loop, heads down toward the field', () => {
  const s = settled();
  s.rng = fixedRng(0.99);
  s.player.invuln = 1000;
  const bird = logic.launchDive(s);
  const startY = bird.y;
  run(s, C.LOOP_TIME + 0.05);
  assert.equal(bird.phase, 'dive');
  run(s, 0.5);
  assert.ok(bird.y > startY + 40);
  assert.ok(Math.sin(bird.heading) > 0.5);
});

test('a diving bird, when it flies past the bottom, comes back from the top to its slot', () => {
  const s = settled();
  s.rng = fixedRng(0.99);
  s.player.invuln = 1000;
  s.player.x = C.PLAYER_MIN_X;
  const bird = logic.launchDive(s);
  bird.firesLeft = 0;
  let sawReturn = false;
  for (let i = 0; i < 60 * 12 && bird.mode !== 'formation'; i++) {
    logic.update(s, {}, STEP);
    s.player.invuln = 1000;
    if (bird.mode === 'returning') sawReturn = true;
  }
  assert.ok(sawReturn);
  assert.equal(bird.mode, 'formation');
});

test('no birds dive, while the day banner is showing', () => {
  const s = logic.newGame(3);
  run(s, C.WAVE_INTRO_TIME - 0.1);
  assert.ok(s.birds.every((b) => b.mode !== 'diving'));
});

test('birds, once the day starts, begin to dive and drop pinecones', () => {
  const s = logic.newGame(11);
  let dives = 0;
  let drops = 0;
  for (let i = 0; i < 60 * 30; i++) {
    logic.update(s, {}, STEP);
    s.player.invuln = 1000;
    for (const e of logic.drainEvents(s)) {
      if (e.type === 'dive') dives++;
      if (e.type === 'drop') drops++;
    }
  }
  assert.ok(dives >= 5);
  assert.ok(drops >= 1);
});

test('a pinecone, when it lands on the cart, costs a life', () => {
  const s = settled();
  s.pinecones.push({ x: s.player.x, y: s.player.y - 5, vx: 0, vy: 100 });
  logic.update(s, {}, STEP);
  assert.equal(s.lives, 2);
  assert.equal(s.player.state, 'dying');
  assert.ok(logic.drainEvents(s).some((e) => e.type === 'playerHit'));
});

test('a lost life, after the crash and a clear sky, brings the scarecrow back for a moment of safety', () => {
  const s = settled();
  s.pinecones.push({ x: s.player.x, y: s.player.y, vx: 0, vy: 100 });
  logic.update(s, {}, STEP);
  run(s, C.DEATH_TIME - 0.1);
  assert.equal(s.player.state, 'dying');
  let frames = 0;
  while (s.player.state !== 'alive' && frames < 60 * (C.RESPAWN_MAX_WAIT + 1)) {
    logic.update(s, {}, STEP);
    frames++;
  }
  assert.equal(s.player.state, 'alive');
  assert.ok(s.player.invuln > 0);
  assert.equal(s.player.x, C.WIDTH / 2);
  assert.ok(logic.drainEvents(s).some((e) => e.type === 'respawn'));
});

test('a scarecrow that is still blinking, when a pinecone hits, loses no life', () => {
  const s = settled();
  s.player.invuln = 1;
  s.pinecones.push({ x: s.player.x, y: s.player.y, vx: 0, vy: 100 });
  logic.update(s, {}, STEP);
  assert.equal(s.lives, 3);
  assert.equal(s.player.state, 'alive');
});

test('a diving bird, when it flies into the cart, downs both with no points', () => {
  const s = settled();
  s.rng = fixedRng(0.99);
  const bird = logic.launchDive(s);
  bird.x = s.player.x;
  bird.y = s.player.y;
  bird.phase = 'dive';
  bird.heading = Math.PI / 2;
  bird.speed = 0;
  logic.update(s, {}, STEP);
  assert.ok(!s.birds.includes(bird));
  assert.equal(s.lives, 2);
  assert.equal(s.score, 0);
});

test('the last life, when lost, ends the game after the crash', () => {
  const s = settled();
  s.lives = 1;
  s.pinecones.push({ x: s.player.x, y: s.player.y, vx: 0, vy: 100 });
  logic.update(s, {}, STEP);
  assert.equal(s.lives, 0);
  run(s, C.DEATH_TIME + 0.1);
  assert.equal(s.mode, 'gameover');
  const ev = logic.drainEvents(s).find((e) => e.type === 'gameOver');
  assert.equal(ev.score, s.score);
});

test('a finished game, when updated, no longer changes', () => {
  const s = settled();
  s.mode = 'gameover';
  const before = JSON.stringify({ birds: s.birds, player: s.player, score: s.score });
  run(s, 1, { right: true, fire: true });
  assert.equal(JSON.stringify({ birds: s.birds, player: s.player, score: s.score }), before);
});

test('the last bird, when downed, starts the next day with a fresh flock', () => {
  const s = settled();
  s.birds = s.birds.slice(0, 1);
  aimShotAt(s, s.birds[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.wave, 2);
  assert.equal(s.birds.length, 28);
  assert.ok(s.introTimer > 0);
  assert.ok(logic.drainEvents(s).some((e) => e.type === 'waveClear' && e.wave === 2));
});

test('scores, when they reach 8,000 and then every 25,000 more, give an extra life', () => {
  const s = settled();
  s.score = 7990;
  aimShotAt(s, birdsOf(s, 'crow')[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.lives, 4);
  assert.equal(s.nextExtra, 33000);
  s.score = 32990;
  aimShotAt(s, birdsOf(s, 'crow')[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.lives, 5);
  assert.equal(s.nextExtra, 58000);
});

test('extra lives, when the cart already has the most, stop at the limit', () => {
  const s = settled();
  s.lives = C.MAX_LIVES;
  s.score = 7990;
  aimShotAt(s, birdsOf(s, 'crow')[0]);
  logic.update(s, {}, STEP);
  assert.equal(s.lives, C.MAX_LIVES);
});

test('later days, compared with day 1, dive more often, faster and drop more', () => {
  const d1 = logic.difficulty(1);
  const d5 = logic.difficulty(5);
  assert.ok(d5.diveInterval < d1.diveInterval);
  assert.ok(d5.diveSpeed > d1.diveSpeed);
  assert.ok(d5.pineconeSpeed > d1.pineconeSpeed);
  assert.ok(d5.maxDivers > d1.maxDivers);
  assert.ok(d5.pineconesPerDive > d1.pineconesPerDive);
});

test('very late days, however far you get, stay within fair limits', () => {
  const d = logic.difficulty(200);
  assert.equal(d.diveInterval, 0.8);
  assert.equal(d.maxDivers, 6);
  assert.equal(d.diveSpeed, 270);
  assert.equal(d.pineconeSpeed, 310);
  assert.equal(d.pineconesPerDive, 4);
});

test('a paused game, while paused, stands still and carries on when unpaused', () => {
  const s = settled();
  assert.equal(logic.togglePause(s), 'paused');
  const x = s.player.x;
  run(s, 1, { right: true });
  assert.equal(s.player.x, x);
  assert.equal(logic.togglePause(s), 'playing');
  run(s, 0.2, { right: true });
  assert.ok(s.player.x > x);
});

test('the random maker, when given the same seed, gives the same numbers', () => {
  const a = logic.createRng(42);
  const b = logic.createRng(42);
  for (let i = 0; i < 20; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test('two games with the same seed and moves, when played, end the same', () => {
  function play() {
    const s = logic.newGame(99);
    for (let i = 0; i < 60 * 40; i++) {
      logic.update(s, { left: i % 300 < 150, right: i % 300 >= 150, fire: i % 20 === 0 }, STEP);
    }
    return { score: s.score, lives: s.lives, wave: s.wave, birds: s.birds.length };
  }
  assert.deepEqual(play(), play());
});

test('a long game with random moves, when played, keeps every rule in place', () => {
  for (const seed of [1, 2, 3]) {
    const s = logic.newGame(seed);
    const pick = logic.createRng(seed * 31);
    let input = {};
    for (let i = 0; i < 60 * 180 && s.mode === 'playing'; i++) {
      if (i % 15 === 0) input = { left: pick() < 0.4, right: pick() < 0.4, fire: pick() < 0.8 };
      logic.update(s, input, STEP);
      logic.drainEvents(s);
      assert.ok(s.score >= 0);
      assert.ok(s.lives >= 0 && s.lives <= C.MAX_LIVES);
      assert.ok(s.player.x >= C.PLAYER_MIN_X && s.player.x <= C.PLAYER_MAX_X);
      for (const b of s.birds) {
        assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y));
        assert.ok(b.x >= -1 && b.x <= C.WIDTH + 1);
      }
      const ids = new Set(s.birds.map((b) => b.id));
      assert.equal(ids.size, s.birds.length);
    }
    assert.ok(s.stats.shots > 0);
  }
});
