'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createScoreBoard, formatDate } = require('../src/scores.js');

function memoryStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data
  };
}

test('an empty browser store, when read, gives no scores and a best of 0', () => {
  const board = createScoreBoard(memoryStorage());
  assert.deepEqual(board.entries(), []);
  assert.equal(board.best(), 0);
});

test('a first score, when added, takes first place and is saved', () => {
  const store = memoryStorage();
  const board = createScoreBoard(store, 'k');
  assert.equal(board.add(1200, '2026-12-17', 2), 0);
  assert.equal(board.best(), 1200);
  assert.deepEqual(JSON.parse(store.data.k), [{ score: 1200, date: '2026-12-17', wave: 2 }]);
});

test('many scores, when added, keep only the top 5 from highest to lowest', () => {
  const board = createScoreBoard(memoryStorage());
  [300, 900, 100, 700, 500, 800, 200].forEach((s) => board.add(s, '2026-12-17', 1));
  assert.deepEqual(board.entries().map((e) => e.score), [900, 800, 700, 500, 300]);
});

test('a score below a full list, when added, is left off', () => {
  const board = createScoreBoard(memoryStorage());
  [500, 400, 300, 200, 100].forEach((s) => board.add(s, '2026-12-17', 1));
  assert.equal(board.qualifies(100), false);
  assert.equal(board.add(90, '2026-12-17', 1), -1);
  assert.equal(board.entries().length, 5);
});

test('a score that ties an older one, when added, goes below it', () => {
  const board = createScoreBoard(memoryStorage());
  board.add(500, '2026-12-16', 1);
  assert.equal(board.add(500, '2026-12-17', 1), 1);
  assert.equal(board.entries()[0].date, '2026-12-16');
});

test('a score of 0, when added, is not saved', () => {
  const board = createScoreBoard(memoryStorage());
  assert.equal(board.add(0, '2026-12-17', 1), -1);
  assert.deepEqual(board.entries(), []);
});

test('saved scores, when a new board loads, are read back in order', () => {
  const store = memoryStorage();
  createScoreBoard(store, 'k').add(400, '2026-12-17', 3);
  createScoreBoard(store, 'k').add(900, '2026-12-17', 4);
  const board = createScoreBoard(store, 'k');
  assert.deepEqual(board.entries().map((e) => e.score), [900, 400]);
});

test('damaged saved data, when loaded, is treated as an empty list', () => {
  const board = createScoreBoard(memoryStorage({ k: '{not json' }), 'k');
  assert.deepEqual(board.entries(), []);
  const odd = createScoreBoard(memoryStorage({ k: JSON.stringify([{ score: 'x' }, null, { score: 50, date: '2026-12-01' }]) }), 'k');
  assert.deepEqual(odd.entries().map((e) => e.score), [50]);
});

test('a browser that blocks storage, when scores are added, still keeps them for the visit', () => {
  const board = createScoreBoard(null);
  assert.equal(board.add(300, '2026-12-17', 1), 0);
  assert.equal(board.best(), 300);
});

test('a storage that refuses writes, when a score is added, does not stop the game', () => {
  const store = { getItem: () => null, setItem: () => { throw new Error('full'); } };
  const board = createScoreBoard(store);
  assert.equal(board.add(300, '2026-12-17', 1), 0);
});

test('a date, when formatted, reads yyyy-mm-dd with zero padding', () => {
  assert.equal(formatDate(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(formatDate(new Date(2026, 11, 17)), '2026-12-17');
});
