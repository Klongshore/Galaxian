/* Scarecrow Stand: shared numbers for the game. */
(function () {
  'use strict';

  const config = {
    WIDTH: 480,
    HEIGHT: 640,

    // The scarecrow cart
    PLAYER_Y: 586,
    PLAYER_SPEED: 230,
    PLAYER_TOUCH_SPEED: 420,
    PLAYER_MIN_X: 24,
    PLAYER_MAX_X: 456,
    PLAYER_HALF_W: 16,
    PLAYER_HALF_H: 18,
    PLAYER_HIT_RADIUS: 14,

    // The acorn the scarecrow throws (only one in the air at a time)
    SHOT_SPEED: 520,
    SHOT_RADIUS: 4,
    SHOT_START_OFFSET: 30,

    // Birds
    BIRD_RADIUS: 13,
    RAVEN_RADIUS: 15,
    COLS: 9,
    COL_SPACING: 42,
    ROW_SPACING: 34,
    FORMATION_TOP: 104,
    ROWS: [
      { kind: 'raven', cols: [2, 4, 6] },
      { kind: 'rook', cols: [1, 2, 3, 4, 5, 6, 7] },
      { kind: 'crow', cols: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
      { kind: 'crow', cols: [0, 1, 2, 3, 4, 5, 6, 7, 8] }
    ],
    SWAY_AMPLITUDE: 34,
    ENTRY_HEIGHT: 380,
    ENTRY_SPEED: 400,
    RETURN_SPEED: 210,
    LOOP_RADIUS: 34,
    LOOP_TIME: 0.7,
    DIVE_TURN_RATE: 1.7,
    MAX_DIVE_ANGLE: 1.0,
    EDGE: 12,
    OFFSCREEN: 28,
    FEW_BIRDS: 5,

    // Pinecones the birds drop
    PINECONE_RADIUS: 4,
    PINECONE_MAX_VX: 90,
    FIRE_MIN_Y: 150,
    FIRE_MIN_GAP: 130,

    // Points
    POINTS: {
      crow: { formation: 30, diving: 60 },
      rook: { formation: 50, diving: 100 },
      raven: { formation: 80, diving: 160 }
    },
    // A diving raven with escorts: none of its escorts downed first, one, or both.
    RAVEN_ESCORT_BONUS: [250, 500, 1000],

    // Lives and timing
    START_LIVES: 3,
    MAX_LIVES: 6,
    FIRST_EXTRA_LIFE: 8000,
    EXTRA_LIFE_EVERY: 25000,
    WAVE_INTRO_TIME: 2.2,
    DEATH_TIME: 1.6,
    RESPAWN_MAX_WAIT: 3,
    RESPAWN_INVULN: 1.5,

    // Saved in the browser
    SCORES_KEY: 'scarecrow-stand-top5',
    MUTE_KEY: 'scarecrow-stand-muted',
    TOP_SCORES: 5
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = config;
  } else {
    window.SS = window.SS || {};
    window.SS.config = config;
  }
})();
