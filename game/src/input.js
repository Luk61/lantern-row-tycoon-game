// Lantern Row — mouse and keyboard, read once a frame. Clicks are queued so a
// fast double-click never drops the second one, and the world only ever sees
// the actions the player meant.

import { hitAreas } from './ui.js';
import { STALL_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_NIGHT = 4;

export function createInput(canvas, world, ui, hooks) {
  let actions = 0;
  const clickQueue = [];
  let mouseX = 0;
  let mouseY = 0;

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function handleClick(x, y) {
    const areas = hitAreas(world.state, hooks.screen(), ui);
    for (const area of areas) {
      if (x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h) {
        hooks.onAction(area.id);
        return;
      }
    }
    // Not a button: look for a customer near the click, else clear selection.
    let best = -1;
    let bestDist = 30;
    world.state.customers.forEach((c, i) => {
      if (!c.active) return;
      const d = Math.hypot(c.x - x, c.y - 16 - y);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    if (best >= 0) {
      ui.selectedCustomer = best;
      ui.selectedSlot = null;
    } else {
      ui.selectedCustomer = null;
      ui.selectedSlot = null;
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = toGameCoords(event);
    mouseX = p.x;
    mouseY = p.y;
    clickQueue.push(p);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toGameCoords(event);
    mouseX = p.x;
    mouseY = p.y;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyN') {
      actions |= ACTION_END_NIGHT;
    } else if (/^Digit[1-6]$/.test(event.code) && ui.selectedSlot !== null && ui.selectedSlot !== undefined) {
      const type = STALL_ORDER[Number(event.code.slice(5)) - 1];
      if (type) hooks.onAction(`build-${type}`);
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      const taken = clickQueue.splice(0, clickQueue.length);
      for (const p of taken) handleClick(p.x, p.y);
    },
    mouse() {
      return { x: mouseX, y: mouseY };
    },
  };
}
