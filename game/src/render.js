// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour.
// A warm Thanksgiving sunset farm: barn, fence, hay, a farmer chasing from the left and a
// brick oven glowing on the right, a big feathered turkey, shiny carving knives and corn cobs.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_CORN, KIND_GOLD_CORN, KIND_SHIELD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 134, line: 34, bottom: 70 };
const LIFE_SIZE = 20;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const distanceLabel = cachedLabel('Distance ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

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

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }
  function boldText(value, x, y, size, color, align) {
    const key = `bold${size}`;
    if (!fonts.has(key)) fonts.set(key, `bold ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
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

  function drawKnife(item) {
    const handle = item.height * 0.35;
    rect(item.x + item.width * 0.4, item.y, item.width * 0.2, handle, PALETTE.handle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x, item.y + handle);
    context.lineTo(item.x + item.width, item.y + handle);
    context.lineTo(item.x + item.width / 2, item.y + item.height);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.knifeEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(item.x + item.width * 0.25, item.y + handle + 4);
    context.lineTo(item.x + item.width / 2, item.y + item.height - 4);
    context.stroke();
  }

  function drawCorn(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 10, cy + 12);
    context.lineTo(cx - 16, cy + 22);
    context.lineTo(cx - 4, cy + 16);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + 10, cy + 12);
    context.lineTo(cx + 16, cy + 22);
    context.lineTo(cx + 4, cy + 16);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy, 11, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a521';
    for (let r = -1; r <= 1; r += 1) {
      context.beginPath();
      context.ellipse(cx, cy + r * 8, 8, 2.5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Golden corn: bigger than ordinary corn, glowing, worth +50 — the rare catch. */
  function drawGoldCorn(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.fillStyle = 'rgba(255,215,0,0.35)';
    context.beginPath();
    context.arc(cx, cy, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.goldCornDark;
    context.beginPath();
    context.ellipse(cx, cy, 17, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.goldCorn;
    context.beginPath();
    context.ellipse(cx, cy, 14, 21, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff3c4';
    for (let r = -1; r <= 1; r += 1) {
      context.beginPath();
      context.ellipse(cx, cy + r * 11, 10, 3, 0, 0, Math.PI * 2);
      context.fill();
    }
    boldText('+50', cx, cy - 30, 20, PALETTE.goldCorn, 'center');
  }

  /** Feather shield: a white feather in a soft ring — catching it blocks the next knife. */
  function drawShield(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.strokeStyle = 'rgba(255,248,231,0.8)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 24, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.feather;
    context.beginPath();
    context.ellipse(cx, cy, 9, 18, -0.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.featherQuill;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx + 8, cy + 14);
    context.lineTo(cx - 8, cy - 14);
    context.stroke();
  }

  /** The turkey: a fan of five tail feathers, a plump brown body, head, beak, wattle and legs. */
  function drawTurkey(player) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    for (let i = 0; i < 5; i += 1) {
      const angle = Math.PI + (i / 4) * Math.PI;
      const tx = cx + Math.cos(angle) * 34;
      const ty = base - 14 + Math.sin(angle) * 34;
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.ellipse(tx, ty, 13, 22, angle - Math.PI / 2, 0, Math.PI * 2);
      context.fill();
      circle(tx, ty - 8, 4, '#fff8e7');
    }
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(cx, base - 12, 26, 18, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#a86a35';
    context.beginPath();
    context.ellipse(cx - 8, base - 8, 12, 8, -0.4, 0, Math.PI * 2);
    context.fill();
    // Legs
    context.strokeStyle = '#f2a33c';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx - 10, base - 2);
    context.lineTo(cx - 12, base + 8);
    context.moveTo(cx + 10, base - 2);
    context.lineTo(cx + 12, base + 8);
    context.stroke();
    // Head, beak, wattle, eye
    circle(cx + 14, base - 42, 11, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 24, base - 44);
    context.lineTo(cx + 34, base - 40);
    context.lineTo(cx + 24, base - 36);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(cx + 18, base - 32, 4, 8, 0, 0, Math.PI * 2);
    context.fill();
    circle(cx + 17, base - 46, 2.5, '#222');
  }

  /** The farmer, chasing in from the left, straw hat, red shirt, apron, one arm raised. */
  function drawFarmer(state) {
    const bob = Math.sin(state.elapsed * 8) * 4;
    const x = 28;
    const y = FIELD.groundY - 8 + bob;
    rect(x + 8, y - 62, 34, 44, PALETTE.farmerShirt);
    rect(x + 12, y - 18, 26, 20, '#fff3d6');
    rect(x + 10, y - 18, 30, 46, PALETTE.farmerPants);
    circle(x + 25, y - 72, 14, PALETTE.farmerSkin);
    rect(x + 2, y - 92, 46, 8, PALETTE.farmerHat);
    rect(x + 12, y - 108, 26, 18, PALETTE.farmerHat);
    circle(x + 30, y - 74, 2.5, '#222');
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 40, y - 56);
    context.lineTo(x + 62, y - 78);
    context.stroke();
    // A carving knife in his raised hand
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(x + 58, y - 84);
    context.lineTo(x + 78, y - 96);
    context.lineTo(x + 66, y - 76);
    context.closePath();
    context.fill();
    boldText('FARMER!', x + 25, y - 122, 18, '#fff8e7', 'center');
  }

  /** Brick oven on the right, fire glowing in its mouth, smoke curling up. */
  function drawOven(state) {
    const x = 1150;
    const y = FIELD.groundY;
    const flick = Math.sin(state.elapsed * 9) * 4;
    rect(x - 62, y - 96, 124, 96, PALETTE.oven);
    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.arc(x, y - 38, 30 + flick, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ovenFire;
    context.beginPath();
    context.arc(x, y - 30, 20 + flick, 0, Math.PI * 2);
    context.fill();
    rect(x - 62, y - 104, 124, 12, '#6e3a20');
    circle(x - 40 + Math.sin(state.elapsed * 2) * 6, y - 130, 10, 'rgba(255,247,224,0.75)');
    circle(x - 20 + Math.cos(state.elapsed * 2) * 6, y - 152, 13, 'rgba(255,247,224,0.6)');
    boldText('OVEN', x, y - 116, 16, '#fff8e7', 'center');
  }

  function drawField(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    circle(1080, 110, 52, PALETTE.sun);
    circle(1080, 110, 70, 'rgba(255,243,196,0.35)');
    circle(240, 90, 26, PALETTE.cloud);
    circle(280, 82, 34, PALETTE.cloud);
    circle(700, 130, 22, PALETTE.cloud);
    circle(740, 122, 30, PALETTE.cloud);
    // Distant hills, barn, trees, fence
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 520);
    context.quadraticCurveTo(320, 420, 640, 520);
    context.quadraticCurveTo(960, 600, 1280, 500);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    rect(880, 420, 150, 110, PALETTE.barn);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(870, 420);
    context.lineTo(955, 360);
    context.lineTo(1040, 420);
    context.closePath();
    context.fill();
    rect(940, 460, 30, 70, PALETTE.barnTrim);
    rect(900, 440, 110, 8, PALETTE.barnTrim);
    circle(180, 500, 34, PALETTE.tree);
    circle(220, 520, 26, PALETTE.treeDark);
    rect(196, 520, 8, 30, '#6e4a20');
    circle(620, 490, 28, PALETTE.tree);
    // Hay bales
    circle(420, 620, 26, PALETTE.hay);
    circle(460, 626, 20, PALETTE.hay);
    circle(1000, 630, 22, PALETTE.hay);
    // Fence
    context.fillStyle = PALETTE.fence;
    for (let x = 0; x < FIELD.width; x += 90) rect(x, 596, 8, 68, PALETTE.fence);
    rect(0, 606, FIELD.width, 8, PALETTE.fence);
    rect(0, 636, FIELD.width, 8, PALETTE.fence);
    // Ground
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, 8);
    context.fillStyle = PALETTE.dirt;
    for (let x = 40; x < FIELD.width; x += 130) {
      context.beginPath();
      context.ellipse(x, FIELD.groundY + 30, 22, 5, 0, 0, Math.PI * 2);
      context.fill();
    }

    drawFarmer(state);
    drawOven(state);

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item);
      else if (item.kind === KIND_GOLD_CORN) drawGoldCorn(item);
      else if (item.kind === KIND_SHIELD) drawShield(item);
      else drawKnife(item);
    }

    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) drawTurkey(player);
  }

  function drawHud(state) {
    rect(0, 0, FIELD.width, 58, 'rgba(43,26,18,0.55)');
    context.textBaseline = 'top';
    boldText(scoreLabel(state.score), 24, 14, 28, PALETTE.text, 'left');
    boldText(distanceLabel(state.distance) + ' m', FIELD.width / 2 - 130, 14, 28, PALETTE.text, 'left');
    boldText(levelLabel(state.level), FIELD.width / 2 + 90, 14, 28, PALETTE.text, 'left');
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    if (state.shield) boldText('SHIELD', firstLife - 100, 18, 22, PALETTE.goldCorn, 'right');
    text('Lives', firstLife - 12, 18, 26, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      const y = 22;
      context.fillStyle = life < state.lives ? '#e5534b' : 'rgba(255,248,231,0.3)';
      context.beginPath();
      context.moveTo(x + 10, y + 18);
      context.bezierCurveTo(x - 4, y + 6, x + 2, y - 2, x + 10, y + 6);
      context.bezierCurveTo(x + 18, y - 2, x + 24, y + 6, x + 10, y + 18);
      context.fill();
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(43,26,18,0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    boldText(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    boldText(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving is coming — run, turkey, run!',
    'Dodge the knives. Corn +10, golden corn +50.',
    'A feather shield blocks one knife.',
    'Move with ← → / A D or mouse. Pause: P.',
    '',
  ];
  const PAUSED_LINES = ['The knives will wait for you.'];
  const OVER_LINES = ['', '', ''];

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('🦃 TURKEY RUN', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `Distance ${state.distance} m  •  Level ${state.level}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('Caught for dinner!', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
