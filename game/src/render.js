// Drawing only: the world's state in, crisp 2D canvas pixels out. The 1280x720 playfield
// scales cleanly to fit the window with day-to-dusk sky progression, parallax farm scenery,
// expressive outlined turkey & farmer characters, pickups, hazards, and particles.
import { FIELD, FONT, PALETTE, zoneForLevel } from './config.js';
import {
  isHazard,
  KIND_CLEAVER,
  KIND_CORN,
  KIND_DART,
  KIND_FORK,
  KIND_GOLD_CORN,
  KIND_HEART,
  KIND_PUMPKIN,
  KIND_SHIELD,
  KIND_SLOWMO,
  KIND_STEAK,
  PARTICLE_CONFETTI,
  PARTICLE_FEATHER,
  PARTICLE_RING,
  PARTICLE_SPARK,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const INK = '#2b140b';

const STARS = [
  [90, 48], [170, 95], [260, 42], [360, 78], [470, 36], [560, 108],
  [680, 52], [790, 86], [890, 40], [990, 96], [1120, 46], [1210, 82],
  [140, 145], [410, 138], [620, 152], [840, 140], [1060, 132],
];

const TAIL_OUTER = ['#8f331c', '#cc5622', '#e4962b', '#b83c26', '#eba936', '#cc5622', '#8f331c'];
const TAIL_INNER = ['#6e2b17', '#9c4520', '#b85b26', '#9c4520', '#6e2b17'];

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
      context.fillStyle = 'rgba(20,10,6,0.78)';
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

  function drawBarnAndSilo(dusk) {
    // Concrete/ribbed Silo
    const sx = 824;
    const sy = 432;
    roundRect(sx, sy, 46, 118, 4, '#a2a7a8', INK, 2.2);
    rect(sx + 6, sy + 4, 10, 110, '#bcc2c4');
    rect(sx + 34, sy + 4, 8, 110, '#858a8c');
    for (let by = sy + 26; by < sy + 110; by += 24) {
      rect(sx + 1, by, 44, 3, '#727678');
    }
    context.fillStyle = '#cfd4d6';
    context.strokeStyle = INK;
    context.lineWidth = 2.2;
    context.beginPath();
    context.arc(sx + 23, sy + 2, 23, Math.PI, 0);
    context.closePath();
    context.fill();
    context.stroke();
    // Silo cap finial
    rect(sx + 20, sy - 28, 6, 9, '#727678');

    // Classic Red Barn
    const bx = 872;
    const by = 432;
    const bw = 158;
    const bh = 118;
    rect(bx, by, bw, bh, PALETTE.barn);
    // Vertical board-and-batten plank lines
    context.strokeStyle = 'rgba(72,18,12,0.32)';
    context.lineWidth = 2;
    for (let px = bx + 14; px < bx + bw; px += 16) {
      context.beginPath();
      context.moveTo(px, by);
      context.lineTo(px, by + bh);
      context.stroke();
    }
    context.strokeStyle = INK;
    context.lineWidth = 2.5;
    context.strokeRect(bx, by, bw, bh);

    // Gambrel roof silhouette
    context.fillStyle = PALETTE.barnRoof;
    context.strokeStyle = INK;
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(bx - 14, by + 4);
    context.lineTo(bx + 18, by - 42);
    context.lineTo(bx + bw / 2, by - 72);
    context.lineTo(bx + bw - 18, by - 42);
    context.lineTo(bx + bw + 14, by + 4);
    context.closePath();
    context.fill();
    context.stroke();

    // Cream bargeboard trim under roof eaves
    context.strokeStyle = PALETTE.barnTrim;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(bx - 10, by + 3);
    context.lineTo(bx + 19, by - 40);
    context.lineTo(bx + bw / 2, by - 69);
    context.lineTo(bx + bw - 19, by - 40);
    context.lineTo(bx + bw + 10, by + 3);
    context.stroke();

    // Weathervane on barn peak
    const vx = bx + bw / 2;
    const vy = by - 72;
    context.strokeStyle = '#3b2116';
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(vx, vy);
    context.lineTo(vx, vy - 20);
    context.moveTo(vx - 11, vy - 14);
    context.lineTo(vx + 11, vy - 14);
    context.stroke();

    // Loft hay-door window (glows warmly as dusk falls)
    const lx = bx + bw / 2 - 15;
    const ly = by + 10;
    const lit = dusk > 0.2;
    if (dusk > 0.25) {
      circle(lx + 15, ly + 13, 34, `rgba(255,213,107,${(dusk - 0.25) * 0.32})`);
    }
    roundRect(lx, ly, 30, 26, 3, lit ? PALETTE.barnWindowLit : '#4e2a1e', PALETTE.barnTrim, 2.5);
    context.strokeStyle = PALETTE.barnTrim;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(lx + 15, ly);
    context.lineTo(lx + 15, ly + 26);
    context.moveTo(lx, ly + 13);
    context.lineTo(lx + 30, ly + 13);
    context.stroke();

    // X-braced double barn doors
    const dx = bx + bw / 2 - 28;
    const dy = by + 48;
    const dw = 56;
    const dh = 70;
    rect(dx, dy, dw, dh, '#8c281c');
    context.strokeStyle = PALETTE.barnTrim;
    context.lineWidth = 3.5;
    context.strokeRect(dx, dy, dw, dh);
    context.beginPath();
    context.moveTo(dx + dw / 2, dy);
    context.lineTo(dx + dw / 2, dy + dh);
    // Left door X
    context.moveTo(dx + 2, dy + 2);
    context.lineTo(dx + dw / 2 - 2, dy + dh - 2);
    context.moveTo(dx + dw / 2 - 2, dy + 2);
    context.lineTo(dx + 2, dy + dh - 2);
    // Right door X
    context.moveTo(dx + dw / 2 + 2, dy + 2);
    context.lineTo(dx + dw - 2, dy + dh - 2);
    context.moveTo(dx + dw - 2, dy + 2);
    context.lineTo(dx + dw / 2 + 2, dy + dh - 2);
    context.stroke();
    // Iron hinges
    rect(dx - 2, dy + 12, 8, 4, '#2f201a');
    rect(dx - 2, dy + dh - 16, 8, 4, '#2f201a');
    rect(dx + dw - 6, dy + 12, 8, 4, '#2f201a');
    rect(dx + dw - 6, dy + dh - 16, 8, 4, '#2f201a');
  }

  function drawHayBale(cx, cy, r) {
    circle(cx, cy, r, PALETTE.hay);
    context.strokeStyle = '#9a6518';
    context.lineWidth = 2.2;
    context.stroke();
    context.strokeStyle = PALETTE.hayShade;
    context.lineWidth = 2.4;
    context.beginPath();
    context.arc(cx, cy, r * 0.62, 0.2, Math.PI * 1.85);
    context.stroke();
    context.beginPath();
    context.arc(cx, cy, r * 0.3, 0.8, Math.PI * 2.3);
    context.stroke();
  }

  function drawTree(tx, ty, scale, autumnFirst) {
    context.save();
    context.translate(tx, ty);
    context.scale(scale, scale);
    rect(-6, -34, 12, 52, '#5c391b');
    context.strokeStyle = INK;
    context.lineWidth = 2;
    context.strokeRect(-6, -34, 12, 52);

    const puffs = autumnFirst
      ? [[-16, -42, 26, PALETTE.tree], [16, -38, 23, PALETTE.treeDark], [0, -64, 27, PALETTE.treeAutumn]]
      : [[16, -42, 24, PALETTE.treeDark], [-16, -38, 22, PALETTE.tree], [0, -62, 28, PALETTE.treeAutumn]];
    for (let i = 0; i < puffs.length; i += 1) {
      const [px, py, pr, col] = puffs[i];
      circle(px, py, pr, col);
      context.strokeStyle = 'rgba(43,20,11,0.45)';
      context.lineWidth = 2;
      context.stroke();
    }
    context.restore();
  }

  function drawBarnInterior(state, zone) {
    // Plank walls, heavy beams, and a sliding barn door behind the action.
    const wall = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    wall.addColorStop(0, zone.wallTop);
    wall.addColorStop(1, zone.wallLow);
    context.fillStyle = wall;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Vertical plank seams
    context.strokeStyle = 'rgba(40,20,8,0.35)';
    context.lineWidth = 2;
    for (let x = 24; x < FIELD.width; x += 64) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.groundY);
      context.stroke();
    }
    // Horizontal beams
    rect(0, 96, FIELD.width, 16, zone.beam);
    rect(0, 300, FIELD.width, 12, zone.beam);
    context.fillStyle = 'rgba(255,220,150,0.08)';
    context.fillRect(0, 96, FIELD.width, 4);

    // Big sliding barn door, centre-back
    const dx = 500;
    const dy = 330;
    rect(dx, dy, 280, 220, zone.door);
    context.strokeStyle = INK;
    context.lineWidth = 2.5;
    context.strokeRect(dx, dy, 280, 220);
    context.strokeStyle = '#fff3d6';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(dx + 4, dy + 4);
    context.lineTo(dx + 276, dy + 216);
    context.moveTo(dx + 276, dy + 4);
    context.lineTo(dx + 4, dy + 216);
    context.stroke();
    rect(dx - 10, dy - 14, 300, 10, '#2f201a');

    // Hanging lanterns with warm glow
    for (let i = 0; i < 2; i += 1) {
      const lx = 200 + i * 880;
      context.strokeStyle = '#2f201a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(lx, 112);
      context.lineTo(lx, 150);
      context.stroke();
      circle(lx, 190, 52, 'rgba(255,190,80,0.14)');
      roundRect(lx - 16, 158, 32, 44, 6, '#2f201a', INK, 2);
      roundRect(lx - 10, 166, 20, 26, 4, '#ffd56b', null);
    }

    // Hay bales and a pitchfork leaning by the door
    drawHayBale(150, 622, 26);
    drawHayBale(1120, 626, 22);
    context.strokeStyle = '#8a5a28';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(806, 620);
    context.lineTo(824, 540);
    context.stroke();
    context.strokeStyle = '#c9ced2';
    context.lineWidth = 2.5;
    for (let t = -1; t <= 1; t += 1) {
      context.beginPath();
      context.moveTo(824 + t * 7, 540);
      context.lineTo(824 + t * 7, 516);
      context.stroke();
    }

    // Wooden plank floor
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, zone.ground);
    rect(0, FIELD.groundY, FIELD.width, 6, zone.groundDark);
    context.strokeStyle = 'rgba(60,35,15,0.4)';
    context.lineWidth = 2;
    for (let y = FIELD.groundY + 22; y < FIELD.height; y += 22) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    const scroll = (state.elapsed * 160) % 120;
    for (let x = -scroll; x < FIELD.width + 120; x += 120) {
      context.fillStyle = zone.dirt;
      context.beginPath();
      context.ellipse(x + 40, FIELD.groundY + 34, 22, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawKitchenInterior(state, zone) {
    // Checker tile walls, a night window, shelves of jars, and hanging pots.
    for (let ty = 0; ty < 9; ty += 1) {
      for (let tx = 0; tx < 16; tx += 1) {
        const alt = (tx + ty) % 2 === 0;
        context.fillStyle = alt ? zone.tileAlt : zone.tile;
        context.fillRect(tx * 80, ty * 72, 80, 72);
      }
    }
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(0, 0, FIELD.width, 8);

    // Night window with a sliver of dusk sky
    const wx = 170;
    const wy = 110;
    roundRect(wx, wy, 220, 190, 8, '#2a2a55', INK, 3);
    const winSky = context.createLinearGradient(0, wy, 0, wy + 190);
    winSky.addColorStop(0, '#3b2a63');
    winSky.addColorStop(1, '#c1655e');
    context.fillStyle = winSky;
    context.fillRect(wx + 8, wy + 8, 204, 174);
    circle(wx + 160, wy + 52, 22, '#ffbe55');
    for (let i = 0; i < 6; i += 1) {
      circle(wx + 30 + i * 32, wy + 36 + (i % 2) * 26, 2, 'rgba(255,248,225,0.9)');
    }
    context.strokeStyle = '#efe3c2';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(wx + 110, wy + 4);
    context.lineTo(wx + 110, wy + 186);
    context.moveTo(wx + 4, wy + 95);
    context.lineTo(wx + 216, wy + 95);
    context.stroke();

    // Shelf with jam jars and a cookbook
    rect(760, 150, 360, 12, '#7d5a38');
    for (let i = 0; i < 4; i += 1) {
      const jx = 790 + i * 82;
      roundRect(jx, 108, 44, 42, 6, ['#d85732', '#e8a33c', '#7d9b4e', '#c94f6e'][i], INK, 2);
      rect(jx + 8, 98, 28, 10, '#efe3c2');
    }
    roundRect(1080, 96, 26, 54, 3, '#7d3b2e', INK, 2);

    // Rail of hanging pots and pans
    rect(620, 60, 500, 8, '#4a2a18');
    for (let i = 0; i < 3; i += 1) {
      const px = 690 + i * 150;
      context.strokeStyle = '#2f201a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(px, 68);
      context.lineTo(px, 92);
      context.stroke();
      circle(px, 128, 34, i === 1 ? '#8a8f92' : '#3f3a36');
      context.strokeStyle = INK;
      context.lineWidth = 2.5;
      context.stroke();
      circle(px, 128, 22, 'rgba(255,255,255,0.12)');
    }

    // A crate and a sack of flour by the wall
    roundRect(60, 580, 90, 70, 6, '#a9805a', INK, 2.5);
    context.strokeStyle = 'rgba(60,35,15,0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(60, 615);
    context.lineTo(150, 615);
    context.stroke();
    context.fillStyle = '#efe3c2';
    context.beginPath();
    context.ellipse(1140, 628, 46, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = INK;
    context.lineWidth = 2;
    context.stroke();

    // Checker floor tiles
    for (let ty = 0; ty < 2; ty += 1) {
      for (let tx = 0; tx < 16; tx += 1) {
        const alt = (tx + ty) % 2 === 0;
        context.fillStyle = alt ? zone.ground : zone.groundDark;
        context.fillRect(tx * 80, FIELD.groundY + ty * 32, 80, 32);
      }
    }
    rect(0, FIELD.groundY, FIELD.width, 4, zone.groundDark);
  }

  function drawScenery(state) {
    const zone = zoneForLevel(state.level);
    if (zone.key === 'barn') {
      drawBarnInterior(state, zone);
      return;
    }
    if (zone.key === 'kitchen') {
      drawKitchenInterior(state, zone);
      return;
    }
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

    if (dusk > 0.25) {
      const starAlpha = Math.min(0.9, (dusk - 0.25) * 1.25);
      for (let i = 0; i < STARS.length; i += 1) {
        const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 3.2 + i * 1.7);
        circle(STARS[i][0], STARS[i][1], i % 3 === 0 ? 2.2 : 1.5, `rgba(255,248,225,${starAlpha * twinkle})`);
      }
    }

    const sunX = 1040;
    const sunY = 110 + dusk * 165;
    const sunCol = lerpColor(a.sun, b.sun, frac);
    circle(sunX, sunY, 76, `rgba(255,205,120,${0.28 - dusk * 0.08})`);
    circle(sunX, sunY, 50, sunCol);

    const cloudAlpha = 0.85 - dusk * 0.35;
    drawCloud(((220 + state.elapsed * 10) % 1460) - 90, 94, 1.0, cloudAlpha);
    drawCloud(((640 + state.elapsed * 14) % 1460) - 90, 138, 0.82, cloudAlpha * 0.9);
    drawCloud(((1020 + state.elapsed * 8) % 1460) - 90, 76, 1.15, cloudAlpha * 0.85);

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

    // Distant rotating windmill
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
    context.strokeStyle = 'rgba(255,243,214,0.65)';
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

    drawBarnAndSilo(dusk);

    drawTree(190, 545, 1.05, true);
    drawTree(616, 544, 0.92, false);

    // Wooden fence with rail bevels
    rect(0, 606, FIELD.width, 8, PALETTE.fence);
    rect(0, 632, FIELD.width, 8, PALETTE.fence);
    rect(0, 606, FIELD.width, 2, 'rgba(255,220,165,0.22)');
    rect(0, 632, FIELD.width, 2, 'rgba(255,220,165,0.22)');
    for (let x = 10; x < FIELD.width; x += 88) {
      roundRect(x, 592, 10, 64, 2, PALETTE.fence, '#543214', 1.5);
    }

    drawHayBale(385, 628, 24);
    drawHayBale(422, 635, 17);
    drawHayBale(1002, 632, 21);

    // Ground & scrolling grass/dirt tufts
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, PALETTE.ground);
    rect(0, FIELD.groundY, FIELD.width, 8, PALETTE.groundDark);
    const scroll = (state.elapsed * 160) % 120;
    for (let x = -scroll; x < FIELD.width + 120; x += 120) {
      context.fillStyle = PALETTE.dirt;
      context.beginPath();
      context.ellipse(x + 40, FIELD.groundY + 34, 24, 5.5, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.groundDark;
      context.lineWidth = 2.6;
      context.lineCap = 'round';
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
    const bob = Math.abs(stride) * -5.5;
    // The farmer stalks across the yard now, closing in as the run goes on.
    const x = state.farmer.x;
    const y = FIELD.groundY - 6 + bob;
    const cx = x + 32;

    // Ground shadow
    context.fillStyle = 'rgba(28,14,7,0.3)';
    context.beginPath();
    context.ellipse(cx, FIELD.groundY + 5, 32, 7, 0, 0, Math.PI * 2);
    context.fill();

    // Far arm pumping behind
    const backSwing = -stride * 12;
    context.save();
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#9c2d1c';
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(cx - 14, y - 62);
    context.lineTo(cx - 26 + backSwing * 0.4, y - 38);
    context.stroke();
    circle(cx - 26 + backSwing * 0.4, y - 36, 6, '#dca57a');

    // Back leg (darker denim + boot)
    const backFootX = cx - 8 - stride * 15;
    const backFootY = FIELD.groundY - Math.max(0, stride) * 6;
    context.strokeStyle = '#25416b';
    context.lineWidth = 13;
    context.beginPath();
    context.moveTo(cx - 6, y - 20);
    context.lineTo(backFootX, backFootY - 6);
    context.stroke();
    roundRect(backFootX - 7, backFootY - 8, 19, 10, 4, '#361e11', INK, 2);

    // Front leg (blue denim + boot)
    const frontFootX = cx + 8 + stride * 15;
    const frontFootY = FIELD.groundY - Math.max(0, -stride) * 6;
    context.strokeStyle = '#335991';
    context.lineWidth = 13;
    context.beginPath();
    context.moveTo(cx + 8, y - 20);
    context.lineTo(frontFootX, frontFootY - 6);
    context.stroke();
    roundRect(frontFootX - 7, frontFootY - 8, 20, 10, 4, '#4a2a18', INK, 2);

    // Torso: Red flannel shirt
    roundRect(cx - 21, y - 70, 42, 48, 10, PALETTE.farmerShirt, INK, 2.5);
    // Subtle flannel horizontal/vertical plaid check
    context.strokeStyle = 'rgba(120,25,15,0.32)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx - 19, y - 55);
    context.lineTo(cx + 19, y - 55);
    context.moveTo(cx - 19, y - 42);
    context.lineTo(cx + 19, y - 42);
    context.stroke();

    // Blue overalls & bib over shirt
    roundRect(cx - 18, y - 47, 36, 32, 6, '#355c96', INK, 2.2);
    // Overall straps
    rect(cx - 15, y - 68, 7, 23, '#355c96');
    rect(cx + 8, y - 68, 7, 23, '#355c96');
    context.strokeStyle = INK;
    context.lineWidth = 1.8;
    context.strokeRect(cx - 15, y - 68, 7, 23);
    context.strokeRect(cx + 8, y - 68, 7, 23);
    // Brass buttons
    circle(cx - 11.5, y - 45, 2.7, '#f0c04a');
    circle(cx + 11.5, y - 45, 2.7, '#f0c04a');
    // Stitched front chest pocket + denim waist seam
    roundRect(cx - 9, y - 40, 18, 11, 3, '#294878', '#1a2f52', 1.5);
    context.strokeStyle = 'rgba(240,192,74,0.45)';
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(cx - 16, y - 24);
    context.lineTo(cx + 16, y - 24);
    context.stroke();

    // Head
    const hx = cx + 2;
    const hy = y - 87;
    circle(hx, hy, 18, PALETTE.farmerSkin);
    context.strokeStyle = INK;
    context.lineWidth = 2.5;
    context.stroke();
    // Ear
    circle(hx - 16, hy + 2, 5, '#e2a67a');
    context.stroke();

    // Angry determined eyes glaring right toward the turkey
    context.fillStyle = '#fff';
    context.strokeStyle = INK;
    context.lineWidth = 1.8;
    context.beginPath();
    context.ellipse(hx + 2, hy - 3, 4.5, 3.6, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.beginPath();
    context.ellipse(hx + 12, hy - 3, 4.2, 3.5, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    circle(hx + 3.5, hy - 3, 2, '#1c120d');
    circle(hx + 13.5, hy - 3, 2, '#1c120d');

    // Heavy furrowed angry eyebrows
    context.strokeStyle = '#4d2b16';
    context.lineWidth = 3.2;
    context.beginPath();
    context.moveTo(hx - 4, hy - 10);
    context.lineTo(hx + 6, hy - 6);
    context.moveTo(hx + 16, hy - 10);
    context.lineTo(hx + 8, hy - 6);
    context.stroke();

    // Rosy bulbous nose
    circle(hx + 9, hy + 2, 4.5, '#e2986e');
    context.strokeStyle = '#b46b45';
    context.lineWidth = 1.4;
    context.stroke();

    // Gritted mouth scowl
    context.strokeStyle = '#5c2218';
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(hx + 1, hy + 11);
    context.lineTo(hx + 12, hy + 10);
    context.stroke();

    // Bushy handlebar moustache
    context.fillStyle = '#623a1f';
    context.strokeStyle = INK;
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(hx + 8, hy + 4);
    context.quadraticCurveTo(hx + 20, hy + 3, hx + 21, hy + 10);
    context.quadraticCurveTo(hx + 14, hy + 12, hx + 8, hy + 8);
    context.quadraticCurveTo(hx + 1, hy + 12, hx - 6, hy + 10);
    context.quadraticCurveTo(hx - 4, hy + 3, hx + 8, hy + 4);
    context.closePath();
    context.fill();
    context.stroke();

    // Straw hat (tilted forward slightly for determination)
    context.save();
    context.translate(hx - 1, hy - 14);
    context.rotate(0.08);
    // Crown
    context.fillStyle = PALETTE.farmerHat;
    context.strokeStyle = INK;
    context.lineWidth = 2.3;
    context.beginPath();
    context.moveTo(-16, 0);
    context.quadraticCurveTo(-14, -22, 0, -22);
    context.quadraticCurveTo(15, -22, 17, 0);
    context.closePath();
    context.fill();
    context.stroke();
    // Red hatband
    rect(-15, -6, 31, 6, '#b83522');
    // Wide curved brim
    context.fillStyle = '#efd073';
    context.beginPath();
    context.ellipse(1, 1, 29, 6.5, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    // Straw weave texture lines
    context.strokeStyle = 'rgba(155,105,28,0.45)';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(-8, -14);
    context.lineTo(-5, -9);
    context.moveTo(5, -16);
    context.lineTo(7, -10);
    context.moveTo(26, -1);
    context.lineTo(32, -4);
    context.stroke();
    context.restore();

    // Knife-throwing front arm
    const throwWave = Math.sin(state.elapsed * 8.5);
    const shX = cx + 12;
    const shY = y - 60;
    const elX = shX + 16 + throwWave * 4;
    const elY = shY - 6 - throwWave * 5;
    const handX = elX + 16 + throwWave * 6;
    const handY = elY - 18 - throwWave * 10;

    // Red sleeve upper arm + forearm
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(shX, shY);
    context.lineTo(elX, elY);
    context.stroke();
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 8.5;
    context.beginPath();
    context.moveTo(elX, elY);
    context.lineTo(handX, handY);
    context.stroke();

    // Gleaming carving knife in throwing hand
    const kAngle = -0.75 + throwWave * 0.35;
    context.save();
    context.translate(handX, handY);
    context.rotate(kAngle);
    roundRect(-7, -4, 14, 8, 2, PALETTE.handle, INK, 1.8);
    context.fillStyle = PALETTE.knife;
    context.strokeStyle = INK;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(7, -5);
    context.lineTo(34, -2);
    context.lineTo(7, 6);
    context.closePath();
    context.fill();
    context.stroke();
    context.strokeStyle = '#fff';
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(9, -3);
    context.lineTo(29, -1);
    context.stroke();
    context.restore();

    circle(handX, handY, 6, PALETTE.farmerSkin);
    context.strokeStyle = INK;
    context.lineWidth = 1.8;
    context.stroke();
    context.restore();

    // Crisp floating label
    roundRect(cx - 38, y - 134, 76, 20, 10, 'rgba(36,18,11,0.78)', 'rgba(232,163,60,0.65)', 1.5);
    text('FARMER!', cx, y - 119, 13, '#fff8e7', 'center', true);

    // Cut-off telegraph: a red "!" while he winds up to dash ahead of the turkey.
    if (state.farmer.mode === 'telegraph') {
      const pulse = 0.7 + 0.3 * Math.sin(state.elapsed * 30);
      circle(cx + 34, y - 158, 17 * pulse + 4, `rgba(229,83,75,${0.9 * pulse})`);
      context.strokeStyle = '#fff8e7';
      context.lineWidth = 2.2;
      context.stroke();
      text('!', cx + 34, y - 150, 22, '#fff8e7', 'center', true);
    }
  }

  function drawOven(state) {
    const x = 1168;
    const y = FIELD.groundY;
    const flick = Math.sin(state.elapsed * 11) * 4 + Math.cos(state.elapsed * 17) * 2;
    const heatBoost = state.lives === 1 ? 1.2 : 1;

    // Warm light pool on ground
    context.fillStyle = `rgba(255,140,45,${0.22 * heatBoost})`;
    context.beginPath();
    context.ellipse(x - 14, y + 6, 92, 19, 0, 0, Math.PI * 2);
    context.fill();

    // Chimney & layered curling smoke
    roundRect(x + 18, y - 142, 26, 44, 3, PALETTE.ovenBrick, INK, 2.2);
    roundRect(x + 14, y - 148, 34, 8, 3, '#4c2112', INK, 2);
    for (let i = 0; i < 3; i += 1) {
      const t = ((state.elapsed * 0.55 + i * 0.33) % 1);
      const sx = x + 30 - t * 36 + Math.sin(state.elapsed * 2.5 + i) * 6;
      const sy = y - 154 - t * 65;
      circle(sx, sy, 8 + t * 12, `rgba(255,244,225,${0.62 * (1 - t)})`);
    }

    // Brick oven body + stone hearth plinth
    roundRect(x - 64, y - 104, 128, 104, 12, PALETTE.oven, INK, 2.6);
    roundRect(x - 70, y - 12, 140, 12, 4, '#562917', INK, 2.2);
    roundRect(x - 68, y - 112, 136, 13, 5, PALETTE.ovenBrick, INK, 2.4);

    // Staggered brick texture courses
    const bricks = [
      [-52, -92, 26, 9], [-18, -92, 28, 9], [20, -92, 30, 9],
      [-56, -74, 18, 9], [36, -74, 20, 9],
      [-54, -56, 16, 9], [38, -56, 18, 9],
    ];
    for (let i = 0; i < bricks.length; i += 1) {
      const [bx, by, bw, bh] = bricks[i];
      roundRect(x + bx, y + by, bw, bh, 2, PALETTE.ovenBrick, null);
    }

    // Keyed stone arch frame around oven mouth
    context.fillStyle = '#5c2a17';
    context.strokeStyle = INK;
    context.lineWidth = 2.2;
    context.beginPath();
    context.arc(x, y - 18, 42, Math.PI, 0);
    context.lineTo(x + 42, y - 10);
    context.lineTo(x - 42, y - 10);
    context.closePath();
    context.fill();
    context.stroke();

    // Dark interior mouth
    context.fillStyle = '#240e07';
    context.beginPath();
    context.arc(x, y - 18, 33, Math.PI, 0);
    context.lineTo(x + 33, y - 10);
    context.lineTo(x - 33, y - 10);
    context.closePath();
    context.fill();

    // Layered roaring fire
    context.fillStyle = PALETTE.ovenFire;
    context.beginPath();
    context.arc(x, y - 22, (28 + flick * 0.8) * heatBoost, Math.PI, 0);
    context.lineTo(x + 28, y - 10);
    context.lineTo(x - 28, y - 10);
    context.closePath();
    context.fill();

    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.arc(x, y - 19, (20 + flick * 0.6) * heatBoost, Math.PI, 0);
    context.lineTo(x + 20, y - 10);
    context.lineTo(x - 20, y - 10);
    context.closePath();
    context.fill();

    context.fillStyle = '#fff5b8';
    context.beginPath();
    context.arc(x, y - 15, (11 + flick * 0.4) * heatBoost, Math.PI, 0);
    context.lineTo(x + 11, y - 10);
    context.lineTo(x - 11, y - 10);
    context.closePath();
    context.fill();

    // Iron grill bars across bottom of mouth
    context.strokeStyle = '#381a0f';
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(x - 32, y - 10);
    context.lineTo(x + 32, y - 10);
    context.stroke();

    // Floating embers
    for (let i = 0; i < 4; i += 1) {
      const et = ((state.elapsed * 0.9 + i * 0.25) % 1);
      const ex = x - 14 + Math.sin(state.elapsed * 4 + i * 2) * 14;
      const ey = y - 28 - et * 70;
      circle(ex, ey, 2.5 * (1 - et * 0.6), `rgba(255,215,90,${1 - et})`);
    }

    // Crisp mounted plaque
    roundRect(x - 30, y - 134, 60, 20, 6, 'rgba(36,18,11,0.85)', 'rgba(255,190,85,0.75)', 1.5);
    text('OVEN', x, y - 119, 13, '#fff8e7', 'center', true);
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
    // Walnut handle + brass bolster + rivets
    const hw = Math.max(12, item.width * 0.24);
    roundRect(cx - hw / 2, item.y, hw, handle, 3, PALETTE.handle, INK, 1.8);
    rect(cx - hw * 0.65, item.y + handle - 3, hw * 1.3, 4, '#d8b572');
    circle(cx, item.y + handle * 0.32, 2, '#d8b572');
    circle(cx, item.y + handle * 0.62, 2, '#d8b572');

    // Broad triangular carving blade with beveled split shading & edge glint
    context.fillStyle = PALETTE.knife;
    context.strokeStyle = '#2a3440';
    context.lineWidth = 2;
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

    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(cx, item.y + item.height);
    context.closePath();
    context.stroke();

    context.strokeStyle = PALETTE.knifeEdge;
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(item.x + item.width * 0.16, item.y + handle + 3);
    context.lineTo(cx - 1, item.y + item.height - 4);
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
    roundRect(cx - 8, item.y, 16, 17, 3, PALETTE.handle, INK, 1.8);
    circle(cx, item.y + 6, 2, '#d8b572');
    circle(cx, item.y + 12, 2, '#d8b572');

    roundRect(item.x, item.y + 14, item.width, item.height - 14, 6, PALETTE.knife, '#2a3440', 2.2);
    // Bevel & bright razor edge
    rect(item.x + 3, item.y + 16, item.width - 6, 6, '#b7c3cf');
    rect(item.x + 3, item.y + item.height - 7, item.width - 6, 5, PALETTE.knifeEdge);
    // Hang hole with metal rim
    circle(item.x + item.width - 13, item.y + 26, 4.5, '#3b2416');
    context.strokeStyle = '#8b99a8';
    context.lineWidth = 1.5;
    context.stroke();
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
    roundRect(-5, -item.height / 2, 10, 15, 2.5, PALETTE.handle, INK, 1.6);
    circle(0, -item.height / 2 + 6, 1.6, '#d8b572');
    context.fillStyle = PALETTE.knife;
    context.strokeStyle = '#2a3440';
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(-9, -item.height / 2 + 14);
    context.lineTo(9, -item.height / 2 + 14);
    context.lineTo(0, item.height / 2);
    context.closePath();
    context.fill();
    context.stroke();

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
      context.strokeStyle = `rgba(255,95,70,${0.55 * pulse})`;
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(cx, 66);
      context.lineTo(cx, FIELD.groundY);
      context.stroke();
      context.restore();
      circle(cx, 82, 16, `rgba(229,83,75,${0.95 * pulse})`);
      context.strokeStyle = '#fff8e7';
      context.lineWidth = 2;
      context.stroke();
      text('!', cx, 89, 20, '#fff8e7', 'center', true);
      return;
    }
    if (slowmo) {
      circle(cx, item.y + item.height / 2, 24, 'rgba(99,226,255,0.22)');
    }
    roundRect(cx - 4.5, item.y, 9, 16, 2.5, PALETTE.handle, INK, 1.5);
    roundRect(cx - 10, item.y + 14, 20, 7, 2.5, PALETTE.knifeDark, '#2a3440', 1.6);
    for (let t = -1; t <= 1; t += 1) {
      roundRect(cx + t * 7 - 1.8, item.y + 20, 3.6, item.height - 20, 1.5, PALETTE.knifeEdge, '#556578', 1);
    }
  }

  /** A haystack the turkey can hide in (S / Down). A spent one lies flat and dull. */
  function drawHaystack(stack, hidden, elapsed) {
    const gy = FIELD.groundY;
    const spent = stack.uses <= 0;
    const w = spent ? 118 : 130;
    const h = spent ? 34 : 62;
    const cx = stack.x;
    context.save();
    context.globalAlpha = spent ? 0.55 : 1;
    // Mound
    context.fillStyle = spent ? '#b98d3e' : PALETTE.hay;
    context.strokeStyle = '#7a5210';
    context.lineWidth = 2.4;
    context.beginPath();
    context.moveTo(cx - w / 2, gy + 2);
    context.quadraticCurveTo(cx - w / 2, gy - h, cx, gy - h - 6);
    context.quadraticCurveTo(cx + w / 2, gy - h, cx + w / 2, gy + 2);
    context.closePath();
    context.fill();
    context.stroke();
    // Straw strokes
    context.strokeStyle = PALETTE.hayShade;
    context.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      context.beginPath();
      context.moveTo(cx + i * 18, gy - 8);
      context.quadraticCurveTo(cx + i * 22, gy - h * 0.55, cx + i * 14, gy - h * 0.85);
      context.stroke();
    }
    if (hidden) {
      // A feather tuft pokes out of the mound the turkey is hiding in.
      const sway = Math.sin(elapsed * 6) * 3;
      context.fillStyle = PALETTE.feather;
      context.strokeStyle = '#b9881d';
      context.lineWidth = 1.6;
      context.beginPath();
      context.ellipse(cx + sway, gy - h - 12, 6, 14, -0.3, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      roundRect(cx - 34, gy - h - 42, 68, 20, 10, 'rgba(36,18,11,0.8)', 'rgba(232,163,60,0.7)', 1.5);
      text('HIDDEN', cx, gy - h - 27, 12, '#ffe9a8', 'center', true);
    } else if (!spent) {
      roundRect(cx - 30, gy - h - 30, 60, 18, 9, 'rgba(36,18,11,0.62)', 'rgba(232,163,60,0.5)', 1.2);
      text('HIDE [S]', cx, gy - h - 17, 11, '#ffe9a8', 'center', true);
    }
    context.restore();
  }

  function drawPumpkin(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const r = item.width / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.angle);
    // Round orange body with ribs
    context.fillStyle = '#e86f1e';
    context.strokeStyle = '#7a3410';
    context.lineWidth = 2.4;
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.strokeStyle = 'rgba(122,52,16,0.55)';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.ellipse(i * r * 0.45, 0, r * 0.32, r * 0.92, 0, 0, Math.PI * 2);
      context.stroke();
    }
    // Carved jack-o'-lantern face
    context.fillStyle = '#2b140b';
    context.beginPath();
    context.moveTo(-16, -8);
    context.lineTo(-8, -14);
    context.lineTo(-2, -7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(16, -8);
    context.lineTo(8, -14);
    context.lineTo(2, -7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-14, 8);
    context.quadraticCurveTo(0, 18, 14, 8);
    context.quadraticCurveTo(7, 12, 0, 10);
    context.quadraticCurveTo(-7, 12, -14, 8);
    context.closePath();
    context.fill();
    // Glowing eyes and grin
    context.fillStyle = '#ffd447';
    context.beginPath();
    context.moveTo(-14, -8);
    context.lineTo(-8, -12);
    context.lineTo(-4, -7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(14, -8);
    context.lineTo(8, -12);
    context.lineTo(4, -7);
    context.closePath();
    context.fill();
    // Woody stem
    context.fillStyle = '#5d7a2e';
    context.strokeStyle = INK;
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(-5, -r + 4);
    context.quadraticCurveTo(0, -r - 10, 6, -r - 6);
    context.lineTo(2, -r + 4);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
    // Ground shadow
    context.fillStyle = 'rgba(30,15,8,0.28)';
    context.beginPath();
    context.ellipse(cx, FIELD.groundY + 5, r * 0.9, 5, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawDart(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.save();
    context.translate(cx, cy);
    // Shaft
    context.strokeStyle = '#8a5a28';
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-18, 0);
    context.lineTo(14, 0);
    context.stroke();
    // Steel head
    context.fillStyle = PALETTE.knife;
    context.strokeStyle = '#2a3440';
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(14, -5);
    context.lineTo(26, 0);
    context.lineTo(14, 5);
    context.closePath();
    context.fill();
    context.stroke();
    // Fletching
    context.fillStyle = '#e53e38';
    context.beginPath();
    context.moveTo(-18, 0);
    context.lineTo(-26, -7);
    context.lineTo(-24, 0);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-18, 0);
    context.lineTo(-26, 7);
    context.lineTo(-24, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCorn(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 5 + item.bobPhase) * 2.5;
    // Silk tassel at top
    context.strokeStyle = '#c47b2b';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(cx, cy - 14);
    context.lineTo(cx - 3, cy - 20);
    context.moveTo(cx + 1, cy - 14);
    context.lineTo(cx + 4, cy - 19);
    context.stroke();

    // Plump golden cob with outline
    context.fillStyle = PALETTE.corn;
    context.strokeStyle = '#6a4308';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(cx, cy, 10.5, 15.5, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    // Kernel grid texture
    context.fillStyle = PALETTE.cornDark;
    for (let r = -1; r <= 1; r += 1) {
      for (let k = -1; k <= 1; k += 1) {
        circle(cx + k * 4.4, cy + r * 6.2, 2, r === 0 && k === 0 ? '#fff4b5' : PALETTE.cornDark);
      }
    }

    // Layered green husks wrapping the bottom
    context.fillStyle = PALETTE.cornHusk;
    context.strokeStyle = '#2d571b';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(cx - 2, cy + 16);
    context.quadraticCurveTo(cx - 15, cy + 14, cx - 16, cy + 3);
    context.quadraticCurveTo(cx - 8, cy + 9, cx - 4, cy + 12);
    context.closePath();
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(cx + 2, cy + 16);
    context.quadraticCurveTo(cx + 15, cy + 14, cx + 16, cy + 3);
    context.quadraticCurveTo(cx + 8, cy + 9, cx + 4, cy + 12);
    context.closePath();
    context.fill();
    context.stroke();
  }

  function drawGoldCorn(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 5 + item.bobPhase) * 2.5;
    const pulse = 1 + 0.08 * Math.sin(elapsed * 8);
    circle(cx, cy, 34 * pulse, 'rgba(255,215,0,0.34)');

    context.fillStyle = PALETTE.goldCornDark;
    context.strokeStyle = '#6e4900';
    context.lineWidth = 2.2;
    context.beginPath();
    context.ellipse(cx, cy, 16, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.fillStyle = PALETTE.goldCorn;
    context.beginPath();
    context.ellipse(cx - 1, cy - 1, 12.5, 18, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = '#fff9d6';
    for (let r = -1; r <= 1; r += 1) {
      for (let k = -1; k <= 1; k += 1) {
        circle(cx + k * 5.2, cy + r * 7.8, 2.3, '#fff9d6');
      }
    }

    // Golden-green husks
    context.fillStyle = '#82be3c';
    context.strokeStyle = '#3b6414';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(cx - 2, cy + 21);
    context.quadraticCurveTo(cx - 20, cy + 18, cx - 21, cy + 5);
    context.quadraticCurveTo(cx - 10, cy + 13, cx - 4, cy + 16);
    context.closePath();
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(cx + 2, cy + 21);
    context.quadraticCurveTo(cx + 20, cy + 18, cx + 21, cy + 5);
    context.quadraticCurveTo(cx + 10, cy + 13, cx + 4, cy + 16);
    context.closePath();
    context.fill();
    context.stroke();

    text('+50', cx, cy - 28, 18, PALETTE.goldCorn, 'center', true, true);
  }

  function drawShield(item, elapsed) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(elapsed * 4.5 + item.bobPhase) * 2.5;
    circle(cx, cy, 26, 'rgba(255,248,231,0.24)');
    context.strokeStyle = 'rgba(255,248,231,0.92)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 23, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.feather;
    context.strokeStyle = '#b9881d';
    context.lineWidth = 1.8;
    context.beginPath();
    context.ellipse(cx, cy, 8.5, 17, -0.5, 0, Math.PI * 2);
    context.fill();
    context.stroke();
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
    context.ellipse(cx, cy, 12.5, 17, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.slowmo;
    context.beginPath();
    context.ellipse(cx, cy, 9.5, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#fff';
    context.lineWidth = 2.2;
    context.lineCap = 'round';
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
    context.strokeStyle = '#8b1420';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx, cy + 12);
    context.bezierCurveTo(cx - 18, cy - 2, cx - 10, cy - 16, cx, cy - 6);
    context.bezierCurveTo(cx + 10, cy - 16, cx + 18, cy - 2, cx, cy + 12);
    context.fill();
    context.stroke();
    circle(cx - 5, cy - 5, 2.5, 'rgba(255,255,255,0.55)');
    text('+1♥', cx, cy - 22, 15, '#fff', 'center', true, true);
  }

  /** Find normalized look vector in the turkey's local facing frame toward the nearest hazard. */
  function findLookTarget(player, state, cx, headY, dir) {
    let bestDist = Infinity;
    let bestDx = 0.5;
    let bestDy = -0.2;
    for (let i = 0; i < state.items.length; i += 1) {
      const it = state.items[i];
      if (!it.active || !isHazard(it.kind) || it.warnTimer > 0) continue;
      const ix = it.x + it.width / 2;
      const iy = it.y + it.height / 2;
      const dx = ix - cx;
      const dy = iy - headY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist) {
        bestDist = d2;
        bestDx = dx * dir;
        bestDy = dy;
      }
    }
    const len = Math.hypot(bestDx, bestDy) || 1;
    return { lx: bestDx / len, ly: bestDy / len };
  }

  function drawTurkeyFoot(x, y, strideLift, color, outline) {
    context.save();
    context.translate(x, y);
    context.rotate(strideLift * 0.25);
    context.strokeStyle = outline;
    context.lineWidth = 5.6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(10, 1);
    context.moveTo(0, 0);
    context.lineTo(7, -4);
    context.moveTo(0, 0);
    context.lineTo(-5, 1);
    context.stroke();
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(10, 1);
    context.moveTo(0, 0);
    context.lineTo(7, -4);
    context.moveTo(0, 0);
    context.lineTo(-5, 1);
    context.stroke();
    context.restore();
  }

  function drawFeatherPaddle(length, halfWidth, fill, flip) {
    context.fillStyle = fill;
    context.strokeStyle = INK;
    context.lineWidth = 2.2;
    context.beginPath();
    context.moveTo(0, 0);
    context.bezierCurveTo(-halfWidth * 0.7, -length * 0.35, -halfWidth, -length * 0.85, 0, -length);
    context.bezierCurveTo(halfWidth, -length * 0.85, halfWidth * 0.7, -length * 0.35, 0, 0);
    context.closePath();
    context.fill();
    context.stroke();

    // Cream band & dark eye tip
    context.fillStyle = '#fff1d0';
    context.beginPath();
    context.ellipse(0, -length * 0.78, halfWidth * 0.62, length * 0.12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3d190c';
    context.beginPath();
    context.ellipse(0, -length * 0.86, halfWidth * 0.36, length * 0.06, 0, 0, Math.PI * 2);
    context.fill();

    // Central quill shaft
    context.strokeStyle = 'rgba(255,244,218,0.45)';
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(0, -4);
    context.lineTo(0, -length * 0.68 * (flip || 1));
    context.stroke();
  }

  function drawTurkey(player, state) {
    const cx = player.x + player.width / 2;
    const ground = FIELD.groundY;
    const baseY = ground + player.hopY;
    const dir = player.facing || 1;
    const stride = Math.sin(player.stride);
    const panic = player.nearDanger || state.lives === 1;
    const proud = player.proudTimer > 0 && !panic && state.lives > 0;
    const knocked = state.lives === 0;
    const flapSpeed = panic ? 28 : proud ? 18 : 12;
    const wingFlap = Math.sin(state.elapsed * flapSpeed);
    const { lx, ly } = findLookTarget(player, state, cx, baseY - 62, dir);

    // Ground shadow beneath turkey
    const shadowScale = Math.max(0.62, 1 + player.hopY / 85);
    context.fillStyle = 'rgba(28,14,7,0.3)';
    context.beginPath();
    context.ellipse(cx, ground + 6, 36 * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.translate(cx, baseY);
    context.rotate(knocked ? -0.18 * dir : player.lean);
    context.scale(player.squashX * dir, player.squashY);

    // Far running leg
    const farFootX = -8 - stride * 12;
    const farFootY = 2 - Math.max(0, stride) * 7;
    context.lineCap = 'round';
    context.strokeStyle = '#8b3e07';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(-4, -12);
    context.lineTo(farFootX - 3, -3);
    context.lineTo(farFootX, farFootY);
    context.stroke();
    context.strokeStyle = '#db7c19';
    context.lineWidth = 4.2;
    context.stroke();
    drawTurkeyFoot(farFootX, farFootY, -stride, '#db7c19', '#8b3e07');

    // Layered fan tail feathers (outer row of 7 + inner row of 5)
    const flare = panic ? 0.08 : 0;
    context.save();
    context.translate(-12, -26);
    for (let i = 0; i < TAIL_OUTER.length; i += 1) {
      const t = i / (TAIL_OUTER.length - 1);
      const ang = -1.68 + t * (1.76 + flare) + Math.sin(state.elapsed * 6 + i) * 0.03;
      context.save();
      context.rotate(ang);
      drawFeatherPaddle(47 + (i % 2) * 3, 10.5, TAIL_OUTER[i], 1);
      context.restore();
    }
    for (let i = 0; i < TAIL_INNER.length; i += 1) {
      const t = i / (TAIL_INNER.length - 1);
      const ang = -1.48 + t * 1.38 + Math.sin(state.elapsed * 7 + i * 0.7) * 0.03;
      context.save();
      context.rotate(ang);
      drawFeatherPaddle(31, 8.5, TAIL_INNER[i], 1);
      context.restore();
    }
    context.restore();

    // Plump brown body with sculpted chest & rump
    const bodyGrad = context.createRadialGradient(8, -32, 6, 0, -24, 34);
    bodyGrad.addColorStop(0, '#ac6435');
    bodyGrad.addColorStop(0.55, '#824420');
    bodyGrad.addColorStop(1, '#542811');
    context.fillStyle = bodyGrad;
    context.strokeStyle = INK;
    context.lineWidth = 2.8;
    context.beginPath();
    context.moveTo(-26, -24);
    context.bezierCurveTo(-30, -42, -10, -50, 12, -45);
    context.bezierCurveTo(28, -42, 32, -24, 24, -12);
    context.bezierCurveTo(14, -4, -16, -4, -26, -24);
    context.closePath();
    context.fill();
    context.stroke();

    // Warm breast patch & scalloped feather texture arcs
    context.fillStyle = 'rgba(210,142,88,0.34)';
    context.beginPath();
    context.ellipse(15, -24, 11, 14, 0.25, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = '#4c220e';
    context.lineWidth = 2;
    const scallops = [
      [-10, -28], [-1, -28], [8, -28],
      [-14, -20], [-4, -20], [6, -20], [15, -21],
      [-6, -13], [4, -13],
    ];
    for (let i = 0; i < scallops.length; i += 1) {
      const [fx, fy] = scallops[i];
      context.beginPath();
      context.arc(fx, fy, 4.6, 0.15, Math.PI - 0.15);
      context.stroke();
    }

    // Near running orange leg
    const nearFootX = 6 + stride * 12;
    const nearFootY = 3 - Math.max(0, -stride) * 7;
    context.strokeStyle = '#9b4608';
    context.lineWidth = 7.4;
    context.beginPath();
    context.moveTo(5, -12);
    context.lineTo(nearFootX - 3, -3);
    context.lineTo(nearFootX, nearFootY);
    context.stroke();
    context.strokeStyle = '#f79c24';
    context.lineWidth = 4.5;
    context.stroke();
    drawTurkeyFoot(nearFootX, nearFootY, stride, '#f79c24', '#9b4608');

    // Flapping wing on flank
    context.save();
    context.translate(-2, -29);
    context.rotate((proud ? -0.35 : 0) + wingFlap * (panic ? 0.34 : 0.2));
    context.fillStyle = '#975229';
    context.strokeStyle = INK;
    context.lineWidth = 2.4;
    context.beginPath();
    context.moveTo(6, -5);
    context.bezierCurveTo(-8, -11, -25, -4, -23, 6);
    context.bezierCurveTo(-18, 12, -10, 12, -5, 9);
    context.bezierCurveTo(-1, 11, 6, 7, 6, -5);
    context.closePath();
    context.fill();
    context.stroke();
    // Lighter wing covert highlight
    context.fillStyle = '#bd7545';
    context.beginPath();
    context.ellipse(-6, 0, 9, 4.2, -0.2, 0, Math.PI * 2);
    context.fill();
    context.restore();

    // Neck collar tuft
    context.fillStyle = '#e7c69c';
    context.strokeStyle = INK;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(4, -44);
    context.lineTo(9, -39);
    context.lineTo(15, -43);
    context.lineTo(20, -38);
    context.lineTo(24, -45);
    context.closePath();
    context.fill();
    context.stroke();

    // Pale turkey neck & head
    context.fillStyle = PALETTE.head;
    context.strokeStyle = INK;
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(7, -43);
    context.quadraticCurveTo(6, -61, 12, -68);
    context.arc(17, -61, 13.5, Math.PI * 1.15, Math.PI * 0.28);
    context.quadraticCurveTo(22, -48, 22, -43);
    context.closePath();
    context.fill();
    context.stroke();

    // Subtle neck shading & caruncle bumps
    circle(13, -47, 2.8, '#e86a62');
    circle(17, -45, 2.4, '#e86a62');

    // Red bouncy wattle under chin
    const wattleSwing = Math.sin(state.elapsed * 11 + player.stride * 0.5) * 2.2;
    context.fillStyle = PALETTE.wattle;
    context.strokeStyle = INK;
    context.lineWidth = 2.1;
    context.beginPath();
    context.ellipse(22 + wattleSwing * 0.3, -45, 4.8, 9.5, -0.15 + wattleSwing * 0.04, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    circle(21 + wattleSwing * 0.3, -48, 1.6, '#ff8f87');

    // Yellow beak (opens wide in squawk when panicked, proud grin on pickup)
    const jawDrop = panic ? 5.5 : 0;
    context.fillStyle = '#d98916';
    context.strokeStyle = INK;
    context.lineWidth = 2.1;
    // Lower mandible
    context.beginPath();
    context.moveTo(27, -57);
    context.lineTo(39, -54 + jawDrop);
    context.lineTo(27, -51 + jawDrop * 0.7);
    context.closePath();
    context.fill();
    context.stroke();
    if (panic) {
      context.fillStyle = '#6b1818';
      context.beginPath();
      context.moveTo(28, -57);
      context.lineTo(37, -55);
      context.lineTo(36, -51);
      context.closePath();
      context.fill();
    }
    // Upper mandible
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(26, -63);
    context.quadraticCurveTo(38, -62, 42, -55);
    context.lineTo(26, -56);
    context.closePath();
    context.fill();
    context.stroke();

    // Fleshy red snood draping over upper beak
    context.fillStyle = '#dc3933';
    context.strokeStyle = INK;
    context.lineWidth = 1.8;
    context.beginPath();
    context.moveTo(24, -67);
    context.quadraticCurveTo(33, -68, 32, -59);
    context.quadraticCurveTo(28, -58, 26, -63);
    context.closePath();
    context.fill();
    context.stroke();

    // Expressive white eyes with danger-tracking pupils
    const eyeScale = panic ? 1.18 : 1;
    // Far eye peek
    context.fillStyle = '#fff';
    context.strokeStyle = INK;
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(23.5, -65, 4.2 * eyeScale, 5.1 * eyeScale, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    // Main front eye
    context.beginPath();
    context.ellipse(16, -64, 6.2 * eyeScale, 7.2 * eyeScale, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    if (knocked) {
      // Dizzy X eyes when caught
      context.strokeStyle = INK;
      context.lineWidth = 2.2;
      context.beginPath();
      context.moveTo(13, -67);
      context.lineTo(19, -61);
      context.moveTo(19, -67);
      context.lineTo(13, -61);
      context.stroke();
    } else if (proud) {
      // Proud confident pupils + rosy cheek + happy brow + sparkle
      circle(17.5, -64, 3.2, '#140c08');
      circle(18.6, -65.5, 1.3, '#fff');
      circle(24.5, -65, 2.3, '#140c08');
      circle(25.2, -66, 0.9, '#fff');
      // Confident tilted eyebrows
      context.strokeStyle = INK;
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(10, -72);
      context.lineTo(20, -70);
      context.stroke();
      // Rosy proud cheek
      circle(14, -55, 3.2, 'rgba(255,110,105,0.55)');
    } else {
      // Pupils look directly at nearest danger (or ahead if safe)
      const pOffX = lx * (panic ? 2.6 : 2.3);
      const pOffY = ly * (panic ? 3.0 : 2.5);
      const pRadius = panic ? 2.2 : 3.1;
      circle(16 + pOffX, -64 + pOffY, pRadius, '#120a07');
      circle(16.8 + pOffX, -65 + pOffY, panic ? 0.9 : 1.2, '#fff');
      circle(23.5 + pOffX * 0.7, -65 + pOffY * 0.7, pRadius * 0.72, '#120a07');

      // Worried vs determined eyebrows
      context.strokeStyle = INK;
      context.lineWidth = 2.3;
      context.beginPath();
      if (panic) {
        context.moveTo(10, -71);
        context.lineTo(19, -74);
        // Sweat drop near brow
        context.stroke();
        context.fillStyle = '#6fe5ff';
        context.strokeStyle = '#1b6d8a';
        context.lineWidth = 1.4;
        context.beginPath();
        context.moveTo(4, -73);
        context.quadraticCurveTo(0, -65, 4, -63);
        context.quadraticCurveTo(8, -65, 4, -73);
        context.fill();
        context.stroke();
      } else {
        context.moveTo(10, -73);
        context.lineTo(21, -70);
        context.stroke();
      }
    }

    context.restore();

    // Active Feather Shield bubble
    if (state.shield) {
      const pulse = 1 + 0.04 * Math.sin(state.elapsed * 7);
      context.strokeStyle = 'rgba(255,248,231,0.88)';
      context.lineWidth = 3.2;
      context.fillStyle = 'rgba(255,248,231,0.14)';
      context.beginPath();
      context.arc(cx, baseY - 34, 54 * pulse, 0, Math.PI * 2);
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
      } else if (p.kind === PARTICLE_CONFETTI) {
        context.translate(p.x, p.y);
        context.rotate(p.rot);
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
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
    // Haystacks sit on the ground; the one hiding the turkey is drawn over it.
    for (let i = 0; i < state.haystacks.length; i += 1) {
      if (i !== state.hidingStack) drawHaystack(state.haystacks[i], false, state.elapsed);
    }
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
      else if (item.kind === KIND_PUMPKIN) drawPumpkin(item);
      else if (item.kind === KIND_DART) drawDart(item);
      else drawKnife(item, slowmo);
    }

    const player = state.player;
    if (!state.hidden && (state.lives === 0 || player.invulnerable === 0 || Math.floor(player.invulnerable * 12) % 2 === 1)) {
      drawTurkey(player, state);
    }
    if (state.hidden && state.hidingStack >= 0) {
      drawHaystack(state.haystacks[state.hidingStack], true, state.elapsed);
    }

    drawParticles(state);

    if (slowmo) {
      context.strokeStyle = 'rgba(99,226,255,0.45)';
      context.lineWidth = 10;
      context.strokeRect(5, 5, FIELD.width - 10, FIELD.height - 10);
    }

    if (state.flash > 0) {
      context.save();
      context.globalAlpha = Math.min(0.45, state.flash);
      rect(0, 0, FIELD.width, FIELD.height, state.flashColor);
      context.restore();
    }

    if (state.bannerTimer > 0 && state.bannerText) {
      const alpha = Math.min(1, state.bannerTimer * 1.4);
      context.save();
      context.globalAlpha = alpha;
      roundRect(FIELD.width / 2 - 200, 74, 400, 68, 12, 'rgba(35,20,14,0.86)', PALETTE.panelEdge, 2.5);
      text(state.bannerText, FIELD.width / 2, 106, 26, PALETTE.goldCorn, 'center', true, true);
      text(state.bannerSub, FIELD.width / 2, 130, 16, PALETTE.text, 'center', false, false);
      context.restore();
    }
  }

  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);

    let sx = 0;
    let sy = 0;
    if (state.shake > 0.1 && screen === SCREEN_PLAY) {
      sx = Math.sin(state.elapsed * 73) * state.shake;
      sy = Math.cos(state.elapsed * 91) * state.shake * 0.7;
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawField(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, hitTestHud: () => null };
}
