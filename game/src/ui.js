// Lantern Row — where every clickable thing lives, shared by the renderer and
// the input handler so a button is drawn exactly where it can be clicked.

import { SLOT_X, SLOT_Y, STALL_ORDER, STALLS } from './config.js';

export const HUD_H = 60;

/** Top strip buttons, laid out right to left. */
export function hudButtons(screen, nightRunning) {
  const list = [];
  let x = 1280 - 12;
  const put = (id, w) => {
    x -= w;
    list.push({ id, x, y: 10, w, h: 40 });
    x -= 8;
  };
  put('help', 40);
  put('sound', 40);
  put('speed', 56);
  if (screen === 'play') put(nightRunning ? 'endNight' : 'startNight', 132);
  return list;
}

/** The ground rect a stall (or an empty plot) occupies. */
export function slotRect(i) {
  return { x: SLOT_X[i] - 64, y: SLOT_Y - 150, w: 128, h: 176 };
}

/** The right-hand panel shown when a slot is selected. */
export const PANEL = { x: 952, y: 76, w: 312, h: 552 };

/** Build cards inside the panel for an empty plot: one per stall type. */
export function buildCardRects() {
  const rects = [];
  for (let i = 0; i < STALL_ORDER.length; i += 1) {
    rects.push({ id: `build-${STALL_ORDER[i]}`, x: PANEL.x + 12, y: 200 + i * 70, w: PANEL.w - 24, h: 62 });
  }
  return rects;
}

/** Buttons inside the panel for a built stall. */
export function stallPanelButtons(slot) {
  const list = [];
  const x = PANEL.x + 12;
  const w = PANEL.w - 24;
  list.push({ id: 'price-down', x, y: 252, w: 44, h: 34 });
  list.push({ id: 'price-up', x: x + w - 44, y: 252, w: 44, h: 34 });
  let y = 300;
  if (slot.level < 3) {
    list.push({ id: 'upgrade', x, y, w, h: 44 });
    y += 72;
  }
  const def = STALLS[slot.type];
  const roles = slot.type === 'stage' ? ['musician'] : ['apprentice', 'cook', 'greeter'];
  for (const role of roles) {
    list.push({ id: `hire-${role}`, x, y, w, h: 38 });
    y += 46;
  }
  if (slot.staff) {
    list.push({ id: 'fire', x, y, w, h: 34 });
    y += 42;
  }
  list.push({ id: 'sell', x, y, w, h: 34 });
  return list;
}

export const LEDGER = { x: 16, y: 76, w: 216, h: 118 };

export const TITLE_START = { x: 490, y: 512, w: 300, h: 64 };
export const MORNING_START = { x: 540, y: 508, w: 200, h: 56 };
export const MORNING_PANEL = { x: 340, y: 140, w: 600, h: 400 };
export const REPORT_PANEL = { x: 230, y: 76, w: 820, h: 600 };
export const REPORT_AGAIN = { x: 540, y: 616, w: 200, h: 44 };
export const HELP_PANEL = { x: 340, y: 110, w: 600, h: 500 };
export const HELP_CLOSE = { x: 590, y: 544, w: 100, h: 44 };

/** Every clickable rect for the current screen, in top-to-bottom priority. */
export function hitAreas(state, screen, ui) {
  const areas = [];
  if (screen === 'title') {
    areas.push({ id: 'title-start', ...TITLE_START });
    return areas;
  }
  if (screen === 'report') {
    areas.push({ id: 'report-again', ...REPORT_AGAIN });
    return areas;
  }
  if (ui.help) {
    areas.push({ id: 'help-close', ...HELP_CLOSE });
    areas.push(...hudButtons(screen, state.night.running));
    return areas;
  }
  if (screen === 'morning') {
    areas.push({ id: 'morning-start', ...MORNING_START });
    areas.push(...hudButtons(screen, state.night.running));
    return areas;
  }
  // Play screen: panel buttons first (they sit on top), then slots, then HUD.
  if (ui.selectedSlot !== null && ui.selectedSlot !== undefined) {
    const slot = state.slots[ui.selectedSlot];
    if (slot.type) {
      for (const b of stallPanelButtons(slot)) areas.push(b);
    } else {
      for (const b of buildCardRects()) areas.push(b);
    }
    areas.push({ id: 'panel-close', x: PANEL.x + PANEL.w - 36, y: PANEL.y + 10, w: 26, h: 26 });
  }
  for (let i = 0; i < 8; i += 1) areas.push({ id: `slot-${i}`, ...slotRect(i) });
  areas.push(...hudButtons(screen, state.night.running));
  return areas;
}
