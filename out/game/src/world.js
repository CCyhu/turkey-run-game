// The game's rules and state, with no drawing and no browser in it: the player's turkey, the
// pool of falling hazards and pickups, combos, near-misses, milestones, particles, and floating
// labels. step() advances one fixed step and returns event bit flags. Zero per-step allocations.
import {
  CLEAVER,
  COMBO,
  CORN,
  DART,
  DISTANCE_PER_SECOND,
  FARMER,
  FIELD,
  FORK,
  GOLD_CORN,
  HEART,
  HIDE,
  JUMP,
  KNIFE,
  LEVEL,
  LIVES,
  MILESTONE_METRES,
  PALETTE,
  PARTICLE_POOL_SIZE,
  PLAYER,
  POOL_SIZE,
  PUMPKIN,
  SHIELD,
  SLOWMO,
  STEAK_KNIFE,
  TEXT_POOL_SIZE,
  zoneForLevel,
} from './config.js';

export const KIND_KNIFE = 0;
export const KIND_CORN = 1;
export const KIND_GOLD_CORN = 2;
export const KIND_SHIELD = 3;
export const KIND_CLEAVER = 4;
export const KIND_STEAK = 5;
export const KIND_FORK = 6;
export const KIND_SLOWMO = 7;
export const KIND_HEART = 8;
export const KIND_PUMPKIN = 9;
export const KIND_DART = 10;

export const PARTICLE_FEATHER = 0;
export const PARTICLE_SPARK = 1;
export const PARTICLE_DUST = 2;
export const PARTICLE_RING = 3;
export const PARTICLE_CONFETTI = 4;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_GOLD = 8;
export const EVENT_SHIELD = 16;
export const EVENT_BLOCKED = 32;
export const EVENT_SLOWMO = 64;
export const EVENT_HEART = 128;
export const EVENT_NEARMISS = 256;
export const EVENT_LEVEL = 512;
export const EVENT_MILESTONE = 1024;
export const EVENT_FLAP = 2048;
export const EVENT_HIDE = 4096;
export const EVENT_FEINT = 8192;
export const EVENT_JUMP = 16384;

export function isHazard(kind) {
  return (
    kind === KIND_KNIFE ||
    kind === KIND_CLEAVER ||
    kind === KIND_STEAK ||
    kind === KIND_FORK ||
    kind === KIND_PUMPKIN ||
    kind === KIND_DART
  );
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function comboMultiplier(combo) {
  if (combo >= 14) return 5;
  if (combo >= 9) return 4;
  if (combo >= 5) return 3;
  if (combo >= 2) return 2;
  return 1;
}

export function createWorld(random) {
  const player = {
    x: 0,
    y: FIELD.groundY - PLAYER.height,
    width: PLAYER.width,
    height: PLAYER.height,
    invulnerable: 0,
    facing: 1,
    prevDir: 0,
    stride: 0,
    squashX: 1,
    squashY: 1,
    hopY: 0,
    hopVy: 0,
    lean: 0,
    nearDanger: false,
    proudTimer: 0,
  };

  const items = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    items.push({
      active: false,
      kind: KIND_KNIFE,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      speed: 0,
      vx: 0,
      angle: 0,
      spin: 0,
      warnTimer: 0,
      nearMissed: false,
      bobPhase: 0,
    });
  }

  const particles = [];
  for (let i = 0; i < PARTICLE_POOL_SIZE; i += 1) {
    particles.push({
      active: false,
      kind: PARTICLE_SPARK,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 1,
      color: '#fff',
      rot: 0,
      vrot: 0,
    });
  }

  const texts = [];
  for (let i = 0; i < TEXT_POOL_SIZE; i += 1) {
    texts.push({
      active: false,
      x: 0,
      y: 0,
      vy: -55,
      text: '',
      color: PALETTE.text,
      scale: 1,
      life: 0,
      maxLife: 1,
    });
  }

  const state = {
    player,
    items,
    particles,
    texts,
    score: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    distance: 0,
    knifeTimer: 0,
    cornTimer: 0,
    goldTimer: 0,
    shieldTimer: 0,
    slowmoTimer: 0,
    heartTimer: 0,
    shield: false,
    slowmoLeft: 0,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    cornCount: 0,
    goldCount: 0,
    nearMisses: 0,
    shieldsUsed: 0,
    nextMilestone: MILESTONE_METRES,
    shake: 0,
    flash: 0,
    flashColor: '#ff4d3b',
    bannerText: '',
    bannerSub: '',
    bannerTimer: 0,
    dustTimer: 0,
    hitstop: 0,
    zone: zoneForLevel(1),
    // Haystacks to hide in: a couple of uses each, refreshed when the level rises.
    haystacks: [
      { x: 280, uses: 1 },
      { x: 980, uses: 1 },
    ],
    hidden: false,
    hideTimer: 0,
    hideCooldown: 0,
    hidingStack: -1,
    // The farmer: he stalks the turkey, and sometimes cuts it off.
    farmer: {
      x: FARMER.startX,
      mode: 'stalk',
      timer: 0,
      targetX: 0,
      throwT: 0,
      feintShown: false,
      ambushTimer: FARMER.ambushBase,
    },
  };

  function resetHaystacks() {
    const stacks = [
      { x: 280, uses: 1 },
      { x: 980, uses: 1 },
    ];
    if (state.level >= 5) stacks.push({ x: 640, uses: 1 });
    state.haystacks = stacks;
  }

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    player.facing = 1;
    player.prevDir = 0;
    player.stride = 0;
    player.squashX = 1;
    player.squashY = 1;
    player.hopY = 0;
    player.hopVy = 0;
    player.lean = 0;
    player.nearDanger = false;
    player.proudTimer = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    for (const t of texts) t.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.distance = 0;
    state.knifeTimer = KNIFE.interval;
    state.cornTimer = CORN.interval * 0.7;
    state.goldTimer = GOLD_CORN.interval;
    state.shieldTimer = SHIELD.interval;
    state.slowmoTimer = SLOWMO.interval;
    state.heartTimer = HEART.interval;
    state.shield = false;
    state.slowmoLeft = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.maxCombo = 0;
    state.cornCount = 0;
    state.goldCount = 0;
    state.nearMisses = 0;
    state.shieldsUsed = 0;
    state.nextMilestone = MILESTONE_METRES;
    state.shake = 0;
    state.flash = 0;
    state.flashColor = '#ff4d3b';
    state.bannerText = '';
    state.bannerSub = '';
    state.bannerTimer = 0;
    state.dustTimer = 0;
    state.hitstop = 0;
    state.zone = zoneForLevel(1);
    state.hidden = false;
    state.hideTimer = 0;
    state.hideCooldown = 0;
    state.hidingStack = -1;
    state.farmer.x = FARMER.startX;
    state.farmer.mode = 'stalk';
    state.farmer.timer = 0;
    state.farmer.targetX = 0;
    state.farmer.throwT = 0;
    state.farmer.feintShown = false;
    state.farmer.ambushTimer = FARMER.ambushBase;
    resetHaystacks();
  }

  function freeItem() {
    for (let i = 0; i < items.length; i += 1) if (!items[i].active) return items[i];
    return null;
  }

  function spawnParticle(kind, x, y, vx, vy, size, maxLife, color, rot = 0, vrot = 0) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.color = color;
      p.rot = rot;
      p.vrot = vrot;
      return;
    }
  }

  function spawnText(x, y, text, color, scale = 1, maxLife = 0.95) {
    for (let i = 0; i < texts.length; i += 1) {
      const t = texts[i];
      if (t.active) continue;
      t.active = true;
      t.x = Math.min(FIELD.width - 90, Math.max(90, x));
      t.y = y;
      t.vy = -58;
      t.text = text;
      t.color = color;
      t.scale = scale;
      t.life = maxLife;
      t.maxLife = maxLife;
      return;
    }
  }

  function burstFeathers(cx, cy, count, whiteOnly = false) {
    for (let i = 0; i < count; i += 1) {
      const ang = -Math.PI * 0.1 - random() * Math.PI * 0.8;
      const spd = 90 + random() * 220;
      const color = whiteOnly
        ? PALETTE.feather
        : PALETTE.tail[Math.floor(random() * PALETTE.tail.length)];
      spawnParticle(
        PARTICLE_FEATHER,
        cx + (random() - 0.5) * 26,
        cy + (random() - 0.5) * 14,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 40,
        8 + random() * 5,
        0.9 + random() * 0.6,
        color,
        random() * Math.PI * 2,
        (random() - 0.5) * 9,
      );
    }
  }

  function burstSparks(cx, cy, count, color) {
    for (let i = 0; i < count; i += 1) {
      const ang = random() * Math.PI * 2;
      const spd = 70 + random() * 190;
      spawnParticle(
        PARTICLE_SPARK,
        cx,
        cy,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 40,
        3 + random() * 3.5,
        0.35 + random() * 0.3,
        color,
      );
    }
  }

  /** Milestone confetti: coloured paper raining down across the whole field. */
  function burstConfetti() {
    const colors = ['#ffd447', '#ff5d6c', '#63e2ff', '#7ddc7d', '#ff9f43', '#c084fc'];
    for (let i = 0; i < 42; i += 1) {
      spawnParticle(
        PARTICLE_CONFETTI,
        random() * FIELD.width,
        -12 - random() * 60,
        (random() - 0.5) * 70,
        90 + random() * 130,
        5 + random() * 5,
        1.6 + random() * 0.9,
        colors[Math.floor(random() * colors.length)],
        random() * Math.PI * 2,
        (random() - 0.5) * 12,
      );
    }
  }

  function pickSafeHazardX(width) {
    const minX = 48;
    const maxX = FIELD.width - 48 - width;
    let bestX = minX + random() * Math.max(1, maxX - minX);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let crowded = false;
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        if (!it.active || !isHazard(it.kind) || it.y > 140) continue;
        if (bestX < it.x + it.width + 24 && bestX + width + 24 > it.x) {
          crowded = true;
          break;
        }
      }
      if (!crowded) return bestX;
      bestX = minX + random() * Math.max(1, maxX - minX);
    }
    return bestX;
  }

  function spawnHazard() {
    const item = freeItem();
    if (item === null) return;
    const lvl = state.level;
    const roll = random();
    item.active = true;
    item.vx = 0;
    item.angle = 0;
    item.spin = 0;
    item.warnTimer = 0;
    item.nearMissed = false;
    item.bobPhase = random() * Math.PI * 2;

    if (lvl >= FORK.minLevel && roll < FORK.chance) {
      item.kind = KIND_FORK;
      item.width = FORK.width;
      item.height = FORK.height;
      item.x = pickSafeHazardX(item.width);
      item.y = -item.height;
      item.speed = FORK.speed + FORK.speedPerLevel * (lvl - FORK.minLevel);
      item.warnTimer = FORK.warnTime;
    } else if (lvl >= STEAK_KNIFE.minLevel && roll < FORK.chance + STEAK_KNIFE.chance) {
      item.kind = KIND_STEAK;
      item.width = STEAK_KNIFE.width;
      item.height = STEAK_KNIFE.height;
      item.x = pickSafeHazardX(item.width);
      item.y = -item.height;
      item.speed = STEAK_KNIFE.speed + STEAK_KNIFE.speedPerLevel * (lvl - STEAK_KNIFE.minLevel);
      item.vx = (random() < 0.5 ? -1 : 1) * (45 + random() * (STEAK_KNIFE.vxMax - 45));
      item.spin = item.vx > 0 ? 7.5 : -7.5;
    } else if (lvl >= CLEAVER.minLevel && roll < FORK.chance + STEAK_KNIFE.chance + CLEAVER.chance) {
      item.kind = KIND_CLEAVER;
      item.width = CLEAVER.width;
      item.height = CLEAVER.height;
      item.x = pickSafeHazardX(item.width);
      item.y = -item.height;
      item.speed = CLEAVER.speed + CLEAVER.speedPerLevel * (lvl - CLEAVER.minLevel);
    } else if (lvl >= DART.minLevel && roll < FORK.chance + STEAK_KNIFE.chance + CLEAVER.chance + DART.chance) {
      // A dart the farmer hurls across the yard at chest height: jump it or sidestep the line.
      item.kind = KIND_DART;
      item.width = DART.width;
      item.height = DART.height;
      item.x = -item.width - 8;
      item.y = player.y + 8;
      item.speed = 0;
      item.vx = DART.speed + DART.speedPerLevel * (lvl - DART.minLevel);
    } else if (lvl >= PUMPKIN.minLevel && roll < FORK.chance + STEAK_KNIFE.chance + CLEAVER.chance + DART.chance + PUMPKIN.chance) {
      // A jack-o'-lantern rolls in from the right along the ground: jump clean over it.
      item.kind = KIND_PUMPKIN;
      item.width = PUMPKIN.radius * 2;
      item.height = PUMPKIN.radius * 2;
      item.x = FIELD.width + 20;
      item.y = FIELD.groundY - item.height;
      item.speed = 0;
      item.vx = -(PUMPKIN.speed + PUMPKIN.speedPerLevel * (lvl - PUMPKIN.minLevel));
      item.spin = item.vx / PUMPKIN.radius;
      item.angle = random() * Math.PI * 2;
    } else {
      item.kind = KIND_KNIFE;
      item.width = KNIFE.minWidth + random() * (KNIFE.maxWidth - KNIFE.minWidth);
      item.height = KNIFE.height;
      item.x = pickSafeHazardX(item.width);
      item.y = -item.height;
      item.speed = KNIFE.speed + KNIFE.speedPerLevel * (lvl - 1) + random() * KNIFE.speedJitter;
    }
  }

  /** One knife dropped at a fixed x, for the farmer's cut-off volley. */
  function spawnHazardAt(x) {
    const item = freeItem();
    if (item === null) return;
    const lvl = state.level;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.width = KNIFE.minWidth + random() * (KNIFE.maxWidth - KNIFE.minWidth);
    item.height = KNIFE.height;
    item.x = Math.min(FIELD.width - 48 - item.width, Math.max(48, x - item.width / 2));
    item.y = -item.height;
    item.speed = KNIFE.speed + KNIFE.speedPerLevel * (lvl - 1) + random() * KNIFE.speedJitter;
    item.vx = 0;
    item.angle = 0;
    item.spin = 0;
    item.warnTimer = 0;
    item.nearMissed = false;
    item.bobPhase = random() * Math.PI * 2;
  }

  function spawnPickup(kind, size, speed) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = kind;
    item.width = size;
    item.height = size;
    item.x = 76 + random() * (FIELD.width - 152 - size);
    item.y = -size;
    item.speed = speed;
    item.vx = 0;
    item.angle = 0;
    item.spin = 0;
    item.warnTimer = 0;
    item.nearMissed = false;
    item.bobPhase = random() * Math.PI * 2;
  }

  function knifeInterval() {
    return Math.max(KNIFE.minInterval, KNIFE.interval * KNIFE.intervalScale ** (state.level - 1));
  }

  function stepParticles(dt) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind === PARTICLE_RING) {
        p.size += p.vx * dt;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.kind === PARTICLE_FEATHER) {
        p.vx *= 0.97;
        p.vy += 125 * dt;
        p.vx += Math.sin(p.life * 10 + p.rot) * 14 * dt;
      } else if (p.kind === PARTICLE_SPARK) {
        p.vy += 320 * dt;
      } else if (p.kind === PARTICLE_DUST) {
        p.vx *= 0.94;
        p.size += 8 * dt;
      } else if (p.kind === PARTICLE_CONFETTI) {
        p.vx += Math.sin(p.life * 9 + p.rot) * 26 * dt;
        p.vx *= 0.985;
      }
    }
    for (let i = 0; i < texts.length; i += 1) {
      const t = texts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.96;
    }
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the title
   * screen's backdrop) things fall but nothing touches the player and nothing scores. `jump` is a
   * one-shot hop; `hideHeld` is true while the player holds the hide key (S / Down).
   */
  function step(dt, direction, harmless, jump, hideHeld) {
    let events = 0;
    const prevLevel = state.level;
    const prevZone = state.zone;
    state.elapsed += dt;
    state.distance = Math.floor(state.elapsed * DISTANCE_PER_SECOND);
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    state.zone = zoneForLevel(state.level);

    if (!harmless && state.level > prevLevel) {
      events |= EVENT_LEVEL;
      const zoneChanged = state.zone !== prevZone;
      if (zoneChanged) {
        resetHaystacks();
        state.bannerText = `LEVEL ${state.level} — ${state.zone.name.toUpperCase()}!`;
        state.bannerSub = state.zone.sub;
      } else {
        state.bannerText = `LEVEL ${state.level}!`;
        state.bannerSub = state.level === LEVEL.max ? 'MAX SPEED — SURVIVE!' : 'Knives are falling faster!';
      }
      state.bannerTimer = 2.0;
      state.shake = Math.max(state.shake, 3);
      spawnParticle(PARTICLE_RING, player.x + player.width / 2, player.y, 380, 0, 12, 0.45, PALETTE.goldCorn);
      burstSparks(player.x + player.width / 2, player.y - 10, 14, PALETTE.goldCorn);
    }

    if (!harmless && state.distance >= state.nextMilestone) {
      const idx = Math.round(state.nextMilestone / MILESTONE_METRES);
      const bonus = 50 * idx;
      state.score += bonus;
      state.nextMilestone += MILESTONE_METRES;
      events |= EVENT_MILESTONE;
      if (state.bannerTimer <= 0.4) {
        state.bannerText = `${idx * MILESTONE_METRES}m MILESTONE!`;
        state.bannerSub = `Escape Bonus +${bonus}`;
        state.bannerTimer = 1.9;
      }
      spawnText(player.x + player.width / 2, player.y - 54, `${idx * MILESTONE_METRES}m +${bonus}!`, PALETTE.goldCorn, 1.2, 1.15);
      burstSparks(player.x + player.width / 2, player.y - 20, 12, PALETTE.corn);
      burstConfetti();
    }

    // Jump: a one-shot hop that clears rolling pumpkins, darts, and low knives.
    if (jump && !state.hidden && player.hopY === 0 && player.hopVy === 0 && !harmless) {
      player.hopVy = -JUMP.velocity;
      player.squashX = 0.86;
      player.squashY = 1.16;
      events |= EVENT_JUMP;
    }

    // Haystack hide: hold S / Down beside a haystack to duck inside it for 2 seconds.
    // Hidden, the farmer cannot see the turkey and hazards pass through — but it cannot move.
    if (state.hideCooldown > 0) state.hideCooldown = Math.max(0, state.hideCooldown - dt);
    if (!state.hidden && hideHeld && !harmless && state.hideCooldown <= 0) {
      const pCx = player.x + player.width / 2;
      for (let i = 0; i < state.haystacks.length; i += 1) {
        const stack = state.haystacks[i];
        if (stack.uses > 0 && Math.abs(pCx - stack.x) <= HIDE.reach) {
          stack.uses -= 1;
          state.hidden = true;
          state.hideTimer = HIDE.duration;
          state.hidingStack = i;
          state.combo = 0;
          state.comboTimer = 0;
          spawnText(stack.x, FIELD.groundY - 130, 'HIDDEN!', PALETTE.hay, 1.1, 1.0);
          burstSparks(pCx, player.y + 10, 6, PALETTE.hay);
          events |= EVENT_HIDE;
          break;
        }
      }
    }
    if (state.hidden) {
      state.hideTimer -= dt;
      direction = 0;
      if (state.hideTimer <= 0) {
        state.hidden = false;
        state.hidingStack = -1;
        state.hideCooldown = HIDE.cooldown;
        player.invulnerable = Math.max(player.invulnerable, 0.6);
      }
    }

    // The farmer: stalks toward the turkey, and now and then cuts it off.
    const farmer = state.farmer;
    if (farmer.throwT > 0) farmer.throwT = Math.max(0, farmer.throwT - dt);
    if (!harmless && state.lives > 0) {
      const fCx = farmer.x + 32;
      const pCx = player.x + player.width / 2;
      const gap = pCx - fCx;
      if (farmer.mode === 'telegraph') {
        farmer.timer -= dt;
        if (farmer.timer <= 0) {
          farmer.mode = 'dash';
          farmer.timer = Math.abs(farmer.targetX - farmer.x) / FARMER.dashSpeed + 0.05;
        }
      } else if (farmer.mode === 'dash') {
        farmer.timer -= dt;
        const dirTo = farmer.targetX > farmer.x ? 1 : -1;
        farmer.x += dirTo * FARMER.dashSpeed * dt;
        if ((dirTo > 0 && farmer.x >= farmer.targetX) || (dirTo < 0 && farmer.x <= farmer.targetX) || farmer.timer <= 0) {
          farmer.x = farmer.targetX;
          farmer.mode = 'volley';
          farmer.throwT = 0.4;
          spawnHazardAt(farmer.targetX - 80);
          spawnHazardAt(farmer.targetX);
          spawnHazardAt(farmer.targetX + 80);
          farmer.mode = 'stalk';
          farmer.ambushTimer = Math.max(FARMER.ambushMin, FARMER.ambushBase - FARMER.ambushPerLevel * (state.level - 1)) + random() * FARMER.ambushJitter;
        }
      } else if (farmer.mode === 'feint') {
        farmer.timer -= dt;
        farmer.x -= player.facing * 420 * dt;
        if (farmer.timer <= 0) farmer.mode = 'stalk';
      } else {
        // Stalk: creep toward the turkey, never past the middle of the yard.
        const stalk = FARMER.stalkSpeed + FARMER.stalkPerLevel * (state.level - 1);
        if (Math.abs(gap) > 70) farmer.x += Math.sign(gap) * stalk * dt;
        farmer.x = Math.min(FARMER.maxX, Math.max(8, farmer.x));
        // Feint: once per life, when he closes in, he fakes the other way — the warning.
        if (!farmer.feintShown && state.level >= FARMER.ambushMinLevel && Math.abs(gap) < FARMER.feintRange && !state.hidden) {
          farmer.feintShown = true;
          farmer.mode = 'feint';
          farmer.timer = 0.55;
          spawnText(fCx, FIELD.groundY - 150, 'FEINT!', '#ff9f43', 1.2, 1.1);
          events |= EVENT_FEINT;
        }
        // Cut-off: dash ahead of the turkey's run and hurl a spread of knives.
        farmer.ambushTimer -= dt;
        if (farmer.ambushTimer <= 0 && state.level >= FARMER.ambushMinLevel && Math.abs(gap) < FARMER.cutOffRange && !state.hidden) {
          farmer.mode = 'telegraph';
          farmer.timer = FARMER.telegraph;
          farmer.targetX = Math.min(1120, Math.max(60, pCx + player.facing * 150));
          spawnText(fCx, FIELD.groundY - 150, '!', '#ff5d6c', 1.4, 0.7);
        }
      }
    }

    // Player movement, squash-and-stretch, hop, and dust puffs
    if (direction !== 0) {
      player.facing = direction;
      if (direction !== player.prevDir && player.prevDir !== 0 && !harmless) {
        player.squashX = 0.84;
        player.squashY = 1.18;
        events |= EVENT_FLAP;
        burstFeathers(player.x + player.width / 2, player.y + 8, 2, false);
      }
      player.stride += dt * 18;
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        state.dustTimer = 0.09;
        spawnParticle(
          PARTICLE_DUST,
          player.x + player.width / 2 - direction * 18,
          FIELD.groundY - 2,
          -direction * (30 + random() * 40),
          -15 - random() * 25,
          6 + random() * 4,
          0.35,
          'rgba(255,243,214,0.45)',
        );
      }
    } else {
      player.stride += dt * 5;
    }
    player.prevDir = direction;
    player.lean += (direction * 0.16 - player.lean) * Math.min(1, dt * 14);
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 12);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 12);

    if (player.hopY < 0 || player.hopVy !== 0) {
      player.hopY += player.hopVy * dt;
      player.hopVy += 680 * dt;
      if (player.hopY >= 0) {
        player.hopY = 0;
        player.hopVy = 0;
      }
    }

    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.proudTimer > 0) player.proudTimer = Math.max(0, player.proudTimer - dt);

    // Timers
    if (state.slowmoLeft > 0) state.slowmoLeft = Math.max(0, state.slowmoLeft - dt);
    if (state.combo > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.comboTimer = 0;
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.8);
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

    const hazardRateScale = state.slowmoLeft > 0 ? 0.65 : 1;
    state.knifeTimer -= dt * hazardRateScale;
    if (state.knifeTimer <= 0) {
      spawnHazard();
      state.knifeTimer += knifeInterval();
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnPickup(KIND_CORN, CORN.size, CORN.speed + CORN.speedPerLevel * (state.level - 1));
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }
    state.goldTimer -= dt;
    if (state.goldTimer <= 0) {
      spawnPickup(KIND_GOLD_CORN, GOLD_CORN.size, GOLD_CORN.speed + GOLD_CORN.speedPerLevel * (state.level - 1));
      state.goldTimer += GOLD_CORN.interval + random() * GOLD_CORN.intervalJitter;
    }
    state.shieldTimer -= dt;
    if (state.shieldTimer <= 0) {
      spawnPickup(KIND_SHIELD, SHIELD.size, SHIELD.speed + SHIELD.speedPerLevel * (state.level - 1));
      state.shieldTimer += SHIELD.interval + random() * SHIELD.intervalJitter;
    }
    state.slowmoTimer -= dt;
    if (state.slowmoTimer <= 0) {
      spawnPickup(KIND_SLOWMO, SLOWMO.size, SLOWMO.speed + SLOWMO.speedPerLevel * (state.level - 1));
      state.slowmoTimer += SLOWMO.interval + random() * SLOWMO.intervalJitter;
    }
    if (!harmless && state.lives < LIVES) {
      state.heartTimer -= dt;
      if (state.heartTimer <= 0) {
        spawnPickup(KIND_HEART, HEART.size, HEART.speed);
        state.heartTimer += HEART.interval + random() * HEART.intervalJitter;
      }
    }

    // Update falling items & check collisions
    let danger = false;
    const pCx = player.x + player.width / 2;
    const hazardTimeScale = state.slowmoLeft > 0 ? SLOWMO.knifeScale : 1;
    // The turkey's real body box: it rises with a jump, so a hop clears low hazards.
    const pRect = { x: player.x, y: player.y + player.hopY, width: player.width, height: player.height };

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      const hazard = isHazard(item.kind);
      const stepDt = hazard ? dt * hazardTimeScale : dt;

      if (item.warnTimer > 0) {
        item.warnTimer = Math.max(0, item.warnTimer - stepDt);
        item.y = -item.height * 0.4;
        continue;
      }

      item.y += item.speed * stepDt;
      if (item.vx !== 0 && item.kind !== KIND_PUMPKIN && item.kind !== KIND_DART) {
        item.x += item.vx * stepDt;
        if (item.x < 18) {
          item.x = 18;
          item.vx = Math.abs(item.vx);
        } else if (item.x + item.width > FIELD.width - 18) {
          item.x = FIELD.width - 18 - item.width;
          item.vx = -Math.abs(item.vx);
        }
      } else if (item.kind === KIND_PUMPKIN || item.kind === KIND_DART) {
        item.x += item.vx * stepDt;
      }
      if (item.spin !== 0) item.angle += item.spin * stepDt;

      // Rolling pumpkins and darts cross the field sideways, not down.
      if (item.kind === KIND_PUMPKIN && item.x + item.width < -40) {
        item.active = false;
        if (!harmless) {
          state.score += KNIFE.dodgePoints;
          burstSparks(24, FIELD.groundY - 2, 3, PALETTE.knifeEdge);
        }
        continue;
      }
      if (item.kind === KIND_DART && item.x > FIELD.width + 60) {
        item.active = false;
        if (!harmless) state.score += KNIFE.dodgePoints;
        continue;
      }

      if (hazard && item.y + item.height > player.y - 120) {
        const dx = Math.abs(item.x + item.width / 2 - pCx);
        if (dx < 95) danger = true;
      }

      if (item.y > FIELD.groundY) {
        item.active = false;
        if (hazard && !harmless) {
          state.score += KNIFE.dodgePoints;
          burstSparks(item.x + item.width / 2, FIELD.groundY - 2, 3, PALETTE.knifeEdge);
        }
        continue;
      }

      if (harmless || state.hidden) continue;

      // Only ground hazards (pumpkins, darts) meet the jumping turkey: a hop lifts the
      // turkey over them, while falling knives still threaten the ground plane — jumping
      // into a falling knife's path would be a cheap way to die.
      const hitRect = item.kind === KIND_PUMPKIN || item.kind === KIND_DART ? pRect : player;
      if (overlaps(item, hitRect)) {
        if (item.kind === KIND_CORN || item.kind === KIND_GOLD_CORN) {
          item.active = false;
          state.combo += 1;
          state.comboTimer = COMBO.window;
          if (state.combo > state.maxCombo) state.maxCombo = state.combo;
          const mult = comboMultiplier(state.combo);
          const isGold = item.kind === KIND_GOLD_CORN;
          const basePts = isGold ? GOLD_CORN.points : CORN.points;
          const pts = basePts * mult;
          state.score += pts;
          if (isGold) state.goldCount += 1;
          else state.cornCount += 1;
          player.squashX = 1.24;
          player.squashY = 0.78;
          player.hopVy = -140;
          player.proudTimer = 1.2;
          const cx = item.x + item.width / 2;
          const cy = item.y + item.height / 2;
          burstSparks(cx, cy, isGold ? 16 : 8, isGold ? PALETTE.goldCorn : PALETTE.corn);
          const label = mult > 1 ? `+${pts} (x${mult})` : `+${pts}`;
          spawnText(cx, cy - 12, label, isGold ? PALETTE.goldCorn : PALETTE.corn, isGold ? 1.25 : 1);
          if (isGold && mult > 1) {
            spawnText(cx, cy - 44, `GOLD COMBO x${mult}!`, PALETTE.goldCorn, 1.35, 1.1);
            burstSparks(cx, cy, 8, PALETTE.goldCorn);
          }
          if (isGold) {
            state.flash = 0.25;
            state.flashColor = PALETTE.goldCorn;
            events |= EVENT_GOLD;
          } else {
            events |= EVENT_CORN;
          }
        } else if (item.kind === KIND_SHIELD) {
          item.active = false;
          const cx = item.x + item.width / 2;
          const cy = item.y + item.height / 2;
          if (state.shield) {
            state.score += SHIELD.bonusPoints;
            spawnText(cx, cy - 14, `SHIELD +${SHIELD.bonusPoints}`, PALETTE.feather, 1.05);
          } else {
            state.shield = true;
            spawnText(cx, cy - 14, 'FEATHER SHIELD!', PALETTE.feather, 1.1);
          }
          spawnParticle(PARTICLE_RING, cx, cy, 240, 0, 10, 0.38, PALETTE.feather);
          burstFeathers(cx, cy, 6, true);
          player.proudTimer = 0.85;
          events |= EVENT_SHIELD;
        } else if (item.kind === KIND_SLOWMO) {
          item.active = false;
          const cx = item.x + item.width / 2;
          const cy = item.y + item.height / 2;
          state.slowmoLeft = SLOWMO.duration;
          state.score += SLOWMO.points;
          state.flash = 0.28;
          state.flashColor = PALETTE.slowmo;
          spawnParticle(PARTICLE_RING, cx, cy, 320, 0, 12, 0.45, PALETTE.slowmo);
          burstSparks(cx, cy, 14, PALETTE.slowmo);
          spawnText(cx, cy - 14, 'SLOW-MO!', PALETTE.slowmo, 1.18);
          player.proudTimer = 0.85;
          events |= EVENT_SLOWMO;
        } else if (item.kind === KIND_HEART) {
          item.active = false;
          const cx = item.x + item.width / 2;
          const cy = item.y + item.height / 2;
          if (state.lives < LIVES) {
            state.lives += 1;
            spawnText(cx, cy - 14, '+1 LIFE!', PALETTE.heart, 1.15);
          } else {
            state.score += HEART.bonusPoints;
            spawnText(cx, cy - 14, `+${HEART.bonusPoints}`, PALETTE.heart, 1.05);
          }
          burstSparks(cx, cy, 12, PALETTE.heart);
          player.proudTimer = 0.85;
          events |= EVENT_HEART;
        } else if (player.invulnerable === 0) {
          item.active = false;
          const cx = pCx;
          const cy = player.y + 8;
          if (state.shield) {
            state.shield = false;
            state.shieldsUsed += 1;
            player.invulnerable = PLAYER.invulnerable;
            player.squashX = 1.3;
            player.squashY = 0.72;
            state.shake = Math.max(state.shake, 7);
            state.flash = 0.35;
            state.flashColor = PALETTE.feather;
            burstFeathers(cx, cy, 14, true);
            burstSparks(cx, cy, 10, PALETTE.knifeEdge);
            spawnParticle(PARTICLE_RING, cx, cy, 320, 0, 14, 0.4, PALETTE.feather);
            spawnText(cx, cy - 26, 'BLOCKED!', PALETTE.feather, 1.15);
            events |= EVENT_BLOCKED;
          } else {
            state.lives -= 1;
            state.combo = 0;
            state.comboTimer = 0;
            state.farmer.feintShown = false;
            player.invulnerable = PLAYER.invulnerable;
            player.squashX = 1.38;
            player.squashY = 0.65;
            state.shake = Math.max(state.shake, 13);
            state.flash = 0.55;
            state.flashColor = '#ff3b28';
            burstFeathers(cx, cy, 18, false);
            spawnText(cx, cy - 26, 'OUCH!', '#ff7666', 1.2);
            events |= EVENT_HIT;
            if (state.lives === 0) {
              events |= EVENT_OVER;
              break;
            }
          }
        }
        continue;
      }

      // Near-miss bonus: hazard passed tightly beside turkey without hitting
      if (
        hazard &&
        !item.nearMissed &&
        player.invulnerable === 0 &&
        item.y + item.height > player.y + 6 &&
        item.y < player.y + player.height
      ) {
        const horizGap = Math.max(player.x - (item.x + item.width), item.x - (player.x + player.width));
        if (horizGap >= 0 && horizGap <= KNIFE.nearMissMargin) {
          item.nearMissed = true;
          state.nearMisses += 1;
          const bonus = KNIFE.nearMissPoints * comboMultiplier(state.combo);
          state.score += bonus;
          // Near-miss feel: a hard little shake and 0.3s of slow motion.
          state.shake = Math.max(state.shake, 4);
          state.hitstop = 0.3;
          const nx = item.x + item.width / 2;
          const ny = player.y - 48;
          burstSparks(nx, ny + 26, 6, '#fff3c4');
          spawnText(nx, ny, `CLOSE! +${bonus}`, '#ffe082', 0.96, 0.85);
          events |= EVENT_NEARMISS;
        }
      }
    }

    player.nearDanger = danger;
    stepParticles(dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
