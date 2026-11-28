// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, with screen shake, day-to-dusk sky progression,
// parallax clouds/birds, animated farm scenery, squash-and-stretch turkey, particles, and HUD.
import { COMBO, FIELD, FONT, LIVES, PALETTE, SLOWMO } from './config.js';
import {
  comboMultiplier,
  KIND_CLEAVER,
  KIND_CORN,
  KIND_FORK,
  KIND_GOLD_CORN,
  KIND_HEART,
  KIND_SHIELD,
  KIND_SLOWMO,
  KIND_STEAK,
  PARTICLE_DUST,
  PARTICLE_FEATHER,
  PARTICLE_RING,
  PARTICLE_SPARK,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LIFE_SIZE = 20;
const LIFE_GAP = 7;

const BTN_MUTE = { x: 1178, y: 12, w: 36, h: 34 };
const BTN_PAUSE = { x: 1222, y: 12, w: 36, h: 34 };

const STARS = [
  [90, 48], [170, 95], [260, 42], [360, 78], [470, 36], [560, 108],
  [680, 52], [790, 86], [890, 40], [990, 96], [1120, 46], [1210, 82],
  [140, 145], [410, 138], [620, 152], [840, 140], [1060, 132],
];

function parseHex(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PHASE_RGB = PALETTE.skyPhases.map((p) => ({
  top: parseHex(p.top),
  mid: parseHex(p.mid),
  low: parseHex(p.low),
  sun: parseHex(p.sun),
  hillFar: parseHex(p.hillFar),
  hillNear: parseHex(p.hillNear),
  dusk: p.dusk,
}));

function lerpColor(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function setFont(size, bold = false) {
    const key = bold ? `b${size}` : `n${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', bold = false, shadow = false) {
    setFont(size, bold);
    context.textAlign = align;
    if (shadow) {
      context.fillStyle = 'rgba(20,10,6,0.7)';
      context.fillText(value, x + 2, y + 2);
    }
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function roundRect(x, y, w, h, r, fill, stroke, lineWidth = 2) {
    context.beginPath();
    context.roundRect(x, y, w, h, r);
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = lineWidth;
      context.stroke();
    }
  }

  function drawCloud(x, y, scale, alpha) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = `rgba(255,244,218,${alpha})`;
    context.beginPath();
    context.arc(0, 0, 26, 0, Math.PI * 2);
    context.arc(28, -8, 32, 0, Math.PI * 2);
    context.arc(62, -2, 24, 0, Math.PI * 2);
    context.arc(-24, 6, 19, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBird(x, y, flap) {
    context.strokeStyle = 'rgba(55,28,24,0.65)';
    context.lineWidth = 2.2;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x - 10, y + flap);
    context.quadraticCurveTo(x - 4, y - 5, x, y);
    context.quadraticCurveTo(x + 4, y - 5, x + 10, y + flap);
    context.stroke();
  }

  function drawScenery(state) {
    // Day-to-dusk sky phase interpolated by elapsed time / level
    const phasePos = Math.min(PHASE_RGB.length - 1, Math.max(0, state.elapsed / 30));
    const idx = Math.min(PHASE_RGB.length - 2, Math.floor(phasePos));
    const frac = phasePos - idx;
    const a = PHASE_RGB[idx];
    const b = PHASE_RGB[idx + 1];
    const dusk = a.dusk + (b.dusk - a.dusk) * frac;

    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, lerpColor(a.top, b.top, frac));
    sky.addColorStop(0.55, lerpColor(a.mid, b.mid, frac));
    sky.addColorStop(1, lerpColor(a.low, b.low, frac));
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Stars appear as dusk deepens
    if (dusk > 0.25) {
      const starAlpha = Math.min(0.9, (dusk - 0.25) * 1.25);
      for (let i = 0; i < STARS.length; i += 1) {
        const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 3.2 + i * 1.7);
        circle(STARS[i][0], STARS[i][1], i % 3 === 0 ? 2.2 : 1.5, `rgba(255,248,225,${starAlpha * twinkle})`);
      }
    }

    // Setting sun
    const sunX = 1040;
    const sunY = 110 + dusk * 165;
    const sunCol = lerpColor(a.sun, b.sun, frac);
    circle(sunX, sunY, 76, `rgba(255,205,120,${0.28 - dusk * 0.08})`);
    circle(sunX, sunY, 50, sunCol);

    // Parallax drifting clouds
    const cloudAlpha = 0.85 - dusk * 0.35;
    drawCloud(((220 + state.elapsed * 10) % 1460) - 90, 94, 1.0, cloudAlpha);
    drawCloud(((640 + state.elapsed * 14) % 1460) - 90, 138, 0.82, cloudAlpha * 0.9);
    drawCloud(((1020 + state.elapsed * 8) % 1460) - 90, 76, 1.15, cloudAlpha * 0.85);

    // Distant flying birds
    for (let i = 0; i < 4; i += 1) {
      const bx = ((180 + i * 150 + state.elapsed * (24 + i * 3)) % 1400) - 60;
      const by = 165 + Math.sin(state.elapsed * 1.6 + i) * 14 + (i % 2) * 26;
      const flap = Math.sin(state.elapsed * 8 + i * 1.9) * 4;
      drawBird(bx, by, flap);
    }

    // Far hills
    context.fillStyle = lerpColor(a.hillFar, b.hillFar, frac);
    context.beginPath();
    context.moveTo(0, 520);
    context.quadraticCurveTo(310, 420, 620, 505);
    context.quadraticCurveTo(960, 585, 1280, 475);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();

    // Distant rotating windmill on the left-center hill
    const wmX = 430;
    const wmY = 472;
    context.fillStyle = lerpColor(a.hillNear, b.hillNear, frac);
    context.beginPath();
    context.moveTo(wmX - 16, wmY + 60);
    context.lineTo(wmX - 6, wmY - 40);
    context.lineTo(wmX + 6, wmY - 40);
    context.lineTo(wmX + 16, wmY + 60);
    context.closePath();
    context.fill();
    context.save();
    context.translate(wmX, wmY - 36);
    context.rotate(state.elapsed * 1.15);
    context.strokeStyle = 'rgba(255,243,214,0.6)';
    context.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      context.rotate(Math.PI / 2);
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -34);
      context.stroke();
      rect(-4, -32, 8, 22, 'rgba(255,243,214,0.35)');
    }
    context.restore();

    // Near hills
    context.fillStyle = lerpColor(a.hillNear, b.hillNear, frac);
    context.beginPath();
    context.moveTo(0, 565);
    context.quadraticCurveTo(260, 510, 540, 560);
    context.quadraticCurveTo(880, 610, 1280, 535);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();

    // Silo + Red Barn
    rect(828, 434, 42, 114, '#9a9e9f');
    context.fillStyle = '#c2c7c9';
    context.beginPath();
    context.arc(849, 434, 21, Math.PI, 0);
    context.fill();
    rect(874, 434, 152, 114, PALETTE.barn);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(862, 434);
    context.lineTo(950, 368);
    context.lineTo(1038, 434);
    context.closePath();
    context.fill();
    // Barn trim & doors
    rect(928, 480, 44, 68, PALETTE.barnTrim);
    context.strokeStyle = PALETTE.barn;
    context.lineWidth = 3;
    context.strokeRect(930, 482, 40, 66);
    context.beginPath();
    context.moveTo(930, 482);
    context.lineTo(970, 548);
    context.moveTo(970, 482);
    context.lineTo(930, 548);
    context.stroke();
    // Barn loft window glows warmly as dusk falls
    rect(938, 444, 24, 22, dusk > 0.2 ? PALETTE.barnWindowLit : '#523025');
    if (dusk > 0.25) {
      circle(950, 455, 28, `rgba(255,213,107,${(dusk - 0.25) * 0.3})`);
    }

    // Autumn & evergreen farm trees
    rect(182, 514, 12, 48, '#5f3d1c');
    circle(172, 496, 32, PALETTE.tree);
    circle(204, 502, 26, PALETTE.treeDark);
    circle(188, 474, 26, PALETTE.treeAutumn);
    rect(612, 516, 10, 44, '#5f3d1c');
    circle(616, 498, 28, PALETTE.treeAutumn);
    circle(598, 512, 20, PALETTE.tree);

    // Wooden fence
    for (let x = 10; x < FIELD.width; x += 88) rect(x, 594, 8, 62, PALETTE.fence);
    rect(0, 606, FIELD.width, 7, PALETTE.fence);
    rect(0, 632, FIELD.width, 7, PALETTE.fence);

    // Hay bales
    circle(385, 628, 24, PALETTE.hay);
    circle(385, 628, 13, PALETTE.hayShade);
    circle(422, 634, 18, PALETTE.hay);
    circle(1002, 632, 21, PALETTE.hay);
    circle(1002, 632, 11, PALETTE.hayShade);

    // Ground & scrolling grass/dirt tufts so the run feels alive
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, PALETTE.ground);
    rect(0, FIELD.groundY, FIELD.width, 8, PALETTE.groundDark);
    const scroll = (state.elapsed * 160) % 120;
    for (let x = -scroll; x < FIELD.width + 120; x += 120) {
      context.fillStyle = PALETTE.dirt;
      context.beginPath();
      context.ellipse(x + 40, FIELD.groundY + 34, 24, 5.5, 0, 0, Math.PI * 2);
      context.fill();
      // Grass blades
      context.strokeStyle = PALETTE.groundDark;
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(x + 14, FIELD.groundY + 2);
      context.lineTo(x + 10, FIELD.groundY - 7);
      context.moveTo(x + 19, FIELD.groundY + 2);
      context.lineTo(x + 22, FIELD.groundY - 6);
      context.stroke();
    }
  }

  function drawFarmer(state) {
    const stride = Math.sin(state.elapsed * 12);
    const bob = Math.abs(stride) * -5;
    const x = 22 + (LIVES - state.lives) * 26;
    const y = FIELD.groundY - 8 + bob;

    // Running legs
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 18, y - 8);
    context.lineTo(x + 14 + stride * 12, FIELD.groundY + 2);
    context.moveTo(x + 32, y - 8);
    context.lineTo(x + 36 - stride * 12, FIELD.groundY + 2);
    context.stroke();

    // Torso, apron, head, straw hat
    rect(x + 8, y - 62, 34, 44, PALETTE.farmerShirt);
    rect(x + 13, y - 40, 24, 34, '#fff3d6');
    circle(x + 25, y - 74, 14, PALETTE.farmerSkin);
    rect(x + 2, y - 92, 46, 8, PALETTE.farmerHat);
    rect(x + 12, y - 108, 26, 18, PALETTE.farmerHat);
    // Angry eye & brow
    circle(x + 31, y - 75, 2.5, '#222');
    context.strokeStyle = '#522';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(x + 25, y - 82);
    context.lineTo(x + 35, y - 78);
    context.stroke();

    // Waving knife arm
    const wave = Math.sin(state.elapsed * 10) * 6;
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 40, y - 54);
    context.lineTo(x + 62, y - 74 + wave);
    context.stroke();
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(x + 58, y - 80 + wave);
    context.lineTo(x + 82, y - 94 + wave);
    context.lineTo(x + 66, y - 70 + wave);
    context.closePath();
    context.fill();

    text('FARMER!', x + 26, y - 118, 15, '#fff8e7', 'center', true, true);
  }

  function drawOven(state) {
    const x = 1170;
    const y = FIELD.groundY;
    const flick = Math.sin(state.elapsed * 11) * 4 + Math.cos(state.elapsed * 17) * 2;
    const heatBoost = state.lives === 1 ? 1.25 : 1;

    // Warm light pool on ground
    context.fillStyle = `rgba(255,140,45,${0.18 * heatBoost})`;
    context.beginPath();
    context.ellipse(x - 16, y + 6, 86, 18, 0, 0, Math.PI * 2);
    context.fill();

    // Chimney & curling smoke
    rect(x + 18, y - 134, 24, 38, PALETTE.ovenBrick);
    for (let i = 0; i < 3; i += 1) {
      const t = ((state.elapsed * 0.55 + i * 0.33) % 1);
      const sx = x + 28 - t * 34 + Math.sin(state.elapsed * 2.5 + i) * 6;
      const sy = y - 142 - t * 65;
      circle(sx, sy, 8 + t * 11, `rgba(255,244,225,${0.65 * (1 - t)})`);
    }

    // Main brick body
    roundRect(x - 62, y - 98, 124, 98, 10, PALETTE.oven, null);
    rect(x - 66, y - 106, 132, 12, PALETTE.ovenBrick);
    // Subtle brick texture
    rect(x - 52, y - 86, 28, 8, PALETTE.ovenBrick);
    rect(x + 22, y - 72, 28, 8, PALETTE.ovenBrick);

    // Oven mouth & flickering fire
    context.fillStyle = '#2a120a';
    context.beginPath();
    context.arc(x, y - 12, 34, Math.PI, 0);
    context.lineTo(x + 34, y);
    context.lineTo(x - 34, y);
    context.closePath();
    context.fill();

    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.arc(x, y - 24, (27 + flick) * heatBoost, Math.PI, 0);
    context.lineTo(x + 27, y);
    context.lineTo(x - 27, y);
    context.closePath();
    context.fill();

    context.fillStyle = PALETTE.ovenFire;
    context.beginPath();
    context.arc(x, y - 16, (18 + flick * 0.7) * heatBoost, Math.PI, 0);
    context.lineTo(x + 18, y);
    context.lineTo(x - 18, y);
    context.closePath();
    context.fill();

    // Floating oven embers
    for (let i = 0; i < 4; i += 1) {
      const et = ((state.elapsed * 0.9 + i * 0.25) % 1);
      const ex = x - 14 + Math.sin(state.elapsed * 4 + i * 2) * 14;
      const ey = y - 28 - et * 70;
      circle(ex, ey, 2.5 * (1 - et * 0.6), `rgba(255,215,90,${1 - et})`);
    }

    text('OVEN', x, y - 114, 15, '#fff8e7', 'center', true, true);
  }

  function drawHazardShadow(item) {
    if (item.warnTimer > 0) return;
    const progress = Math.max(0, Math.min(1, (item.y + item.height) / FIELD.groundY));
    const cx = item.x + item.width / 2;
    const rx = Math.max(8, item.width * (0.28 + 0.3 * progress));
    context.fillStyle = `rgba(30,15,8,${0.1 + 0.26 * progress})`;
    context.beginPath();
    context.ellipse(cx, FIELD.groundY + 5, rx, 4.5, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawKnife(item, slowmo) {
    const cx = item.x + item.width / 2;
    const handle = item.height * 0.34;
    if (slowmo) {
      context.fillStyle = 'rgba(99,226,255,0.22)';
      context.beginPath();
      context.ellipse(cx, item.y + item.height / 2, item.width * 0.65, item.height * 0.7, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Handle + rivets
    rect(item.x + item.width * 0.39, item.y, item.width * 0.22, handle, PALETTE.handle);
    circle(cx, item.y + handle * 0.35, 2, '#d8b572');
    circle(cx, item.y + handle * 0.7, 2, '#d8b572');
    // Blade
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(cx, item.y + item.height);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeDark;
    context.beginPath();
    context.moveTo(cx, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(cx, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.knifeEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x + item.width * 0.22, item.y + handle + 4);
    context.lineTo(cx, item.y + item.height - 4);
    context.stroke();
  }

  function drawCleaver(item, slowmo) {
    const cx = item.x + item.width / 2;
    if (slowmo) {
      context.fillStyle = 'rgba(99,226,255,0.22)';
      context.beginPath();
      context.ellipse(cx, item.y + item.height / 2, item.width * 0.62, item.height * 0.65, 0, 0, Math.PI * 2);
      context.fill();
    }
    rect(cx - 8, item.y, 16, 16, PALETTE.handle);
    roundRect(item.x, item.y + 14, item.width, item.height - 14, 5, PALETTE.knife, PALETTE.knifeDark, 2);
    rect(item.x + 3, item.y + item.height - 7, item.width - 6, 5, PALETTE.knifeEdge);
    circle(item.x + item.width - 13, item.y + 24, 4, '#42291a');
  }

  function drawSteakKnife(item, slowmo) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.angle);
    if (slowmo) {
      circle(0, 0, item.height * 0.58, 'rgba(99,226,255,0.22)');
    }
    rect(-5, -item.height / 2, 10, 14, PALETTE.handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-10, -item.height / 2 + 14);
    context.lineTo(10, -item.height / 2 + 14);
    context.lineTo(0, item.height / 2);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.knifeEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-4, -item.height / 2 + 16);
    context.lineTo(0, item.height / 2 - 3);
    context.stroke();
    context.restore();
  }

  function drawFork(item, slowmo, elapsed) {
    const cx = item.x + item.width / 2;
    if (item.warnTimer > 0) {
      const pulse = 0.65 + 0.35 * Math.sin(elapsed * 28);
      context.save();
      context.setLineDash([7, 7]);
      context.strokeStyle = `rgba(255,95,70,${0.45 * pulse})`;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx, 66);
      context.lineTo(cx, FIELD.groundY);
      context.stroke();
      context.restore();
      circle(cx, 82, 15, `rgba(229,83,75,${0.9 * pulse})`);
      text('!', cx, 89, 20, '#fff8e7', 'center', true);
      return;
    }
    if (slowmo) {
      circle(cx, item.y + item.height / 2, 24, 'rgba(99,226,255,0.22)');
    }
    rect(cx - 4, item.y, 8, 16, PALETTE.handle);
    rect(cx - 9, item.y + 15, 18, 6, PALETTE.knifeDark);
    for (let t = -1; t <= 1; t += 1) {
      rect(cx + t * 7 - 1.5, item.y + 20, 3, item.height - 20, PALETTE.knifeEdge);
    }
  }

  function drawCorn(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 5 + item.bobPhase) * 2.5;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 9, cy + 10);
    context.lineTo(cx - 16, cy + 21);
    context.lineTo(cx - 3, cy + 15);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + 9, cy + 10);
    context.lineTo(cx + 16, cy + 21);
    context.lineTo(cx + 3, cy + 15);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 11, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.cornDark;
    for (let r = -1; r <= 1; r += 1) {
      context.beginPath();
      context.ellipse(cx, cy + r * 7, 8, 2.2, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGoldCorn(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 5 + item.bobPhase) * 2.5;
    const pulse = 1 + 0.08 * Math.sin(elapsed * 8);
    circle(cx, cy, 34 * pulse, 'rgba(255,215,0,0.34)');
    context.fillStyle = PALETTE.goldCornDark;
    context.beginPath();
    context.ellipse(cx, cy, 17, 23, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.goldCorn;
    context.beginPath();
    context.ellipse(cx, cy, 14, 20, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff5c8';
    for (let r = -1; r <= 1; r += 1) {
      context.beginPath();
      context.ellipse(cx, cy + r * 10, 10, 2.8, 0, 0, Math.PI * 2);
      context.fill();
    }
    text('+50', cx, cy - 28, 18, PALETTE.goldCorn, 'center', true, true);
  }

  function drawShield(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 4.5 + item.bobPhase) * 2.5;
    circle(cx, cy, 26, 'rgba(255,248,231,0.22)');
    context.strokeStyle = 'rgba(255,248,231,0.9)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 23, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.feather;
    context.beginPath();
    context.ellipse(cx, cy, 8.5, 17, -0.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.featherQuill;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx + 8, cy + 13);
    context.lineTo(cx - 8, cy - 13);
    context.stroke();
  }

  function drawSlowmo(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 4.5 + item.bobPhase) * 2.5;
    circle(cx, cy, 27, 'rgba(99,226,255,0.28)');
    context.strokeStyle = PALETTE.slowmo;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 23, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.slowmoDark;
    context.beginPath();
    context.ellipse(cx, cy, 12, 17, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.slowmo;
    context.beginPath();
    context.ellipse(cx, cy, 9, 14, 0, 0, Math.PI * 2);
    context.fill();
    // Clock hands inside
    context.strokeStyle = '#fff';
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx, cy - 8);
    context.moveTo(cx, cy);
    context.lineTo(cx + 6, cy + 3);
    context.stroke();
    text('SLOW', cx, cy - 29, 14, PALETTE.slowmo, 'center', true, true);
  }

  function drawHeart(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 5 + item.bobPhase) * 2.5;
    circle(cx, cy, 22, 'rgba(255,93,108,0.25)');
    context.fillStyle = PALETTE.heart;
    context.beginPath();
    context.moveTo(cx, cy + 12);
    context.bezierCurveTo(cx - 18, cy - 2, cx - 10, cy - 16, cx, cy - 6);
    context.bezierCurveTo(cx + 10, cy - 16, cx + 18, cy - 2, cx, cy + 12);
    context.fill();
    text('+1♥', cx, cy - 22, 15, '#fff', 'center', true, true);
  }

  function drawTurkey(player, state) {
    const cx = player.x + player.width / 2;
    const ground = FIELD.groundY;
    const baseY = ground + player.hopY;
    const dir = player.facing || 1;
    const stride = Math.sin(player.stride);
    const wingFlap = Math.sin(state.elapsed * (player.nearDanger ? 26 : 12)) * 5;

    // Ground shadow beneath turkey
    const shadowScale = Math.max(0.65, 1 + player.hopY / 80);
    context.fillStyle = 'rgba(30,15,8,0.28)';
    context.beginPath();
    context.ellipse(cx, ground + 6, 30 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.translate(cx, baseY);
    context.rotate(player.lean);
    context.scale(player.squashX * dir, player.squashY);

    // Legs (animated stride)
    context.strokeStyle = '#f2a33c';
    context.lineWidth = 4.2;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-8, -6);
    context.lineTo(-10 + stride * 10, 6);
    context.moveTo(8, -6);
    context.lineTo(10 - stride * 10, 6);
    context.stroke();

    // 5 fanned tail feathers
    for (let i = 0; i < 5; i += 1) {
      const angle = Math.PI + (i / 4) * Math.PI + Math.sin(state.elapsed * 6 + i) * 0.04;
      const tx = -4 + Math.cos(angle) * 33;
      const ty = -22 + Math.sin(angle) * 33;
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.ellipse(tx, ty, 12, 22, angle - Math.PI / 2, 0, Math.PI * 2);
      context.fill();
      circle(tx, ty - 7, 3.6, '#fff8e7');
    }

    // Plump body & flapping wing
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(0, -20, 27, 19, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerLight;
    context.beginPath();
    context.ellipse(-6, -18 + wingFlap * 0.35, 13, 8.5, -0.35 + wingFlap * 0.05, 0, Math.PI * 2);
    context.fill();

    // Head, beak, wattle, eye
    circle(15, -46, 11.5, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(25, -48);
    context.lineTo(36, -44);
    context.lineTo(25, -40);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(19, -35 + Math.sin(state.elapsed * 10) * 1.2, 4, 8, 0, 0, Math.PI * 2);
    context.fill();

    // Expressive eye (wider when near danger or on last life)
    const panic = player.nearDanger || state.lives === 1;
    if (panic) {
      circle(18, -49, 4.2, '#fff');
      circle(19, -49, 2, '#111');
    } else {
      circle(18, -49, 2.7, '#222');
      circle(19, -50, 0.9, '#fff');
    }

    context.restore();

    // Active Feather Shield bubble
    if (state.shield) {
      const pulse = 1 + 0.04 * Math.sin(state.elapsed * 7);
      context.strokeStyle = 'rgba(255,248,231,0.85)';
      context.lineWidth = 3;
      context.fillStyle = 'rgba(255,248,231,0.14)';
      context.beginPath();
      context.arc(cx, baseY - 26, 46 * pulse, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (let i = 0; i < state.particles.length; i += 1) {
      const p = state.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      context.save();
      context.globalAlpha = alpha;
      if (p.kind === PARTICLE_RING) {
        context.strokeStyle = p.color;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.stroke();
      } else if (p.kind === PARTICLE_FEATHER) {
        context.translate(p.x, p.y);
        context.rotate(p.rot);
        context.fillStyle = p.color;
        context.beginPath();
        context.ellipse(0, 0, p.size * 0.45, p.size, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        circle(p.x, p.y, p.size * (0.4 + 0.6 * alpha), p.color);
      }
      context.restore();
    }

    for (let i = 0; i < state.texts.length; i += 1) {
      const t = state.texts[i];
      if (!t.active) continue;
      const alpha = Math.max(0, Math.min(1, t.life / t.maxLife));
      context.save();
      context.globalAlpha = alpha;
      text(t.text, t.x, t.y, Math.round(20 * t.scale), t.color, 'center', true, true);
      context.restore();
    }
  }

  function drawField(state) {
    drawScenery(state);
    drawFarmer(state);
    drawOven(state);

    const slowmo = state.slowmoLeft > 0;
    const items = state.items;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      if (item.kind !== KIND_CORN && item.kind !== KIND_GOLD_CORN && item.kind !== KIND_SHIELD && item.kind !== KIND_SLOWMO && item.kind !== KIND_HEART) {
        drawHazardShadow(item);
      }
    }

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item, state.elapsed);
      else if (item.kind === KIND_GOLD_CORN) drawGoldCorn(item, state.elapsed);
      else if (item.kind === KIND_SHIELD) drawShield(item, state.elapsed);
      else if (item.kind === KIND_SLOWMO) drawSlowmo(item, state.elapsed);
      else if (item.kind === KIND_HEART) drawHeart(item, state.elapsed);
      else if (item.kind === KIND_CLEAVER) drawCleaver(item, slowmo);
      else if (item.kind === KIND_STEAK) drawSteakKnife(item, slowmo);
      else if (item.kind === KIND_FORK) drawFork(item, slowmo, state.elapsed);
      else drawKnife(item, slowmo);
    }

    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 12) % 2 === 1) {
      drawTurkey(player, state);
    }

    drawParticles(state);

    // Slow-mo subtle frost vignette
    if (slowmo) {
      context.strokeStyle = 'rgba(99,226,255,0.45)';
      context.lineWidth = 10;
      context.strokeRect(5, 5, FIELD.width - 10, FIELD.height - 10);
    }

    // Hit / Gold screen flash
    if (state.flash > 0) {
      context.save();
      context.globalAlpha = Math.min(0.45, state.flash);
      rect(0, 0, FIELD.width, FIELD.height, state.flashColor);
      context.restore();
    }

    // Celebratory level-up / milestone banner
    if (state.bannerTimer > 0 && state.bannerText) {
      const alpha = Math.min(1, state.bannerTimer * 1.4);
      context.save();
      context.globalAlpha = alpha;
      roundRect(FIELD.width / 2 - 200, 74, 400, 68, 12, 'rgba(35,20,14,0.82)', PALETTE.panelEdge, 2.5);
      text(state.bannerText, FIELD.width / 2, 106, 26, PALETTE.goldCorn, 'center', true, true);
      text(state.bannerSub, FIELD.width / 2, 130, 16, PALETTE.text, 'center', false, false);
      context.restore();
    }
  }

  function drawHud(state, muted) {
    rect(0, 0, FIELD.width, 58, 'rgba(35,20,14,0.68)');
    rect(0, 56, FIELD.width, 2, 'rgba(232,163,60,0.4)');
    context.textBaseline = 'middle';

    text(`Score ${state.score}`, 22, 29, 26, PALETTE.text, 'left', true);

    // Combo multiplier badge
    const mult = comboMultiplier(state.combo);
    if (state.combo >= 2) {
      const ratio = Math.max(0, state.comboTimer / COMBO.window);
      roundRect(200, 11, 128, 36, 8, 'rgba(232,163,60,0.2)', PALETTE.goldCorn, 2);
      text(`x${mult} COMBO (${state.combo})`, 264, 25, 15, PALETTE.goldCorn, 'center', true);
      rect(208, 39, 112 * ratio, 4, PALETTE.goldCorn);
    }

    text(`${state.distance} m`, 495, 29, 24, PALETTE.text, 'center', true);
    text(`Level ${state.level}`, 655, 29, 24, PALETTE.muted, 'center', true);

    // Active power-ups
    let px = 760;
    if (state.shield) {
      roundRect(px, 12, 92, 34, 8, 'rgba(255,248,231,0.16)', PALETTE.feather, 2);
      text('SHIELD', px + 46, 29, 15, PALETTE.feather, 'center', true);
      px += 102;
    }
    if (state.slowmoLeft > 0) {
      const ratio = Math.max(0, state.slowmoLeft / SLOWMO.duration);
      roundRect(px, 12, 108, 34, 8, 'rgba(99,226,255,0.18)', PALETTE.slowmo, 2);
      text('SLOW-MO', px + 54, 24, 14, PALETTE.slowmo, 'center', true);
      rect(px + 8, 38, 92 * ratio, 4, PALETTE.slowmo);
    }

    // Lives
    const firstLife = 1072;
    for (let life = 0; life < LIVES; life += 1) {
      const lx = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      const ly = 20;
      context.fillStyle = life < state.lives ? '#e5534b' : 'rgba(255,248,231,0.22)';
      context.beginPath();
      context.moveTo(lx + 10, ly + 18);
      context.bezierCurveTo(lx - 4, ly + 6, lx + 2, ly - 2, lx + 10, ly + 6);
      context.bezierCurveTo(lx + 18, ly - 2, lx + 24, ly + 6, lx + 10, ly + 18);
      context.fill();
    }

    // Mute button (M) - vector speaker icon
    roundRect(BTN_MUTE.x, BTN_MUTE.y, BTN_MUTE.w, BTN_MUTE.h, 7, 'rgba(255,248,231,0.1)', 'rgba(255,217,160,0.45)', 1.5);
    const mx = BTN_MUTE.x + 11;
    const my = BTN_MUTE.y + 17;
    context.fillStyle = muted ? PALETTE.muted : PALETTE.text;
    context.beginPath();
    context.moveTo(mx - 4, my - 3);
    context.lineTo(mx, my - 3);
    context.lineTo(mx + 6, my - 8);
    context.lineTo(mx + 6, my + 8);
    context.lineTo(mx, my + 3);
    context.lineTo(mx - 4, my + 3);
    context.closePath();
    context.fill();
    context.strokeStyle = muted ? '#ff7666' : PALETTE.corn;
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.beginPath();
    if (muted) {
      context.moveTo(mx + 10, my - 5);
      context.lineTo(mx + 17, my + 5);
      context.moveTo(mx + 17, my - 5);
      context.lineTo(mx + 10, my + 5);
    } else {
      context.arc(mx + 7, my, 4.5, -0.75, 0.75);
      context.stroke();
      context.beginPath();
      context.arc(mx + 7, my, 8.5, -0.75, 0.75);
    }
    context.stroke();

    // Pause button (P) - vector pause bars
    roundRect(BTN_PAUSE.x, BTN_PAUSE.y, BTN_PAUSE.w, BTN_PAUSE.h, 7, 'rgba(255,248,231,0.1)', 'rgba(255,217,160,0.45)', 1.5);
    rect(BTN_PAUSE.x + 12, BTN_PAUSE.y + 9, 4.5, 16, PALETTE.text);
    rect(BTN_PAUSE.x + 20, BTN_PAUSE.y + 9, 4.5, 16, PALETTE.text);

    context.textBaseline = 'alphabetic';
  }

  function drawTitlePanel(best) {
    const w = 740;
    const h = 420;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 10;
    roundRect(x, y, w, h, 18, 'rgba(38,22,15,0.92)', PALETTE.panelEdge, 4);

    text('🦃 TURKEY RUN', FIELD.width / 2, y + 72, 48, PALETTE.text, 'center', true, true);
    text('Thanksgiving is coming — outrun the farmer and dodge the carving knives!', FIELD.width / 2, y + 114, 20, PALETTE.muted, 'center');

    // Visual pickup legend cards using vector game sprites
    const cards = [
      { label: 'Corn +10', sub: 'Builds Combo', color: PALETTE.corn, kind: KIND_CORN },
      { label: 'Gold +50', sub: 'Rare Bonus', color: PALETTE.goldCorn, kind: KIND_GOLD_CORN },
      { label: 'Feather', sub: 'Blocks 1 Hit', color: PALETTE.feather, kind: KIND_SHIELD },
      { label: 'Chrono', sub: 'Slows Knives', color: PALETTE.slowmo, kind: KIND_SLOWMO },
    ];
    const cw = 152;
    const gap = 16;
    const startX = FIELD.width / 2 - (cards.length * cw + (cards.length - 1) * gap) / 2;
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      const cx = startX + i * (cw + gap);
      roundRect(cx, y + 142, cw, 98, 10, 'rgba(255,248,231,0.06)', c.color, 2);
      context.save();
      context.translate(cx + cw / 2, y + 171);
      context.scale(0.82, 0.82);
      const dummy = { x: -16, y: -16, width: 32, height: 32, bobPhase: 0 };
      if (c.kind === KIND_CORN) drawCorn(dummy, 0);
      else if (c.kind === KIND_GOLD_CORN) {
        circle(0, 0, 26, 'rgba(255,215,0,0.34)');
        context.fillStyle = PALETTE.goldCorn;
        context.beginPath();
        context.ellipse(0, 0, 12, 18, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#fff5c8';
        for (let r = -1; r <= 1; r += 1) {
          context.beginPath();
          context.ellipse(0, r * 8, 8, 2.2, 0, 0, Math.PI * 2);
          context.fill();
        }
      } else if (c.kind === KIND_SHIELD) drawShield(dummy, 0);
      else if (c.kind === KIND_SLOWMO) {
        circle(0, 0, 23, 'rgba(99,226,255,0.28)');
        context.strokeStyle = PALETTE.slowmo;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(0, 0, 20, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.slowmo;
        context.beginPath();
        context.ellipse(0, 0, 9, 13, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#fff';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(0, -7);
        context.moveTo(0, 0);
        context.lineTo(5, 3);
        context.stroke();
      }
      context.restore();
      text(c.label, cx + cw / 2, y + 211, 16, c.color, 'center', true);
      text(c.sub, cx + cw / 2, y + 230, 13, PALETTE.muted, 'center');
    }

    text('Close-dodge knives for Near-Miss bonuses • Chain corn for x5 Combo!', FIELD.width / 2, y + 276, 18, PALETTE.text, 'center');
    text('Move: Left/Right or A/D, Mouse, Touch  •  Pause: P  •  Mute: M', FIELD.width / 2, y + 308, 17, PALETTE.muted, 'center');
    if (best > 0) {
      text(`Best Score: ${best}`, FIELD.width / 2, y + 340, 20, PALETTE.goldCorn, 'center', true);
    }

    roundRect(FIELD.width / 2 - 190, y + 356, 380, 44, 10, 'rgba(242,201,76,0.18)', PALETTE.corn, 2);
    text('Press Space or Click to Start', FIELD.width / 2, y + 385, 22, PALETTE.corn, 'center', true);
  }

  function drawPausePanel(muted) {
    const w = 520;
    const h = 230;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    roundRect(x, y, w, h, 16, 'rgba(38,22,15,0.93)', PALETTE.panelEdge, 4);
    text('PAUSED', FIELD.width / 2, y + 68, 42, PALETTE.text, 'center', true, true);
    text('The carving knives are waiting in mid-air.', FIELD.width / 2, y + 112, 20, PALETTE.muted, 'center');
    text(`Sound: ${muted ? 'Muted' : 'On'} (press M to toggle)`, FIELD.width / 2, y + 146, 17, PALETTE.text, 'center');
    text('P / Space / Click to Resume   •   R to Restart', FIELD.width / 2, y + 194, 20, PALETTE.corn, 'center', true);
  }

  function drawOverPanel(state, best) {
    const isNewBest = state.score > 0 && state.score >= best;
    const w = 640;
    const h = 360;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    roundRect(x, y, w, h, 18, 'rgba(38,22,15,0.93)', PALETTE.panelEdge, 4);

    text('CAUGHT FOR DINNER!', FIELD.width / 2, y + 66, 42, '#ff8e72', 'center', true, true);
    text(`Score: ${state.score}`, FIELD.width / 2, y + 116, 34, PALETTE.text, 'center', true);
    text(isNewBest ? `★ NEW BEST: ${best} ★` : `Best Score: ${best}`, FIELD.width / 2, y + 150, 20, PALETTE.goldCorn, 'center', true);

    // 2x2 stats grid
    const stats = [
      ['Distance', `${state.distance} m`],
      ['Level Reached', `${state.level}`],
      ['Corn Caught', `${state.cornCount + state.goldCount} (${state.goldCount} gold)`],
      ['Max Combo / Close', `x${comboMultiplier(state.maxCombo)} (${state.maxCombo}) • ${state.nearMisses} close`],
    ];
    const bw = 270;
    const bh = 48;
    const gx = FIELD.width / 2 - bw - 12;
    for (let i = 0; i < stats.length; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = gx + col * (bw + 24);
      const by = y + 172 + row * (bh + 12);
      roundRect(bx, by, bw, bh, 8, 'rgba(255,248,231,0.06)', 'rgba(255,217,160,0.3)', 1.5);
      text(stats[i][0], bx + bw / 2, by + 18, 13, PALETTE.muted, 'center');
      text(stats[i][1], bx + bw / 2, by + 39, 17, PALETTE.text, 'center', true);
    }

    roundRect(FIELD.width / 2 - 195, y + 298, 390, 42, 10, 'rgba(242,201,76,0.18)', PALETTE.corn, 2);
    text('Press Space or Click to Play Again', FIELD.width / 2, y + 326, 21, PALETTE.corn, 'center', true);
  }

  function hitTestHud(fieldX, fieldY) {
    if (fieldX >= BTN_MUTE.x && fieldX <= BTN_MUTE.x + BTN_MUTE.w && fieldY >= BTN_MUTE.y && fieldY <= BTN_MUTE.y + BTN_MUTE.h) {
      return 'mute';
    }
    if (fieldX >= BTN_PAUSE.x && fieldX <= BTN_PAUSE.x + BTN_PAUSE.w && fieldY >= BTN_PAUSE.y && fieldY <= BTN_PAUSE.y + BTN_PAUSE.h) {
      return 'pause';
    }
    return null;
  }

  function draw(state, screen, best, muted = false) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Apply subtle deterministic-friendly camera shake during play
    let sx = 0;
    let sy = 0;
    if (state.shake > 0.1 && screen === SCREEN_PLAY) {
      sx = Math.sin(state.elapsed * 73) * state.shake;
      sy = Math.cos(state.elapsed * 91) * state.shake * 0.7;
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);

    drawField(state);

    if (screen === SCREEN_TITLE) {
      drawTitlePanel(best);
      return;
    }

    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) drawPausePanel(muted);
    else if (screen === SCREEN_OVER) drawOverPanel(state, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, hitTestHud };
}
