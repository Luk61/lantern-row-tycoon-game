// Lantern Row — the rules and state, with no drawing and no browser in it.
// A season is 28 nights. Each night customers stroll the promenade, queue at
// stalls, pay, and leave happy or angry; at dawn the ledger settles (upkeep,
// wages, fines) and the next night's weather and event are rolled. Festival
// nights (every 7th) triple the crowds and light fireworks over the river.
// step() advances one fixed step and returns event flags, so the caller can
// react without the world knowing about screens or sound.

import {
  COMBOS, EVENTS, FESTIVAL_EVERY, INGREDIENT_SHARE, NIGHT_SECONDS, SEASON_DAYS,
  SLOT_COUNT, SLOT_X, SLOT_Y, STAFF, STALLS, START_MONEY, WALK_Y, WEATHER,
} from './config.js';
import { pickWeighted } from './random.js';

export const EVENT_SALE = 1;
export const EVENT_WALKAWAY = 2;
export const EVENT_NIGHT_END = 4;
export const EVENT_SEASON_END = 8;
export const EVENT_BUILD = 16;

const MAX_CUSTOMERS = 48;
const MAX_PARTICLES = 240;
const QUEUE_MAX = 3;
const BASE_PATIENCE = 12;

/** Neighbouring slots count as adjacent (the promenade is one long row). */
function neighbours(i, j) {
  return Math.abs(i - j) === 1;
}

function comboBetween(a, b) {
  for (const combo of COMBOS) {
    if ((combo.a === a && combo.b === b) || (combo.a === b && combo.b === a)) return combo;
  }
  return null;
}

export function createWorld(random) {
  const customers = [];
  for (let i = 0; i < MAX_CUSTOMERS; i += 1) {
    customers.push({ active: false, x: 0, y: 0, slot: -1, state: 'walk', patience: 0, maxPatience: 1, want: 'dumpling', speed: 0, hue: 0, bob: 0, mood: 1, paid: 0, retargeted: false });
  }
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ active: false, kind: 'coin', x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#ffd166', label: '' });
  }
  const state = {
    money: START_MONEY, day: 1, reputation: 42,
    weather: 'clear', nextWeather: 'clear', event: null,
    slots: [], customers, particles,
    night: { running: false, t: 0, spawnTimer: 1, served: 0, walkaways: 0, turnedAway: 0, sales: 0, income: 0, ingredient: 0, festival: false, fireworkTimer: 0, steamTimer: 0 },
    ledger: { income: 0, upkeep: 0, wages: 0, fines: 0, byStall: {}, festivalIncome: 0, servedTotal: 0, walkawayTotal: 0 },
    morning: null, season: { over: false, report: null },
    time: 0, builtValue: 0,
  };

  function emptySlot() {
    return { type: null, level: 0, price: 0, staff: null, served: 0, earned: 0, spent: 0, queue: [], serving: -1, serveLeft: 0 };
  }

  function reset() {
    state.money = START_MONEY;
    state.day = 1;
    state.reputation = 42;
    state.weather = 'clear';
    state.nextWeather = rollWeather();
    state.event = null;
    state.slots = [];
    for (let i = 0; i < SLOT_COUNT; i += 1) state.slots.push(emptySlot());
    for (const c of customers) c.active = false;
    for (const p of particles) p.active = false;
    state.night = { running: false, t: 0, spawnTimer: 1, served: 0, walkaways: 0, sales: 0, income: 0, ingredient: 0, festival: false, fireworkTimer: 0, steamTimer: 0 };
    state.ledger = { income: 0, upkeep: 0, wages: 0, fines: 0, byStall: {}, festivalIncome: 0, servedTotal: 0, walkawayTotal: 0 };
    state.morning = null;
    state.season = { over: false, report: null };
    state.time = 0;
    state.builtValue = 0;
  }

  function rollWeather() {
    const roll = random();
    if (roll < 0.6) return 'clear';
    if (roll < 0.85) return 'drizzle';
    return 'rain';
  }

  function rollEvent() {
    if (random() < 0.4) return null;
    return pickWeighted(random, EVENTS);
  }

  function isFestival(day) {
    return day % FESTIVAL_EVERY === 0;
  }

  function slotDef(slot) {
    return slot.type ? STALLS[slot.type] : null;
  }

  /** Stage aura: a stage lifts the footfall of stalls near it. */
  function stageAura(slotIndex) {
    let aura = 0;
    state.slots.forEach((slot, j) => {
      if (slot.type !== 'stage') return;
      const reach = slot.level >= 2 ? 2 : 1;
      if (Math.abs(j - slotIndex) <= reach && j !== slotIndex) {
        aura += 0.2 + (slot.staff === 'musician' ? 0.1 : 0) + (slot.level >= 3 && state.night.festival ? 0.5 : 0);
      }
    });
    return aura;
  }

  function comboPrice(slotIndex) {
    const slot = state.slots[slotIndex];
    if (!slot.type) return 1;
    let mult = 1;
    state.slots.forEach((other, j) => {
      if (j === slotIndex || !other.type) return;
      const combo = comboBetween(slot.type, other.type);
      if (combo && neighbours(slotIndex, j) && combo.a === 'dumpling') mult *= 1.1;
    });
    return mult;
  }

  function comboFootfall(slotIndex) {
    const slot = state.slots[slotIndex];
    if (!slot.type) return 0;
    let bonus = 0;
    state.slots.forEach((other, j) => {
      if (j === slotIndex || !other.type) return;
      const combo = comboBetween(slot.type, other.type);
      if (!combo || !neighbours(slotIndex, j)) return;
      if (combo.a === 'noodle') bonus += 0.12;
      if (combo.a === 'fortune' && slot.level >= 2) bonus += 0.1;
    });
    return bonus;
  }

  function staffOf(slot) {
    return slot.staff ? STAFF[slot.staff] : null;
  }

  function capacityOf(slot) {
    const def = slotDef(slot);
    if (!def || def.capacity === 0) return 0;
    let cap = def.capacity;
    if (slot.level >= 2) cap *= slot.type === 'noodle' ? 1.5 : 1.4;
    if (slot.level >= 3 && (slot.type === 'lantern' || slot.type === 'fortune')) cap *= 1.5;
    // Festival nights: every stall works flat out and serves half as many again.
    if (state.night.festival) cap *= 1.5;
    return Math.round(cap);
  }

  function priceOf(slotIndex) {
    const slot = state.slots[slotIndex];
    const def = slotDef(slot);
    if (!def) return 0;
    let price = slot.price;
    price *= comboPrice(slotIndex);
    if (slot.type === 'lantern' && state.night.festival) price *= slot.level >= 2 ? 2.5 : 2;
    if (slot.level >= 3) price *= slot.type === 'noodle' ? 1.2 : slot.type === 'fortune' ? 1.25 : 1.15;
    if (state.event && state.event.id === 'critic') price *= 1.1;
    return Math.max(1, Math.round(price));
  }

  function serveTimeOf(slot) {
    const def = slotDef(slot);
    if (!def) return 0;
    let t = def.serveTime;
    const staff = staffOf(slot);
    if (staff) t /= staff.speed;
    if (slot.type === 'tea' && slot.level >= 2) t /= 1.3;
    // Festival nights: the whole row works faster, lanterns in hand.
    if (state.night.festival) t *= 0.7;
    return t;
  }

  function patienceDrainOf(slot) {
    let drain = 1;
    const staff = staffOf(slot);
    if (staff && staff.patience) drain *= staff.patience;
    if (slot.type === 'noodle' && slot.level >= 2) drain *= 0.75;
    return drain;
  }

  function footfallWeight(slotIndex) {
    const slot = state.slots[slotIndex];
    const def = slotDef(slot);
    if (!def || def.capacity === 0) return 0;
    if (slot.served >= capacityOf(slot)) return 0;
    if (slot.queue.length >= QUEUE_MAX) return 0;
    let weight = 1 + stageAura(slotIndex) + comboFootfall(slotIndex);
    const staff = staffOf(slot);
    if (staff) weight += staff.footfall;
    if (slot.type === 'tea' && state.weather === 'rain') weight *= 0.5;
    if (slot.type === 'lantern' && state.event && state.event.id === 'powercut') weight *= 1.5;
    if (slot.type === 'tea' && slot.level >= 3 && state.weather === 'clear') weight *= 1.3;
    weight *= def.price / Math.max(1, priceOf(slotIndex));
    return Math.max(0.05, weight);
  }

  function freeCustomer() {
    for (let i = 0; i < customers.length; i += 1) if (!customers[i].active) return customers[i];
    return null;
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function spawnParticle(kind, x, y, vx, vy, life, size, color, label = '') {
    const p = freeParticle();
    if (!p) return;
    p.active = true; p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.label = label;
  }

  function spawnCoins(x, y, amount) {
    const n = Math.min(6, 2 + Math.floor(amount / 5));
    for (let i = 0; i < n; i += 1) {
      spawnParticle('coin', x + (random() - 0.5) * 20, y, (random() - 0.5) * 60, -90 - random() * 70, 0.9, 4 + random() * 3, '#ffd166');
    }
  }

  function spawnFirework() {
    const x = 120 + random() * 1040;
    const y = 110 + random() * 120;
    const colors = ['#ff5d8f', '#ffd166', '#7ee8fa', '#c084fc', '#8fd694'];
    const color = colors[Math.floor(random() * colors.length)];
    // A soft bloom under the burst so it reads even shrunk to a thumbnail.
    spawnParticle('bloom', x, y, 0, 0, 0.6, 70, color);
    for (let i = 0; i < 34; i += 1) {
      const angle = (i / 34) * Math.PI * 2 + random() * 0.3;
      const speed = 60 + random() * 130;
      spawnParticle('spark', x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 1.4 + random() * 0.6, 3 + random() * 2.5, color);
    }
    spawnParticle('flash', x, y, 0, 0, 0.25, 26, '#fff7d6');
  }

  function spawnLanternFloat() {
    const x = 60 + random() * 1160;
    spawnParticle('floatlantern', x, 648 + random() * 56, 6 + random() * 10, -4 - random() * 5, 9, 9 + random() * 4, random() < 0.5 ? '#ff9d5c' : '#ffd166');
  }

  function spawnSteam(x, y) {
    spawnParticle('steam', x + (random() - 0.5) * 30, y, (random() - 0.5) * 8, -26 - random() * 14, 1.4, 5 + random() * 4, '#e8e0d0');
  }

  function spawnRain() {
    for (let i = 0; i < 3; i += 1) {
      spawnParticle('rain', random() * 1280, 60, -30, 420 + random() * 120, 1.1, 7, '#9db8e8');
    }
  }

  function spawnCustomer() {
    const c = freeCustomer();
    if (!c) return;
    const weights = [];
    for (let i = 0; i < SLOT_COUNT; i += 1) {
      const w = footfallWeight(i);
      if (w > 0) weights.push({ index: i, weight: w });
    }
    // One in seven strollers is just browsing the river, not buying.
    const browsing = weights.length === 0 || random() < 0.14;
    c.active = true;
    // Shoppers enter from the end nearest their stall, so the row fills up
    // fast; browsers wander in from either side.
    let fromLeft;
    if (browsing) {
      fromLeft = random() < 0.5;
    } else {
      let total = 0;
      for (const w of weights) total += w.weight;
      let roll = random() * total;
      let pick = weights[0].index;
      for (const w of weights) {
        roll -= w.weight;
        if (roll <= 0) { pick = w.index; break; }
      }
      c.slot = pick;
      c.want = state.slots[pick].type;
      fromLeft = random() < 0.85 ? SLOT_X[pick] < 640 : random() < 0.5;
    }
    c.x = fromLeft ? -24 : 1304;
    c.y = WALK_Y + random() * 26;
    c.state = 'walk';
    c.mood = 1;
    c.paid = 0;
    c.retargeted = false;
    c.speed = 70 + random() * 45;
    c.hue = Math.floor(random() * 6);
    c.bob = random() * Math.PI * 2;
    if (browsing) {
      c.slot = -1;
      c.want = 'browse';
      return;
    }
    c.maxPatience = BASE_PATIENCE + random() * 6;
    c.patience = c.maxPatience;
  }

  function leaveCustomer(c, mood) {
    c.state = 'leave';
    c.mood = mood;
    c.slot = -1;
  }

  function settleSale(slotIndex, customer) {
    const slot = state.slots[slotIndex];
    const price = priceOf(slotIndex);
    const staff = staffOf(slot);
    const waste = staff && staff.waste ? staff.waste : 1;
    const ingredient = Math.round(price * INGREDIENT_SHARE * waste);
    state.money += price;
    state.night.income += price;
    state.night.ingredient += ingredient;
    state.night.sales += 1;
    state.night.served += 1;
    slot.served += 1;
    slot.earned += price;
    slot.spent += ingredient;
    state.ledger.income += price;
    state.ledger.servedTotal += 1;
    if (state.night.festival) state.ledger.festivalIncome += price;
    const byStall = state.ledger.byStall;
    if (!byStall[slot.type]) byStall[slot.type] = { income: 0, costs: 0, served: 0, name: STALLS[slot.type].name };
    byStall[slot.type].income += price;
    byStall[slot.type].costs += ingredient;
    byStall[slot.type].served += 1;
    state.reputation = Math.min(100, state.reputation + 0.3);
    customer.paid = price;
    spawnCoins(SLOT_X[slotIndex], SLOT_Y - 46, price);
    // A rising "+$N" over the stall: coins arriving, visibly.
    spawnParticle('floattext', SLOT_X[slotIndex], SLOT_Y - 120, 0, -34, 1.0, 14, '#ffd166', `+$${price}`);
    leaveCustomer(customer, 0);
  }

  function stepCustomers(dt) {
    for (const c of customers) {
      if (!c.active) continue;
      c.bob += dt * 6;
      if (c.state === 'walk') {
        if (c.slot === -1) {
          // Browsing: stroll straight across and out the other side.
          c.x += (c.x < 640 ? 1 : -1) * c.speed * dt * 0.6;
          if (c.x < -30 || c.x > 1310) c.active = false;
          continue;
        }
        const tx = SLOT_X[c.slot];
        const dx = tx - c.x;
        const step = Math.sign(dx) * c.speed * dt;
        c.x = Math.abs(dx) <= Math.abs(step) ? tx : c.x + step;
        if (c.x === tx) {
          const slot = state.slots[c.slot];
          if (slot.queue.length < QUEUE_MAX && slot.served + slot.queue.length < capacityOf(slot)) {
            slot.queue.push(c);
            c.state = 'queue';
          } else if (!c.retargeted) {
            c.retargeted = true;
            let best = -1;
            let bestW = 0;
            for (let i = 0; i < SLOT_COUNT; i += 1) {
              if (i === c.slot) continue;
              const w = footfallWeight(i);
              if (w > bestW) { bestW = w; best = i; }
            }
            if (best >= 0) {
              c.slot = best;
              c.want = state.slots[best].type;
            } else {
              // Full row: the customer strolls on. No reputation hit — a full
              // row is a popular row, not a rude one.
              state.night.turnedAway += 1;
              leaveCustomer(c, 1);
            }
          } else {
            state.night.turnedAway += 1;
            leaveCustomer(c, 1);
          }
        }
      } else if (c.state === 'queue') {
        const slot = state.slots[c.slot];
        const pos = slot.queue.indexOf(c);
        if (pos === -1) { c.state = 'leave'; continue; }
        const qx = SLOT_X[c.slot] + 52 + pos * 24;
        c.x += (qx - c.x) * Math.min(1, dt * 6);
        c.y += (WALK_Y + 16 - c.y) * Math.min(1, dt * 6);
        c.patience -= dt * patienceDrainOf(slot);
        if (c.patience <= 0) {
          slot.queue.splice(pos, 1);
          state.night.walkaways += 1;
          state.ledger.walkawayTotal += 1;
          state.reputation = Math.max(0, state.reputation - 0.8);
          leaveCustomer(c, 2);
        }
      } else if (c.state === 'serving') {
        c.x += (SLOT_X[c.slot] - c.x) * Math.min(1, dt * 6);
        c.y += (SLOT_Y + 6 - c.y) * Math.min(1, dt * 6);
      } else if (c.state === 'leave') {
        const dir = c.x < 640 ? -1 : 1;
        c.x += dir * c.speed * 1.4 * dt;
        if (c.x < -30 || c.x > 1310) c.active = false;
      }
    }
    // Serve the head of each queue.
    for (let i = 0; i < SLOT_COUNT; i += 1) {
      const slot = state.slots[i];
      if (!slot.type || slotDef(slot).capacity === 0) continue;
      if (slot.serving === -1 && slot.queue.length > 0 && slot.served < capacityOf(slot)) {
        const next = slot.queue.shift();
        slot.serving = customers.indexOf(next);
        slot.serveLeft = serveTimeOf(slot);
        next.state = 'serving';
      }
      if (slot.serving >= 0) {
        slot.serveLeft -= dt;
        if (slot.serveLeft <= 0) {
          const served = customers[slot.serving];
          slot.serving = -1;
          if (served && served.active) settleSale(i, served);
        }
      }
    }
  }

  function stepParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      if (p.kind === 'spark') { p.vy += 60 * dt; }
      if (p.kind === 'steam') { p.vx *= 0.98; p.vy *= 0.98; }
      if (p.kind === 'floatlantern') { p.x += Math.sin(state.time * 2 + p.y) * 4 * dt; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function footfallRate() {
    // Arrivals scale with the row: each open stall draws its own crowd, plus a
    // trickle of river strollers. Queues stay full on a good night, which is
    // the point — being turned away by a full queue is not a reputation hit.
    const openStalls = state.slots.filter((s) => s.type && STALLS[s.type].capacity > 0).length;
    const base = 0.35 + 0.42 * openStalls + state.day * 0.02 + state.reputation * 0.005;
    let rate = base * WEATHER[state.weather].footfall;
    if (state.night.festival) rate *= 3;
    if (state.event && state.event.id === 'tourbus') rate *= 1.25;
    if (state.event && state.event.id === 'powercut') rate *= 0.9;
    return rate;
  }

  function stepNight(dt) {
    const night = state.night;
    night.t += dt;
    // Spawn customers.
    night.spawnTimer -= dt * footfallRate();
    while (night.spawnTimer <= 0) {
      spawnCustomer();
      night.spawnTimer += 1;
    }
    // Festival fireworks and floating lanterns.
    if (night.festival) {
      night.fireworkTimer -= dt;
      if (night.fireworkTimer <= 0) {
        spawnFirework();
        night.fireworkTimer = 0.7 + random() * 0.6;
      }
      if (random() < dt * 1.4) spawnLanternFloat();
    }
    // Cooking steam from food stalls.
    night.steamTimer -= dt;
    if (night.steamTimer <= 0) {
      night.steamTimer = 0.5;
      for (let i = 0; i < SLOT_COUNT; i += 1) {
        const slot = state.slots[i];
        if (slot.type === 'dumpling' || slot.type === 'noodle') spawnSteam(SLOT_X[i], SLOT_Y - 60);
      }
    }
    if (state.weather === 'rain' || state.weather === 'drizzle') spawnRain();
    stepCustomers(dt);
    if (night.t >= NIGHT_SECONDS) endNight();
  }

  /** Begin a night: roll nothing here — weather/event were rolled at dawn. */
  function startNight() {
    const night = state.night;
    night.running = true;
    night.t = 0;
    night.spawnTimer = 0.6;
    night.served = 0;
    night.walkaways = 0;
    night.turnedAway = 0;
    night.sales = 0;
    night.income = 0;
    night.ingredient = 0;
    night.festival = isFestival(state.day);
    night.fireworkTimer = 0.5;
    night.steamTimer = 0.2;
    for (const slot of state.slots) {
      slot.served = 0;
      slot.earned = 0;
      slot.spent = 0;
      slot.queue = [];
      slot.serving = -1;
      slot.serveLeft = 0;
    }
    for (const c of customers) c.active = false;
    state.morning = null;
  }

  /** Settle the night: upkeep, wages, fines; roll tomorrow; or end the season. */
  function endNight() {
    const night = state.night;
    if (!night.running) return EVENT_NIGHT_END;
    night.running = false;
    let upkeep = 0;
    let wages = 0;
    for (const slot of state.slots) {
      if (!slot.type) continue;
      upkeep += STALLS[slot.type].upkeep;
      if (slot.staff) wages += STAFF[slot.staff].wage;
    }
    let fine = 0;
    if (state.event && state.event.id === 'inspector') {
      const messy = state.slots.some((s) => s.type && s.level === 1);
      if (messy) fine = 60;
    }
    if (state.event && state.event.id === 'critic') state.reputation = Math.min(100, state.reputation + 8);
    const net = night.income - night.ingredient - upkeep - wages - fine;
    state.money += -night.ingredient - upkeep - wages - fine;
    state.ledger.upkeep += upkeep;
    state.ledger.wages += wages;
    state.ledger.fines += fine;
    for (const c of customers) {
      if (c.active && (c.state === 'queue' || c.state === 'serving')) { c.active = false; }
    }
    for (const slot of state.slots) { slot.queue = []; slot.serving = -1; }
    if (state.day >= SEASON_DAYS) {
      state.season.over = true;
      state.season.report = buildReport();
      return EVENT_SEASON_END;
    }
    state.morning = {
      day: state.day, income: night.income, ingredient: night.ingredient,
      upkeep, wages, fine, net, served: night.served, walkaways: night.walkaways,
      festival: night.festival, weather: state.nextWeather, event: null,
    };
    state.weather = state.nextWeather;
    state.nextWeather = rollWeather();
    state.event = rollEvent();
    state.morning.event = state.event;
    state.morning.nextFestival = isFestival(state.day + 1);
    return EVENT_NIGHT_END;
  }

  /** Move to the next night after the dawn summary. */
  function beginNextNight() {
    if (!state.morning) return;
    state.day += 1;
    state.morning = null;
    startNight();
  }

  function buildReport() {
    const builtValue = state.slots.reduce((sum, slot) => {
      if (!slot.type) return sum;
      const def = STALLS[slot.type];
      let value = def.cost;
      if (slot.level >= 2) value += def.upgrade2.cost;
      if (slot.level >= 3) value += def.upgrade3.cost;
      return sum + value;
    }, 0);
    const netWorth = state.money + Math.round(builtValue / 2);
    let bestStall = null;
    let bestIncome = 0;
    for (const [type, row] of Object.entries(state.ledger.byStall)) {
      if (row.income > bestIncome) { bestIncome = row.income; bestStall = row.name; }
    }
    // The stage earns nothing directly, but the report should say so rather
    // than pretending the $900 building does not exist.
    if (state.slots.some((s) => s.type === 'stage') && !state.ledger.byStall.stage) {
      state.ledger.byStall.stage = { income: 0, costs: 0, served: 0, name: 'River Stage (crowds)' };
    }
    return {
      money: state.money, builtValue, netWorth,
      income: state.ledger.income, upkeep: state.ledger.upkeep,
      wages: state.ledger.wages, fines: state.ledger.fines,
      festivalIncome: state.ledger.festivalIncome,
      served: state.ledger.servedTotal, walkaways: state.ledger.walkawayTotal,
      reputation: Math.round(state.reputation),
      byStall: state.ledger.byStall, bestStall: bestStall ?? '—',
      profit: state.ledger.income - state.ledger.upkeep - state.ledger.wages - state.ledger.fines
        - Object.values(state.ledger.byStall).reduce((s, r) => s + r.costs, 0),
    };
  }

  // ---- Player actions (all return true when they happened) ----

  function buildSlot(index, type) {
    const slot = state.slots[index];
    const def = STALLS[type];
    if (!slot || slot.type || !def) return false;
    if (state.money < def.cost) return false;
    state.money -= def.cost;
    state.builtValue += def.cost;
    slot.type = type;
    slot.level = 1;
    slot.price = def.price;
    slot.staff = null;
    spawnCoins(SLOT_X[index], SLOT_Y - 80, def.cost);
    return true;
  }

  function upgradeSlot(index) {
    const slot = state.slots[index];
    if (!slot || !slot.type || slot.level >= 3) return false;
    const def = STALLS[slot.type];
    const step = slot.level === 1 ? def.upgrade2 : def.upgrade3;
    if (state.money < step.cost) return false;
    state.money -= step.cost;
    state.builtValue += step.cost;
    slot.level += 1;
    return true;
  }

  function hireStaff(index, role) {
    const slot = state.slots[index];
    if (!slot || !slot.type || !STAFF[role]) return false;
    if (slot.type === 'stage' && role !== 'musician') return false;
    if (slot.type !== 'stage' && role === 'musician') return false;
    slot.staff = role;
    return true;
  }

  function fireStaff(index) {
    const slot = state.slots[index];
    if (!slot || !slot.staff) return false;
    slot.staff = null;
    return true;
  }

  function setPrice(index, delta) {
    const slot = state.slots[index];
    if (!slot || !slot.type) return false;
    const def = STALLS[slot.type];
    slot.price = Math.min(def.price * 2, Math.max(Math.ceil(def.price * 0.5), slot.price + delta));
    return true;
  }

  function sellSlot(index) {
    const slot = state.slots[index];
    if (!slot || !slot.type) return false;
    const def = STALLS[slot.type];
    let value = def.cost;
    if (slot.level >= 2) value += def.upgrade2.cost;
    if (slot.level >= 3) value += def.upgrade3.cost;
    state.money += Math.round(value / 2);
    state.builtValue -= value;
    state.slots[index] = emptySlot();
    return true;
  }

  /** Staging helper for ?shot= scenes only: the photo crew's grant. */
  function grantFunds(amount) {
    state.money += amount;
  }

  /** Staging helper for ?shot= scenes only: a grand burst of fireworks at once. */
  function celebrate() {
    spawnFirework();
    spawnFirework();
    spawnFirework();
  }

  /** One fixed step of the whole game. Returns event flags. */
  function step(dt) {
    state.time += dt;
    let events = 0;
    if (state.night.running) {
      const before = state.night.sales;
      stepNight(dt);
      if (state.night.sales > before) events |= EVENT_SALE;
      if (!state.night.running) events |= state.season.over ? EVENT_SEASON_END : EVENT_NIGHT_END;
    }
    stepParticles(dt);
    return events;
  }

  reset();
  // The renderer needs the same derived numbers (capacity, price, aura) the
  // rules use; they ride on the state so draw code reads them in one place.
  state.helpers = { capacityOf, priceOf, serveTimeOf, stageAura, comboPrice, comboFootfall, isFestival };
  return {
    state, reset, step, startNight, endNight, beginNextNight,
    buildSlot, upgradeSlot, hireStaff, fireStaff, setPrice, sellSlot,
    grantFunds, buildReport, celebrate,
    helpers: { capacityOf, priceOf, serveTimeOf, stageAura, comboPrice, comboFootfall, isFestival },
  };
}
