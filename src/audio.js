/* Scarecrow Stand: sound effects made on the fly with the Web Audio API. */
(function () {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const C = isNode ? require('./config.js') : window.SS.config;
  const root = isNode ? {} : window;

  function createAudio(storage) {
    let ctx = null;
    let master = null;
    let noiseBuffer = null;
    let muted = false;
    try {
      muted = !!storage && storage.getItem(C.MUTE_KEY) === '1';
    } catch (err) {
      muted = false;
    }

    function ensure() {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.35;
        master.connect(ctx.destination);
        noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      return ctx;
    }

    function tone(o) {
      const t = ctx.currentTime + (o.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(o.from, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to || o.from), t + o.dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + o.dur + 0.02);
    }

    function noise(o) {
      const t = ctx.currentTime + (o.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(o.from || 3000, t);
      filter.frequency.exponentialRampToValueAtTime(o.to || 200, t + o.dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(o.vol || 0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
      src.stop(t + o.dur + 0.02);
    }

    function notes(list, type, step, vol) {
      list.forEach(function (f, i) {
        tone({ type: type, from: f, to: f, dur: step * 1.6, vol: vol, delay: i * step });
      });
    }

    const sounds = {
      throw: function () { tone({ type: 'triangle', from: 480, to: 1000, dur: 0.09, vol: 0.18 }); },
      dive: function () {
        tone({ type: 'sawtooth', from: 640, to: 380, dur: 0.12, vol: 0.09 });
        tone({ type: 'sawtooth', from: 600, to: 340, dur: 0.14, vol: 0.08, delay: 0.15 });
      },
      drop: function () { tone({ type: 'sine', from: 320, to: 180, dur: 0.07, vol: 0.07 }); },
      birdDown: function (e) {
        noise({ from: 4000, to: 300, dur: 0.18, vol: 0.25 });
        if (e && e.kind === 'raven') {
          tone({ type: 'square', from: 900, to: 120, dur: 0.35, vol: 0.12 });
          if (e.bonus) notes([784, 988, 1175, 1568], 'triangle', 0.07, 0.12);
        } else {
          tone({ type: 'square', from: 760, to: 160, dur: 0.16, vol: 0.08 });
        }
      },
      playerHit: function () {
        noise({ from: 2000, to: 80, dur: 0.8, vol: 0.4 });
        tone({ type: 'sawtooth', from: 320, to: 50, dur: 0.8, vol: 0.12 });
      },
      extraLife: function () { notes([660, 880, 1100, 1320], 'square', 0.08, 0.1); },
      waveClear: function () { notes([392, 523, 659, 784, 1047], 'triangle', 0.1, 0.16); },
      start: function () { notes([330, 392, 494, 659], 'triangle', 0.1, 0.16); },
      gameOver: function () { notes([523, 440, 349, 262, 196], 'triangle', 0.18, 0.16); },
      blip: function () { tone({ type: 'square', from: 880, to: 880, dur: 0.06, vol: 0.08 }); }
    };

    function play(name, arg) {
      if (muted || !sounds[name]) return;
      if (!ensure()) return;
      try {
        sounds[name](arg);
      } catch (err) {
        /* a sound failing should never stop the game */
      }
    }

    function toggleMute() {
      muted = !muted;
      try {
        if (storage) storage.setItem(C.MUTE_KEY, muted ? '1' : '0');
      } catch (err) {
        /* ignore */
      }
      return muted;
    }

    return {
      play: play,
      unlock: ensure,
      toggleMute: toggleMute,
      isMuted: function () { return muted; },
      soundNames: Object.keys(sounds)
    };
  }

  const api = { createAudio: createAudio };
  if (isNode) module.exports = api;
  else window.SS.audio = api;
})();
