'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.join(__dirname, '..');

test('the page, when loaded, links scripts that all exist, with the main loop last', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 7);
  for (const src of scripts) assert.ok(fs.existsSync(path.join(rootDir, src)), src + ' is missing');
  assert.equal(scripts[0], 'src/config.js');
  assert.equal(scripts[scripts.length - 1], 'src/main.js');
  assert.ok(fs.existsSync(path.join(rootDir, 'style.css')));
});

test('the drawing, sound and control files, when loaded outside a browser, load without errors', () => {
  const render = require('../src/render.js');
  const audio = require('../src/audio.js');
  const input = require('../src/input.js');
  assert.equal(typeof render.draw, 'function');
  assert.equal(typeof audio.createAudio, 'function');
  assert.equal(typeof input.createInput, 'function');
});

test('the sound player, with no sound support, stays quiet and remembers mute', () => {
  const { createAudio } = require('../src/audio.js');
  const store = { v: {}, getItem(k) { return this.v[k] || null; }, setItem(k, v) { this.v[k] = v; } };
  const sound = createAudio(store);
  assert.equal(sound.isMuted(), false);
  sound.play('throw');
  assert.equal(sound.toggleMute(), true);
  assert.equal(createAudio(store).isMuted(), true);
  for (const name of ['throw', 'dive', 'drop', 'birdDown', 'playerHit', 'extraLife', 'waveClear', 'gameOver']) {
    assert.ok(sound.soundNames.includes(name), name);
  }
});

test('the pause and mute buttons, when tapped, are found by position', () => {
  const render = require('../src/render.js');
  const p = render.BUTTONS.pause;
  const m = render.BUTTONS.mute;
  assert.equal(render.hitButton(p.x + 5, p.y + 5), 'pause');
  assert.equal(render.hitButton(m.x + 5, m.y + 5), 'mute');
  assert.equal(render.hitButton(240, 400), null);
});

test('effects, when a bird falls, scatter feathers that fade away', () => {
  const render = require('../src/render.js');
  const fx = render.createEffects(() => 0.5);
  fx.spawn({ type: 'birdDown', kind: 'raven', x: 100, y: 100, points: 1000, bonus: true });
  assert.ok(fx.particles().length > 0);
  assert.equal(fx.popups().length, 1);
  for (let i = 0; i < 200; i++) fx.update(1 / 60);
  assert.equal(fx.particles().length, 0);
  assert.equal(fx.popups().length, 0);
});
