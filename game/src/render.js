// Lantern Row — everything the eye sees, drawn on one canvas. No images, no
// fonts from the network: every stall, customer, lantern and firework is drawn
// from shapes, so the game plays the same offline and in a screenshot.

import {
  FIELD, PALETTE, SLOT_X, SLOT_Y, WALK_Y, RIVER_Y, STALLS, STALL_ORDER,
  STAFF, WEATHER, FONT, SEASON_DAYS, FESTIVAL_EVERY, COMBOS, RATINGS,
} from './config.js';
import {
  HUD_H, PANEL, LEDGER, TITLE_START, MORNING_PANEL, MORNING_START,
  REPORT_PANEL, REPORT_AGAIN, HELP_PANEL, HELP_CLOSE, buildCardRects,
  stallPanelButtons, hudButtons, slotRect,
} from './ui.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_MORNING = 'morning';
export const SCREEN_REPORT = 'report';
export const SCREEN_PAUSED = 'paused';

const CUSTOMER_COLORS = ['#ff8fa3', '#ffd166', '#7ee8fa', '#c084fc', '#8fd694', '#ffb347'];
const HAIR_COLORS = ['#2b2118', '#4a2f1d', '#6b6b6b', '#8a5a2b', '#1d1d2b', '#7a3b2e'];

export function fmtMoney(n) {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Small vector icon for a stall type, drawn at (x, y) with the given size. */
export function drawStallIcon(ctx, type, x, y, size) {
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (type === 'dumpling') {
    ctx.fillStyle = '#f7ead0';
    ctx.beginPath(); ctx.arc(0, 2, 10, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * 3.4, -6); ctx.lineTo(i * 3.4, 2); ctx.stroke(); }
  } else if (type === 'tea') {
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(7, -8); ctx.lineTo(5, 9); ctx.lineTo(-5, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7fb069'; ctx.fillRect(-7, -8, 14, 4);
    ctx.strokeStyle = '#e2574c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(4, -8); ctx.lineTo(8, -14); ctx.stroke();
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath(); ctx.arc(-2, 5, 1.8, 0, Math.PI * 2); ctx.arc(3, 6, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'noodle') {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f7ead0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, -2); ctx.quadraticCurveTo(-3, -7, 0, -3); ctx.quadraticCurveTo(3, -8, 7, -3); ctx.stroke();
    ctx.strokeStyle = '#8a5a17'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -9); ctx.lineTo(6, -11); ctx.stroke();
  } else if (type === 'lantern') {
    ctx.fillStyle = '#ff5d3b';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-2, -12, 4, 3); ctx.fillRect(-2, 10, 4, 3);
    ctx.strokeStyle = '#c93b32'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(8, -3); ctx.moveTo(-8, 3); ctx.lineTo(8, 3); ctx.stroke();
  } else if (type === 'fortune') {
    ctx.fillStyle = '#b388ff';
    ctx.beginPath(); ctx.arc(0, 1, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(2, -1); ctx.lineTo(7, -1); ctx.lineTo(3, 2); ctx.lineTo(5, 7); ctx.lineTo(0, 4); ctx.lineTo(-5, 7); ctx.lineTo(-3, 2); ctx.lineTo(-7, -1); ctx.lineTo(-2, -1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7d5ba6'; ctx.fillRect(-8, 10, 16, 3);
  } else if (type === 'stage') {
    ctx.fillStyle = '#5ec8e8';
    ctx.beginPath(); ctx.arc(-3, -4, 3.4, 0, Math.PI * 2); ctx.arc(5, -1, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(0, -4, 2.4, 12); ctx.fillRect(7.4, -1, 2.4, 9);
    ctx.strokeStyle = '#5ec8e8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(7, -8, 9, -3); ctx.stroke();
  }
  ctx.restore();
}

function drawSky(ctx, state, festival) {
  const grad = ctx.createLinearGradient(0, 0, 0, 380);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, 380);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 173 + 41) % 1280;
    const y = (i * 97 + 13) % 210;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 0.7 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon with a halo.
  const mx = 1090;
  const my = 96;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 70);
  halo.addColorStop(0, 'rgba(255,244,200,0.55)');
  halo.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 70, my - 70, 140, 140);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(220,200,150,0.5)';
  ctx.beginPath(); ctx.arc(mx - 9, my - 6, 6, 0, Math.PI * 2); ctx.arc(mx + 10, my + 9, 4, 0, Math.PI * 2); ctx.fill();
  // Slow clouds.
  ctx.fillStyle = 'rgba(60,40,90,0.55)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 360 + state.time * (6 + i * 2)) % 1500) - 120;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 50, cy + 6, 60, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far bank skyline.
  ctx.fillStyle = '#241a3d';
  for (let i = 0; i < 14; i += 1) {
    const bx = i * 94 + 8;
    const bh = 26 + ((i * 53) % 58);
    ctx.fillRect(bx, 330 - bh, 62, bh);
    if (i % 3 === 0) { ctx.fillRect(bx + 22, 330 - bh - 12, 16, 12); }
  }
  // Far river with the sky's reflection.
  const river = ctx.createLinearGradient(0, 330, 0, 384);
  river.addColorStop(0, '#3a4a7d');
  river.addColorStop(1, PALETTE.riverFar);
  ctx.fillStyle = river;
  ctx.fillRect(0, 330, FIELD.width, 54);
  ctx.strokeStyle = 'rgba(255,180,110,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const y = 338 + i * 4;
    const off = Math.sin(state.time * 0.8 + i * 1.7) * 14;
    ctx.beginPath();
    ctx.moveTo(60 + i * 120 + off, y);
    ctx.lineTo(150 + i * 120 + off, y);
    ctx.stroke();
  }
}

function drawGround(ctx, state) {
  // Promenade.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, 384, FIELD.width, 252);
  ctx.fillStyle = PALETTE.walk;
  ctx.fillRect(0, WALK_Y - 22, FIELD.width, 58);
  ctx.fillStyle = PALETTE.walkLine;
  for (let x = 0; x < 1280; x += 46) ctx.fillRect(x, WALK_Y + 30, 26, 3);
  // Stone edging and string lights along the promenade top.
  ctx.fillStyle = '#2a211c';
  ctx.fillRect(0, 384, FIELD.width, 8);
  ctx.strokeStyle = '#1d1530';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 398);
  ctx.quadraticCurveTo(640, 414, 1280, 398);
  ctx.stroke();
  for (let i = 0; i < 24; i += 1) {
    const x = 20 + i * 54;
    const y = 398 + Math.sin((x / 1280) * Math.PI) * 14;
    const glow = (i % 3 === 0) ? '#ffd166' : (i % 3 === 1 ? '#ff8fa3' : '#7ee8fa');
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(x, y + 8, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Near river with stall reflections and floating lanterns.
  const water = ctx.createLinearGradient(0, RIVER_Y, 0, 720);
  water.addColorStop(0, '#24355f');
  water.addColorStop(1, PALETTE.riverNear);
  ctx.fillStyle = water;
  ctx.fillRect(0, RIVER_Y, FIELD.width, 84);
  ctx.strokeStyle = 'rgba(140,170,230,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const y = RIVER_Y + 12 + i * 9;
    const off = Math.sin(state.time * 0.6 + i * 2.1) * 10;
    ctx.beginPath(); ctx.moveTo(30 + i * 40 + off, y); ctx.lineTo(190 + i * 40 + off, y); ctx.stroke();
  }
  // Reflections of the lit stalls.
  for (let i = 0; i < 8; i += 1) {
    const slot = state.slots[i];
    if (!slot.type) continue;
    const color = STALLS[slot.type].colors.glow;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    const w = 26 + Math.sin(state.time * 2 + i) * 6;
    ctx.fillRect(SLOT_X[i] - w / 2, RIVER_Y + 6, w, 44);
    ctx.globalAlpha = 1;
  }
}

function drawEmptySlot(ctx, i, selected) {
  const x = SLOT_X[i];
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = selected ? '#ffd166' : 'rgba(246,234,214,0.45)';
  ctx.lineWidth = selected ? 3 : 2;
  roundRect(ctx, x - 58, SLOT_Y - 118, 116, 128, 10);
  ctx.stroke();
  ctx.setLineDash([]);
  // A lantern post marks the plot.
  ctx.strokeStyle = '#6b584c';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, SLOT_Y + 10); ctx.lineTo(x, SLOT_Y - 96); ctx.stroke();
  ctx.fillStyle = '#ff9d5c';
  ctx.beginPath(); ctx.arc(x, SLOT_Y - 88, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,157,92,0.25)';
  ctx.beginPath(); ctx.arc(x, SLOT_Y - 88, 16, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EMPTY PLOT', x, SLOT_Y - 56, 13, 'rgba(246,234,214,0.75)', 'center');
  text(ctx, 'Click to build', x, SLOT_Y - 36, 12, 'rgba(246,234,214,0.55)', 'center');
  ctx.restore();
}

function drawStall(ctx, state, i, selected) {
  const slot = state.slots[i];
  const def = STALLS[slot.type];
  const x = SLOT_X[i];
  const colors = def.colors;
  const festival = state.night.festival;
  ctx.save();
  if (selected) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 64, SLOT_Y - 156, 128, 178, 12);
    ctx.stroke();
  }
  // Warm glow behind a lit stall.
  const glow = ctx.createRadialGradient(x, SLOT_Y - 70, 8, x, SLOT_Y - 70, 95);
  glow.addColorStop(0, festival ? 'rgba(255,180,80,0.4)' : 'rgba(255,180,80,0.22)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 95, SLOT_Y - 165, 190, 190);
  // Body.
  ctx.fillStyle = colors.wall;
  roundRect(ctx, x - 52, SLOT_Y - 96, 104, 96, 6);
  ctx.fill();
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Roof: each type gets its own silhouette.
  ctx.fillStyle = colors.roof;
  ctx.beginPath();
  if (slot.type === 'fortune') {
    ctx.moveTo(x - 62, SLOT_Y - 94);
    ctx.lineTo(x, SLOT_Y - 152);
    ctx.lineTo(x + 62, SLOT_Y - 94);
  } else if (slot.type === 'stage') {
    ctx.moveTo(x - 60, SLOT_Y - 92);
    ctx.lineTo(x - 60, SLOT_Y - 128);
    ctx.lineTo(x, SLOT_Y - 146);
    ctx.lineTo(x + 60, SLOT_Y - 128);
    ctx.lineTo(x + 60, SLOT_Y - 92);
  } else {
    ctx.moveTo(x - 62, SLOT_Y - 94);
    ctx.quadraticCurveTo(x, SLOT_Y - 122, x + 62, SLOT_Y - 94);
    ctx.lineTo(x + 54, SLOT_Y - 108);
    ctx.quadraticCurveTo(x, SLOT_Y - 132, x - 54, SLOT_Y - 108);
  }
  ctx.closePath(); ctx.fill();
  // Counter and sign.
  ctx.fillStyle = colors.trim;
  ctx.fillRect(x - 56, SLOT_Y - 34, 112, 10);
  text(ctx, def.short.toUpperCase(), x, SLOT_Y - 108, 12, '#fff', 'center', '800');
  // A shelf of goods inside the stall, so the body is never a blank board.
  ctx.fillStyle = 'rgba(90,60,40,0.35)';
  ctx.fillRect(x - 44, SLOT_Y - 76, 88, 4);
  if (slot.type === 'dumpling' || slot.type === 'tea') {
    for (let k = -1; k <= 1; k += 1) {
      ctx.fillStyle = k === 0 ? '#e2574c' : '#d9a441';
      roundRect(ctx, x + k * 28 - 7, SLOT_Y - 92, 14, 16, 3);
      ctx.fill();
    }
  } else if (slot.type === 'noodle') {
    for (let k = -1; k <= 1; k += 1) {
      ctx.fillStyle = '#f7ead0';
      ctx.beginPath(); ctx.arc(x + k * 28, SLOT_Y - 84, 8, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = '#8a5a17'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + k * 28 - 4, SLOT_Y - 96); ctx.lineTo(x + k * 28 + 4, SLOT_Y - 90); ctx.stroke();
    }
  } else if (slot.type === 'lantern') {
    for (let k = -1; k <= 1; k += 1) {
      ctx.fillStyle = '#ff8fa3';
      ctx.beginPath(); ctx.ellipse(x + k * 28, SLOT_Y - 84, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (slot.type === 'fortune') {
    ctx.fillStyle = '#f7ead0';
    ctx.fillRect(x - 34, SLOT_Y - 92, 10, 16);
    ctx.fillRect(x + 24, SLOT_Y - 92, 10, 16);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x - 29, SLOT_Y - 94, 3, 0, Math.PI * 2); ctx.arc(x + 29, SLOT_Y - 94, 3, 0, Math.PI * 2); ctx.fill();
  } else if (slot.type === 'stage') {
    drawStallIcon(ctx, 'stage', x - 28, SLOT_Y - 82, 16);
    drawStallIcon(ctx, 'stage', x + 28, SLOT_Y - 82, 16);
  }
  // Type-specific dressing.
  if (slot.type === 'dumpling' || slot.type === 'noodle') {
    ctx.fillStyle = '#c9a86a';
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath(); ctx.ellipse(x - 24 + k * 24, SLOT_Y - 44, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (slot.type === 'tea') {
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath(); ctx.arc(x - 26, SLOT_Y - 52, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(x - 34, SLOT_Y - 66, 16, 14);
    ctx.fillStyle = '#7fb069'; ctx.fillRect(x + 14, SLOT_Y - 66, 16, 14);
  }
  if (slot.type === 'lantern') {
    for (let k = -1; k <= 1; k += 1) {
      const lx = x + k * 34;
      const ly = SLOT_Y - 66 + Math.abs(k) * 6;
      ctx.fillStyle = '#ff5d3b';
      ctx.beginPath(); ctx.ellipse(lx, ly, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.5)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (slot.type === 'fortune') {
    ctx.fillStyle = '#b388ff';
    ctx.beginPath(); ctx.arc(x, SLOT_Y - 62, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - 4, SLOT_Y - 66, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d5ba6'; ctx.fillRect(x - 16, SLOT_Y - 46, 32, 5);
  }
  if (slot.type === 'stage') {
    ctx.fillStyle = colors.trim;
    ctx.fillRect(x - 52, SLOT_Y - 92, 10, 58);
    ctx.fillRect(x + 42, SLOT_Y - 92, 10, 58);
    ctx.fillStyle = '#e2574c';
    ctx.beginPath(); ctx.moveTo(x - 42, SLOT_Y - 92); ctx.lineTo(x - 30, SLOT_Y - 52); ctx.lineTo(x - 18, SLOT_Y - 92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(x - 18, SLOT_Y - 92); ctx.lineTo(x - 6, SLOT_Y - 52); ctx.lineTo(x + 6, SLOT_Y - 92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e2574c';
    ctx.beginPath(); ctx.moveTo(x + 6, SLOT_Y - 92); ctx.lineTo(x + 18, SLOT_Y - 52); ctx.lineTo(x + 30, SLOT_Y - 92); ctx.closePath(); ctx.fill();
  }
  // Level stars, price tag and tonight's tally — tucked above the walkway so
  // strolling customers never stand on the numbers.
  for (let s = 0; s < slot.level; s += 1) {
    text(ctx, '★', x - 16 + s * 16, SLOT_Y + 14, 12, '#ffd166', 'center');
  }
  ctx.fillStyle = 'rgba(29,21,48,0.9)';
  roundRect(ctx, x - 30, SLOT_Y - 22, 60, 20, 9);
  ctx.fill();
  text(ctx, def.price > 0 ? `$${slot.price}` : 'LIVE ★', x, SLOT_Y - 8, 12, '#ffd166', 'center', '800');
  // Staff member working the counter.
  if (slot.staff) {
    const sx = x + 38;
    ctx.fillStyle = STAFF[slot.staff].name === 'Musician' ? '#5ec8e8' : '#f6ead6';
    ctx.beginPath(); ctx.arc(sx, SLOT_Y - 52, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = slot.type === 'stage' ? '#2e6f8e' : '#e2574c';
    roundRect(ctx, sx - 9, SLOT_Y - 44, 18, 22, 5);
    ctx.fill();
  }
  // Tonight's tally under the stall, on its own dark pill.
  if (slot.served > 0) {
    ctx.fillStyle = 'rgba(29,21,48,0.85)';
    roundRect(ctx, x - 54, SLOT_Y + 22, 108, 18, 9);
    ctx.fill();
    text(ctx, `${slot.served} served · ${fmtMoney(slot.earned)}`, x, SLOT_Y + 35, 11, PALETTE.text, 'center');
  }
  ctx.restore();
}

function drawCustomer(ctx, state, c, selected) {
  const bobY = Math.sin(c.bob) * 1.5;
  const x = c.x;
  const y = c.y + bobY;
  const color = CUSTOMER_COLORS[c.hue];
  ctx.save();
  if (selected) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y - 16, 22, 0, Math.PI * 2); ctx.stroke();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, c.y + 14, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  // Body and head.
  ctx.fillStyle = color;
  roundRect(ctx, x - 8, y - 12, 16, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(x, y - 18, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = HAIR_COLORS[c.hue];
  ctx.beginPath(); ctx.arc(x, y - 21, 8, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 8, y - 22, 16, 4);
  // Mood face.
  ctx.fillStyle = '#2b2118';
  if (c.mood === 2) {
    ctx.beginPath(); ctx.arc(x - 3, y - 18, 1.2, 0, Math.PI * 2); ctx.arc(x + 3, y - 18, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 3, y - 13); ctx.lineTo(x + 3, y - 13); ctx.stroke();
  } else if (c.mood === 0) {
    ctx.beginPath(); ctx.arc(x - 3, y - 19, 1.2, 0, Math.PI * 2); ctx.arc(x + 3, y - 19, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 17, 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x - 3, y - 19, 1.2, 0, Math.PI * 2); ctx.arc(x + 3, y - 19, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // Thought bubble: what they want, and a patience bar while queuing.
  if (c.state === 'queue' || c.state === 'serving') {
    const frac = Math.max(0, c.patience / c.maxPatience);
    ctx.fillStyle = 'rgba(29,21,48,0.9)';
    roundRect(ctx, x - 16, y - 32, 32, 7, 3);
    ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#8fd694' : frac > 0.25 ? '#ffd166' : '#ff6b5e';
    roundRect(ctx, x - 15, y - 31, 30 * frac, 5, 2);
    ctx.fill();
  }
  if (c.state === 'walk' && c.want !== 'browse') {
    ctx.fillStyle = 'rgba(246,234,214,0.95)';
    ctx.beginPath(); ctx.arc(x + 14, y - 40, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 6, y - 30, 3.5, 0, Math.PI * 2); ctx.fill();
    drawStallIcon(ctx, c.want, x + 14, y - 40, 15);
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    if (!p.active) continue;
    const frac = p.life / p.maxLife;
    ctx.save();
    if (p.kind === 'coin') {
      ctx.globalAlpha = Math.min(1, frac * 1.5);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b8860b';
      text(ctx, '$', p.x, p.y + 3.5, 9, '#8a5a17', 'center', '800');
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = frac;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * frac + 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'flash') {
      ctx.globalAlpha = frac * 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - frac * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'steam') {
      ctx.globalAlpha = frac * 0.35;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - frac * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'rain') {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2, p.y + p.size); ctx.stroke();
    } else if (p.kind === 'floatlantern') {
      ctx.globalAlpha = Math.min(1, frac * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.7, p.size, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,140,0.6)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.35, p.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'bloom') {
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.size);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = frac * 0.55;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'floattext') {
      ctx.globalAlpha = Math.min(1, frac * 1.6);
      ctx.font = `800 ${p.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(29,21,48,0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.label, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.label, p.x, p.y);
    }
    ctx.restore();
  }
  // Fireflies over the river, purely ambient.
  for (let i = 0; i < 14; i += 1) {
    const fx = (i * 97 + Math.sin(state.time * 0.5 + i * 2.4) * 40 + 1280) % 1280;
    const fy = RIVER_Y + 8 + ((i * 37) % 60) + Math.sin(state.time * 0.9 + i) * 4;
    ctx.fillStyle = '#ffe98a';
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.time + i * 1.3));
    ctx.beginPath(); ctx.arc(fx, fy, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, screen, ui) {
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, FIELD.width, HUD_H);
  ctx.fillStyle = 'rgba(255,209,102,0.25)';
  ctx.fillRect(0, HUD_H - 2, FIELD.width, 2);
  // Money.
  text(ctx, '●', 22, 40, 22, '#ffd166', 'left', '800');
  text(ctx, fmtMoney(state.money), 48, 40, 26, state.money < 0 ? '#ff6b5e' : '#ffd166', 'left', '800');
  // Day and season.
  text(ctx, `Night ${Math.min(state.day, SEASON_DAYS)} / ${SEASON_DAYS}`, 210, 30, 17, PALETTE.text, 'left', '700');
  text(ctx, state.night.festival ? 'LANTERN FESTIVAL ×3' : `Season 1 · ${state.day % 7 === 0 ? 'Festival night' : `Festival in ${7 - (state.day % 7)} nights`}`, 210, 50, 12, state.night.festival ? '#ff9d5c' : PALETTE.muted);
  // Weather.
  const w = WEATHER[state.weather];
  text(ctx, `${w.icon} ${w.label}`, 420, 30, 16, PALETTE.text, 'left', '700');
  text(ctx, state.event ? state.event.label : 'A quiet night on the river', 420, 50, 12, PALETTE.muted);
  // Reputation stars.
  const stars = Math.round(state.reputation / 20);
  let starStr = '';
  for (let i = 0; i < 5; i += 1) starStr += i < stars ? '★' : '☆';
  text(ctx, starStr, 640, 30, 17, '#ffd166', 'left');
  text(ctx, `Reputation ${Math.round(state.reputation)}`, 640, 50, 12, PALETTE.muted);
  // Night clock: how far through the night we are.
  if (state.night.running) {
    const frac = Math.min(1, state.night.t / 50);
    ctx.fillStyle = 'rgba(246,234,214,0.2)';
    roundRect(ctx, 800, 22, 120, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#8fd694';
    roundRect(ctx, 800, 22, 120 * frac, 10, 5);
    ctx.fill();
    text(ctx, 'Night progress', 800, 48, 11, PALETTE.muted);
  }
  // Buttons.
  for (const b of hudButtons(screen, state.night.running)) {
    ctx.fillStyle = b.id === 'endNight' ? '#e2574c' : b.id === 'startNight' ? '#8fd694' : '#33284f';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,234,214,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const label = b.id === 'endNight' ? 'End Night ⏭' : b.id === 'startNight' ? 'Start Night ▶' : b.id === 'speed' ? `${ui.speed}x` : b.id === 'sound' ? (ui.muted ? '♪̸' : '♪') : '?';
    text(ctx, label, b.x + b.w / 2, b.y + 26, b.id === 'endNight' || b.id === 'startNight' ? 14 : 16, b.id === 'endNight' ? '#fff' : b.id === 'startNight' ? '#1d2b1d' : PALETTE.text, 'center', '700');
  }
}

function drawLedger(ctx, state) {
  const night = state.night;
  ctx.fillStyle = 'rgba(29,21,48,0.88)';
  roundRect(ctx, LEDGER.x, LEDGER.y, LEDGER.w, LEDGER.h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, 'TONIGHT’S LEDGER', LEDGER.x + 12, LEDGER.y + 20, 12, '#ffd166', 'left', '800');
  text(ctx, `Sales ${fmtMoney(night.income)}  ·  ${night.served} served`, LEDGER.x + 12, LEDGER.y + 44, 13, PALETTE.text);
  text(ctx, `Ingredients −${fmtMoney(night.ingredient)}`, LEDGER.x + 12, LEDGER.y + 64, 13, PALETTE.muted);
  text(ctx, `Walked away ${night.walkaways}`, LEDGER.x + 12, LEDGER.y + 84, 13, night.walkaways > 4 ? '#ff6b5e' : PALETTE.muted);
  const built = state.slots.filter((s) => s.type).length;
  text(ctx, `${built} / 8 stalls open`, LEDGER.x + 12, LEDGER.y + 104, 13, PALETTE.text, 'left', '700');
}

function drawEventBanner(ctx, state) {
  if (!state.event || !state.night.running) return;
  ctx.fillStyle = 'rgba(29,21,48,0.92)';
  roundRect(ctx, 360, 72, 560, 46, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, state.event.label, 640, 90, 14, '#ffd166', 'center', '800');
  text(ctx, state.event.text, 640, 108, 12, PALETTE.text, 'center');
}

function drawComboLines(ctx, state) {
  for (let i = 0; i < 7; i += 1) {
    const a = state.slots[i];
    const b = state.slots[i + 1];
    if (!a.type || !b.type) continue;
    const combo = COMBOS.find((c) => (c.a === a.type && c.b === b.type) || (c.a === b.type && c.b === a.type));
    if (!combo) continue;
    const x1 = SLOT_X[i] + 64;
    const x2 = SLOT_X[i + 1] - 64;
    const y = SLOT_Y - 130;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc((x1 + x2) / 2, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, '✦', (x1 + x2) / 2, y + 4.5, 11, '#1d1530', 'center', '800');
    text(ctx, combo.label, (x1 + x2) / 2, y - 12, 11, '#ffd166', 'center', '700');
  }
}

function drawBuildPanel(ctx, state, ui) {
  const slot = state.slots[ui.selectedSlot];
  ctx.fillStyle = 'rgba(29,21,48,0.95)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = PANEL.x ? PALETTE.panelEdge : PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, '×', PANEL.x + PANEL.w - 22, PANEL.y + 28, 18, PALETTE.muted, 'center');
  if (!slot.type) {
    text(ctx, `EMPTY PLOT ${ui.selectedSlot + 1}`, PANEL.x + 16, PANEL.y + 30, 17, PALETTE.text, 'left', '800');
    text(ctx, 'Build a stall — neighbours boost each other.', PANEL.x + 16, PANEL.y + 52, 12, PALETTE.muted);
    text(ctx, 'COMBOS: Tea+Dumplings +10% price', PANEL.x + 16, PANEL.y + 70, 11, '#ffd166');
    text(ctx, 'Noodles+Lanterns +12% crowds', PANEL.x + 16, PANEL.y + 86, 11, '#ffd166');
    text(ctx, 'Fortune+Stage +15% dwell', PANEL.x + 16, PANEL.y + 102, 11, '#ffd166');
    for (const rect of buildCardRects()) {
      const type = rect.id.slice(6);
      const def = STALLS[type];
      const afford = state.money >= def.cost;
      ctx.fillStyle = afford ? '#33284f' : '#241d33';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.strokeStyle = afford ? 'rgba(246,234,214,0.3)' : 'rgba(246,234,214,0.12)';
      ctx.stroke();
      drawStallIcon(ctx, type, rect.x + 26, rect.y + 31, 30);
      text(ctx, def.name, rect.x + 48, rect.y + 22, 14, afford ? PALETTE.text : PALETTE.muted, 'left', '700');
      text(ctx, `${def.blurb}`, rect.x + 48, rect.y + 38, 11, PALETTE.muted);
      text(ctx, `Build ${fmtMoney(def.cost)}  ·  ${def.price > 0 ? `$${def.price} a sale · ${def.capacity}/night` : 'draws crowds'}`, rect.x + 48, rect.y + 53, 11, afford ? '#8fd694' : '#ff6b5e');
    }
    return;
  }
  const def = STALLS[slot.type];
  const helpers = state.helpers;
  text(ctx, def.name.toUpperCase(), PANEL.x + 16, PANEL.y + 30, 17, PALETTE.text, 'left', '800');
  text(ctx, `Level ${slot.level} ${'★'.repeat(slot.level)}${'☆'.repeat(3 - slot.level)}`, PANEL.x + 16, PANEL.y + 52, 13, '#ffd166');
  text(ctx, def.blurb, PANEL.x + 16, PANEL.y + 72, 12, PALETTE.muted);
  text(ctx, `Tonight: ${slot.served} served · ${fmtMoney(slot.earned)} earned`, PANEL.x + 16, PANEL.y + 94, 12, PALETTE.text);
  text(ctx, `Capacity ${slot.served}/${helpers.capacityOf(slot)} · upkeep ${fmtMoney(def.upkeep)}/night`, PANEL.x + 16, PANEL.y + 114, 12, PALETTE.text);
  if (slot.type === 'stage') {
    text(ctx, `Aura: +${Math.round(helpers.stageAura(ui.selectedSlot) * 100)}% crowds nearby`, PANEL.x + 16, PANEL.y + 134, 12, '#7ee8fa');
  }
  // Price controls.
  const priceDown = stallPanelButtons(slot).find((b) => b.id === 'price-down');
  const priceUp = stallPanelButtons(slot).find((b) => b.id === 'price-up');
  text(ctx, 'PRICE', PANEL.x + 16, priceDown.y - 8, 12, '#ffd166', 'left', '800');
  for (const b of [priceDown, priceUp]) {
    ctx.fillStyle = '#33284f';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    text(ctx, b.id === 'price-down' ? '−' : '+', b.x + b.w / 2, b.y + 24, 18, PALETTE.text, 'center', '800');
  }
  text(ctx, `$${slot.price} a sale`, PANEL.x + PANEL.w / 2, priceDown.y + 24, 16, PALETTE.text, 'center', '800');
  const buttons = stallPanelButtons(slot);
  const upgradeBtn = buttons.find((b) => b.id === 'upgrade');
  if (upgradeBtn) {
    const step = slot.level === 1 ? def.upgrade2 : def.upgrade3;
    const afford = state.money >= step.cost;
    ctx.fillStyle = afford ? '#8a6d2b' : '#3a2f2a';
    roundRect(ctx, upgradeBtn.x, upgradeBtn.y, upgradeBtn.w, upgradeBtn.h, 8);
    ctx.fill();
    text(ctx, `UPGRADE → Lv${slot.level + 1} · ${fmtMoney(step.cost)}`, upgradeBtn.x + 14, upgradeBtn.y + 18, 13, afford ? '#ffd166' : PALETTE.muted, 'left', '800');
    text(ctx, step.text, upgradeBtn.x + 14, upgradeBtn.y + 36, 11, PALETTE.muted);
  }
  const staffLabelY = (upgradeBtn ? upgradeBtn.y + 72 : priceDown.y + 48) - 6;
  text(ctx, 'STAFF', PANEL.x + 16, staffLabelY, 12, '#ffd166', 'left', '800');
  const roles = slot.type === 'stage' ? ['musician'] : ['apprentice', 'cook', 'greeter'];
  for (const role of roles) {
    const b = buttons.find((x) => x.id === `hire-${role}`);
    const hired = slot.staff === role;
    ctx.fillStyle = hired ? '#2e5d3a' : '#33284f';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    text(ctx, `${hired ? '✓ ' : ''}${STAFF[role].name} · ${fmtMoney(STAFF[role].wage)}/night`, b.x + 12, b.y + 24, 13, hired ? '#8fd694' : PALETTE.text, 'left', '700');
  }
  const fireBtn = buttons.find((b) => b.id === 'fire');
  if (fireBtn) {
    ctx.fillStyle = '#3a2f2a';
    roundRect(ctx, fireBtn.x, fireBtn.y, fireBtn.w, fireBtn.h, 8);
    ctx.fill();
    text(ctx, 'Let staff go (no wage tomorrow)', fireBtn.x + 12, fireBtn.y + 22, 12, PALETTE.muted, 'left');
  }
  const sell = buttons.find((b) => b.id === 'sell');
  ctx.fillStyle = '#3a2f2a';
  roundRect(ctx, sell.x, sell.y, sell.w, sell.h, 8);
  ctx.fill();
  text(ctx, 'Sell stall (half its value back)', sell.x + 12, sell.y + 22, 12, PALETTE.muted, 'left');
  // What to build next: the costs of the kinds not on the row yet.
  const builtKinds = new Set(state.slots.filter((s) => s.type).map((s) => s.type));
  const missing = STALL_ORDER.filter((t) => !builtKinds.has(t)).slice(0, 3);
  if (missing.length > 0) {
    text(ctx, `Build next: ${missing.map((t) => `${STALLS[t].name} ${fmtMoney(STALLS[t].cost)}`).join(' · ')}`, PANEL.x + 16, PANEL.y + PANEL.h - 34, 11, '#8fd694');
  } else {
    text(ctx, 'Every kind is on the row — now upgrade them all.', PANEL.x + 16, PANEL.y + PANEL.h - 34, 11, '#8fd694');
  }
  // Combo hint under the panel.
  text(ctx, 'Tip: neighbours of matching kinds boost each other.', PANEL.x + 16, PANEL.y + PANEL.h - 12, 11, '#ffd166');
}

function drawSelectedCustomerTip(ctx, state, ui) {
  const c = state.customers[ui.selectedCustomer];
  if (!c || !c.active) return;
  const x = Math.min(1080, Math.max(120, c.x));
  const y = Math.max(120, c.y - 110);
  ctx.fillStyle = 'rgba(29,21,48,0.95)';
  roundRect(ctx, x - 100, y - 30, 200, 62, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  const mood = c.mood === 0 ? 'Happy — just paid!' : c.mood === 2 ? 'Angry — walked away' : 'Browsing the row';
  text(ctx, mood, x, y - 8, 13, c.mood === 2 ? '#ff6b5e' : '#8fd694', 'center', '700');
  if (c.want !== 'browse') {
    const slot = c.slot >= 0 ? state.slots[c.slot] : null;
    text(ctx, `Wants: ${slot ? STALLS[slot.type].name : c.want}`, x, y + 12, 12, PALETTE.text, 'center');
  } else {
    text(ctx, 'Just enjoying the lanterns', x, y + 12, 12, PALETTE.text, 'center');
  }
}

function drawTitle(ctx, state, ui) {
  ctx.fillStyle = 'rgba(16,10,32,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Big lantern row of the title.
  for (let i = 0; i < 9; i += 1) {
    const lx = 140 + i * 125;
    const ly = 150 + Math.sin(state.time * 1.2 + i) * 6;
    ctx.fillStyle = 'rgba(255,93,59,0.3)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5d3b';
    ctx.beginPath(); ctx.ellipse(lx, ly, 18, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(lx - 4, ly - 26, 8, 5);
    ctx.fillRect(lx - 4, ly + 21, 8, 5);
  }
  text(ctx, 'LANTERN ROW', 640, 272, 84, '#ffd166', 'center', '800');
  text(ctx, 'A riverside night-market tycoon', 640, 320, 26, PALETTE.text, 'center');
  text(ctx, 'Build stalls · Hire staff · Mind the rain · Light up the festival nights', 640, 350, 17, PALETTE.muted, 'center');
  text(ctx, '28 nights. One river. How bright can your row glow?', 640, 378, 17, PALETTE.muted, 'center');
  ctx.fillStyle = '#e2574c';
  roundRect(ctx, TITLE_START.x, TITLE_START.y, TITLE_START.w, TITLE_START.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'OPEN THE MARKET  ▶', 640, TITLE_START.y + 42, 22, '#fff', 'center', '800');
  text(ctx, 'Click a plot to build · Click a stall to upgrade, price and hire · Space ends the night', 640, 620, 14, PALETTE.muted, 'center');
  text(ctx, `Best season: ${ui.best}`, 640, 648, 14, '#ffd166', 'center', '700');
}

function drawMorning(ctx, state) {
  const m = state.morning;
  ctx.fillStyle = 'rgba(16,10,32,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, MORNING_PANEL.x, MORNING_PANEL.y, MORNING_PANEL.w, MORNING_PANEL.h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `DAWN AFTER NIGHT ${m.day}`, 640, MORNING_PANEL.y + 44, 24, '#ffd166', 'center', '800');
  const rows = [
    ['Sales', fmtMoney(m.income), '#8fd694'],
    ['Ingredients', `−${fmtMoney(m.ingredient)}`, PALETTE.muted],
    ['Upkeep', `−${fmtMoney(m.upkeep)}`, PALETTE.muted],
    ['Wages', `−${fmtMoney(m.wages)}`, PALETTE.muted],
  ];
  if (m.fine > 0) rows.push(['Inspector fine', `−${fmtMoney(m.fine)}`, '#ff6b5e']);
  rows.push(['Night profit', fmtMoney(m.net), m.net >= 0 ? '#ffd166' : '#ff6b5e']);
  let y = MORNING_PANEL.y + 92;
  for (const [label, value, color] of rows) {
    text(ctx, label, MORNING_PANEL.x + 40, y, 17, PALETTE.text);
    text(ctx, value, MORNING_PANEL.x + MORNING_PANEL.w - 40, y, 17, color, 'right', '800');
    y += 34;
  }
  text(ctx, `${m.served} customers served · ${m.walkaways} walked away`, 640, y + 8, 14, PALETTE.muted, 'center');
  y += 44;
  text(ctx, `Tonight: ${WEATHER[m.weather].label} — ${WEATHER[m.weather].text}`, 640, y, 14, PALETTE.text, 'center', '700');
  y += 26;
  if (m.event) text(ctx, `${m.event.label} — ${m.event.text}`, 640, y, 13, '#ffd166', 'center');
  else text(ctx, 'No event expected tonight.', 640, y, 13, PALETTE.muted, 'center');
  if (m.nextFestival) {
    y += 26;
    text(ctx, '★ TOMORROW IS A LANTERN FESTIVAL — triple crowds! ★', 640, y, 14, '#ff9d5c', 'center', '800');
  }
  ctx.fillStyle = '#8fd694';
  roundRect(ctx, MORNING_START.x, MORNING_START.y, MORNING_START.w, MORNING_START.h, 10);
  ctx.fill();
  text(ctx, `START NIGHT ${m.day + 1}  ▶`, 640, MORNING_START.y + 37, 18, '#1d2b1d', 'center', '800');
}

function drawReport(ctx, state, ui) {
  const r = state.season.report;
  ctx.fillStyle = 'rgba(16,10,32,0.65)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, REPORT_PANEL.x, REPORT_PANEL.y, REPORT_PANEL.w, REPORT_PANEL.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'SEASON REPORT — 28 NIGHTS', 640, REPORT_PANEL.y + 46, 26, '#ffd166', 'center', '800');
  let rating = RATINGS[RATINGS.length - 1];
  for (const band of RATINGS) {
    if (r.netWorth >= band.min) { rating = band; break; }
  }
  text(ctx, rating.name, 640, REPORT_PANEL.y + 88, 30, rating.color, 'center', '800');
  text(ctx, rating.text, 640, REPORT_PANEL.y + 114, 14, PALETTE.muted, 'center');
  text(ctx, `Net worth ${fmtMoney(r.netWorth)}  (cash ${fmtMoney(r.money)} + half your stalls ${fmtMoney(Math.round(r.builtValue / 2))})`, 640, REPORT_PANEL.y + 136, 14, PALETTE.muted, 'center');
  // Per-stall income bars.
  const entries = Object.entries(r.byStall).sort((a, b) => b[1].income - a[1].income);
  const maxIncome = Math.max(1, ...entries.map(([, row]) => row.income));
  let y = REPORT_PANEL.y + 166;
  text(ctx, 'INCOME BY STALL', REPORT_PANEL.x + 40, y, 13, '#ffd166', 'left', '800');
  y += 26;
  for (const [, row] of entries) {
    text(ctx, row.name, REPORT_PANEL.x + 40, y, 14, PALETTE.text);
    ctx.fillStyle = '#33284f';
    roundRect(ctx, REPORT_PANEL.x + 220, y - 12, 380, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, REPORT_PANEL.x + 220, y - 12, 380 * (row.income / maxIncome), 14, 7);
    ctx.fill();
    text(ctx, `${fmtMoney(row.income)} · ${row.served} served`, REPORT_PANEL.x + 620, y, 13, PALETTE.text, 'left', '700');
    y += 24;
  }
  if (entries.length === 0) {
    text(ctx, 'No stall ever opened — the river stayed dark.', REPORT_PANEL.x + 40, y, 14, PALETTE.muted);
    y += 24;
  }
  y += 8;
  const lines = [
    ['Starting cash', fmtMoney(500)],
    ['Building spent', `−${fmtMoney(r.builtValue)}`],
    ['Festival nights earned', fmtMoney(r.festivalIncome)],
    ['Total upkeep', `−${fmtMoney(r.upkeep)}`],
    ['Total wages', `−${fmtMoney(r.wages)}`],
    ['Fines', `−${fmtMoney(r.fines)}`],
    ['Customers', `${r.served} served · ${r.walkaways} walked away`],
    ['Best stall', r.bestStall],
  ];
  for (const [label, value] of lines) {
    text(ctx, label, REPORT_PANEL.x + 40, y, 14, PALETTE.text);
    text(ctx, value, REPORT_PANEL.x + REPORT_PANEL.w - 40, y, 14, PALETTE.text, 'right', '700');
    y += 22;
  }
  y += 6;
  text(ctx, 'SEASON PROFIT', REPORT_PANEL.x + 40, y, 17, '#ffd166', 'left', '800');
  text(ctx, fmtMoney(r.profit), REPORT_PANEL.x + REPORT_PANEL.w - 40, y, 20, r.profit >= 0 ? '#8fd694' : '#ff6b5e', 'right', '800');
  ctx.fillStyle = '#e2574c';
  roundRect(ctx, REPORT_AGAIN.x, REPORT_AGAIN.y, REPORT_AGAIN.w, REPORT_AGAIN.h, 10);
  ctx.fill();
  text(ctx, 'PLAY AGAIN  ▶', 640, REPORT_AGAIN.y + 29, 18, '#fff', 'center', '800');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(16,10,32,0.7)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, HELP_PANEL.x, HELP_PANEL.y, HELP_PANEL.w, HELP_PANEL.h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, HELP_PANEL.y + 44, 24, '#ffd166', 'center', '800');
  const lines = [
    '• Click an empty plot, then pick a stall to build it.',
    '• Customers stroll in, queue, and pay. Keep queues short:',
    '  impatient customers walk away and hurt your reputation.',
    '• Click a stall to change its price, upgrade it, or hire staff.',
    '• Neighbours boost each other: Tea + Dumplings, Noodles +',
    '  Lanterns, Fortune + Stage. A Stage draws crowds to stalls',
    '  next to it.',
    '• Every 7th night is a LANTERN FESTIVAL: triple crowds,',
    '  fireworks, lanterns on the river — and lanterns sell double.',
    '• Rain cuts footfall. Watch the dawn forecast and plan.',
    '• End Night settles upkeep and wages. After 28 nights the',
    '  season report rates your row: Gold needs $5,000 net worth.',
    '',
    'Keys: Space ends the night · 1–6 build on the selected plot ·',
    'Esc closes panels · P pauses.',
  ];
  let y = HELP_PANEL.y + 84;
  for (const line of lines) {
    text(ctx, line, HELP_PANEL.x + 36, y, 15, PALETTE.text);
    y += 26;
  }
  ctx.fillStyle = '#33284f';
  roundRect(ctx, HELP_CLOSE.x, HELP_CLOSE.y, HELP_CLOSE.w, HELP_CLOSE.h, 8);
  ctx.fill();
  text(ctx, 'Close', HELP_CLOSE.x + HELP_CLOSE.w / 2, HELP_CLOSE.y + 29, 15, PALETTE.text, 'center', '700');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(16,10,32,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'PAUSED', 640, 330, 56, '#ffd166', 'center', '800');
  text(ctx, 'Press P or Space to keep the lanterns burning', 640, 372, 17, PALETTE.text, 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function draw(state, screen, ui) {
    const festival = state.night.festival;
    drawSky(ctx, state, festival);
    drawGround(ctx, state);
    // The row itself is drawn on every screen, so the title sits over a live
    // market and the dawn and report panels sit over the row they describe.
    for (let i = 0; i < 8; i += 1) {
      if (state.slots[i].type) drawStall(ctx, state, i, ui.selectedSlot === i);
      else drawEmptySlot(ctx, i, ui.selectedSlot === i);
    }
    drawComboLines(ctx, state);
    // Customers behind the stalls' counters, then particles over everything.
    const sorted = [...state.customers].filter((c) => c.active).sort((a, b) => a.y - b.y);
    for (const c of sorted) drawCustomer(ctx, state, c, ui.selectedCustomer === state.customers.indexOf(c));
    drawParticles(ctx, state);
    if (ui.selectedSlot !== null && ui.selectedSlot !== undefined) drawBuildPanel(ctx, state, ui);
    if (ui.selectedCustomer !== null && ui.selectedCustomer !== undefined) drawSelectedCustomerTip(ctx, state, ui);
    if (screen !== SCREEN_TITLE) {
      drawHud(ctx, state, screen, ui);
      drawLedger(ctx, state);
      drawEventBanner(ctx, state);
    }
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, ui);
    else if (screen === SCREEN_MORNING) drawMorning(ctx, state);
    else if (screen === SCREEN_REPORT) drawReport(ctx, state, ui);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx);
    if (ui.help && screen !== SCREEN_TITLE) drawHelp(ctx);
  }

  return { draw };
}
