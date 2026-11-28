// Keyboard, mouse, and touch input. Held keys give a steering direction; one-shot presses
// (start, pause, mute, restart) are queued as bit flags and consumed once per step.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;
export const ACTION_JUMP = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);
const JUMP = new Set(['KeyW', 'ArrowUp']);
const HIDE = new Set(['KeyS', 'ArrowDown']);

export function createInput(target, onHudClick) {
  let left = false;
  let right = false;
  let hideHeld = false;
  let actions = 0;
  let jumpQueued = false;
  let pointerX = null;
  let pointerAt = 0;
  let touchActive = false;

  function toFieldCoords(clientX, clientY) {
    const w = window.innerWidth || FIELD.width;
    const h = window.innerHeight || FIELD.height;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    return {
      x: (clientX - ox) / scale,
      y: (clientY - oy) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_JUMP;
        jumpQueued = true;
      }
    } else if (HIDE.has(event.code)) hideHeld = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_CONFIRM;
        jumpQueued = true;
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (HIDE.has(event.code)) hideHeld = false;
  });

  window.addEventListener('blur', () => {
    left = false;
    right = false;
    hideHeld = false;
    touchActive = false;
  });

  target.addEventListener('pointerdown', (event) => {
    const pt = toFieldCoords(event.clientX, event.clientY);
    if (onHudClick && onHudClick(pt.x, pt.y)) return;
    pointerX = pt.x;
    pointerAt = performance.now();
    if (event.pointerType === 'touch') touchActive = true;
    actions |= ACTION_CONFIRM;
  });

  target.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' && !touchActive) return;
    const pt = toFieldCoords(event.clientX, event.clientY);
    pointerX = pt.x;
    pointerAt = performance.now();
  });

  window.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') touchActive = false;
  });

  window.addEventListener('pointercancel', () => {
    touchActive = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. `centreX` is the turkey centre in field units. */
    direction(centreX) {
      const keys = (right ? 1 : 0) - (left ? 1 : 0);
      if (keys !== 0) return keys;
      if (pointerX === null) return 0;
      if (!touchActive && performance.now() - pointerAt > 1800) return 0;
      if (pointerX > centreX + 12) return 1;
      if (pointerX < centreX - 12) return -1;
      return 0;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True once if a jump key (W / Up / Space / Enter) was pressed since the last call. */
    takeJump() {
      const queued = jumpQueued;
      jumpQueued = false;
      return queued;
    },
    /** True while the hide key (S / Down) is held. */
    hideHeld() {
      return hideHeld;
    },
  };
}
