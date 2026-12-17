'use strict';

const C = require('../src/config.js');
const logic = require('../src/logic.js');

const STEP = 1 / 60;

function run(state, seconds, input) {
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i++) logic.update(state, input || {}, STEP);
  return state;
}

// Runs until every bird has flown into place, without any dives.
function settled(seed) {
  const state = logic.newGame(seed === undefined ? 7 : seed);
  state.introTimer = 1000;
  run(state, 4);
  state.introTimer = 0;
  state.diveTimer = 1000;
  logic.drainEvents(state);
  return state;
}

function birdsOf(state, kind) {
  return state.birds.filter((b) => b.kind === kind);
}

function fixedRng(value) {
  return () => value;
}

module.exports = { C, logic, STEP, run, settled, birdsOf, fixedRng };
