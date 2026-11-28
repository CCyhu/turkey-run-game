// The game's rules and state, with no drawing and no browser in it: the player's turkey, the
// pool of falling knives and corn cobs, spawning, collisions, score, lives and level. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns.
import { KNIFE, CORN, DISTANCE_PER_SECOND, FIELD, GOLD_CORN, LEVEL, LIVES, PLAYER, POOL_SIZE, SHIELD } from './config.js';

export const KIND_KNIFE = 0;
export const KIND_CORN = 1;
export const KIND_GOLD_CORN = 2;
export const KIND_SHIELD = 3;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_GOLD = 8;
export const EVENT_SHIELD = 16;
export const EVENT_BLOCKED = 32;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = { x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_KNIFE, x: 0, y: 0, width: 0, height: 0, speed: 0 });
  }
  const state = { player, items, score: 0, lives: LIVES, level: 1, elapsed: 0, distance: 0, knifeTimer: 0, cornTimer: 0, goldTimer: 0, shieldTimer: 0, shield: false };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.distance = 0;
    state.knifeTimer = KNIFE.interval;
    state.cornTimer = CORN.interval;
    state.goldTimer = GOLD_CORN.interval;
    state.shieldTimer = SHIELD.interval;
    state.shield = false;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnKnife() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.width = KNIFE.minWidth + random() * (KNIFE.maxWidth - KNIFE.minWidth);
    item.height = KNIFE.height;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = KNIFE.speed + KNIFE.speedPerLevel * (state.level - 1) + random() * KNIFE.speedJitter;
  }

  function spawnCorn() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = CORN.speed + CORN.speedPerLevel * (state.level - 1);
  }

  function spawnGoldCorn() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_GOLD_CORN;
    item.width = GOLD_CORN.size;
    item.height = GOLD_CORN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = GOLD_CORN.speed + GOLD_CORN.speedPerLevel * (state.level - 1);
  }

  function spawnShield() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_SHIELD;
    item.width = SHIELD.size;
    item.height = SHIELD.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = SHIELD.speed + SHIELD.speedPerLevel * (state.level - 1);
  }

  function knifeInterval() {
    return Math.max(KNIFE.minInterval, KNIFE.interval * KNIFE.intervalScale ** (state.level - 1));
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the title
   * screen's backdrop) things fall but nothing touches the player and nothing scores.
   */
  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.distance = Math.floor(state.elapsed * DISTANCE_PER_SECOND);
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));

    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnife();
      state.knifeTimer += knifeInterval();
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }
    state.goldTimer -= dt;
    if (state.goldTimer <= 0) {
      spawnGoldCorn();
      state.goldTimer += GOLD_CORN.interval + random() * GOLD_CORN.intervalJitter;
    }
    state.shieldTimer -= dt;
    if (state.shieldTimer <= 0) {
      spawnShield();
      state.shieldTimer += SHIELD.interval + random() * SHIELD.intervalJitter;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (item.kind === KIND_KNIFE && !harmless) state.score += KNIFE.dodgePoints;
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.score += CORN.points;
        events |= EVENT_CORN;
      } else if (item.kind === KIND_GOLD_CORN) {
        item.active = false;
        state.score += GOLD_CORN.points;
        events |= EVENT_GOLD;
      } else if (item.kind === KIND_SHIELD) {
        item.active = false;
        state.shield = true;
        events |= EVENT_SHIELD;
      } else if (player.invulnerable === 0) {
        item.active = false;
        if (state.shield) {
          state.shield = false;
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_BLOCKED;
        } else {
          state.lives -= 1;
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
