// Boot and fixed-timestep loop: reads input, advances the world in 1/60s steps, triggers
// procedural WebAudio feedback, persists best score, paints the 2D canvas, and syncs the HTML UI.
// ?seed=N fixes the random seed; ?shot=start|play|end|powerups stages deterministic screenshots.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  comboMultiplier,
  createWorld,
  EVENT_BLOCKED,
  EVENT_CORN,
  EVENT_FEINT,
  EVENT_FLAP,
  EVENT_GOLD,
  EVENT_HEART,
  EVENT_HIDE,
  EVENT_HIT,
  EVENT_JUMP,
  EVENT_LEVEL,
  EVENT_MILESTONE,
  EVENT_NEARMISS,
  EVENT_OVER,
  EVENT_SHIELD,
  EVENT_SLOWMO,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createUi } from './ui.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage unavailable in private windows; keep best score for this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const noop = () => {};
  const ui = createUi({ onStart: noop, onPauseToggle: noop, onMuteToggle: noop, onRestart: noop });
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    ui.update(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    input.takeJump();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${LIVES} lives.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function togglePause() {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function toggleMute() {
    audio.unlock();
    const muted = audio.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound enabled.');
  }

  const ui = createUi({
    onStart: startGame,
    onPauseToggle: togglePause,
    onMuteToggle: toggleMute,
    onRestart: startGame,
  });

  const input = createInput(canvas, (fx, fy) => {
    audio.unlock();
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const btn = renderer.hitTestHud(fx, fy);
      if (btn === 'mute') {
        toggleMute();
        return true;
      }
      if (btn === 'pause') {
        togglePause();
        return true;
      }
    }
    return false;
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      toggleMute();
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PAUSED || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      togglePause();
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      togglePause();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, true);
      return;
    }
    const events = world.step(
      STEP,
      input.direction(world.state.player.x + world.state.player.width / 2),
      false,
      input.takeJump(),
      input.hideHeld(),
    );
    if (events & EVENT_OVER) {
      audio.over();
      endGame();
      return;
    }
    if (events & EVENT_BLOCKED) {
      audio.blocked();
      announce('Feather shield blocked the knife!');
    } else if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_GOLD) {
      audio.gold();
      announce('Golden corn!');
    } else if (events & EVENT_CORN) {
      audio.corn(world.state.combo);
    }
    if (events & EVENT_SHIELD) {
      audio.shield();
      announce('Feather shield active!');
    }
    if (events & EVENT_SLOWMO) {
      audio.slowmo();
      announce('Slow-mo active!');
    }
    if (events & EVENT_HEART) {
      audio.heart();
      announce('Extra life!');
    }
    if (events & EVENT_NEARMISS) {
      audio.nearMiss();
    }
    if (events & EVENT_LEVEL) {
      audio.levelUp();
      announce(`Level ${world.state.level}!`);
    } else if (events & EVENT_MILESTONE) {
      audio.milestone();
    }
    if (events & EVENT_JUMP) {
      audio.flap(1.25);
    }
    if (events & EVENT_HIDE) {
      audio.hide();
      announce('Hidden in the haystack!');
    }
    if (events & EVENT_FEINT) {
      audio.feint();
      announce('Feint! He fakes one way — go the other!');
    }
    if (events & EVENT_FLAP) {
      audio.flap(0.9 + comboMultiplier(world.state.combo) * 0.05);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const realDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    // Near-miss slow motion: while hitstop lasts, the world runs at 0.3x speed.
    if (world.state.hitstop > 0) world.state.hitstop = Math.max(0, world.state.hitstop - realDt);
    accumulator += realDt * (world.state.hitstop > 0 ? 0.3 : 1);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
    ui.update(world.state, screen, best, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Turkey Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
