/* Scarecrow Stand: the top 5 scores, saved in the browser. */
(function () {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;
  const C = isNode ? require('./config.js') : window.SS.config;

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  // yyyy-mm-dd in the player's own time zone
  function formatDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function createScoreBoard(storage, key, size) {
    key = key || C.SCORES_KEY;
    size = size || C.TOP_SCORES;
    let list = [];

    function load() {
      list = [];
      if (!storage) return list;
      try {
        const raw = JSON.parse(storage.getItem(key) || '[]');
        if (Array.isArray(raw)) {
          list = raw
            .filter(function (e) {
              return e && typeof e.score === 'number' && isFinite(e.score) && e.score > 0 && typeof e.date === 'string';
            })
            .map(function (e) { return { score: Math.floor(e.score), date: e.date, wave: e.wave | 0 }; })
            .sort(function (a, b) { return b.score - a.score; })
            .slice(0, size);
        }
      } catch (err) {
        list = [];
      }
      return list;
    }

    function save() {
      if (!storage) return;
      try {
        storage.setItem(key, JSON.stringify(list));
      } catch (err) {
        /* storage full or blocked: keep the list in memory */
      }
    }

    function qualifies(score) {
      return score > 0 && (list.length < size || score > list[list.length - 1].score);
    }

    // Returns the 0-based place the score took, or -1 if it didn't make the list.
    function add(score, date, wave) {
      if (!qualifies(score)) return -1;
      let index = list.length;
      for (let i = 0; i < list.length; i++) {
        if (score > list[i].score) {
          index = i;
          break;
        }
      }
      list.splice(index, 0, { score: score, date: date, wave: wave | 0 });
      list = list.slice(0, size);
      save();
      return index;
    }

    function best() {
      return list.length ? list[0].score : 0;
    }

    function entries() {
      return list.slice();
    }

    load();
    return { load: load, qualifies: qualifies, add: add, best: best, entries: entries };
  }

  const api = { createScoreBoard: createScoreBoard, formatDate: formatDate };
  if (isNode) module.exports = api;
  else window.SS.scores = api;
})();
