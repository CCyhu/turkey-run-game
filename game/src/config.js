// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 656 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 72,
  height: 28,
  speed: 590,
  accel: 4600,
  invulnerable: 1.5,
};

export const LIVES = 3;

export const KNIFE = {
  minWidth: 42,
  maxWidth: 96,
  height: 38,
  speed: 245,
  speedPerLevel: 28,
  speedJitter: 80,
  interval: 0.56,
  intervalScale: 0.89,
  minInterval: 0.16,
  dodgePoints: 1,
  nearMissMargin: 24,
  nearMissPoints: 15,
};

export const CLEAVER = {
  width: 82,
  height: 52,
  speed: 195,
  speedPerLevel: 20,
  minLevel: 2,
  chance: 0.16,
};

export const STEAK_KNIFE = {
  width: 34,
  height: 44,
  speed: 270,
  speedPerLevel: 24,
  vxMax: 115,
  minLevel: 2,
  chance: 0.18,
};

export const FORK = {
  width: 24,
  height: 46,
  speed: 450,
  speedPerLevel: 26,
  warnTime: 0.42,
  minLevel: 3,
  chance: 0.14,
};

export const CORN = {
  size: 26,
  speed: 195,
  speedPerLevel: 14,
  interval: 1.25,
  intervalJitter: 0.75,
  points: 10,
};

/** Rare, big and golden: worth five ordinary cobs. Falls a little slower so it can be chased. */
export const GOLD_CORN = {
  size: 40,
  speed: 175,
  speedPerLevel: 10,
  interval: 6.5,
  intervalJitter: 3.5,
  points: 50,
};

/** A feather shield: catching one blocks the next knife instead of losing a life. */
export const SHIELD = {
  size: 32,
  speed: 175,
  speedPerLevel: 10,
  interval: 10,
  intervalJitter: 4,
  bonusPoints: 25,
};

/** Chrono-corn: slows falling knives for a few seconds so the turkey can breathe and score. */
export const SLOWMO = {
  size: 34,
  speed: 175,
  speedPerLevel: 10,
  interval: 13,
  intervalJitter: 5,
  duration: 5.5,
  knifeScale: 0.45,
  points: 20,
};

/** Rare heart berry: spawns occasionally when injured to restore 1 life. */
export const HEART = {
  size: 28,
  speed: 185,
  interval: 16,
  intervalJitter: 6,
  bonusPoints: 30,
};

export const JUMP = {
  /** Upward speed when the turkey jumps (W / Up / Space): clears a rolling pumpkin or a dart. */
  velocity: 400,
};

export const PUMPKIN = {
  radius: 30,
  speed: 285,
  speedPerLevel: 22,
  minLevel: 2,
  chance: 0.13,
};

export const DART = {
  width: 46,
  height: 12,
  speed: 430,
  speedPerLevel: 22,
  minLevel: 3,
  chance: 0.1,
};

/** Haystack hide: press S / Down while standing by a haystack to duck inside it. */
export const HIDE = {
  duration: 2,
  cooldown: 1,
  stackWidth: 130,
  /** How close the turkey's centre must be to a haystack's centre to duck in. */
  reach: 95,
};

/** The farmer's stalking AI: he creeps closer, and sometimes cuts the turkey off. */
export const FARMER = {
  startX: 34,
  stalkSpeed: 14,
  stalkPerLevel: 3,
  maxX: 430,
  ambushMinLevel: 2,
  ambushBase: 7,
  ambushPerLevel: 0.4,
  ambushMin: 3.5,
  ambushJitter: 2,
  telegraph: 0.45,
  dashSpeed: 950,
  feintRange: 240,
  cutOffRange: 460,
};

/** The three places the escape runs through: the yard, the barn, then the kitchen. */
export const ZONES = [
  {
    key: 'farm',
    name: 'Farmyard',
    sub: 'The open yard — dodge the knives!',
    minLevel: 1,
    ground: '#79ab62',
    groundDark: '#558237',
    dirt: '#a8723e',
  },
  {
    key: 'barn',
    name: 'The Barn',
    sub: 'Inside the barn — tighter, faster!',
    minLevel: 5,
    ground: '#a9805a',
    groundDark: '#7d5a38',
    dirt: '#6e4a2c',
    wallTop: '#7a4a28',
    wallLow: '#54341a',
    beam: '#3e2410',
    door: '#a8341f',
  },
  {
    key: 'kitchen',
    name: 'The Kitchen',
    sub: 'The kitchen — the oven is right there!',
    minLevel: 9,
    ground: '#d8c9a3',
    groundDark: '#b39b6d',
    dirt: '#8a6f4d',
    wallTop: '#efe3c2',
    wallLow: '#d9c69a',
    tile: '#9db98a',
    tileAlt: '#efe3c2',
  },
];

export function zoneForLevel(level) {
  let zone = ZONES[0];
  for (let i = 0; i < ZONES.length; i += 1) {
    if (level >= ZONES[i].minLevel) zone = ZONES[i];
  }
  return zone;
}

export const COMBO = {
  window: 3.4,
  maxMultiplier: 5,
};

/** Seconds of play per level, and the last level: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

/** How many falling things, particles, and floating labels can exist at once; pooled at boot. */
export const POOL_SIZE = 72;
export const PARTICLE_POOL_SIZE = 140;
export const TEXT_POOL_SIZE = 24;

/** Metres the turkey runs per second of play, for the HUD distance and milestone bonuses. */
export const DISTANCE_PER_SECOND = 18;
export const MILESTONE_METRES = 250;

export const PALETTE = {
  backdrop: '#23140e',
  skyPhases: [
    // Level 1-2: warm golden afternoon
    { top: '#f48952', mid: '#ffbf69', low: '#ffe5a3', sun: '#fff5cc', glow: 'rgba(255,236,170,0.38)', hillFar: '#c88446', hillNear: '#9f612e', dusk: 0 },
    // Level 3-5: fiery amber sunset
    { top: '#d9534f', mid: '#f38c52', low: '#ffd082', sun: '#ffe49e', glow: 'rgba(255,190,110,0.42)', hillFar: '#a65c3e', hillNear: '#7d4128', dusk: 0.35 },
    // Level 6-8: magenta dusk
    { top: '#6d3b6e', mid: '#c45463', low: '#f59f67', sun: '#ffb870', glow: 'rgba(255,150,90,0.35)', hillFar: '#6d3e49', hillNear: '#4d2b31', dusk: 0.7 },
    // Level 9+: twilight farm
    { top: '#25264c', mid: '#633863', low: '#c1655e', sun: '#ff9658', glow: 'rgba(255,120,70,0.28)', hillFar: '#3d2a42', hillNear: '#2a1c2b', dusk: 1 },
  ],
  cloud: '#fff7e0',
  barn: '#b3402e',
  barnRoof: '#762519',
  barnTrim: '#fff3d6',
  barnWindowLit: '#ffd56b',
  fence: '#825126',
  hay: '#e8b64c',
  hayShade: '#c68d2c',
  tree: '#5b873b',
  treeAutumn: '#d86d2e',
  treeDark: '#3c6327',
  ground: '#79ab62',
  groundDark: '#558237',
  dirt: '#a8723e',
  player: '#8a5230',
  playerLight: '#a86a3d',
  tail: ['#9e4624', '#d2691e', '#e8a33c', '#c94f2e', '#f2c94c'],
  head: '#edf2fa',
  wattle: '#e5534b',
  beak: '#f2a33c',
  knife: '#dfe6ee',
  knifeDark: '#9aa8b8',
  knifeEdge: '#ffffff',
  handle: '#523218',
  corn: '#f2c94c',
  cornDark: '#d49d1a',
  cornHusk: '#6fae4e',
  goldCorn: '#ffd700',
  goldCornDark: '#c99600',
  feather: '#fff8e7',
  featherQuill: '#d9a521',
  slowmo: '#63e2ff',
  slowmoDark: '#1b98c4',
  heart: '#ff5d6c',
  farmerShirt: '#c94f2e',
  farmerHat: '#e8c46b',
  farmerSkin: '#f2c49b',
  farmerPants: '#385888',
  oven: '#864427',
  ovenBrick: '#68311a',
  ovenFire: '#ff7a2a',
  ovenGlow: '#ffbe55',
  panel: '#281710',
  panelEdge: '#e8a33c',
  text: '#fff8e7',
  muted: '#ffd9a0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score and mute preference are kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
export const MUTE_KEY = 'turkey-run.muted';
