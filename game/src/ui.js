// HTML/CSS overlay controller: keeps the HUD, Title, Pause, and Game Over screens synced
// with the simulation state without touching DOM nodes unless a displayed value changed.
import { COMBO, LIVES, SLOWMO, zoneForLevel } from './config.js';
import { comboMultiplier } from './world.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';

export function createUi({ onStart, onPauseToggle, onMuteToggle, onRestart }) {
  const hud = document.getElementById('hud');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const hudComboText = document.getElementById('hud-combo-text');
  const hudComboBar = document.getElementById('hud-combo-bar');
  const hudDistance = document.getElementById('hud-distance');
  const hudLevel = document.getElementById('hud-level');
  const hudShield = document.getElementById('hud-shield');
  const hudHide = document.getElementById('hud-hide');
  const hudHideText = document.getElementById('hud-hide-text');
  const hudSlowmo = document.getElementById('hud-slowmo');
  const hudSlowmoBar = document.getElementById('hud-slowmo-bar');
  const hudLives = Array.from(document.querySelectorAll('#hud-lives .heart'));
  const hudMuteBtn = document.getElementById('btn-mute');
  const hudMuteLabel = document.getElementById('hud-mute-label');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const hudPauseBtn = document.getElementById('btn-pause');

  const titleScreen = document.getElementById('title-screen');
  const titleBest = document.getElementById('title-best');
  const titleBestVal = document.getElementById('title-best-val');
  const btnStart = document.getElementById('btn-start');
  const btnTitleMute = document.getElementById('btn-title-mute');

  const pauseScreen = document.getElementById('pause-screen');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseMute = document.getElementById('btn-pause-mute');

  const overScreen = document.getElementById('over-screen');
  const overNewBest = document.getElementById('over-new-best');
  const overScore = document.getElementById('over-score');
  const overBest = document.getElementById('over-best');
  const overDistance = document.getElementById('over-distance');
  const overLevel = document.getElementById('over-level');
  const overCorn = document.getElementById('over-corn');
  const overCombo = document.getElementById('over-combo');
  const overClose = document.getElementById('over-close');
  const btnOverRestart = document.getElementById('btn-over-restart');
  const btnOverMute = document.getElementById('btn-over-mute');

  function bindBtn(el, handler) {
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      el.blur();
      handler();
    });
  }

  bindBtn(btnStart, onStart);
  bindBtn(btnTitleMute, onMuteToggle);
  bindBtn(hudMuteBtn, onMuteToggle);
  bindBtn(hudPauseBtn, onPauseToggle);
  bindBtn(btnResume, onPauseToggle);
  bindBtn(btnPauseRestart, onRestart);
  bindBtn(btnPauseMute, onMuteToggle);
  bindBtn(btnOverRestart, onRestart);
  bindBtn(btnOverMute, onMuteToggle);

  titleScreen.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    onStart();
  });
  pauseScreen.addEventListener('click', (e) => {
    if (e.target.closest('.card')) return;
    onPauseToggle();
  });

  const last = {
    screen: null,
    score: null,
    distance: null,
    level: null,
    lives: null,
    shield: null,
    hideKey: null,
    comboKey: null,
    comboPct: null,
    slowmoActive: null,
    slowmoPct: null,
    best: null,
    muted: null,
    overKey: null,
  };

  function update(state, screen, best, muted) {
    if (screen !== last.screen) {
      last.screen = screen;
      hud.classList.toggle('hidden', screen === SCREEN_TITLE);
      titleScreen.classList.toggle('hidden', screen !== SCREEN_TITLE);
      pauseScreen.classList.toggle('hidden', screen !== SCREEN_PAUSED);
      overScreen.classList.toggle('hidden', screen !== SCREEN_OVER);
      last.overKey = null;
    }

    if (muted !== last.muted) {
      last.muted = muted;
      const soundLabel = muted ? 'Sound: Muted' : 'Sound: On';
      hudMuteBtn.classList.toggle('muted', muted);
      hudMuteLabel.textContent = muted ? 'Muted' : 'Mute';
      iconSoundOn.classList.toggle('hidden', muted);
      iconSoundOff.classList.toggle('hidden', !muted);
      btnTitleMute.textContent = soundLabel;
      btnPauseMute.textContent = soundLabel;
      btnOverMute.textContent = soundLabel;
    }

    if (screen === SCREEN_TITLE) {
      if (best !== last.best) {
        last.best = best;
        titleBest.classList.toggle('hidden', best <= 0);
        if (best > 0) titleBestVal.textContent = String(best);
      }
      return;
    }

    if (state.score !== last.score) {
      last.score = state.score;
      hudScore.textContent = String(state.score);
    }

    if (state.distance !== last.distance) {
      last.distance = state.distance;
      hudDistance.textContent = `${state.distance} m`;
    }

    if (state.level !== last.level) {
      last.level = state.level;
      hudLevel.textContent = `Level ${state.level} · ${zoneForLevel(state.level).name}`;
    }

    // Haystack hides left: one pill, live count, and a lit state while hidden.
    const hideUses = state.haystacks.reduce((sum, stack) => sum + stack.uses, 0);
    const hideKey = `${state.hidden ? 'hidden' : hideUses}`;
    if (hideKey !== last.hideKey) {
      last.hideKey = hideKey;
      const show = state.hidden || hideUses > 0;
      hudHide.classList.toggle('hidden', !show);
      hudHide.classList.toggle('hide-active', state.hidden);
      hudHideText.textContent = state.hidden ? 'HIDDEN!' : `HAYSTACK x${hideUses}`;
    }

    if (state.lives !== last.lives) {
      last.lives = state.lives;
      for (let i = 0; i < LIVES; i += 1) {
        hudLives[i].classList.toggle('lost', i >= state.lives);
      }
    }

    if (state.shield !== last.shield) {
      last.shield = state.shield;
      hudShield.classList.toggle('hidden', !state.shield);
    }

    const comboActive = state.combo >= 2;
    const comboKey = comboActive ? state.combo : 0;
    if (comboKey !== last.comboKey) {
      last.comboKey = comboKey;
      hudCombo.classList.toggle('hidden', !comboActive);
      if (comboActive) {
        hudComboText.textContent = `x${comboMultiplier(state.combo)} COMBO (${state.combo})`;
      }
    }
    if (comboActive) {
      const pct = Math.round(Math.max(0, Math.min(1, state.comboTimer / COMBO.window)) * 100);
      if (pct !== last.comboPct) {
        last.comboPct = pct;
        hudComboBar.style.width = `${pct}%`;
      }
    }

    const slowmoActive = state.slowmoLeft > 0;
    if (slowmoActive !== last.slowmoActive) {
      last.slowmoActive = slowmoActive;
      hudSlowmo.classList.toggle('hidden', !slowmoActive);
    }
    if (slowmoActive) {
      const pct = Math.round(Math.max(0, Math.min(1, state.slowmoLeft / SLOWMO.duration)) * 100);
      if (pct !== last.slowmoPct) {
        last.slowmoPct = pct;
        hudSlowmoBar.style.width = `${pct}%`;
      }
    }

    if (screen === SCREEN_OVER) {
      const overKey = `${state.score}:${best}`;
      if (overKey !== last.overKey) {
        last.overKey = overKey;
        const isNewBest = state.score > 0 && state.score >= best;
        overNewBest.classList.toggle('hidden', !isNewBest);
        overScore.textContent = String(state.score);
        overBest.textContent = String(best);
        overDistance.textContent = `${state.distance} m`;
        overLevel.textContent = String(state.level);
        const totalCorn = state.cornCount + state.goldCount;
        overCorn.textContent = state.goldCount > 0 ? `${totalCorn} (${state.goldCount} gold)` : String(totalCorn);
        overCombo.textContent = `x${comboMultiplier(state.maxCombo)} (${state.maxCombo})`;
        overClose.textContent = String(state.nearMisses);
      }
    }
  }

  return { update };
}
