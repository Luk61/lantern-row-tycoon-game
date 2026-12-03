// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, the
// dawn summary after each night, the season report, and paused.
//
// ?seed=N fixes the night's weather, events and crowds. ?shot=festival|title|
// build|profit (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_NIGHT_END, EVENT_SALE, EVENT_SEASON_END } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_END_NIGHT, createInput } from './input.js';
import { createRenderer, SCREEN_MORNING, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_REPORT, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

const ui = { selectedSlot: null, selectedCustomer: null, speed: 1, muted: false, help: false, best: 0 };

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
    // Storage can be off (private windows): the best season then lasts this visit only.
  }
}

ui.best = readBest();

function runShot(name) {
  const scene = stageShot(name, world);
  ui.selectedSlot = scene.ui.selectedSlot;
  ui.selectedCustomer = scene.ui.selectedCustomer;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, ui, {
    screen: () => screen,
    onAction,
  });
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startSeason() {
    world.reset();
    world.startNight();
    ui.selectedSlot = null;
    ui.selectedCustomer = null;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Night 1. Click an empty plot to build your first stall.');
  }

  function endNight() {
    const events = world.endNight();
    ui.selectedSlot = null;
    ui.selectedCustomer = null;
    if (events & EVENT_SEASON_END) {
      screen = SCREEN_REPORT;
      const worth = world.state.season.report.netWorth;
      if (worth > ui.best) {
        ui.best = worth;
        saveBest(worth);
      }
      announce(`Season over. Net worth $${worth}.`);
    } else {
      screen = SCREEN_MORNING;
      announce(`Night ${world.state.morning.day} settled.`);
    }
  }

  function onAction(id) {
    sound.unlock();
    if (id === 'title-start') { startSeason(); return; }
    if (id === 'report-again') { screen = SCREEN_TITLE; world.reset(); return; }
    if (id === 'morning-start' || id === 'startNight') {
      world.beginNextNight();
      screen = SCREEN_PLAY;
      if (world.state.night.festival) sound.festival();
      announce(`Night ${world.state.day}. ${world.state.night.festival ? 'Lantern Festival!' : ''}`);
      return;
    }
    if (id === 'endNight') { endNight(); return; }
    if (id === 'speed') {
      ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 3 : 1;
      return;
    }
    if (id === 'sound') { ui.muted = sound.toggleMuted(); return; }
    if (id === 'help') { ui.help = true; return; }
    if (id === 'help-close') { ui.help = false; return; }
    if (id === 'panel-close') { ui.selectedSlot = null; return; }
    if (id.startsWith('slot-')) {
      const index = Number(id.slice(5));
      ui.selectedSlot = index;
      ui.selectedCustomer = null;
      sound.click();
      return;
    }
    if (id.startsWith('build-')) {
      const type = id.slice(6);
      if (ui.selectedSlot === null) return;
      if (world.buildSlot(ui.selectedSlot, type)) sound.build();
      else sound.error();
      return;
    }
    if (ui.selectedSlot === null) return;
    if (id === 'price-down') world.setPrice(ui.selectedSlot, -1);
    else if (id === 'price-up') world.setPrice(ui.selectedSlot, 1);
    else if (id === 'upgrade') {
      if (world.upgradeSlot(ui.selectedSlot)) sound.build();
      else sound.error();
    } else if (id.startsWith('hire-')) {
      if (world.hireStaff(ui.selectedSlot, id.slice(5))) sound.build();
      else sound.error();
    } else if (id === 'fire') world.fireStaff(ui.selectedSlot);
    else if (id === 'sell') {
      world.sellSlot(ui.selectedSlot);
      ui.selectedSlot = null;
    }
    sound.click();
  }

  function handleActions() {
    const actions = input.takeActions();
    input.takeClicks();
    if (ui.help) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) ui.help = false;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (ui.selectedSlot !== null || ui.selectedCustomer !== null) {
        ui.selectedSlot = null;
        ui.selectedCustomer = null;
      }
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startSeason();
      else if (screen === SCREEN_MORNING) onAction('morning-start');
      else if (screen === SCREEN_REPORT) onAction('report-again');
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY && world.state.night.running) endNight();
    }
    if (actions & ACTION_END_NIGHT && screen === SCREEN_PLAY && world.state.night.running) endNight();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title's backdrop is a live market: customers stroll, steam rises.
      // A night that settles behind the title simply starts again — the dawn
      // panel is for players, not for the backdrop.
      if (!world.state.night.running) {
        world.state.morning = null;
        world.startNight();
      }
      world.step(STEP);
      return;
    }
    const events = world.step(STEP);
    if (events & EVENT_SALE) sound.coin();
    if (events & EVENT_SEASON_END) {
      screen = SCREEN_REPORT;
      const worth = world.state.season.report.netWorth;
      if (worth > ui.best) {
        ui.best = worth;
        saveBest(worth);
      }
    } else if (events & EVENT_NIGHT_END) {
      screen = SCREEN_MORNING;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME) * ui.speed;
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      // Dawn, report and pause: the river keeps moving, the night does not.
      world.step(0);
      accumulator = 0;
    }
    renderer.draw(world.state, screen, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Row. Press Space or click to open the market.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
