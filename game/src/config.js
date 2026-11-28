// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 72,
  height: 24,
  speed: 560,
  invulnerable: 1.5,
};

export const LIVES = 3;

export const KNIFE = {
  minWidth: 40,
  maxWidth: 110,
  height: 36,
  speed: 240,
  speedPerLevel: 30,
  speedJitter: 90,
  interval: 0.55,
  intervalScale: 0.88,
  minInterval: 0.14,
  dodgePoints: 1,
};

export const CORN = {
  size: 24,
  speed: 190,
  speedPerLevel: 14,
  interval: 1.4,
  intervalJitter: 0.8,
  points: 10,
};

/** Rare, big and golden: worth five ordinary cobs. Falls a little slower so it can be chased. */
export const GOLD_CORN = {
  size: 40,
  speed: 170,
  speedPerLevel: 10,
  interval: 6,
  intervalJitter: 3,
  points: 50,
};

/** A feather shield: catching one blocks the next knife instead of losing a life. */
export const SHIELD = {
  size: 30,
  speed: 170,
  speedPerLevel: 10,
  interval: 9,
  intervalJitter: 4,
};

/** Seconds of play per level, and the last level: speeds and spawn rates stop growing there. */
export const LEVEL = { seconds: 12, max: 12 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 64;

/** Metres the turkey runs per second of play, for the HUD distance. */
export const DISTANCE_PER_SECOND = 18;

export const PALETTE = {
  backdrop: '#2b1a12',
  skyTop: '#ff9a5a',
  skyMid: '#ffc46b',
  skyLow: '#ffe3a3',
  sun: '#fff3c4',
  cloud: '#fff7e0',
  hillFar: '#c98a4b',
  hillNear: '#a86a35',
  barn: '#b3402e',
  barnRoof: '#7e2a1e',
  barnTrim: '#fff3d6',
  fence: '#8a5a2b',
  hay: '#e8b64c',
  tree: '#5d8a3c',
  treeDark: '#3f6b2a',
  ground: '#7fb069',
  groundDark: '#5d8a3c',
  dirt: '#b07a45',
  player: '#8a5230',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c94f2e', '#f2c94c'],
  head: '#e8eef7',
  wattle: '#e5534b',
  beak: '#f2a33c',
  knife: '#dfe6ee',
  knifeEdge: '#ffffff',
  handle: '#5b3a1e',
  corn: '#f2c94c',
  cornHusk: '#6fae4e',
  goldCorn: '#ffd700',
  goldCornDark: '#c99600',
  feather: '#fff8e7',
  featherQuill: '#d9a521',
  farmerShirt: '#c94f2e',
  farmerHat: '#e8c46b',
  farmerSkin: '#f2c49b',
  farmerPants: '#3a5a8a',
  oven: '#8a4a2b',
  ovenFire: '#ff7a2a',
  ovenGlow: '#ffb347',
  panel: '#2b1a12',
  panelEdge: '#e8a33c',
  text: '#fff8e7',
  muted: '#ffd9a0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
