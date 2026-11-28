// The screenshot scenes behind ?shot=start|play|end|powerups. Each plays the real rules forward
// from a fresh world for a fixed number of steps, steered by an autopilot that looks ahead for
// every hazard type (knives, cleavers, spinning steak knives, warning forks) and chases corn.
// Rolling pumpkins and hurled darts cannot be sidestepped: the autopilot jumps them.
import { FIELD, PLAYER, SLOWMO, STEP } from './config.js';
import {
  EVENT_OVER,
  isHazard,
  KIND_DART,
  KIND_GOLD_CORN,
  KIND_PUMPKIN,
  KIND_SHIELD,
  KIND_SLOWMO,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.72;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 12;

/** Seconds until moving in `direction` (-1, 0, 1) runs the turkey into any hazard; Infinity if safe. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  const hScale = state.slowmoLeft > 0 ? SLOWMO.knifeScale : 1;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let i = 0; i < state.items.length; i += 1) {
      const item = state.items[i];
      if (!item.active || !isHazard(item.kind)) continue;
      // Pumpkins and darts are jumped, not sidestepped; needsJump() handles them.
      if (item.kind === KIND_PUMPKIN || item.kind === KIND_DART) continue;
      const moveT = Math.max(0, t * hScale - item.warnTimer);
      const y = item.y + item.speed * moveT;
      let ix = item.x + item.vx * moveT;
      if (ix < 18) ix = 18;
      if (ix + item.width > FIELD.width - 18) ix = FIELD.width - 18 - item.width;
      if (y + item.height > player.y && y < player.y + player.height && ix < x + player.width + MARGIN && ix + item.width > x - MARGIN) {
        return t;
      }
    }
  }
  return Infinity;
}

/** True when a rolling pumpkin or a hurled dart is close enough that only a jump saves the turkey. */
function needsJump(state) {
  const player = state.player;
  if (player.hopY !== 0 || player.hopVy !== 0) return false;
  const pCx = player.x + player.width / 2;
  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (!item.active) continue;
    if (item.kind === KIND_PUMPKIN) {
      const ix = item.x + item.width / 2;
      if (ix > pCx && ix - pCx < 260) return true;
    } else if (item.kind === KIND_DART) {
      const ix = item.x + item.width / 2;
      if (ix < pCx && pCx - ix < 240) return true;
    }
  }
  return false;
}

/** Of the safe ways to move, steer toward the lowest pickup (or centre); else survive longest. */
function autopilot(state, horizon) {
  const player = state.player;
  let targetItem = null;
  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (item.active && !isHazard(item.kind) && (targetItem === null || item.y > targetItem.y)) {
      targetItem = item;
    }
  }
  const target = targetItem === null ? FIELD.width / 2 : targetItem.x + targetItem.width / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let i = 0; i < DIRECTIONS.length && bestTime !== Infinity; i += 1) {
    const time = timeToHit(state, DIRECTIONS[i], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[i];
    }
  }
  return { direction: best, jump: needsJump(state) };
}

/** Run the world forward for `seconds`, steering with the autopilot; true if the run ended. */
function playFor(world, seconds, horizon) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const move = autopilot(world.state, horizon);
    if (world.step(STEP, move.direction, false, move.jump, false) & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, end, or powerups) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'powerups') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'powerups') {
    playFor(world, 18, HORIZON_PLAY);
    const centre = world.state.player.x + world.state.player.width / 2;
    const place = (kind, dx, y, size) => {
      const item = world.state.items.find((entry) => !entry.active);
      if (item === undefined) return;
      item.active = true;
      item.kind = kind;
      item.width = size;
      item.height = size;
      item.x = Math.min(FIELD.width - size, Math.max(40, centre + dx - size / 2));
      item.y = y;
      item.speed = 0;
      item.vx = 0;
      item.warnTimer = 0;
      item.spin = 0;
      item.angle = 0;
      item.bobPhase = 0;
    };
    place(KIND_GOLD_CORN, -220, 240, 40);
    place(KIND_SLOWMO, 0, 210, 34);
    place(KIND_SHIELD, 220, 310, 32);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const over = playFor(world, limit, horizon);
  if (!over && name === 'play') {
    // Fast-forward the same run into the Barn (level 5) so the play shot shows the
    // zone change, pumpkins, and darts instead of only the opening yard.
    world.state.elapsed += 24;
    playFor(world, 3, horizon);
  }
  return { screen: world.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
