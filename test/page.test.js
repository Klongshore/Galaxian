'use strict';

// Runs the real page scripts against a pretend browser, so drawing and the
// main loop are exercised without a real browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');

function fakeContext2d(canvas) {
  const calls = { count: 0 };
  const gradient = { addColorStop() {} };
  const target = {
    canvas,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: [] })
  };
  return new Proxy(target, {
    get(obj, key) {
      if (key in obj) return obj[key];
      return function () {
        calls.count++;
        for (const a of arguments) {
          if (typeof a === 'number' && !Number.isFinite(a)) throw new Error('Bad number passed to ' + String(key));
        }
      };
    },
    set(obj, key, value) {
      obj[key] = value;
      return true;
    }
  });
}

function makeBrowser() {
  const listeners = {};
  const frames = [];
  let now = 0;

  function on(owner) {
    return function (type, fn) {
      (listeners[owner + ':' + type] = listeners[owner + ':' + type] || []).push(fn);
    };
  }

  const doc = {
    hidden: false,
    addEventListener: on('document'),
    getElementById: () => canvas,
    createElement: () => makeCanvas()
  };

  function makeCanvas() {
    const c = {
      width: 480,
      height: 640,
      style: {},
      ownerDocument: doc,
      addEventListener: on('canvas'),
      setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 640 })
    };
    c.getContext = () => fakeContext2d(c);
    return c;
  }

  const canvas = makeCanvas();
  const store = {};
  const win = {
    innerWidth: 480,
    innerHeight: 640,
    devicePixelRatio: 2,
    addEventListener: on('window'),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    requestAnimationFrame: (fn) => frames.push(fn),
    performance: { now: () => now },
    navigator: { maxTouchPoints: 0 },
    Math, JSON, Date, Set, Map, Object, Array, Number, String, Error, Proxy, console
  };
  win.window = win;
  win.document = doc;
  doc.defaultView = win;

  function fire(owner, type, event) {
    for (const fn of listeners[owner + ':' + type] || []) fn(event);
  }

  function step(ms) {
    now += ms;
    const fn = frames.shift();
    if (fn) fn(now);
  }

  return { win, canvas, fire, step, store };
}

function loadPage(browser) {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const context = vm.createContext(browser.win);
  for (const src of scripts) {
    vm.runInContext(fs.readFileSync(path.join(rootDir, src), 'utf8'), context, { filename: src });
  }
}

function key(browser, type, code) {
  browser.fire('window', type, { code, repeat: false, preventDefault() {} });
}

test('the page, when opened and played with keys for a while, draws every frame without errors', () => {
  const b = makeBrowser();
  loadPage(b);
  for (let i = 0; i < 30; i++) b.step(16);
  key(b, 'keydown', 'Enter');
  key(b, 'keydown', 'Space');
  key(b, 'keydown', 'ArrowLeft');
  for (let i = 0; i < 60 * 90; i++) {
    if (i % 120 === 0) { key(b, 'keyup', 'ArrowLeft'); key(b, 'keydown', 'ArrowRight'); }
    if (i % 120 === 60) { key(b, 'keyup', 'ArrowRight'); key(b, 'keydown', 'ArrowLeft'); }
    b.step(16.7);
  }
  key(b, 'keydown', 'KeyP');
  for (let i = 0; i < 30; i++) b.step(16.7);
  key(b, 'keydown', 'KeyP');
  key(b, 'keydown', 'KeyM');
  for (let i = 0; i < 60 * 240; i++) b.step(16.7);
  assert.equal(b.store['scarecrow-stand-muted'], '1');
});

test('the page, when played by touch until the game ends, saves the score and can start again', () => {
  const b = makeBrowser();
  b.win.navigator.maxTouchPoints = 5;
  loadPage(b);
  b.step(16);
  const touch = (type, x, y) => b.fire('canvas', type, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, preventDefault() {} });
  touch('pointerdown', 240, 400); // starts the game
  touch('pointerup', 240, 400);
  touch('pointerdown', 240, 500); // hold to move and throw
  let saved = false;
  for (let i = 0; i < 60 * 60 * 20 && !saved; i++) {
    if (i % 200 === 0) touch('pointermove', 60 + ((i / 200) % 8) * 50, 500);
    b.step(16.7);
    saved = !!b.store['scarecrow-stand-top5'] && b.store['scarecrow-stand-top5'] !== '[]';
  }
  assert.ok(saved, 'game should end and save a score');
  const scores = JSON.parse(b.store['scarecrow-stand-top5']);
  assert.match(scores[0].date, /^\d{4}-\d{2}-\d{2}$/);
  touch('pointerup', 240, 500);
  for (let i = 0; i < 120; i++) b.step(16.7);
  touch('pointerdown', 240, 400); // play again
  touch('pointerup', 240, 400);
  for (let i = 0; i < 120; i++) b.step(16.7);
});
