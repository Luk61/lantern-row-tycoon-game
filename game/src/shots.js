// The screenshot scenes behind ?shot=festival|title|build|profit. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, so the
// frame is what a real season looks like and the same seed always gives the
// same frame. The staging grant is the photo crew's budget: it only builds the
// row the shot needs, and every sale, queue and firework after that is the
// game itself.

import { STEP } from './config.js';
import { SCREEN_MORNING, SCREEN_PLAY, SCREEN_REPORT, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Step the world until the current night settles (or `seconds` pass). */
function runNight(world, seconds = 60) {
  const limit = seconds / SAMPLE;
  for (let i = 0; i < limit; i += 1) {
    world.step(SAMPLE);
    if (!world.state.night.running) return;
  }
}

/** Play whole nights until the world reaches `targetDay`, then start that night. */
function playUntilDay(world, targetDay) {
  while (world.state.day < targetDay) {
    world.startNight();
    runNight(world);
    if (world.state.season.over) return;
    autopilot(world);
    world.beginNextNight();
  }
  world.startNight();
}

/**
 * The photo crew's stand-in for a sensible player: each dawn, build the next
 * empty plot if it can be afforded, upgrade a level-1 stall when rich, and
 * hire a cook for a bare stall. Used by the season-long stagings so their
 * money is honestly earned, night by night.
 */
function autopilot(world) {
  const s = world.state;
  // Late in the season a real player stops investing and banks the cash, so
  // the autopilot does the same after night 18.
  if (s.day > 18) return;
  const order = ['dumpling', 'tea', 'noodle', 'lantern', 'fortune', 'stage', 'dumpling', 'tea'];
  for (let i = 0; i < 8; i += 1) {
    if (!s.slots[i].type) {
      world.buildSlot(i, order[i]);
      break;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    const slot = s.slots[i];
    if (slot.type && slot.level === 1 && s.money > 900) world.upgradeSlot(i);
    if (slot.type && !slot.staff && s.money > 600) {
      world.hireStaff(i, slot.type === 'stage' ? 'musician' : 'cook');
    }
  }
}

/** Build one stall from a plan entry [slot, type, level, staff]. */
function buildPlanned(world, [slot, type, level, staff]) {
  world.buildSlot(slot, type);
  if (level >= 2) world.upgradeSlot(slot);
  if (level >= 3) world.upgradeSlot(slot);
  if (staff) world.hireStaff(slot, staff);
}

function stageFestival(world) {
  world.reset();
  world.grantFunds(5000);
  const row = [
    [0, 'dumpling', 2, 'cook'],
    [1, 'tea', 2, 'greeter'],
    [2, 'noodle', 2, null],
    [3, 'lantern', 2, null],
    [4, 'fortune', 1, null],
    [5, 'stage', 2, 'musician'],
    [6, 'dumpling', 1, 'apprentice'],
    [7, 'tea', 1, null],
  ];
  for (const plan of row) buildPlanned(world, plan);
  playUntilDay(world, 14);
  world.state.weather = 'clear';
  runNight(world, 26);
  // A grand burst for the camera, then a breath so the sparks spread.
  world.celebrate();
  for (let i = 0; i < 21; i += 1) world.step(SAMPLE);
  return { screen: SCREEN_PLAY, ui: { selectedSlot: null, selectedCustomer: null } };
}

function stageTitle(world) {
  world.reset();
  world.grantFunds(5000);
  buildPlanned(world, [0, 'dumpling', 1, null]);
  buildPlanned(world, [1, 'tea', 1, null]);
  buildPlanned(world, [3, 'lantern', 1, null]);
  world.startNight();
  runNight(world, 8);
  return { screen: SCREEN_TITLE, ui: { selectedSlot: null, selectedCustomer: null } };
}

function stageStall(world) {
  world.reset();
  world.grantFunds(5000);
  buildPlanned(world, [0, 'dumpling', 1, null]);
  buildPlanned(world, [1, 'tea', 1, null]);
  buildPlanned(world, [2, 'noodle', 2, 'cook']);
  buildPlanned(world, [3, 'lantern', 1, null]);
  buildPlanned(world, [4, 'fortune', 1, null]);
  world.setPrice(2, 2);
  playUntilDay(world, 6);
  world.state.weather = 'clear';
  runNight(world, 18);
  // The player is managing the Noodle House: level 2, a cook on the wage
  // bill, price raised to $18, and the level-3 upgrade on offer.
  return { screen: SCREEN_PLAY, ui: { selectedSlot: 2, selectedCustomer: null } };
}

function stageProfit(world) {
  world.reset();
  while (!world.state.season.over) {
    world.startNight();
    runNight(world);
    if (world.state.season.over) break;
    autopilot(world);
    world.beginNextNight();
  }
  return { screen: SCREEN_REPORT, ui: { selectedSlot: null, selectedCustomer: null } };
}

/**
 * Set `world` to the named scene (festival, title, stall or profit; any other
 * name is title) and return the screen to draw and the UI state to draw it with.
 */
export function stageShot(name, world) {
  if (name === 'festival') return stageFestival(world);
  if (name === 'stall') return stageStall(world);
  if (name === 'profit') return stageProfit(world);
  return stageTitle(world);
}
