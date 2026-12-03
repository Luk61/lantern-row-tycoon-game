// Lantern Row — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SEASON_DAYS = 28;
export const FESTIVAL_EVERY = 7;
export const START_MONEY = 500;
export const SLOT_COUNT = 8;

/** Ingredient cost as a share of the sale price. */
export const INGREDIENT_SHARE = 0.35;

/** A night lasts this long in real seconds at 1x speed before it settles itself. */
export const NIGHT_SECONDS = 50;

/** Slots along the promenade: x is the centre, y the ground the stall stands on. */
export const SLOT_Y = 512;
export const SLOT_X = [104, 254, 404, 554, 704, 854, 1004, 1154];
export const SLOT_W = 128;

/** The walkway customers stroll along, and the river band at the bottom. */
export const WALK_Y = 578;
export const RIVER_Y = 636;

/** Stall types. capacity = servings a night with one worker at level 1. */
export const STALLS = {
  dumpling: {
    name: 'Dumpling Stall', short: 'Dumplings', icon: '🥟', emoji: false,
    cost: 380, upkeep: 12, price: 9, capacity: 14, serveTime: 3.2,
    blurb: 'Steaming baskets, always a queue.',
    upgrade2: { cost: 250, text: 'Lv2: +40% capacity' },
    upgrade3: { cost: 450, text: 'Lv3: +15% price' },
    colors: { roof: '#e2574c', wall: '#f7ead0', trim: '#c93b32', glow: '#ffb347' },
  },
  tea: {
    name: 'Bubble Tea Cart', short: 'Bubble Tea', icon: '🧋', emoji: false,
    cost: 420, upkeep: 14, price: 7, capacity: 18, serveTime: 2.4,
    blurb: 'Pearls, ice and a very long straw.',
    upgrade2: { cost: 250, text: 'Lv2: +30% serve speed' },
    upgrade3: { cost: 400, text: 'Lv3: clear nights +30% demand' },
    colors: { roof: '#7fb069', wall: '#fdf6e3', trim: '#4e7a3a', glow: '#a8e063' },
  },
  noodle: {
    name: 'Noodle House', short: 'Noodles', icon: '🍜', emoji: false,
    cost: 600, upkeep: 22, price: 16, capacity: 12, serveTime: 4.5,
    blurb: 'Hand-pulled, broth that takes all day.',
    upgrade2: { cost: 400, text: 'Lv2: +50% capacity, calmer queues' },
    upgrade3: { cost: 650, text: 'Lv3: +20% price' },
    colors: { roof: '#d9a441', wall: '#f3e2c2', trim: '#8a5a17', glow: '#ffd166' },
  },
  lantern: {
    name: 'Lantern Shop', short: 'Lanterns', icon: '🏮', emoji: false,
    cost: 500, upkeep: 15, price: 12, capacity: 10, serveTime: 3.8,
    blurb: 'Paper lanterns, painted by hand.',
    upgrade2: { cost: 350, text: 'Lv2: festival price x2.5' },
    upgrade3: { cost: 500, text: 'Lv3: +50% capacity' },
    colors: { roof: '#c0392b', wall: '#fbe3c8', trim: '#7d1f16', glow: '#ff5d3b' },
  },
  fortune: {
    name: 'Fortune Tent', short: 'Fortune', icon: '🔮', emoji: false,
    cost: 450, upkeep: 10, price: 15, capacity: 8, serveTime: 5.0,
    blurb: 'Your future, read in the steam.',
    upgrade2: { cost: 300, text: 'Lv2: reveals tomorrow’s weather' },
    upgrade3: { cost: 500, text: 'Lv3: +25% price, +50% capacity' },
    colors: { roof: '#7d5ba6', wall: '#e9dff5', trim: '#4a2d73', glow: '#b388ff' },
  },
  stage: {
    name: 'River Stage', short: 'Stage', icon: '🎭', emoji: false,
    cost: 900, upkeep: 40, price: 0, capacity: 0, serveTime: 0,
    blurb: 'Music draws the whole town in.',
    upgrade2: { cost: 600, text: 'Lv2: aura reaches 2 slots away' },
    upgrade3: { cost: 900, text: 'Lv3: festival bonus +50%' },
    colors: { roof: '#2e6f8e', wall: '#dfeef5', trim: '#173f57', glow: '#5ec8e8' },
  },
};
export const STALL_ORDER = ['dumpling', 'tea', 'noodle', 'lantern', 'fortune', 'stage'];

/** Adjacency pairs: neighbours of these two kinds boost each other. */
export const COMBOS = [
  { a: 'dumpling', b: 'tea', label: 'Tea + Dumplings', effect: '+10% price' },
  { a: 'noodle', b: 'lantern', label: 'Noodles + Lanterns', effect: '+12% footfall' },
  { a: 'fortune', b: 'stage', label: 'Fortune + Stage', effect: '+15% dwell' },
];

/** Staff for hire. One per stall; the stage takes the musician instead. */
export const STAFF = {
  apprentice: { name: 'Apprentice', wage: 20, blurb: '+20% serve speed', speed: 1.2, footfall: 0, patience: 0 },
  cook: { name: 'Cook', wage: 45, blurb: '+50% speed, -10% ingredients', speed: 1.5, footfall: 0, patience: 0, waste: 0.9 },
  greeter: { name: 'Greeter', wage: 30, blurb: '+15% footfall, calmer queues', speed: 1, footfall: 0.15, patience: 0.8 },
  musician: { name: 'Musician', wage: 35, blurb: '+10% stage aura', speed: 1, footfall: 0, patience: 0, aura: 0.1 },
};

/** Weather for a night. */
export const WEATHER = {
  clear: { label: 'Clear', icon: '☾', footfall: 1, text: 'Clear skies — a busy night ahead.' },
  rain: { label: 'Rain', icon: '☂', footfall: 0.65, text: 'Rain tonight — footfall down, tea doubly so.' },
  drizzle: { label: 'Drizzle', icon: '☁', footfall: 0.85, text: 'Light drizzle — a little quieter.' },
};

/** Nightly events. */
export const EVENTS = [
  { id: 'critic', label: 'Food critic in town!', text: 'A critic praised your best stall: +reputation, +10% prices tonight.', weight: 3 },
  { id: 'inspector', label: 'Health inspector', text: 'The inspector fined a messy stall $60. Keep stalls upgraded!', weight: 2 },
  { id: 'tourbus', label: 'Tour bus arrives!', text: 'A tour bus unloads hungry visitors: +25% footfall tonight.', weight: 3 },
  { id: 'powercut', label: 'Flickering lights', text: 'A blown fuse dims the row: -10% footfall, lanterns sell better.', weight: 2 },
];

/** Season rating by final net worth (cash + half the built value). */
export const RATINGS = [
  { min: 5000, name: 'GOLD LANTERN', color: '#ffd166', text: 'The row glows. The town talks about you.' },
  { min: 3000, name: 'SILVER LANTERN', color: '#cfd8dc', text: 'A fine season — the river remembers your lights.' },
  { min: 1500, name: 'BRONZE LANTERN', color: '#d08a4e', text: 'You kept the lights on. Next season, brighter.' },
  { min: 0, name: 'FLICKERING WICK', color: '#8b93a3', text: 'The row nearly went dark. Try a bolder plan.' },
];

export const PALETTE = {
  skyTop: '#1a1440',
  skyMid: '#3b2a63',
  skyLow: '#c96f4a',
  horizon: '#e8a06a',
  riverFar: '#2c3e6e',
  riverNear: '#1c2a52',
  ground: '#3a2f2a',
  walk: '#57463c',
  walkLine: '#6b584c',
  panel: '#241d33',
  panelEdge: '#4a3a63',
  text: '#f6ead6',
  muted: '#b9a98f',
  gold: '#ffd166',
  green: '#8fd694',
  red: '#ff6b5e',
  hud: '#1d1530',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-row.best';
