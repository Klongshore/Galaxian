/* Scarecrow Stand: starts the game and runs the main loop in the browser. */
(function () {
  'use strict';

  const SS = window.SS;
  const C = SS.config;
  const logic = SS.logic;
  const STEP = 1 / 60;

  const canvas = document.getElementById('game');
  const g = canvas.getContext('2d');

  let storage = null;
  try {
    storage = window.localStorage;
    storage.getItem(C.SCORES_KEY);
  } catch (err) {
    storage = null;
  }

  const board = SS.scores.createScoreBoard(storage);
  const sound = SS.audio.createAudio(storage);
  const fx = SS.render.createEffects();

  let state = null;
  let screen = 'title';
  let lastRank = -1;
  let gameOverAt = 0;
  let clock = 0;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  const isTouchDevice = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    scale = Math.min(w / C.WIDTH, h / C.HEIGHT);
    const cssW = Math.floor(C.WIDTH * scale);
    const cssH = Math.floor(C.HEIGHT * scale);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    g.setTransform((cssW * dpr) / C.WIDTH, 0, 0, (cssH * dpr) / C.HEIGHT, 0, 0);
    const rect = canvas.getBoundingClientRect();
    offsetX = rect.left;
    offsetY = rect.top;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * C.WIDTH,
      y: ((clientY - rect.top) / rect.height) * C.HEIGHT
    };
  }

  function startGame() {
    state = logic.newGame((Date.now() ^ (Math.random() * 0x7fffffff)) >>> 0);
    screen = 'game';
    lastRank = -1;
    fx.clear();
    input.reset();
    sound.play('start');
  }

  function canRestart() {
    return state && state.mode === 'gameover' && clock - gameOverAt > 1.2;
  }

  function togglePause() {
    if (!state || (state.mode !== 'playing' && state.mode !== 'paused')) return;
    logic.togglePause(state);
    input.reset();
    sound.play('blip');
  }

  const input = SS.input.createInput(canvas, toLogical, {
    onAnyGesture: function () { sound.unlock(); },
    onStart: function () {
      if (screen === 'title') startGame();
      else if (canRestart()) startGame();
    },
    onSpace: function () {
      if (screen === 'title') startGame();
      else if (canRestart()) startGame();
    },
    onPause: togglePause,
    onMute: function () { sound.toggleMute(); },
    onButton: function (p) {
      const name = SS.render.hitButton(p.x, p.y);
      if (name === 'mute') {
        sound.toggleMute();
        return true;
      }
      if (name === 'pause') {
        togglePause();
        return true;
      }
      return false;
    },
    onTap: function () {
      if (screen === 'title') {
        startGame();
        return true;
      }
      if (state && state.mode === 'paused') {
        togglePause();
        return true;
      }
      if (state && state.mode === 'gameover') {
        if (canRestart()) startGame();
        return true;
      }
      return false;
    }
  });

  function handleEvents(events) {
    for (const e of events) {
      fx.spawn(e);
      switch (e.type) {
        case 'throw': sound.play('throw'); break;
        case 'dive': sound.play('dive'); break;
        case 'drop': sound.play('drop'); break;
        case 'birdDown': sound.play('birdDown', e); break;
        case 'playerHit': sound.play('playerHit'); break;
        case 'extraLife': sound.play('extraLife'); break;
        case 'waveClear': sound.play('waveClear'); break;
        case 'gameOver':
          sound.play('gameOver');
          lastRank = board.add(e.score, SS.scores.formatDate(new Date()), e.wave);
          gameOverAt = clock;
          break;
        default: break;
      }
    }
  }

  let last = performance.now();
  let acc = 0;

  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      clock += STEP;
      if (state && state.mode === 'playing') {
        logic.update(state, input.get(), STEP);
        handleEvents(logic.drainEvents(state));
      }
      if (!state || state.mode !== 'paused') fx.update(STEP);
    }
    SS.render.draw(g, {
      screen: screen,
      state: state,
      fx: fx,
      best: board.best(),
      scores: board.entries(),
      muted: sound.isMuted(),
      lastRank: lastRank,
      time: clock,
      touch: isTouchDevice || input.usedTouch(),
      canRestart: canRestart()
    });
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state && state.mode === 'playing') togglePause();
  });
  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
