/* Scarecrow Stand: keyboard, mouse and touch. */
(function () {
  'use strict';

  const isNode = typeof module === 'object' && module.exports;

  const LEFT = ['ArrowLeft', 'KeyA'];
  const RIGHT = ['ArrowRight', 'KeyD'];
  const FIRE = ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyX'];

  // toLogical(clientX, clientY) turns a screen point into game coordinates.
  // handlers: { onStart, onPause, onMute, onButton(x, y) -> name or null, onAnyGesture }
  function createInput(target, toLogical, handlers) {
    const keys = new Set();
    let pointerId = null;
    let pointerFire = false;
    let targetX = null;
    let mouseActive = false;
    let usedTouch = false;

    function call(name, arg) {
      if (handlers && typeof handlers[name] === 'function') return handlers[name](arg);
      return undefined;
    }

    function onKeyDown(e) {
      call('onAnyGesture');
      const code = e.code;
      if (LEFT.includes(code) || RIGHT.includes(code)) mouseActive = false;
      if (code === 'Enter' || code === 'NumpadEnter') {
        call('onStart');
        e.preventDefault();
        return;
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (!e.repeat) call('onPause');
        e.preventDefault();
        return;
      }
      if (code === 'KeyM') {
        if (!e.repeat) call('onMute');
        e.preventDefault();
        return;
      }
      if (code === 'Space' && !e.repeat) call('onSpace');
      if (LEFT.includes(code) || RIGHT.includes(code) || FIRE.includes(code)) e.preventDefault();
      keys.add(code);
    }

    function onKeyUp(e) {
      keys.delete(e.code);
    }

    function onPointerDown(e) {
      call('onAnyGesture');
      const p = toLogical(e.clientX, e.clientY);
      if (call('onButton', p)) {
        e.preventDefault();
        return;
      }
      if (e.pointerType !== 'mouse') usedTouch = true;
      if (call('onTap', p)) {
        e.preventDefault();
        return;
      }
      pointerId = e.pointerId;
      pointerFire = true;
      targetX = p.x;
      if (e.pointerType === 'mouse') mouseActive = true;
      if (target.setPointerCapture) {
        try { target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      e.preventDefault();
    }

    function onPointerMove(e) {
      const p = toLogical(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') {
        mouseActive = true;
        targetX = p.x;
      } else if (e.pointerId === pointerId) {
        targetX = p.x;
      }
    }

    function onPointerUp(e) {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      pointerFire = false;
      if (e.pointerType !== 'mouse') targetX = null;
    }

    function onBlur() {
      keys.clear();
      pointerId = null;
      pointerFire = false;
      if (!mouseActive) targetX = null;
    }

    const win = target.ownerDocument ? target.ownerDocument.defaultView : null;
    if (win) {
      win.addEventListener('keydown', onKeyDown);
      win.addEventListener('keyup', onKeyUp);
      win.addEventListener('blur', onBlur);
    }
    target.addEventListener('pointerdown', onPointerDown);
    target.addEventListener('pointermove', onPointerMove);
    target.addEventListener('pointerup', onPointerUp);
    target.addEventListener('pointercancel', onPointerUp);
    target.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    function has(list) {
      for (const k of list) if (keys.has(k)) return true;
      return false;
    }

    function get() {
      const left = has(LEFT);
      const right = has(RIGHT);
      const keyboardMoving = left || right;
      return {
        left: left,
        right: right,
        fire: has(FIRE) || pointerFire,
        targetX: !keyboardMoving && (mouseActive || pointerId !== null) ? targetX : null
      };
    }

    return {
      get: get,
      usedTouch: function () { return usedTouch; },
      reset: onBlur
    };
  }

  const api = { createInput: createInput };
  if (isNode) module.exports = api;
  else window.SS.input = api;
})();
