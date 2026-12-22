/* The Daily Edit — personal life command center.
   Plain JavaScript, no build step. All data lives on this device (localStorage). */
'use strict';
{
/* =========================================================
   Utilities
   ========================================================= */
const KEY = 'dailyEdit.v1';
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = pd(k); d.setDate(d.getDate() + n); return dk(d); };
const addMonths = (k, n) => { const d = pd(k); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return dk(d); };
const today = () => dk(new Date());
const weekStart = k => { const d = pd(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dk(d); };
const weekDays = k => { const s = weekStart(k); return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(s, i)); };
const monthKey = k => k.slice(0, 7);
const fmt = (k, o) => pd(k).toLocaleDateString(undefined, o);
const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
const relDay = k => { const t = today(); if (k === t) return 'Today'; if (k === addDays(t, 1)) return 'Tomorrow'; if (k === addDays(t, -1)) return 'Yesterday'; return fmt(k, { weekday: 'short', month: 'short', day: 'numeric' }); };
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);
const sel = (opts, cur) => opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('');

/* =========================================================
   Icons — delicate line set
   ========================================================= */
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5M5.5 9v11h13V9M10 20v-5h4v5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15 0 10-6 15-14 15ZM5 19c3-4 6-7 10-9"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0ZM9 20.5h6M9 7.5c0-1.5 1-2 1-3.5M13.5 7.5c0-1.5 1-2 1-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5 10 17 19 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
  pill: '<path d="M10.5 4.5a4.95 4.95 0 0 1 7 7l-6 6a4.95 4.95 0 0 1-7-7ZM9 9l6 6"/>',
  sparkle: '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z"/><path d="M19 15.5c.2 1.2.6 1.6 1.8 1.8-1.2.2-1.6.6-1.8 1.8-.2-1.2-.6-1.6-1.8-1.8 1.2-.2 1.6-.6 1.8-1.8Z"/>',
  move: '<circle cx="13.5" cy="4.5" r="1.6"/><path d="M9 21l3-6 3 2v4M7 12l3-4h4l3 3 3 1M12 15l-1.5-6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8 6.8 19.6l1-5.8L3.5 9.7l5.9-.8Z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5ZM20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5Z"/>',
  cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19.5" r="1.2"/><circle cx="17" cy="19.5" r="1.2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  repeat: '<path d="M17 3l3 3-3 3M4 12v-2a4 4 0 0 1 4-4h12M7 21l-3-3 3-3M20 12v2a4 4 0 0 1-4 4H4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  jar: '<path d="M8 3h8M7 6h10v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2ZM7 11h10"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6Z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  pen: '<path d="M15 4l5 5L9 20H4v-5ZM12.5 6.5l5 5"/>',
  dots: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
const ring = (p, size = 56, label = 'complete') => {
  const r = 22, c = 2 * Math.PI * r, v = clamp(p || 0, 0, 1);
  return `<svg class="ring" viewBox="0 0 52 52" width="${size}" height="${size}" role="img" aria-label="${Math.round(v * 100)}% ${label}"><circle cx="26" cy="26" r="${r}" class="rt"/><circle cx="26" cy="26" r="${r}" class="rv" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}" transform="rotate(-90 26 26)"/></svg>`;
};

/* =========================================================
   Constants
   ========================================================= */
const SLOTS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
const GROUPS = [['daily', 'Daily habits'], ['supplements', 'Vitamins & supplements'], ['morning', 'Morning routine'], ['evening', 'Evening routine'], ['skincare', 'Skin & personal care']];
const MOVES = [['walk', 'Walking'], ['pilates', 'Pilates'], ['yoga', 'Yoga'], ['strength', 'Strength'], ['stretch', 'Stretch & mobility'], ['pelvic', 'Pelvic floor & recovery'], ['other', 'Other']];
const MOVE_IDEAS = [['walk', 'Easy outdoor walk', 20], ['pelvic', 'Pelvic floor & breath reset', 10], ['stretch', 'Hips & low back stretch', 12], ['yoga', 'Gentle evening flow', 20], ['pilates', 'Mat Pilates core', 25], ['strength', 'Full-body dumbbells', 30]];
const REPEAT = [['none', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']];
const T_RECUR = [['none', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month']];
const PRIOS = [['high', 'High'], ['med', 'Medium'], ['low', 'Low']];
const MOODS = ['Low', 'Tender', 'Steady', 'Good', 'Bright'];
const ENERGY = ['Drained', 'Low', 'Okay', 'Good', 'Energized'];
const PALETTE = ['#C9B8A3', '#A9B79E', '#E2CD85', '#C8B0A8', '#B4BEC1', '#D8C6AE', '#9C8C7A', '#BFC6A8'];
const QUICK_MEALS = {
  breakfast: ['Overnight oats', 'Yogurt & berries', 'Eggs on toast', 'Smoothie'],
  lunch: ['Big green salad', 'Leftovers', 'Soup & bread', 'Grain bowl'],
  dinner: ['Sheet-pan chicken & veg', 'Pasta night', 'Tacos', 'Stir-fry', 'Breakfast for dinner'],
  snacks: ['Apple & almond butter', 'Hummus & veggies', 'Cheese & crackers', 'Trail mix'],
};
const JOURNAL_PROMPTS = ['What felt good today?', 'Three small things I am grateful for…', 'What do I need more of this week?', 'Where did I feel most like myself today?', 'What can I let go of tonight?', 'One kind thing I did for myself…', 'What would make tomorrow feel easy?'];
const DEFAULT_AFF = ['I can do a few things well instead of everything at once.', 'Rest is part of the plan.', 'Small steps still move me forward.', 'I am allowed to take up space and time.', 'Today, done is lovely and perfect is optional.', 'I return to what matters, again and again.', 'My pace is enough.', 'I make room for joy in ordinary moments.', 'I trust myself to handle what today brings.', 'Calm is something I can practice.'];

/* =========================================================
   Data — load, save, seed
   ========================================================= */
let D, storageOK = true;
const S = { route: 'home', day: today(), calView: 'month', calCur: today(), calSel: today(), mtab: 'plan', mweek: today(), rq: '', ttab: 'today', tcat: 'all', mvSel: today(), editHabits: false, locked: false, ptab: 'today' };

function seed() {
  const t = today(), d = n => addDays(t, n), ws = weekStart(t), wd = weekDays(t);
  const R = (id, name, cat, ing, steps, fav = false) => ({ id, name, cat, ingredients: ing, steps, fav });
  const recipes = [
    R('r1', 'Sheet-pan salmon & greens', 'dinner', ['4 salmon fillets', '1 bunch broccolini', '2 lemons', '2 tbsp olive oil', '1 cup quinoa'], 'Roast salmon and broccolini at 425°F for 14 minutes with lemon and olive oil. Serve over quinoa.', true),
    R('r2', 'Greek yogurt bowl', 'breakfast', ['1 cup Greek yogurt', '1/2 cup berries', '2 tbsp granola', '1 tsp honey'], 'Layer and enjoy.', true),
    R('r3', 'Chicken & white bean soup', 'dinner', ['1 lb chicken thighs', '2 cans white beans', '1 carton chicken broth', '2 carrots', '1 bag spinach', '1 onion'], 'Brown chicken, add onion and carrot, then broth and beans. Simmer 25 minutes, stir in spinach.'),
    R('r4', 'Turkey taco bowls', 'dinner', ['1 lb ground turkey', '1 can black beans', '2 avocados', '1 head romaine', '1 jar salsa', '1 cup rice'], 'Cook turkey with taco spices. Build bowls with rice, beans, greens, avocado and salsa.', true),
    R('r5', 'Lemon orzo with chickpeas', 'dinner', ['1 box orzo', '1 can chickpeas', '1 bag spinach', '2 lemons', '1 block feta'], 'Cook orzo, toss with chickpeas, spinach, lemon and crumbled feta.'),
    R('r6', 'Avocado toast & eggs', 'breakfast', ['2 slices sourdough', '1 avocado', '2 eggs'], 'Toast, smash avocado, top with soft eggs.'),
    R('r7', 'Big green salad', 'lunch', ['1 bag mixed greens', '1 cucumber', '1 can chickpeas', '1 block feta'], 'Toss with lemon-olive oil dressing.'),
    R('r8', 'Apple & almond butter', 'snacks', ['2 apples', '1 jar almond butter'], ''),
  ];
  const M = (name, rid, eaten = false) => ({ id: uid(), name, rid: rid || null, eaten });
  const meals = {};
  const dinners = [['Sheet-pan salmon & greens', 'r1'], ['Chicken & white bean soup', 'r3'], ['Turkey taco bowls', 'r4'], ['Lemon orzo with chickpeas', 'r5'], ['Leftovers night', null], ['Homemade pizza', null], ['Chicken & white bean soup', 'r3']];
  wd.forEach((k, i) => {
    meals[k] = { breakfast: [M(i % 2 ? 'Avocado toast & eggs' : 'Greek yogurt bowl', i % 2 ? 'r6' : 'r2', k < t)], lunch: i < 5 ? [M('Big green salad', 'r7', k < t)] : [], dinner: [M(dinners[i][0], dinners[i][1], k < t)], snacks: i % 3 === 0 ? [M('Apple & almond butter', 'r8', k < t)] : [] };
  });
  const H = (id, name, group, dash = false) => ({ id, name, group, dash });
  const habits = [
    H('h1', 'Self-care moment', 'daily', true), H('h2', 'Morning sunlight', 'daily'), H('h3', 'Read 10 pages', 'daily', true), H('h4', 'Screen-free hour', 'daily'),
    H('s1', 'Multivitamin', 'supplements'), H('s2', 'Vitamin D3', 'supplements'), H('s3', 'Omega-3', 'supplements'), H('s4', 'Magnesium (evening)', 'supplements'),
    H('m1', 'Glass of water on waking', 'morning'), H('m2', 'Stretch for five minutes', 'morning'), H('m3', 'Set my top three', 'morning'),
    H('e1', 'Ten-minute tidy', 'evening'), H('e2', 'Phone away by 10', 'evening'), H('e3', 'Journal', 'evening'),
    H('k1', 'Cleanse', 'skincare'), H('k2', 'Vitamin C serum', 'skincare'), H('k3', 'SPF', 'skincare'), H('k4', 'Night moisturizer', 'skincare'),
  ];
  const log = {}, water = {}, sleep = {}, mood = {}, steps = {};
  for (let i = 1; i <= 9; i++) {
    const k = d(-i), l = {};
    habits.forEach((h, j) => { if ((i * 7 + j * 3) % 5 < 3) l[h.id] = true; });
    log[k] = l; water[k] = 4 + (i * 3) % 5; sleep[k] = { h: 6.5 + (i % 4) * 0.5, q: 3 + (i % 3) }; mood[k] = { mood: 2 + (i % 3), energy: 2 + ((i + 1) % 3) }; steps[k] = 4200 + (i * 1370) % 5000;
  }
  log[t] = { s1: true, s2: true, m1: true }; water[t] = 3; sleep[t] = { h: 7.5, q: 4 };
  const Ev = (title, date, start, end, cat, extra = {}) => ({ id: uid(), title, date, start, end, allDay: !start, cat, repeat: 'none', notes: '', ex: [], ...extra });
  const T = (title, cat, extra = {}) => ({ id: uid(), title, cat, prio: 'med', date: null, due: null, week: null, recur: 'none', notes: '', done: false, doneAt: null, created: Date.now(), ...extra });
  const W = (date, type, minutes, done, notes = '') => ({ id: uid(), date, type, minutes, done, notes });
  return {
    v: 1, sample: true,
    settings: { name: '', waterGoal: 8, sleepGoal: 8, moveMinutes: 150, moveDays: 4, stepGoal: 7000, core: { water: true, sleep: true, supps: true, move: true }, pin: null, salt: null },
    affirmations: DEFAULT_AFF.slice(),
    eventCats: [{ id: 'appt', name: 'Appointments', color: '#C9B8A3' }, { id: 'family', name: 'Family', color: '#A9B79E' }, { id: 'personal', name: 'Personal', color: '#E2CD85' }, { id: 'remind', name: 'Reminders', color: '#C8B0A8' }, { id: 'work', name: 'Work', color: '#B4BEC1' }],
    events: [
      Ev('Dentist — cleaning', t, '10:00', '11:00', 'appt'),
      Ev('School pickup', t, '15:15', '15:45', 'family', { repeat: 'weekdays', date: ws }),
      Ev('Lunch with Maya', d(1), '12:30', '13:30', 'personal'),
      Ev('Team planning call', d(1), '09:00', '10:00', 'work'),
      Ev('Book club', d(2), '19:00', '20:30', 'personal'),
      Ev('Renew car registration', d(3), '', '', 'remind'),
      Ev('Family dinner at Mom’s', d(5), '17:30', '20:00', 'family'),
      Ev('Pilates class', d(4), '08:00', '08:50', 'personal', { repeat: 'weekly' }),
    ],
    taskCats: ['Home', 'Personal', 'Family', 'Work', 'Errands'],
    tasks: [
      T('Order birthday gift for Lily', 'Errands', { prio: 'high', date: t }),
      T('Reply to school email', 'Family', { date: t }),
      T('Water the plants', 'Home', { date: t, recur: 'weekly', prio: 'low' }),
      T('Prep notes for planning call', 'Work', { date: d(1), prio: 'high' }),
      T('Schedule HVAC service', 'Home', { due: d(2) }),
      T('Return library books', 'Errands', { date: d(3), prio: 'low' }),
      T('Pick a weekend family outing', 'Family', { week: ws }),
      T('Book annual physical', 'Personal', {}),
      T('Clear out the junk drawer', 'Home', { date: d(-1), prio: 'low' }),
      T('Pay the electric bill', 'Home', { date: d(-1), done: true, doneAt: Date.now() - 864e5 }),
    ],
    priorities: { [t]: [{ id: uid(), text: 'Finish the birthday gift order', done: false }, { id: uid(), text: 'A 30-minute walk outside', done: false }, { id: uid(), text: 'Lights out by 10:30', done: false }], [d(-1)]: [{ id: uid(), text: 'Send the planning doc', done: true }, { id: uid(), text: 'Pilates', done: true }, { id: uid(), text: 'Call Grandma', done: false }] },
    habits, log, water, sleep, mood, steps, journal: { [d(-1)]: 'Slow morning with coffee on the porch. Grateful for an easy dinner and an early night.' },
    meals, recipes, grocery: { manual: [{ id: uid(), name: 'Sparkling water', done: false }, { id: uid(), name: 'Paper towels', done: false }], checked: {} },
    pantry: [
      ...['Olive oil', 'Quinoa', 'Rice', 'Honey', 'Granola', 'Taco seasoning', 'Pasta', 'Oats'].map(n => ({ id: uid(), name: n, loc: 'pantry', status: 'in' })),
      ...['Eggs', 'Greek yogurt', 'Butter', 'Frozen berries'].map(n => ({ id: uid(), name: n, loc: 'fridge', status: 'in' })),
      { id: uid(), name: 'Almond butter', loc: 'pantry', status: 'low' }, { id: uid(), name: 'Milk', loc: 'fridge', status: 'out' },
    ],
    workouts: [W(d(-3), 'pelvic', 15, true, 'Breathing + gentle activation'), W(d(-2), 'walk', 35, true, 'Loop around the park'), W(d(-1), 'pilates', 45, true, 'Felt strong today'), W(t, 'yoga', 20, false), W(d(1), 'walk', 30, false), W(d(3), 'strength', 30, false)],
    goals: { weekly: { [ws]: [{ id: uid(), text: 'Protect two quiet mornings', done: false }, { id: uid(), text: 'Cook at home four nights', done: false }, { id: uid(), text: 'Say no to one extra commitment', done: true }] }, monthly: { [monthKey(t)]: [{ id: uid(), text: 'Wrap up year-end paperwork', done: false }, { id: uid(), text: 'Read one novel for fun', done: false }, { id: uid(), text: 'Plan a cozy family weekend', done: false }] }, personal: [{ id: uid(), text: 'Walk a 5K comfortably by spring', done: false }, { id: uid(), text: 'Learn to bake sourdough', done: false }], family: [{ id: uid(), text: 'Sunday family walks', done: false }, { id: uid(), text: 'Declutter the garage', done: false }], work: [{ id: uid(), text: 'Finish the Q1 planning draft', done: false }, { id: uid(), text: 'Update my portfolio', done: false }] },
    notes: [{ id: uid(), date: d(-2), text: 'Mornings feel better when I set out clothes the night before.' }],
    reviews: {},
  };
}
function blank() {
  const s = seed();
  return { ...s, sample: false, events: [], tasks: [], priorities: {}, log: {}, water: {}, sleep: {}, mood: {}, steps: {}, journal: {}, meals: {}, grocery: { manual: [], checked: {} }, workouts: [], goals: { weekly: {}, monthly: {}, personal: [], family: [], work: [] }, notes: [], reviews: {}, settings: { ...s.settings, name: D?.settings?.name || '' } };
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { storageOK = false; }
  return seed();
}
function migrate(d) {
  const s = seed();
  for (const k of Object.keys(s)) if (d[k] === undefined) d[k] = s[k];
  d.settings = { ...s.settings, ...d.settings, core: { ...s.settings.core, ...(d.settings || {}).core } };
  d.goals = { weekly: {}, monthly: {}, personal: [], family: [], work: [], ...d.goals };
  return d;
}
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(D)); storageOK = true; } catch (e) { storageOK = false; toast('Could not save on this device — export a backup in Settings.'); } }, 120);
}
function commit() { save(); render(); }
const snapshot = () => JSON.stringify(D);
const undoable = (msg, snap) => toast(msg, () => { D = JSON.parse(snap); commit(); });

/* =========================================================
   Domain helpers
   ========================================================= */
const catColor = id => (D.eventCats.find(c => c.id === id) || { color: '#C9B8A3' }).color;
function occurs(e, k) {
  if ((e.ex || []).includes(k) || k < e.date) return false;
  if (e.date === k) return true;
  const a = pd(e.date), b = pd(k);
  switch (e.repeat) {
    case 'daily': return true;
    case 'weekdays': return b.getDay() > 0 && b.getDay() < 6;
    case 'weekly': return a.getDay() === b.getDay();
    case 'monthly': return a.getDate() === b.getDate();
    case 'yearly': return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
  }
  return false;
}
const eventsOn = k => D.events.filter(e => occurs(e, k)).sort((a, b) => (a.allDay ? '' : a.start || '').localeCompare(b.allDay ? '' : b.start || ''));
function upcoming(n = 4, days = 45) {
  const out = [], now = new Date(), nowT = `${pad(now.getHours())}:${pad(now.getMinutes())}`, t = today();
  for (let i = 0; i < days && out.length < n; i++) {
    const k = addDays(t, i);
    for (const e of eventsOn(k)) { if (i === 0 && !e.allDay && (e.end || e.start) < nowT) continue; out.push({ e, k }); if (out.length >= n) break; }
  }
  return out;
}
const isOverdue = t => !t.done && !t.week && ((t.date && t.date < today()) || (!t.date && t.due && t.due < today()));
const onDay = (t, k) => !t.week && (t.date === k || (!t.date && t.due === k));
function todayTasks(k = today()) {
  const isT = k === today();
  return D.tasks.filter(t => onDay(t, k) || (isT && isOverdue(t))).sort(taskSort);
}
const PR = { high: 0, med: 1, low: 2 };
const taskSort = (a, b) => (a.done - b.done) || (PR[a.prio] - PR[b.prio]) || ((a.date || a.due || '9') .localeCompare(b.date || b.due || '9'));
function nextDate(k, r) {
  if (r === 'daily') return addDays(k, 1);
  if (r === 'weekly') return addDays(k, 7);
  if (r === 'monthly') return addMonths(k, 1);
  if (r === 'weekdays') { let n = addDays(k, 1); while ([0, 6].includes(pd(n).getDay())) n = addDays(n, 1); return n; }
  return null;
}
function toggleTask(id) {
  const t = D.tasks.find(x => x.id === id); if (!t) return;
  t.done = !t.done; t.doneAt = t.done ? Date.now() : null;
  if (t.done && t.recur !== 'none' && !t.next) {
    const base = t.date || t.due || today(); const n = nextDate(base < today() && t.recur === 'daily' ? today() : base, t.recur);
    const copy = { ...t, id: uid(), done: false, doneAt: null, next: null, created: Date.now() };
    if (t.date) copy.date = n; if (t.due) copy.due = t.date ? (t.due && nextDate(t.due, t.recur)) : n; if (!t.date && !t.due) copy.date = n;
    D.tasks.push(copy); t.next = copy.id;
    toast(`Done — next one set for ${relDay(n)}`);
  } else if (!t.done && t.next) {
    const n = D.tasks.find(x => x.id === t.next); if (n && !n.done) D.tasks = D.tasks.filter(x => x !== n); t.next = null;
  }
}
const prios = k => (D.priorities[k] = D.priorities[k] || []);
const dayLog = k => (D.log[k] = D.log[k] || {});
const dayMeals = k => (D.meals[k] = D.meals[k] || { breakfast: [], lunch: [], dinner: [], snacks: [] });
function wellItems(k) {
  const st = D.settings, w = D.water[k] || 0, sl = D.sleep[k] || {}, lg = D.log[k] || {};
  const sup = D.habits.filter(h => h.group === 'supplements'), supDone = sup.filter(h => lg[h.id]).length;
  const mvMin = sum(D.workouts.filter(x => x.date === k && x.done), x => +x.minutes || 0), stp = D.steps[k] || 0;
  const items = [
    { id: 'water', label: 'Water', icon: 'drop', done: w >= st.waterGoal, text: `${w} of ${st.waterGoal} glasses` },
    { id: 'sleep', label: 'Sleep', icon: 'moon', done: (sl.h || 0) > 0, text: sl.h ? `${sl.h} hours` : 'Tap to log' },
    { id: 'supps', label: 'Vitamins', icon: 'pill', done: sup.length > 0 && supDone === sup.length, text: `${supDone} of ${sup.length} taken` },
    { id: 'move', label: 'Movement', icon: 'move', done: mvMin > 0 || stp >= st.stepGoal, text: mvMin ? `${mvMin} min logged` : stp ? `${stp.toLocaleString()} steps` : 'Any movement counts' },
  ].filter(i => st.core[i.id] !== false);
  D.habits.filter(h => h.dash && h.group !== 'supplements').forEach(h => items.push({ id: h.id, label: h.name, icon: 'sparkle', done: !!lg[h.id], habit: true, text: lg[h.id] ? 'Done' : 'Not yet' }));
  return items;
}
const wellScore = k => { const it = wellItems(k); return it.length ? it.filter(i => i.done).length / it.length : 0; };
const affirmation = k => { const a = D.affirmations.length ? D.affirmations : DEFAULT_AFF; return a[Math.floor(pd(k).getTime() / 864e5) % a.length]; };
const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const recipe = id => D.recipes.find(r => r.id === id);
const moveName = t => (MOVES.find(m => m[0] === t) || MOVES[6])[1];

/* ---------- ingredients & grocery ---------- */
const UNIT = 'cups?|tbsp|tsp|lbs?|oz|g|kg|ml|l|cans?|jars?|bags?|bunch(?:es)?|box(?:es)?|cartons?|blocks?|heads?|slices?|cloves?|packs?|bottles?|pints?|dozen';
const ING_RE = new RegExp(`^\\s*(\\d+\\s\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+|½|¼|¾)?\\s*(?:(${UNIT})\\.?\\s+)?(?:of\\s+)?(.+?)\\s*$`, 'i');
function parseIng(line) {
  const m = String(line).match(ING_RE); if (!m) return { qty: null, unit: '', name: line.trim() };
  let q = m[1] ? m[1].trim() : null;
  if (q) { q = q.replace('½', '0.5').replace('¼', '0.25').replace('¾', '0.75'); q = q.split(/\s+/).reduce((a, p) => a + (p.includes('/') ? p.split('/')[0] / p.split('/')[1] : +p), 0); }
  return { qty: q, unit: (m[2] || '').toLowerCase(), name: m[3].trim() };
}
const norm = s => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim().replace(/(es|s)$/, '');
const inPantry = name => { const n = norm(name); return D.pantry.find(p => p.status === 'in' && (norm(p.name) === n || n.includes(norm(p.name)) || norm(p.name).includes(n))); };
const fmtQty = q => q == null ? '' : (Math.round(q * 100) / 100).toString();
function groceryFor(wk) {
  const map = new Map();
  for (const k of weekDays(wk)) {
    const dm = D.meals[k]; if (!dm) continue;
    for (const [s] of SLOTS) for (const m of dm[s] || []) {
      const r = m.rid && recipe(m.rid); if (!r) continue;
      for (const line of r.ingredients) {
        const p = parseIng(line), key = norm(p.name); if (!key) continue;
        const g = map.get(key) || { key, name: p.name.charAt(0).toUpperCase() + p.name.slice(1), parts: {}, from: new Set() };
        const u = p.unit || '';
        if (p.qty != null) g.parts[u] = (g.parts[u] || 0) + p.qty; else g.parts['~'] = 1;
        g.from.add(r.name); map.set(key, g);
      }
    }
  }
  return [...map.values()].map(g => ({ ...g, qtyText: Object.entries(g.parts).filter(([u]) => u !== '~').map(([u, q]) => `${fmtQty(q)}${u ? ' ' + u : ''}`).join(' + '), pantry: inPantry(g.name) })).sort((a, b) => a.name.localeCompare(b.name));
}

/* =========================================================
   UI primitives: sheet, toast
   ========================================================= */
let toastTimer;
function toast(msg, undo) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`;
  el.classList.add('on'); clearTimeout(toastTimer);
  if (undo) el.querySelector('button').onclick = () => { el.classList.remove('on'); undo(); };
  toastTimer = setTimeout(() => el.classList.remove('on'), undo ? 5000 : 2600);
}
let sheetCfg = null, lastFocus = null;
function openSheet(cfg) {
  sheetCfg = cfg; lastFocus = document.activeElement;
  $('#layer').innerHTML = `<div class="scrim" data-a="closeScrim"><form class="sheet" role="dialog" aria-modal="true" aria-label="${esc(cfg.title)}" id="sheetForm" novalidate>
    <div class="grab"></div><div class="sh"><h2>${esc(cfg.title)}</h2><button type="button" class="ib" data-a="closeSheet" aria-label="Close">${ic('x')}</button></div>
    ${cfg.body}
    ${cfg.onSave || cfg.onDelete || cfg.extra ? `<div class="acts">${cfg.onDelete ? `<button type="button" class="btn warn" data-a="sheetDelete">${ic('trash', 's')}${esc(cfg.deleteLabel || 'Delete')}</button>` : ''}${cfg.extra || ''}${cfg.onSave ? `<button class="btn" type="submit">${esc(cfg.saveLabel || 'Save')}</button>` : ''}</div>` : ''}
  </form></div>`;
  const f = $('#sheetForm');
  f.onsubmit = e => { e.preventDefault(); if (!cfg.onSave) return; const data = Object.fromEntries(new FormData(f)); f.querySelectorAll('input[type=checkbox][name]').forEach(c => { data[c.name] = c.checked; }); if (cfg.onSave(data, f) !== false) { closeSheet(); commit(); } };
  setTimeout(() => (f.querySelector('[autofocus]') || f.querySelector('h2'))?.focus?.(), 60);
  cfg.after && cfg.after(f);
}
function closeSheet() { $('#layer').innerHTML = ''; sheetCfg = null; lastFocus?.focus?.(); }
const fld = (label, inner) => `<label class="f">${label}${inner}</label>`;
const inp = (name, val = '', attrs = '') => `<input type="text" name="${name}" id="f-${name}" value="${esc(val)}" ${attrs}>`;

/* =========================================================
   Shared components
   ========================================================= */
const dayNav = k => `<div class="daynav"><button class="ib" data-a="day" data-n="-1" aria-label="Previous day">${ic('left')}</button><div class="dn-label"><b>${esc(relDay(k) === 'Today' ? 'Today' : fmt(k, { weekday: 'long' }))}</b><span>${esc(fmt(k, { month: 'long', day: 'numeric', year: 'numeric' }))}</span></div><button class="ib" data-a="day" data-n="1" aria-label="Next day">${ic('right')}</button>${k !== today() ? `<button class="chip" data-a="day" data-n="0">Today</button>` : ''}</div>`;
const sampleNote = () => D.sample ? `<div class="notice"><span>You are looking at sample entries so you can see how everything connects.</span><button class="btn soft" data-a="startFresh">Start fresh</button></div>` : '';
function top3(k, big = true) {
  const p = prios(k), slots = [0, 1, 2];
  return `<section class="card top3" aria-label="Top three priorities"><div class="hd"><h2>${big ? 'Top three' : 'Today’s top three'}</h2><span class="muted small">${p.filter(x => x.done && x.text).length} of ${p.filter(x => x.text).length || 3}</span></div>
  ${slots.map(i => { const x = p[i]; return `<div class="p3${x?.done ? ' done' : ''}">
    <button class="ck${x?.done ? ' on' : ''}" data-a="prioDone" data-k="${k}" data-i="${i}" aria-label="Mark priority ${i + 1} complete"${x?.text ? '' : ' disabled'}>${ic('check')}</button>
    <input type="text" id="p3-${k}-${i}" data-c="prio" data-k="${k}" data-i="${i}" value="${esc(x?.text || '')}" placeholder="${['What matters most today?', 'Second priority', 'Something just for you'][i]}" aria-label="Priority ${i + 1}" enterkeyhint="done">
    <div class="ord"><button class="ib" data-a="prioMove" data-k="${k}" data-i="${i}" data-n="-1" aria-label="Move up"${i === 0 || !x ? ' disabled' : ''}>${ic('up')}</button><button class="ib" data-a="prioMove" data-k="${k}" data-i="${i}" data-n="1" aria-label="Move down"${i === 2 || !p[i + 1] ? ' disabled' : ''}>${ic('down')}</button></div>
  </div>`; }).join('')}</section>`;
}
function taskRow(t, opts = {}) {
  const meta = [];
  if (opts.showDate !== false && (t.date || t.due || t.week)) meta.push(t.week ? 'This week' : t.date ? (isOverdue(t) ? `From ${relDay(t.date)}` : relDay(t.date)) : `Due ${relDay(t.due)}`);
  if (t.due && t.date) meta.push(`Due ${relDay(t.due)}`);
  meta.push(esc(t.cat));
  return `<div class="row${t.done ? ' done' : ''}"><button class="ck${t.done ? ' on' : ''}" data-a="task" data-id="${t.id}" aria-label="${t.done ? 'Mark not done' : 'Mark done'}: ${esc(t.title)}">${ic('check')}</button>
  <button class="tap grow" data-a="taskEdit" data-id="${t.id}"><span class="t">${esc(t.title)}</span><span class="m">${t.prio === 'high' ? '<span class="pri high">High</span>' : t.prio === 'low' ? '<span class="pri">Low</span>' : ''}${meta.map(esc).join(' · ')}${t.recur !== 'none' ? ' ' + ic('repeat', 's') : ''}</span></button>
  ${!t.done && opts.move !== false ? `<button class="ib sm" data-a="taskTomorrow" data-id="${t.id}" aria-label="Move to tomorrow" title="Move to tomorrow">${ic('arrow', 's')}</button>` : ''}</div>`;
}
function evRow(e, k, showDay) {
  return `<button class="ev" data-a="evEdit" data-id="${e.id}" data-k="${k}"><span class="when">${showDay ? `<b>${esc(relDay(k))}</b><br>` : ''}${e.allDay ? 'All day' : esc(fmtTime(e.start))}</span><span class="what"><span class="dot" style="background:${esc(catColor(e.cat))}"></span><span>${esc(e.title)}${e.repeat !== 'none' ? ' ' + ic('repeat', 's') : ''}</span></span></button>`;
}
function listEditor(path, items, ph) {
  return `<div class="le">${items.map(x => `<div class="row${x.done ? ' done' : ''}"><button class="ck${x.done ? ' on' : ''}" data-a="liDone" data-p="${path}" data-id="${x.id}" aria-label="Mark complete">${ic('check')}</button><input type="text" class="grow" style="border:0;background:transparent;min-height:44px;padding:0" id="li-${x.id}" data-c="liText" data-p="${path}" data-id="${x.id}" value="${esc(x.text)}" aria-label="Edit item"><button class="ib sm" data-a="liDel" data-p="${path}" data-id="${x.id}" aria-label="Remove">${ic('x', 's')}</button></div>`).join('')}
  <form class="qadd" data-f="liAdd" data-p="${path}"><input type="text" name="t" id="lia-${path.replace(/[^a-z0-9]/gi, '')}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" enterkeyhint="done"><button class="ib" aria-label="Add">${ic('plus')}</button></form></div>`;
}
function getList(path) {
  const [a, b] = path.split(':');
  if (b) { D.goals[a] = D.goals[a] || {}; return (D.goals[a][b] = D.goals[a][b] || []); }
  return (D.goals[a] = D.goals[a] || []);
}

/* =========================================================
   Views
   ========================================================= */
function vHome() {
  const k = S.day, isT = k === today();
  const evs = eventsOn(k), tasks = todayTasks(k), open = tasks.filter(t => !t.done);
  const wi = wellItems(k), wdone = wi.filter(i => i.done).length;
  const mv = D.workouts.filter(w => w.date === k), dm = D.meals[k] || {};
  const dinner = (dm.dinner || [])[0]?.name;
  const mvText = mv.length ? `${moveName(mv[0].type)} · ${sum(mv, w => +w.minutes || 0)} min` : 'Rest or a gentle walk';
  const up = upcoming(4);
  const name = D.settings.name ? `, ${esc(D.settings.name)}` : '';
  return `${sampleNote()}
  <header class="hello">
    <div class="date"><div class="daypick"><button class="ib sm" data-a="day" data-n="-1" aria-label="Previous day">${ic('left', 's')}</button><button class="ib sm" data-a="day" data-n="1" aria-label="Next day">${ic('right', 's')}</button></div>${esc(fmt(k, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}${!isT ? ` <button class="chip" data-a="day" data-n="0">Back to today</button>` : ''}</div>
    <h1>${isT ? greeting() + name : esc(relDay(k))}</h1>
    <p class="aff">${esc(affirmation(k))}</p>
  </header>
  <nav class="ov" aria-label="Today at a glance">
    <a href="#calendar" data-a="calDay" data-k="${k}">${ic('calendar', 's')}<b>${evs.length}</b><span>${evs.length === 1 ? 'event' : 'events'}${evs[0] ? ' · ' + esc(evs[0].allDay ? evs[0].title : fmtTime(evs[0].start)) : ''}</span></a>
    <a href="#tasks">${ic('list', 's')}<b>${open.length}</b><span>${open.length === 1 ? 'task' : 'tasks'} open</span></a>
    <a href="#wellness">${ic('leaf', 's')}<b>${wdone}/${wi.length}</b><span>wellness</span></a>
    <a href="#movement">${ic('move', 's')}<b>${sum(mv, w => +w.minutes || 0) || '—'}</b><span>${esc(mvText)}</span></a>
    <a href="#meals">${ic('bowl', 's')}<b>${SLOTS.filter(([s]) => (dm[s] || []).length).length}/4</b><span>${dinner ? 'Dinner: ' + esc(dinner) : 'meals planned'}</span></a>
  </nav>
  <div class="grid g2">
    ${top3(k)}
    <section class="card" aria-label="Wellness snapshot"><div class="hd"><h3>${ic('leaf')}Wellness</h3><a href="#wellness">Open ${ic('right', 's')}</a></div>
      <div class="wsum">${ring(wi.length ? wdone / wi.length : 0, 52, 'of wellness done')}<div><b>${wdone} of ${wi.length}</b><p class="muted small">${wellMsg(wi.length ? wdone / wi.length : 0)}</p></div></div>
      <div class="well">${wi.map(i => `<button class="wi${i.done ? ' on' : ''}" data-a="well" data-id="${i.id}" data-k="${k}">${ic(i.icon)}<span><b>${esc(i.label)}</b><small>${esc(i.text)}</small></span></button>`).join('')}</div>
    </section>
    <section class="card" aria-label="Today's tasks"><div class="hd"><h3>${ic('list')}${isT ? 'Today’s tasks' : 'Tasks'}</h3><a href="#tasks">All tasks ${ic('right', 's')}</a></div>
      ${tasks.slice(0, 6).map(t => taskRow(t, { showDate: false })).join('') || '<p class="empty">Nothing scheduled. Enjoy the space.</p>'}
      ${tasks.length > 6 ? `<a class="link" href="#tasks">${tasks.length - 6} more</a>` : ''}
      <form class="qadd" data-f="quickTask" data-k="${k}"><input type="text" name="t" id="home-qt" placeholder="Add a task for ${isT ? 'today' : esc(relDay(k))}" aria-label="New task" enterkeyhint="done"><button class="ib" aria-label="Add task">${ic('plus')}</button></form>
    </section>
    <section class="card" aria-label="Today's meals"><div class="hd"><h3>${ic('bowl')}Meals</h3><a href="#meals">Meal planner ${ic('right', 's')}</a></div>
      <div class="meal-l">${SLOTS.map(([s, l]) => `<div class="row"><span class="sl">${l}</span><span class="grow">${(dm[s] || []).length ? (dm[s]).map(m => `<span class="t${m.eaten ? ' muted' : ''}">${esc(m.name)}</span>`).join('') : `<button class="add-s" data-a="mealAdd" data-k="${k}" data-s="${s}">${ic('plus', 's')}Plan ${l.toLowerCase()}</button>`}</span></div>`).join('')}</div>
    </section>
    <section class="card" aria-label="Upcoming"><div class="hd"><h3>${ic('calendar')}Coming up</h3><a href="#calendar">Calendar ${ic('right', 's')}</a></div>
      ${up.map(({ e, k: dk2 }) => evRow(e, dk2, true)).join('') || '<p class="empty">Your calendar is clear.</p>'}
    </section>
    <section class="card" aria-label="Movement"><div class="hd"><h3>${ic('move')}Movement</h3><a href="#movement">Log ${ic('right', 's')}</a></div>
      ${mv.map(w => moveRow(w)).join('') || `<p class="empty">No movement planned — a short walk or stretch is always welcome.</p>`}
    </section>
  </div>`;
}
function wellMsg(p) { return p >= 1 ? 'Everything done. Take a breath and enjoy it.' : p >= 0.5 ? 'Lovely momentum today.' : p > 0 ? 'Every small step counts.' : 'A fresh page. Start with one small thing.'; }

/* ---------- Calendar ---------- */
function vCal() {
  const v = S.calView, cur = S.calCur;
  let label, body;
  if (v === 'month') {
    const first = pd(cur.slice(0, 8) + '01'), start = weekStart(dk(first)); label = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const cells = []; for (let i = 0; i < 42; i++) { const k = addDays(start, i); if (i === 35 && pd(k).getMonth() !== first.getMonth()) break; cells.push(k); }
    body = `<div class="month" role="grid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="wd">${d}</div>`).join('')}${cells.map(k => { const ev = eventsOn(k); return `<button class="${pd(k).getMonth() !== first.getMonth() ? 'out ' : ''}${k === today() ? 'td ' : ''}${k === S.calSel ? 'sel' : ''}" data-a="calSel" data-k="${k}" aria-label="${esc(fmt(k, { weekday: 'long', month: 'long', day: 'numeric' }))}, ${ev.length} events"><span class="n">${pd(k).getDate()}</span><span class="dots">${ev.slice(0, 4).map(e => `<span class="dot" style="background:${esc(catColor(e.cat))}"></span>`).join('')}</span></button>`; }).join('')}</div>
    <div class="legend">${D.eventCats.map(c => `<span><i class="dot" style="background:${esc(c.color)}"></i>${esc(c.name)}</span>`).join('')}</div>`;
  } else if (v === 'week') {
    const days = weekDays(cur); label = `${fmt(days[0], { month: 'short', day: 'numeric' })} – ${fmt(days[6], { month: 'short', day: 'numeric' })}`;
    body = `<div class="wk">${days.map(k => { const ev = eventsOn(k); return `<div class="wrow${k === today() ? ' td' : ''}"><button class="wd" data-a="calDayView" data-k="${k}"><small>${esc(fmt(k, { weekday: 'short' }))}</small><b>${pd(k).getDate()}</b></button><div class="grow">${ev.map(e => `<button class="pill" data-a="evEdit" data-id="${e.id}" data-k="${k}"><span class="dot" style="background:${esc(catColor(e.cat))}"></span>${esc(e.title)}<small>${e.allDay ? 'All day' : esc(fmtTime(e.start))}</small></button>`).join('') || `<button class="add-s" data-a="evNew" data-k="${k}">${ic('plus', 's')}Add</button>`}</div></div>`; }).join('')}</div>`;
  } else {
    label = fmt(cur, { weekday: 'long', month: 'long', day: 'numeric' });
    const ev = eventsOn(cur), tk = todayTasks(cur).filter(t => !t.done && !isOverdue(t)), dm = D.meals[cur] || {}, mv = D.workouts.filter(w => w.date === cur);
    body = `${ev.map(e => evRow(e, cur)).join('') || '<p class="empty">No events. A spacious day.</p>'}
      <div class="legend" style="margin-top:16px">${tk.length ? `<span>${ic('list', 's')}${tk.length} tasks</span>` : ''}${mv.length ? `<span>${ic('move', 's')}${esc(mv.map(w => moveName(w.type)).join(', '))}</span>` : ''}${(dm.dinner || [])[0] ? `<span>${ic('bowl', 's')}Dinner: ${esc(dm.dinner[0].name)}</span>` : ''}</div>`;
  }
  const selEv = eventsOn(S.calSel), up = upcoming(6, 60);
  return `<div class="top"><div><h1>Calendar</h1></div><button class="btn" data-a="evNew" data-k="${v === 'month' ? S.calSel : cur}">${ic('plus', 's')}Event</button></div>
  <div class="seg" role="tablist" style="margin-bottom:14px">${[['month', 'Month'], ['week', 'Week'], ['day', 'Day']].map(([id, l]) => `<button role="tab" aria-selected="${v === id}" class="${v === id ? 'on' : ''}" data-a="calView" data-v="${id}">${l}</button>`).join('')}</div>
  <div class="grid g2"><section class="card"><div class="calbar"><button class="ib" data-a="calNav" data-n="-1" aria-label="Previous">${ic('left')}</button><span class="lbl">${esc(label)}</span><button class="ib" data-a="calNav" data-n="1" aria-label="Next">${ic('right')}</button><button class="chip" data-a="calToday">Today</button></div>${body}</section>
  <div class="stack">${v === 'month' ? `<section class="card"><div class="hd"><h3>${esc(relDay(S.calSel))}</h3><button class="link" data-a="evNew" data-k="${S.calSel}">${ic('plus', 's')}Add</button></div>${selEv.map(e => evRow(e, S.calSel)).join('') || '<p class="empty">Nothing planned.</p>'}</section>` : ''}
  <section class="card"><div class="hd"><h3>Upcoming</h3></div>${up.map(({ e, k }) => evRow(e, k, true)).join('') || '<p class="empty">Nothing coming up.</p>'}</section>
  <section class="card"><div class="hd"><h3>Sync & import</h3></div><p class="muted small" style="margin-bottom:10px">Bring in events from Apple or Google Calendar with an .ics file, or send your Daily Edit events back out.</p><div class="chips"><label class="btn soft" for="icsIn">${ic('upload', 's')}Import .ics</label><input class="sr" type="file" id="icsIn" accept=".ics,text/calendar" data-c="icsImport"><button class="btn soft" data-a="icsExport">${ic('download', 's')}Export .ics</button><button class="btn ghost" data-a="syncInfo">How syncing works</button></div></section></div></div>`;
}

/* ---------- Wellness ---------- */
function vWell() {
  const k = S.day, wi = wellItems(k), p = wellScore(k), lg = D.log[k] || {}, w = D.water[k] || 0, sl = D.sleep[k] || {}, md = D.mood[k] || {}, st = D.settings, ed = S.editHabits;
  const days = weekDays(k), scores = days.map(wellScore), showed = scores.filter(x => x > 0).length;
  const slept = days.map(d => (D.sleep[d] || {}).h).filter(Boolean), wat = days.map(d => D.water[d] || 0);
  const habitsDone = sum(days, d => Object.values(D.log[d] || {}).filter(Boolean).length);
  return `<div class="top"><h1>Wellness</h1><button class="btn ${ed ? '' : 'soft'}" data-a="editHabits">${ic(ed ? 'check' : 'edit', 's')}${ed ? 'Done editing' : 'Customize'}</button></div>
  ${dayNav(k)}
  <div class="grid g2">
  <section class="card span2"><div class="hero-well">${ring(p, 84, 'of today’s wellness')}<div><p class="msg">${wellMsg(p)}</p><p class="muted small">${wi.filter(i => i.done).length} of ${wi.length} on your home snapshot. Missed days are simply days — tomorrow is a fresh page.</p></div></div>
  ${ed ? `<div style="margin-top:14px"><p class="small muted">Show on Home</p>${[['water', 'Water'], ['sleep', 'Sleep'], ['supps', 'Vitamins & supplements'], ['move', 'Movement']].map(([id, l]) => `<label class="sw">${l}<input type="checkbox" id="core-${id}" data-c="core" data-id="${id}"${st.core[id] !== false ? ' checked' : ''}></label>`).join('')}<p class="small muted">Tap the star beside any habit below to add it to Home.</p></div>` : ''}</section>
  <section class="card"><div class="hd"><h3>${ic('drop')}Water</h3><span class="muted small">${w} of ${st.waterGoal}</span></div>
    <div class="drops">${Array.from({ length: Math.max(st.waterGoal, w) }, (_, i) => `<button class="${i < w ? 'on' : ''}" data-a="waterSet" data-n="${i + 1}" aria-label="${i + 1} glasses">${ic('drop')}</button>`).join('')}</div>
    <div class="stepper"><button class="ib" data-a="water" data-n="-1" aria-label="One less glass">−</button><b>${w}</b><button class="ib" data-a="water" data-n="1" aria-label="One more glass">${ic('plus')}</button><span class="muted small">glasses</span></div></section>
  <section class="card"><div class="hd"><h3>${ic('moon')}Sleep</h3><span class="muted small">goal ${st.sleepGoal} h</span></div>
    <div class="stepper"><button class="ib" data-a="sleep" data-n="-0.5" aria-label="Less sleep">−</button><b>${sl.h ?? '—'}</b><button class="ib" data-a="sleep" data-n="0.5" aria-label="More sleep">${ic('plus')}</button><span class="muted small">hours last night</span></div>
    <p class="small muted" style="margin:12px 0 6px">How rested do you feel?</p><div class="scale">${['Poor', 'Light', 'Fair', 'Good', 'Deep'].map((l, i) => `<button class="${sl.q === i + 1 ? 'on' : ''}" data-a="sleepQ" data-n="${i + 1}">${l}</button>`).join('')}</div></section>
  <section class="card"><div class="hd"><h3>${ic('heart')}Mood & energy</h3></div>
    <p class="small muted" style="margin-bottom:6px">Mood</p><div class="scale">${MOODS.map((l, i) => `<button class="${md.mood === i + 1 ? 'on' : ''}" data-a="mood" data-f="mood" data-n="${i + 1}">${l}</button>`).join('')}</div>
    <p class="small muted" style="margin:12px 0 6px">Energy</p><div class="scale">${ENERGY.map((l, i) => `<button class="${md.energy === i + 1 ? 'on' : ''}" data-a="mood" data-f="energy" data-n="${i + 1}">${l}</button>`).join('')}</div></section>
  <section class="card"><div class="hd"><h3>${ic('book')}Journal</h3></div>
    <p class="aff" style="font:italic 500 19px/1.35 var(--serif);color:var(--taupe-d);margin-bottom:10px">${esc(affirmation(k))}</p>
    <textarea id="journal-${k}" data-i="journal" data-k="${k}" placeholder="${esc(JOURNAL_PROMPTS[pd(k).getDay()])}" aria-label="Journal entry">${esc(D.journal[k] || '')}</textarea><p class="small muted" style="margin-top:6px">Saves as you write. Private to this device.</p></section>
  ${GROUPS.map(([g, gl]) => { const hs = D.habits.filter(h => h.group === g); const dn = hs.filter(h => lg[h.id]).length; return `<section class="card"><div class="hd"><h3>${ic(g === 'supplements' ? 'pill' : g === 'morning' ? 'sun' : g === 'evening' ? 'moon' : g === 'skincare' ? 'sparkle' : 'leaf')}${gl}</h3><span class="muted small">${dn} of ${hs.length}</span></div>
    ${ed ? hs.map(h => `<div class="hedit"><input type="text" id="hn-${h.id}" data-c="habitName" data-id="${h.id}" value="${esc(h.name)}" aria-label="Habit name">${g !== 'supplements' ? `<button class="ib sm star${h.dash ? ' on' : ''}" data-a="habitDash" data-id="${h.id}" aria-label="${h.dash ? 'Remove from' : 'Show on'} Home">${ic('star', 's')}</button>` : ''}<button class="ib sm" data-a="habitDel" data-id="${h.id}" aria-label="Delete habit">${ic('trash', 's')}</button></div>`).join('') + `<form class="qadd" data-f="habitAdd" data-g="${g}"><input type="text" name="t" id="ha-${g}" placeholder="Add to ${esc(gl.toLowerCase())}" aria-label="New habit"><button class="ib" aria-label="Add habit">${ic('plus')}</button></form>`
      : hs.map(h => `<div class="row${lg[h.id] ? ' done' : ''}"><button class="ck${lg[h.id] ? ' on' : ''}" data-a="hab" data-id="${h.id}" data-k="${k}" aria-label="${esc(h.name)}">${ic('check')}</button><button class="tap grow" data-a="hab" data-id="${h.id}" data-k="${k}"><span class="t">${esc(h.name)}</span></button>${h.dash ? `<span class="star on" title="On Home">${ic('star', 's')}</span>` : ''}</div>`).join('') || '<p class="empty">No habits here yet — tap Customize to add some.</p>'}</section>`; }).join('')}
  <section class="card span2"><div class="hd"><h3>This week</h3><span class="muted small">${esc(fmt(days[0], { month: 'short', day: 'numeric' }))} – ${esc(fmt(days[6], { month: 'short', day: 'numeric' }))}</span></div>
    <p style="font:italic 500 20px/1.3 var(--serif);color:var(--taupe-d)">You showed up for yourself on ${showed} ${showed === 1 ? 'day' : 'days'} this week${showed >= 4 ? ' — beautifully consistent.' : '. Every one of them counts.'}</p>
    <div class="week7">${days.map((d, i) => `<div class="c${d === today() ? ' td' : ''}"><i class="${scores[i] >= 0.75 ? 'f' : ''}" style="height:${Math.max(6, scores[i] * 100)}%" title="${Math.round(scores[i] * 100)}%"></i><small>${esc(fmt(d, { weekday: 'narrow' }))}</small></div>`).join('')}</div>
    <div class="stats"><div><b>${slept.length ? (sum(slept) / slept.length).toFixed(1) : '—'}</b><small>avg hours sleep</small></div><div><b>${(sum(wat) / 7).toFixed(1)}</b><small>avg glasses water</small></div><div><b>${habitsDone}</b><small>habits checked</small></div><div><b>${days.filter(d => (D.mood[d] || {}).mood >= 4).length}</b><small>good-mood days</small></div></div></section>
  </div>`;
}

/* ---------- Meals ---------- */
function vMeals() {
  const t = S.mtab;
  const tabs = [['plan', 'Week plan'], ['recipes', 'Recipes'], ['grocery', 'Grocery'], ['pantry', 'Pantry'], ['log', 'Food journal']];
  let body = '';
  const days = weekDays(S.mweek), wkNav = `<div class="calbar"><button class="ib" data-a="mweek" data-n="-7" aria-label="Previous week">${ic('left')}</button><span class="lbl">${esc(fmt(days[0], { month: 'short', day: 'numeric' }))} – ${esc(fmt(days[6], { month: 'short', day: 'numeric' }))}</span><button class="ib" data-a="mweek" data-n="7" aria-label="Next week">${ic('right')}</button>${weekStart(S.mweek) !== weekStart(today()) ? '<button class="chip" data-a="mweek" data-n="0">This week</button>' : ''}</div>`;
  if (t === 'plan') {
    const counts = {}; Object.values(D.meals).forEach(dm => SLOTS.forEach(([s]) => (dm[s] || []).forEach(m => { counts[m.name] = (counts[m.name] || 0) + 1; })));
    const freq = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const favs = D.recipes.filter(r => r.fav);
    body = `${wkNav}<div class="grid g2 g3">${days.map(k => { const dm = D.meals[k] || {}; return `<section class="card mday${k === today() ? ' td' : ''}"><div class="hd"><h3>${esc(relDay(k) === 'Today' ? 'Today' : fmt(k, { weekday: 'long' }))}</h3><span class="muted small">${esc(fmt(k, { month: 'short', day: 'numeric' }))}</span></div>
      ${SLOTS.map(([s, l]) => `<div class="mslot"><span class="sl">${l}</span><div class="items">${(dm[s] || []).map(m => `<div class="mi${m.eaten ? ' eaten' : ''}"><button class="ck${m.eaten ? ' on' : ''}" data-a="mealEaten" data-k="${k}" data-s="${s}" data-id="${m.id}" aria-label="Mark ${esc(m.name)} as eaten">${ic('check')}</button><button class="nm" data-a="mealMenu" data-k="${k}" data-s="${s}" data-id="${m.id}">${esc(m.name)}</button></div>`).join('')}<button class="add-s" data-a="mealAdd" data-k="${k}" data-s="${s}" aria-label="Add ${l} for ${esc(fmt(k, { weekday: 'long' }))}">${ic('plus', 's')}Add</button></div></div>`).join('')}</section>`; }).join('')}</div>
    <h2 class="section-t">Favorites & frequent</h2><div class="card"><div class="ideas">${[...favs.map(r => [r.name, r.id]), ...freq.filter(([n]) => !favs.find(r => r.name === n)).map(([n]) => [n, ''])].map(([n, rid]) => `<button class="chip" data-a="mealAdd" data-k="${S.day}" data-s="dinner" data-name="${esc(n)}" data-rid="${rid}">${rid ? ic('star', 's') : ''}${esc(n)}</button>`).join('') || '<p class="empty">Star recipes to keep them close.</p>'}</div></div>
    <h2 class="section-t">Quick ideas</h2><div class="grid g2">${SLOTS.map(([s, l]) => `<div class="card"><h3 style="margin-bottom:10px">${l}</h3><div class="ideas">${QUICK_MEALS[s].map(n => `<button class="chip" data-a="mealAdd" data-k="${S.day}" data-s="${s}" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>`).join('')}</div>`;
  } else if (t === 'recipes') {
    const q = S.rq.toLowerCase(), list = D.recipes.filter(r => !q || r.name.toLowerCase().includes(q) || r.ingredients.join(' ').toLowerCase().includes(q)).sort((a, b) => (b.fav - a.fav) || a.name.localeCompare(b.name));
    const used = {}; Object.values(D.meals).forEach(dm => SLOTS.forEach(([s]) => (dm[s] || []).forEach(m => { if (m.rid) used[m.rid] = (used[m.rid] || 0) + 1; })));
    body = `<div class="qadd" style="margin-bottom:14px"><input type="search" id="rsearch" data-i="rq" value="${esc(S.rq)}" placeholder="Search recipes or ingredients" aria-label="Search recipes"><button class="btn" data-a="recipeNew">${ic('plus', 's')}Recipe</button></div>
    <section class="card">${list.map(r => `<div class="rcard"><button class="ib sm star${r.fav ? ' on' : ''}" data-a="recipeFav" data-id="${r.id}" aria-label="${r.fav ? 'Unfavorite' : 'Favorite'} ${esc(r.name)}">${ic('star', 's')}</button><button class="tap grow" data-a="recipeEdit" data-id="${r.id}"><span class="t" style="font:600 19px/1.2 var(--serif)">${esc(r.name)}</span><span class="m">${esc((SLOTS.find(s => s[0] === r.cat) || ['', 'Any'])[1])} · ${r.ingredients.length} ingredients${used[r.id] ? ` · planned ${used[r.id]}×` : ''}</span></button><button class="btn soft" data-a="mealAdd" data-k="${S.day}" data-s="${r.cat === 'snacks' ? 'snacks' : r.cat}" data-name="${esc(r.name)}" data-rid="${r.id}" aria-label="Add ${esc(r.name)} to plan">${ic('plus', 's')}Plan</button></div>`).join('') || '<p class="empty">No recipes match.</p>'}</section>`;
  } else if (t === 'grocery') {
    const wk = weekStart(S.mweek), g = groceryFor(wk), need = g.filter(x => !x.pantry), have = g.filter(x => x.pantry), low = D.pantry.filter(p => p.status !== 'in');
    const ck = n => !!D.grocery.checked[wk + '|' + n];
    const left = need.filter(x => !ck(x.key)).length + low.filter(p => !ck('p:' + p.id)).length + D.grocery.manual.filter(m => !m.done).length;
    body = `${wkNav}<div class="grid g2"><section class="card"><div class="hd"><h3>${ic('cart')}From your meal plan</h3><span class="muted small">${left} to buy</span></div>
      <div class="gl">${need.map(x => `<div class="row${ck(x.key) ? ' done' : ''}"><button class="ck${ck(x.key) ? ' on' : ''}" data-a="gCheck" data-n="${esc(wk + '|' + x.key)}" aria-label="Got ${esc(x.name)}">${ic('check')}</button><span class="grow"><span class="t">${esc(x.name)}${x.qtyText ? ` <span class="muted">· ${esc(x.qtyText)}</span>` : ''}</span><small>${esc([...x.from].join(', '))}</small></span></div>`).join('') || '<p class="empty">Add recipes to your week plan and their ingredients appear here automatically.</p>'}</div>
      ${have.length ? `<details style="margin-top:10px"><summary class="small muted" style="min-height:44px;display:flex;align-items:center;cursor:pointer">Already in your pantry (${have.length})</summary>${have.map(x => `<div class="row"><span class="grow muted">${esc(x.name)}${x.qtyText ? ' · ' + esc(x.qtyText) : ''}</span></div>`).join('')}</details>` : ''}</section>
      <div class="stack"><section class="card"><div class="hd"><h3>${ic('jar')}Restock from pantry</h3></div>${low.map(p => `<div class="row${ck('p:' + p.id) ? ' done' : ''}"><button class="ck${ck('p:' + p.id) ? ' on' : ''}" data-a="gCheck" data-n="${esc('p:' + p.id)}" aria-label="Got ${esc(p.name)}">${ic('check')}</button><span class="grow t">${esc(p.name)} <span class="muted small">· ${p.status === 'out' ? 'out' : 'running low'}</span></span></div>`).join('') || '<p class="empty">Pantry is stocked.</p>'}</section>
      <section class="card"><div class="hd"><h3>Extras</h3></div>${D.grocery.manual.map(m => `<div class="row${m.done ? ' done' : ''}"><button class="ck${m.done ? ' on' : ''}" data-a="gManual" data-id="${m.id}" aria-label="Got ${esc(m.name)}">${ic('check')}</button><span class="grow t">${esc(m.name)}</span><button class="ib sm" data-a="gDel" data-id="${m.id}" aria-label="Remove">${ic('x', 's')}</button></div>`).join('')}
      <form class="qadd" data-f="gAdd"><input type="text" name="t" id="g-add" placeholder="Add an item" aria-label="Add grocery item"><button class="ib" aria-label="Add">${ic('plus')}</button></form></section>
      <div class="chips"><button class="btn soft" data-a="gClear">Clear checked</button><button class="btn soft" data-a="gCopy">Copy list</button></div></div></div>`;
  } else if (t === 'pantry') {
    const sec = (loc, l) => `<section class="card"><div class="hd"><h3>${ic('jar')}${l}</h3></div>${D.pantry.filter(p => p.loc === loc).sort((a, b) => a.name.localeCompare(b.name)).map(p => `<div class="row"><span class="grow t">${esc(p.name)}</span><button class="chip${p.status === 'in' ? '' : ' on'}" data-a="pStatus" data-id="${p.id}" aria-label="${esc(p.name)} status: ${p.status}">${p.status === 'in' ? 'In stock' : p.status === 'low' ? 'Low' : 'Out'}</button><button class="ib sm" data-a="pDel" data-id="${p.id}" aria-label="Remove ${esc(p.name)}">${ic('x', 's')}</button></div>`).join('') || '<p class="empty">Nothing here yet.</p>'}
      <form class="qadd" data-f="pAdd" data-loc="${loc}"><input type="text" name="t" id="pa-${loc}" placeholder="Add a staple" aria-label="Add to ${l}"><button class="ib" aria-label="Add">${ic('plus')}</button></form></section>`;
    body = `<p class="muted small" style="margin-bottom:12px">Tap a staple to cycle In stock → Low → Out. Low and out items flow onto your grocery list; in-stock items are left off it.</p><div class="grid g2">${sec('pantry', 'Pantry')}${sec('fridge', 'Fridge & freezer')}</div>`;
  } else {
    const k = S.day, dm = D.meals[k] || {};
    body = `${dayNav(k)}<section class="card"><div class="hd"><h3>What I actually ate</h3></div>
      ${SLOTS.map(([s, l]) => `<div class="mslot"><span class="sl">${l}</span><div class="items">${(dm[s] || []).map(m => `<div class="mi${m.eaten ? '' : ' eaten'}"><button class="ck${m.eaten ? ' on' : ''}" data-a="mealEaten" data-k="${k}" data-s="${s}" data-id="${m.id}" aria-label="Ate ${esc(m.name)}">${ic('check')}</button><button class="nm" data-a="mealMenu" data-k="${k}" data-s="${s}" data-id="${m.id}">${esc(m.name)}${m.eaten ? '' : ' <span class="muted small">· planned</span>'}${m.note ? `<br><span class="muted small">${esc(m.note)}</span>` : ''}</button></div>`).join('')}<button class="add-s" data-a="mealAdd" data-k="${k}" data-s="${s}" data-eaten="1">${ic('plus', 's')}Log ${l.toLowerCase()}</button></div></div>`).join('')}</section>`;
  }
  return `<div class="top"><h1>Meals</h1><button class="btn" data-a="mealAdd" data-k="${S.day}" data-s="dinner">${ic('plus', 's')}Meal</button></div>
  <div class="seg scroll" role="tablist" style="margin-bottom:16px">${tabs.map(([id, l]) => `<button role="tab" aria-selected="${t === id}" class="${t === id ? 'on' : ''}" data-a="mtab" data-v="${id}">${l}</button>`).join('')}</div>${body}`;
}

/* ---------- Movement ---------- */
function moveRow(w) {
  return `<div class="row${w.done ? ' done' : ''}"><button class="ck${w.done ? ' on' : ''}" data-a="mvDone" data-id="${w.id}" aria-label="${w.done ? 'Mark not done' : 'Mark done'}">${ic('check')}</button><button class="tap grow" data-a="mvEdit" data-id="${w.id}"><span class="t">${esc(moveName(w.type))}${w.title ? ' — ' + esc(w.title) : ''}</span><span class="m">${w.minutes ? esc(w.minutes) + ' min' : ''}${w.done ? ' · done' : ' · planned'}${w.notes ? ' · ' + esc(w.notes) : ''}</span></button></div>`;
}
function vMove() {
  const k = S.mvSel, days = weekDays(k), st = D.settings, wk = D.workouts.filter(w => days.includes(w.date));
  const doneW = wk.filter(w => w.done), mins = sum(doneW, w => +w.minutes || 0), act = new Set([...doneW.map(w => w.date), ...days.filter(d => (D.steps[d] || 0) >= st.stepGoal)]).size;
  const dayW = D.workouts.filter(w => w.date === k), steps = D.steps[k] || 0;
  const byType = MOVES.map(([id, l]) => [l, sum(doneW.filter(w => w.type === id), w => +w.minutes || 0)]).filter(x => x[1] > 0), maxT = Math.max(1, ...byType.map(x => x[1]));
  const recent = D.workouts.filter(w => w.done).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return `<div class="top"><h1>Movement</h1><button class="btn" data-a="mvNew" data-k="${k}">${ic('plus', 's')}Log movement</button></div>
  <div class="calbar"><button class="ib" data-a="mvWeek" data-n="-7" aria-label="Previous week">${ic('left')}</button><span class="lbl">${esc(fmt(days[0], { month: 'short', day: 'numeric' }))} – ${esc(fmt(days[6], { month: 'short', day: 'numeric' }))}</span><button class="ib" data-a="mvWeek" data-n="7" aria-label="Next week">${ic('right')}</button></div>
  <div class="strip" style="margin-bottom:14px">${days.map(d => { const ws = D.workouts.filter(w => w.date === d); return `<button class="${d === k ? 'sel' : ''}" data-a="mvSel" data-k="${d}" aria-label="${esc(fmt(d, { weekday: 'long' }))}: ${ws.length} activities"><small>${esc(fmt(d, { weekday: 'short' }))}</small><b>${pd(d).getDate()}</b><span class="mk">${ws.slice(0, 3).map(w => `<span class="dot${w.done ? '' : ' p'}"></span>`).join('')}</span></button>`; }).join('')}</div>
  <div class="grid g2">
  <section class="card"><div class="hd"><h3>${ic('target')}This week</h3><button class="link" data-a="mvGoal">Adjust goal</button></div>
    <p style="font:600 30px/1 var(--serif)">${mins} <span class="muted" style="font-size:18px">of ~${st.moveMinutes} min</span></p><div class="bar" style="margin:10px 0 14px"><i style="width:${Math.min(100, mins / st.moveMinutes * 100)}%"></i></div>
    <p style="font:600 22px/1 var(--serif)">${act} <span class="muted" style="font-size:16px">of ${st.moveDays} active days</span></p><div class="bar b" style="margin:10px 0 12px"><i style="width:${Math.min(100, act / st.moveDays * 100)}%"></i></div>
    <p class="small muted">A gentle guide, not a grade. Walks, stretching, recovery work and rest days all belong here.</p></section>
  <section class="card"><div class="hd"><h3>${esc(relDay(k))}</h3><button class="link" data-a="mvNew" data-k="${k}">${ic('plus', 's')}Add</button></div>
    ${dayW.map(moveRow).join('') || '<p class="empty">Nothing planned. Rest is productive too.</p>'}
    <div class="row" style="margin-top:6px"><span class="grow"><span class="t">${ic('move', 's')} Steps</span><span class="m">goal ${st.stepGoal.toLocaleString()}</span></span><div class="stepper"><button class="ib sm" data-a="steps" data-n="-500" aria-label="Fewer steps">−</button><input type="number" inputmode="numeric" id="steps-${k}" data-c="steps" data-k="${k}" value="${steps || ''}" placeholder="0" style="width:96px;text-align:center" aria-label="Steps"><button class="ib sm" data-a="steps" data-n="500" aria-label="More steps">${ic('plus', 's')}</button></div></div></section>
  <section class="card"><div class="hd"><h3>By type</h3></div><div class="tbars">${byType.map(([l, m]) => `<div class="r"><span>${esc(l)}</span><div class="bar"><i style="width:${m / maxT * 100}%"></i></div><span>${m} min</span></div>`).join('') || '<p class="empty">Logged movement shows up here.</p>'}</div></section>
  <section class="card"><div class="hd"><h3>Ideas for today</h3></div><div class="ideas">${MOVE_IDEAS.map(([t, n, m]) => `<button class="chip" data-a="mvIdea" data-t="${t}" data-m="${m}" data-title="${esc(n)}">${esc(n)} · ${m} min</button>`).join('')}</div></section>
  <section class="card span2"><div class="hd"><h3>Recent log</h3></div>${recent.map(w => `<button class="ev" data-a="mvEdit" data-id="${w.id}"><span class="when">${esc(relDay(w.date))}</span><span class="grow"><span class="t">${esc(moveName(w.type))} · ${esc(w.minutes)} min</span>${w.notes ? `<span class="m muted small" style="display:block">${esc(w.notes)}</span>` : ''}</span></button>`).join('') || '<p class="empty">Your completed sessions will collect here.</p>'}</section>
  </div>`;
}

/* ---------- Tasks ---------- */
function vTasks() {
  const t = today(), ws = weekStart(t), wdays = weekDays(t), tab = S.ttab, cf = S.tcat;
  const inCat = x => cf === 'all' || x.cat === cf;
  let list = [], groups = null;
  const od = D.tasks.filter(isOverdue);
  if (tab === 'today') list = todayTasks(t);
  else if (tab === 'week') { groups = wdays.filter(d => d >= t).map(d => [relDay(d), D.tasks.filter(x => onDay(x, d) && (!x.done || d === t))]); groups.unshift(['Sometime this week', D.tasks.filter(x => x.week === ws && !x.done)]); }
  else if (tab === 'upcoming') list = D.tasks.filter(x => !x.done && !x.week && ((x.date || x.due) > wdays[6])).sort((a, b) => (a.date || a.due).localeCompare(b.date || b.due));
  else if (tab === 'someday') list = D.tasks.filter(x => !x.done && !x.date && !x.due && !x.week);
  else list = D.tasks.filter(x => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 60);
  const counts = { today: todayTasks(t).filter(x => !x.done).length, week: D.tasks.filter(x => !x.done && ((x.week === ws) || wdays.some(d => d >= t && onDay(x, d)))).length };
  const doneWeek = D.tasks.filter(x => x.done && x.doneAt && dk(new Date(x.doneAt)) >= ws).length;
  return `<div class="top"><div><h1>To-do</h1><p>${doneWeek} done this week</p></div></div>
  <form class="card" data-f="capture" style="margin-bottom:14px"><div class="qadd" style="margin:0"><input type="text" name="t" id="cap-t" placeholder="Capture a task…" aria-label="New task" enterkeyhint="done"><button class="btn" aria-label="Add task">${ic('plus', 's')}Add</button></div>
    <div class="fr" style="margin-top:10px"><select name="when" id="cap-when" aria-label="When">${sel([['today', 'Today'], ['tomorrow', 'Tomorrow'], ['week', 'This week'], ['someday', 'Someday']], tab === 'someday' ? 'someday' : tab === 'week' ? 'week' : 'today')}</select><select name="cat" id="cap-cat" aria-label="Category">${sel(D.taskCats.map(c => [c, c]), cf !== 'all' ? cf : D.taskCats[1] || D.taskCats[0])}</select></div></form>
  <div class="seg scroll" role="tablist" style="margin-bottom:10px">${[['today', `Today${counts.today ? ' · ' + counts.today : ''}`], ['week', 'This week'], ['upcoming', 'Upcoming'], ['someday', 'Someday'], ['done', 'Done']].map(([id, l]) => `<button role="tab" aria-selected="${tab === id}" class="${tab === id ? 'on' : ''}" data-a="ttab" data-v="${id}">${l}</button>`).join('')}</div>
  <div class="chips scroll" style="margin-bottom:14px">${[['all', 'All'], ...D.taskCats.map(c => [c, c])].map(([v, l]) => `<button class="chip${cf === v ? ' on' : ''}" data-a="tcat" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>
  ${tab === 'today' && od.length ? `<div class="notice"><span>${od.length} unfinished from earlier days. No guilt — choose where they go.</span><span class="chips"><button class="btn soft" data-a="rollover" data-v="today">Move to today</button><button class="btn soft" data-a="rollover" data-v="someday">Someday</button></span></div>` : ''}
  <section class="card">${groups ? groups.map(([l, xs]) => { xs = xs.filter(inCat).sort(taskSort); return xs.length ? `<h3 style="margin:10px 0 4px">${esc(l)}</h3>${xs.map(x => taskRow(x, { showDate: l === 'Sometime this week' })).join('')}` : ''; }).join('') || '<p class="empty">A light week. Lovely.</p>'
    : list.filter(inCat).map(x => taskRow(x, { move: tab !== 'done' })).join('') || `<p class="empty">${tab === 'done' ? 'Completed tasks will gather here.' : 'Nothing here. Enjoy the breathing room.'}</p>`}</section>
  <p class="small muted" style="margin-top:12px">Tap a task to edit its date, due date, priority, category or repeat. The arrow moves it to tomorrow.</p>`;
}

/* ---------- Priorities & Planning ---------- */
function vPlan() {
  const k = S.day, ws = weekStart(k), mk = monthKey(k), days = weekDays(k), rv = D.reviews[ws] || {};
  const pr = days.flatMap(d => (D.priorities[d] || []).filter(p => p.text)), prDone = pr.filter(p => p.done).length;
  const tDone = D.tasks.filter(x => x.done && x.doneAt && days.includes(dk(new Date(x.doneAt)))).length;
  const mvMin = sum(D.workouts.filter(w => w.done && days.includes(w.date)), w => +w.minutes || 0);
  const wAvg = sum(days.map(wellScore)) / 7;
  const mLbl = pd(k).toLocaleDateString(undefined, { month: 'long' });
  return `<div class="top"><div><h1>Priorities</h1><p>What actually matters — and room for everything else to wait.</p></div></div>
  ${dayNav(k)}
  <div class="grid g2">
  ${top3(k, false)}
  <section class="card"><div class="hd"><h3>${ic('target')}Weekly intentions</h3><span class="muted small">${esc(fmt(ws, { month: 'short', day: 'numeric' }))} week</span></div>${listEditor('weekly:' + ws, getList('weekly:' + ws), 'Add an intention')}</section>
  <section class="card"><div class="hd"><h3>${ic('calendar')}${esc(mLbl)} goals</h3></div>${listEditor('monthly:' + mk, getList('monthly:' + mk), 'Add a monthly goal')}</section>
  <section class="card"><div class="hd"><h3>${ic('heart')}Personal goals</h3></div>${listEditor('personal', getList('personal'), 'Add a personal goal')}</section>
  <section class="card"><div class="hd"><h3>${ic('home')}Family & household</h3></div>${listEditor('family', getList('family'), 'Add a family goal')}</section>
  <section class="card"><div class="hd"><h3>${ic('list')}Work & professional</h3></div>${listEditor('work', getList('work'), 'Add a work goal')}</section>
  <section class="card span2"><div class="hd"><h3>${ic('book')}Weekly review</h3><span class="muted small">${esc(fmt(days[0], { month: 'short', day: 'numeric' }))} – ${esc(fmt(days[6], { month: 'short', day: 'numeric' }))}</span></div>
    <div class="stats" style="margin-top:0;margin-bottom:14px"><div><b>${prDone}/${pr.length}</b><small>priorities done</small></div><div><b>${tDone}</b><small>tasks completed</small></div><div><b>${Math.round(wAvg * 100)}%</b><small>wellness average</small></div><div><b>${mvMin}</b><small>minutes moved</small></div><div><b>${getList('weekly:' + ws).filter(x => x.done).length}/${getList('weekly:' + ws).length}</b><small>intentions met</small></div></div>
    <div class="grid g3">${[['wins', 'What went well?'], ['heavy', 'What felt heavy — and what can I release?'], ['next', 'What matters most next week?']].map(([f, l]) => `<label class="f">${l}<textarea id="rv-${ws}-${f}" data-i="review" data-w="${ws}" data-f="${f}">${esc(rv[f] || '')}</textarea></label>`).join('')}</div></section>
  <section class="card span2"><div class="hd"><h3>${ic('pen')}Notes & reflections</h3></div>
    <form data-f="noteAdd"><textarea name="t" id="note-new" placeholder="A thought, an idea, something to remember…" aria-label="New note" style="min-height:80px"></textarea><div style="text-align:right;margin-top:8px"><button class="btn">Save note</button></div></form>
    ${D.notes.slice().sort((a, b) => b.date.localeCompare(a.date)).map(n => `<div class="row"><span class="grow"><span class="m">${esc(relDay(n.date))}</span><span class="t">${esc(n.text)}</span></span><button class="ib sm" data-a="noteDel" data-id="${n.id}" aria-label="Delete note">${ic('trash', 's')}</button></div>`).join('')}</section>
  </div>`;
}

/* ---------- More, settings, glance, install ---------- */
function vMore() {
  const it = [['body/', 'heart', 'Body journal', 'Postpartum body scan, tension map & weekly insights'], ['movement', 'move', 'Movement', 'Walks, Pilates, yoga, strength & recovery'], ['tasks', 'list', 'To-do', 'Daily, weekly, upcoming & recurring tasks'], ['plan', 'star', 'Priorities & planning', 'Top three, intentions, goals & weekly review'], ['glance', 'grid', 'Today at a glance', 'A widget-style summary for quick checks'], ['install', 'phone', 'Add to iPhone home screen', 'Install the app and set up quick access'], ['settings', 'gear', 'Settings & privacy', 'Categories, goals, passcode lock & backups']];
  return `<div class="top"><h1>More</h1></div><div class="menu">${it.map(([r, i, t, d]) => `<a href="${r.endsWith('/') ? r : '#' + r}">${ic(i)}<span><b>${t}</b><small>${d}</small></span><span class="go">${ic('right')}</span></a>`).join('')}</div>`;
}
function vGlance() {
  const k = today(), p = prios(k).filter(x => x.text), up = upcoming(3), wi = wellItems(k), wd = wi.filter(i => i.done).length, open = todayTasks(k).filter(t => !t.done).length, dinner = ((D.meals[k] || {}).dinner || [])[0];
  return `<div class="glance-w"><div class="card"><div class="gd"><div><span>${esc(fmt(k, { weekday: 'long' }))}</span><b>${pd(k).getDate()}</b><span>${esc(fmt(k, { month: 'long', year: 'numeric' }))}</span></div><div style="text-align:center">${ring(wd / (wi.length || 1), 72, 'wellness')}<div class="small muted">${wd}/${wi.length} wellness</div></div></div>
    <h3 style="margin:18px 0 6px">Top three</h3>${p.map((x, i) => `<div class="row${x.done ? ' done' : ''}"><button class="ck${x.done ? ' on' : ''}" data-a="prioDone" data-k="${k}" data-i="${prios(k).indexOf(x)}" aria-label="Complete ${esc(x.text)}">${ic('check')}</button><span class="t grow">${esc(x.text)}</span></div>`).join('') || '<p class="empty">Set your top three in the app.</p>'}
    <h3 style="margin:18px 0 6px">Next up</h3>${up.map(({ e, k: d }) => evRow(e, d, d !== k)).join('') || '<p class="empty">Calendar is clear.</p>'}
    <p class="small muted" style="margin-top:12px">${open} tasks open${dinner ? ' · Dinner: ' + esc(dinner.name) : ''}</p></div>
    <a class="btn block" href="#home" style="margin-top:14px;text-decoration:none">Open the command center</a></div>`;
}
function vInstall() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<div class="top"><h1>On your iPhone</h1></div><div class="stack">
  ${standalone ? '<div class="notice"><span>You are using the installed app. Lovely.</span></div>' : ''}
  <section class="card"><h3 style="margin-bottom:8px">${ic('phone')}Install the app</h3><ol class="steps-l"><li>Open The Daily Edit's web address in <b>Safari</b>.</li><li>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li><li>Keep “Open as Web App” on, and tap <b>Add</b>.</li></ol><p class="small muted">It opens full-screen with its own icon, works offline, and keeps your data on the phone.</p></section>
  <section class="card"><h3 style="margin-bottom:8px">${ic('grid')}Quick glance shortcut</h3><p class="small" style="margin-bottom:8px">For a widget-style view of today (date, top three, next events, wellness):</p><ol class="steps-l"><li>Open the <b>Shortcuts</b> app and create a new shortcut.</li><li>Add the <b>Open URLs</b> action with this app's address followed by <b>#glance</b>.</li><li>Tap the share icon → <b>Add to Home Screen</b>, name it “Today”.</li><li>Optional: add the Shortcuts widget to your home screen to launch it in one tap.</li></ol><a class="btn soft" href="#glance">Preview the glance view</a></section>
  <section class="card"><h3 style="margin-bottom:8px">About widgets</h3><p class="small">A web app can't draw a true live iOS home screen widget — that requires a native app built in Xcode. The installed icon plus a Shortcuts-launched glance view is the closest equivalent, and it opens instantly.</p></section></div>`;
}
function vSettings() {
  const st = D.settings;
  return `<div class="top"><h1>Settings</h1></div><div class="grid g2">
  <section class="card"><h3 style="margin-bottom:12px">You</h3>${fld('Your name (for the greeting)', `<input type="text" id="set-name" data-c="setting" data-f="name" value="${esc(st.name)}" autocomplete="given-name">`)}
    <div class="fr">${fld('Water goal (glasses)', `<input type="number" id="set-water" data-c="setting" data-f="waterGoal" data-num="1" min="1" max="20" value="${st.waterGoal}">`)}${fld('Sleep goal (hours)', `<input type="number" id="set-sleep" data-c="setting" data-f="sleepGoal" data-num="1" min="4" max="12" step="0.5" value="${st.sleepGoal}">`)}${fld('Weekly movement (min)', `<input type="number" id="set-mvm" data-c="setting" data-f="moveMinutes" data-num="1" min="10" step="10" value="${st.moveMinutes}">`)}${fld('Active days / week', `<input type="number" id="set-mvd" data-c="setting" data-f="moveDays" data-num="1" min="1" max="7" value="${st.moveDays}">`)}${fld('Daily step goal', `<input type="number" id="set-steps" data-c="setting" data-f="stepGoal" data-num="1" min="500" step="500" value="${st.stepGoal}">`)}</div></section>
  <section class="card"><h3 style="margin-bottom:12px">Calendar categories</h3>${D.eventCats.map(c => `<div style="margin-bottom:14px"><div class="hedit"><input type="text" id="ec-${c.id}" data-c="ecName" data-id="${c.id}" value="${esc(c.name)}" aria-label="Category name">${D.eventCats.length > 1 ? `<button class="ib sm" data-a="ecDel" data-id="${c.id}" aria-label="Delete category">${ic('trash', 's')}</button>` : ''}</div><div class="swatches" role="radiogroup" aria-label="Color for ${esc(c.name)}">${PALETTE.map(p => `<label><input type="radio" name="sw-${c.id}" data-c="ecColor" data-id="${c.id}" value="${p}"${p === c.color ? ' checked' : ''} aria-label="${p}"><span style="background:${p}"></span></label>`).join('')}</div></div>`).join('')}
    <form class="qadd" data-f="ecAdd"><input type="text" name="t" id="ec-new" placeholder="New category"><button class="ib" aria-label="Add category">${ic('plus')}</button></form></section>
  <section class="card"><h3 style="margin-bottom:12px">Task categories</h3>${D.taskCats.map((c, i) => `<div class="hedit"><input type="text" id="tc-${i}" data-c="tcName" data-i="${i}" value="${esc(c)}" aria-label="Task category">${D.taskCats.length > 1 ? `<button class="ib sm" data-a="tcDel" data-i="${i}" aria-label="Delete category">${ic('trash', 's')}</button>` : ''}</div>`).join('')}
    <form class="qadd" data-f="tcAdd"><input type="text" name="t" id="tc-new" placeholder="New category"><button class="ib" aria-label="Add">${ic('plus')}</button></form></section>
  <section class="card"><h3 style="margin-bottom:12px">Affirmations</h3>${fld('One per line — a new one appears each day', `<textarea id="set-aff" data-c="affs" style="min-height:180px">${esc(D.affirmations.join('\n'))}</textarea>`)}</section>
  <section class="card"><h3 style="margin-bottom:8px">${ic('lock')}Privacy</h3><p class="small muted" style="margin-bottom:12px">Everything you enter stays on this device. Nothing is sent to a server, and there are no accounts, trackers or analytics.${storageOK ? '' : ' <b>Storage is unavailable in this browser, so changes will not be kept.</b>'}</p>
    <p class="small" style="margin-bottom:10px">${st.pin ? 'A passcode lock is on. The app locks when opened and after 5 minutes away.' : 'Add a passcode to keep the app private if someone else picks up your phone.'}</p>
    <div class="chips"><button class="btn soft" data-a="pinSet">${st.pin ? 'Change passcode' : 'Set a passcode'}</button>${st.pin ? '<button class="btn ghost" data-a="pinOff">Turn off</button><button class="btn ghost" data-a="lockNow">Lock now</button>' : ''}</div></section>
  <section class="card"><h3 style="margin-bottom:8px">Your data</h3><p class="small muted" style="margin-bottom:12px">Back up regularly — especially before switching phones or clearing Safari data.</p>
    <div class="chips"><button class="btn soft" data-a="backup">${ic('download', 's')}Export backup</button><label class="btn soft" for="restoreIn">${ic('upload', 's')}Restore backup</label><input class="sr" type="file" id="restoreIn" accept="application/json,.json" data-c="restore">${D.sample ? '<button class="btn ghost" data-a="startFresh">Clear sample data</button>' : ''}<button class="btn warn" data-a="eraseAll">Erase everything</button></div></section>
  </div>`;
}
function vLock() {
  return `<div class="lock"><span style="color:var(--sage-d)">${ic('lock')}</span><h1>The Daily Edit</h1><p class="muted">Enter your passcode</p><form data-f="unlock" style="width:100%"><input type="password" name="pin" id="unlock-pin" inputmode="numeric" autocomplete="current-password" aria-label="Passcode" autofocus><button class="btn block" style="margin-top:12px">Unlock</button></form></div>`;
}

/* =========================================================
   Router & render
   ========================================================= */
const VIEWS = { home: vHome, calendar: vCal, wellness: vWell, meals: vMeals, movement: vMove, tasks: vTasks, plan: vPlan, more: vMore, settings: vSettings, glance: vGlance, install: vInstall };
const MORE_R = ['more', 'movement', 'tasks', 'plan', 'settings', 'install', 'glance'];
function render() {
  const v = $('#view');
  document.body.classList.toggle('locked', S.locked);
  // The body journal is a separate page; it opens only once this app has been unlocked in the same tab.
  try { S.locked ? sessionStorage.removeItem('bodyOk') : sessionStorage.setItem('bodyOk', '1'); } catch (e) {}
  document.body.classList.toggle('glance', S.route === 'glance');
  if (S.locked) { v.innerHTML = vLock(); setTimeout(() => $('#unlock-pin')?.focus(), 50); return; }
  const ae = document.activeElement, aeId = ae && ae.id, ss = ae && ae.selectionStart;
  v.innerHTML = (VIEWS[S.route] || vHome)();
  document.querySelectorAll('#nav a').forEach(a => {
    const r = a.dataset.r, on = r === S.route || (r === 'more' && MORE_R.includes(S.route) && !(innerWidth >= 900 && ['movement', 'tasks', 'plan'].includes(S.route)));
    a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
  if (aeId && aeId !== 'view') { const el = document.getElementById(aeId); if (el && el !== document.activeElement) { el.focus({ preventScroll: true }); try { if (ss != null) el.setSelectionRange(ss, ss); } catch (e) {} } }
}
function route() {
  const r = (location.hash || '#home').slice(1);
  const prev = S.route; S.route = VIEWS[r] ? r : 'home';
  render(); if (prev !== S.route) { scrollTo(0, 0); }
}
const go = r => { if (location.hash === '#' + r) route(); else location.hash = r; };

/* =========================================================
   Forms (sheets)
   ========================================================= */
function eventSheet(e, k) {
  const isNew = !e; e = e || { title: '', date: k || today(), start: '09:00', end: '10:00', allDay: false, cat: D.eventCats[0].id, repeat: 'none', notes: '' };
  openSheet({
    title: isNew ? 'New event' : 'Edit event',
    body: `${fld('Title', inp('title', e.title, 'required autofocus placeholder="What’s happening?"'))}
      <div class="fr">${fld('Date', `<input type="date" name="date" id="f-date" value="${e.date}" required>`)}${fld('Category', `<select name="cat" id="f-cat">${sel(D.eventCats.map(c => [c.id, c.name]), e.cat)}</select>`)}</div>
      <label class="sw">All day<input type="checkbox" name="allDay" id="f-allDay"${e.allDay ? ' checked' : ''}></label>
      <div class="fr" id="f-times"${e.allDay ? ' hidden' : ''}>${fld('Starts', `<input type="time" name="start" id="f-start" value="${e.start || '09:00'}">`)}${fld('Ends', `<input type="time" name="end" id="f-end" value="${e.end || ''}">`)}</div>
      ${fld('Repeats', `<select name="repeat" id="f-repeat">${sel(REPEAT, e.repeat)}</select>`)}
      ${fld('Notes', `<textarea name="notes" id="f-notes" style="min-height:70px">${esc(e.notes)}</textarea>`)}`,
    after: f => { f.allDay.onchange = () => { f.querySelector('#f-times').hidden = f.allDay.checked; }; },
    onSave: d => {
      if (!d.title.trim()) { toast('Give it a title'); return false; }
      const v = { title: d.title.trim(), date: d.date || k, allDay: d.allDay, start: d.allDay ? '' : d.start, end: d.allDay ? '' : d.end, cat: d.cat, repeat: d.repeat, notes: d.notes };
      if (isNew) D.events.push({ id: uid(), ex: [], ...v }); else Object.assign(e, v);
      S.calSel = v.date; toast(isNew ? 'Event added' : 'Event saved');
    },
    onDelete: isNew ? null : () => {
      const snap = snapshot();
      if (e.repeat !== 'none' && k && k !== e.date) { e.ex = [...(e.ex || []), k]; undoable('Removed this day', snap); }
      else { D.events = D.events.filter(x => x !== e); undoable('Event deleted', snap); }
      closeSheet(); commit();
    },
    deleteLabel: e.repeat !== 'none' && k && k !== e.date ? 'Delete this day' : 'Delete',
    extra: !isNew && e.repeat !== 'none' && k !== e.date ? `<button type="button" class="btn warn" data-a="evDelSeries" data-id="${e.id}">Delete series</button>` : '',
  });
}
function taskSheet(t, preset = {}) {
  const isNew = !t; t = t || { title: '', cat: D.taskCats[0], prio: 'med', date: today(), due: null, week: null, recur: 'none', notes: '', ...preset };
  openSheet({
    title: isNew ? 'New task' : 'Edit task',
    body: `${fld('Task', inp('title', t.title, 'required autofocus placeholder="What needs doing?"'))}
      <div class="fr">${fld('Category', `<select name="cat" id="f-cat">${sel(D.taskCats.map(c => [c, c]), t.cat)}</select>`)}${fld('Priority', `<select name="prio" id="f-prio">${sel(PRIOS, t.prio)}</select>`)}</div>
      <div class="fr">${fld('Do on', `<input type="date" name="date" id="f-date" value="${t.date || ''}">`)}${fld('Due by', `<input type="date" name="due" id="f-due" value="${t.due || ''}">`)}</div>
      <label class="sw">Sometime this week (no set day)<input type="checkbox" name="week" id="f-week"${t.week ? ' checked' : ''}></label>
      ${fld('Repeats', `<select name="recur" id="f-recur">${sel(T_RECUR, t.recur)}</select>`)}
      ${fld('Notes', `<textarea name="notes" id="f-notes" style="min-height:70px">${esc(t.notes)}</textarea>`)}`,
    onSave: d => {
      if (!d.title.trim()) { toast('Add a few words first'); return false; }
      const v = { title: d.title.trim(), cat: d.cat, prio: d.prio, date: d.week ? null : (d.date || null), due: d.due || null, week: d.week ? weekStart(d.date || today()) : null, recur: d.recur, notes: d.notes };
      if (isNew) D.tasks.push({ id: uid(), done: false, doneAt: null, created: Date.now(), ...v }); else Object.assign(t, v);
      toast(isNew ? 'Task added' : 'Task saved');
    },
    onDelete: isNew ? null : () => { const snap = snapshot(); D.tasks = D.tasks.filter(x => x !== t); closeSheet(); commit(); undoable('Task deleted', snap); },
  });
}
function mealSheet(k, s, preset = {}) {
  openSheet({
    title: preset.eaten ? 'Log a meal' : 'Add a meal',
    body: `${fld('Meal', `<input type="text" name="name" id="f-name" list="recipeList" value="${esc(preset.name || '')}" placeholder="Choose a recipe or type anything" required autofocus><datalist id="recipeList">${D.recipes.map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>`)}
      <div class="fr">${fld('Day', `<select name="date" id="f-date">${sel(Array.from({ length: 21 }, (_, i) => addDays(weekStart(k), i - 7)).map(d => [d, relDay(d)]), k)}</select>`)}${fld('Meal', `<select name="slot" id="f-slot">${sel(SLOTS, s)}</select>`)}</div>
      <label class="sw">Already eaten<input type="checkbox" name="eaten" id="f-eaten"${preset.eaten ? ' checked' : ''}></label>
      <label class="sw">Save as a new recipe<input type="checkbox" name="saveRecipe" id="f-save"></label>
      <p class="small muted" style="margin-bottom:8px">Ideas</p><div class="ideas" style="margin-bottom:8px">${QUICK_MEALS[s].map(n => `<button type="button" class="chip" data-a="fillName" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`,
    saveLabel: preset.eaten ? 'Log it' : 'Add to plan',
    onSave: d => {
      const name = d.name.trim(); if (!name) { toast('Name the meal'); return false; }
      let r = preset.rid ? recipe(preset.rid) : D.recipes.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (!r && d.saveRecipe) { r = { id: uid(), name, cat: d.slot, ingredients: [], steps: '', fav: false }; D.recipes.push(r); }
      dayMeals(d.date)[d.slot].push({ id: uid(), name, rid: r ? r.id : null, eaten: d.eaten });
      toast(`${name} → ${relDay(d.date)}`);
    },
  });
}
function mealMenu(k, s, id) {
  const arr = dayMeals(k)[s], m = arr.find(x => x.id === id); if (!m) return;
  const r = m.rid && recipe(m.rid);
  openSheet({
    title: m.name,
    body: `${fld('Meal', inp('name', m.name))}
      <p class="small muted" style="margin:4px 0 8px">Move to</p>
      <div class="fr">${fld('Day', `<select name="date" id="f-date">${sel(Array.from({ length: 28 }, (_, i) => addDays(weekStart(k), i - 7)).map(d => [d, relDay(d)]), k)}</select>`)}${fld('Meal', `<select name="slot" id="f-slot">${sel(SLOTS, s)}</select>`)}</div>
      <label class="sw">Eaten<input type="checkbox" name="eaten" id="f-eaten"${m.eaten ? ' checked' : ''}></label>
      ${fld('Note (how it went, swaps, portions)', inp('note', m.note || ''))}
      ${r ? `<div class="card" style="box-shadow:none;margin-bottom:8px"><b>Ingredients</b><p class="small muted">${esc(r.ingredients.join(' · ') || 'None yet')}</p><button type="button" class="link" data-a="recipeEdit" data-id="${r.id}">Open recipe</button></div>` : ''}`,
    onSave: d => {
      Object.assign(m, { name: d.name.trim() || m.name, eaten: d.eaten, note: d.note });
      if (d.date !== k || d.slot !== s) { dayMeals(k)[s] = arr.filter(x => x !== m); dayMeals(d.date)[d.slot].push(m); toast(`Moved to ${relDay(d.date)}`); }
    },
    onDelete: () => { const snap = snapshot(); dayMeals(k)[s] = arr.filter(x => x !== m); closeSheet(); commit(); undoable('Meal removed', snap); },
    deleteLabel: 'Remove',
  });
}
function recipeSheet(r) {
  const isNew = !r; r = r || { name: '', cat: 'dinner', ingredients: [], steps: '', fav: false };
  openSheet({
    title: isNew ? 'New recipe' : 'Recipe',
    body: `${fld('Name', inp('name', r.name, 'required autofocus'))}
      ${fld('Usually for', `<select name="cat" id="f-cat">${sel(SLOTS, r.cat)}</select>`)}
      ${fld('Ingredients — one per line, e.g. “2 cups spinach”', `<textarea name="ing" id="f-ing" style="min-height:140px">${esc(r.ingredients.join('\n'))}</textarea>`)}
      ${fld('Method', `<textarea name="steps" id="f-steps">${esc(r.steps)}</textarea>`)}
      <label class="sw">Favorite<input type="checkbox" name="fav" id="f-fav"${r.fav ? ' checked' : ''}></label>`,
    onSave: d => {
      if (!d.name.trim()) { toast('Name your recipe'); return false; }
      const v = { name: d.name.trim(), cat: d.cat, ingredients: d.ing.split('\n').map(x => x.trim()).filter(Boolean), steps: d.steps, fav: d.fav };
      if (isNew) D.recipes.push({ id: uid(), ...v }); else { Object.values(D.meals).forEach(dm => SLOTS.forEach(([s]) => (dm[s] || []).forEach(m => { if (m.rid === r.id) m.name = v.name; }))); Object.assign(r, v); }
      toast('Recipe saved');
    },
    onDelete: isNew ? null : () => { const snap = snapshot(); D.recipes = D.recipes.filter(x => x !== r); Object.values(D.meals).forEach(dm => SLOTS.forEach(([s]) => (dm[s] || []).forEach(m => { if (m.rid === r.id) m.rid = null; }))); closeSheet(); commit(); undoable('Recipe deleted', snap); },
  });
}
function moveSheet(w, k, preset = {}) {
  const isNew = !w; w = w || { date: k || today(), type: 'walk', minutes: 30, done: k ? k <= today() : true, notes: '', title: '', ...preset };
  openSheet({
    title: isNew ? 'Movement' : 'Edit movement',
    body: `<div class="fr">${fld('Type', `<select name="type" id="f-type">${sel(MOVES, w.type)}</select>`)}${fld('Minutes', `<input type="number" inputmode="numeric" name="minutes" id="f-min" min="0" step="5" value="${esc(w.minutes)}">`)}</div>
      ${fld('Session name (optional)', inp('title', w.title || '', 'placeholder="e.g. Reformer class"'))}
      ${fld('Date', `<input type="date" name="date" id="f-date" value="${w.date}">`)}
      <label class="sw">Completed<input type="checkbox" name="done" id="f-done"${w.done ? ' checked' : ''}></label>
      ${fld('Notes', `<textarea name="notes" id="f-notes" style="min-height:70px" placeholder="How did it feel?">${esc(w.notes)}</textarea>`)}`,
    onSave: d => {
      const v = { type: d.type, minutes: +d.minutes || 0, title: d.title.trim(), date: d.date || today(), done: d.done, notes: d.notes };
      if (isNew) D.workouts.push({ id: uid(), ...v }); else Object.assign(w, v);
      S.mvSel = v.date; toast(v.done ? 'Nicely done — logged' : 'Planned');
    },
    onDelete: isNew ? null : () => { const snap = snapshot(); D.workouts = D.workouts.filter(x => x !== w); closeSheet(); commit(); undoable('Removed', snap); },
  });
}
function habitSheet() {
  openSheet({
    title: 'New habit',
    body: `${fld('Habit', inp('name', '', 'required autofocus placeholder="e.g. Ten minutes outside"'))}${fld('Group', `<select name="group" id="f-group">${sel(GROUPS, 'daily')}</select>`)}<label class="sw">Show on Home<input type="checkbox" name="dash" id="f-dash" checked></label>`,
    onSave: d => { if (!d.name.trim()) return false; D.habits.push({ id: uid(), name: d.name.trim(), group: d.group, dash: d.group !== 'supplements' && d.dash }); toast('Habit added'); },
  });
}
function sleepSheet(k) {
  const sl = D.sleep[k] || {};
  openSheet({
    title: 'Sleep', saveLabel: 'Save',
    body: `<div class="fr">${fld('Hours slept', `<input type="number" name="h" id="f-h" step="0.5" min="0" max="16" inputmode="decimal" value="${sl.h ?? 7.5}" autofocus>`)}${fld('How rested?', `<select name="q" id="f-q">${sel([[1, 'Poor'], [2, 'Light'], [3, 'Fair'], [4, 'Good'], [5, 'Deep']], sl.q || 3)}</select>`)}</div>`,
    onSave: d => { D.sleep[k] = { h: +d.h || 0, q: +d.q }; },
  });
}
function quickAdd() {
  openSheet({
    title: 'Quick add',
    body: `<div class="qa">${[['task', 'list', 'Task'], ['event', 'calendar', 'Event'], ['meal', 'bowl', 'Meal'], ['habit', 'leaf', 'Wellness habit'], ['move', 'move', 'Movement'], ['note', 'pen', 'Note']].map(([k, i, l]) => `<button type="button" data-a="qa" data-v="${k}">${ic(i)}${l}</button>`).join('')}</div>`,
  });
}
async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ':' + pin);
  if (crypto?.subtle) { const h = await crypto.subtle.digest('SHA-256', data); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
  let h = 5381; for (const b of data) h = ((h << 5) + h + b) | 0; return 'x' + h;
}
function pinSheet() {
  openSheet({
    title: 'Passcode',
    body: `<p class="small muted" style="margin-bottom:12px">4–8 digits. This hides your planner from anyone who picks up your device; it is not encryption. If you forget it, you will need a backup to recover.</p>${fld('New passcode', '<input type="password" name="a" id="f-pa" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password" autofocus>')}${fld('Confirm', '<input type="password" name="b" id="f-pb" inputmode="numeric" pattern="[0-9]*" autocomplete="new-password">')}`,
    onSave: (d, f) => {
      if (!/^\d{4,8}$/.test(d.a)) { toast('Use 4–8 digits'); return false; }
      if (d.a !== d.b) { toast('Those don’t match'); return false; }
      const salt = uid(); hashPin(d.a, salt).then(h => { D.settings.pin = h; D.settings.salt = salt; save(); render(); toast('Passcode on'); });
    },
  });
}

/* ---------- ICS import/export ---------- */
function parseICS(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/), out = []; let cur = null;
  const val = l => l.slice(l.indexOf(':') + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';');
  const dt = l => {
    const v = val(l).trim(), m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
    if (!m[4]) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: '' };
    let d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
    return { date: dk(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
  };
  for (const l of lines) {
    if (l.startsWith('BEGIN:VEVENT')) cur = { id: uid(), title: 'Untitled', cat: D.eventCats[0].id, repeat: 'none', notes: '', ex: [] };
    else if (l.startsWith('END:VEVENT') && cur) { if (cur.date) out.push(cur); cur = null; }
    else if (cur) {
      if (l.startsWith('SUMMARY')) cur.title = val(l).trim() || 'Untitled';
      else if (l.startsWith('DESCRIPTION')) cur.notes = val(l).slice(0, 2000);
      else if (l.startsWith('DTSTART')) { const d = dt(l); if (d) { cur.date = d.date; cur.start = d.time; cur.allDay = !d.time; } }
      else if (l.startsWith('DTEND')) { const d = dt(l); if (d) cur.end = d.time; }
      else if (l.startsWith('RRULE')) { const f = (val(l).match(/FREQ=(\w+)/) || [])[1]; cur.repeat = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[f] || 'none'; }
    }
  }
  return out;
}
function toICS() {
  const e2 = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const d = (k, t) => k.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
  const rr = { daily: 'DAILY', weekdays: 'WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Daily Edit//EN', ...D.events.flatMap(e => ['BEGIN:VEVENT', `UID:${e.id}@dailyedit`, `DTSTAMP:${stamp}`, e.allDay ? `DTSTART;VALUE=DATE:${d(e.date)}` : `DTSTART:${d(e.date, e.start)}`, ...(e.allDay ? [`DTEND;VALUE=DATE:${d(addDays(e.date, 1))}`] : e.end ? [`DTEND:${d(e.date, e.end)}`] : []), `SUMMARY:${e2(e.title)}`, ...(e.notes ? [`DESCRIPTION:${e2(e.notes)}`] : []), ...(rr[e.repeat] ? [`RRULE:FREQ=${rr[e.repeat]}`] : []), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
}
async function shareFile(name, type, text) {
  const file = new File([text], name, { type });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('File saved'); }
  catch (e) { try { await navigator.clipboard.writeText(text); toast('Copied to clipboard instead'); } catch (e2) { toast('Export is not available here'); } }
}

/* =========================================================
   Actions (click), changes and form submits
   ========================================================= */
const A = {
  closeScrim: (d, el, e) => { if (e.target === el) closeSheet(); },
  closeSheet: () => closeSheet(),
  sheetDelete: () => sheetCfg?.onDelete?.(),
  day: d => { S.day = +d.n === 0 ? today() : addDays(S.day, +d.n); render(); },
  calDay: (d, el, e) => { e.preventDefault(); S.calSel = d.k; S.calCur = d.k; go('calendar'); },
  startFresh: () => { const snap = snapshot(); D = blank(); commit(); undoable('Sample entries cleared', snap); },
  prioDone: d => { const p = prios(d.k)[+d.i]; if (!p) return; p.done = !p.done; commit(); if (p.done && prios(d.k).filter(x => x.text).every(x => x.done)) toast('All three done. Beautiful.'); },
  prioMove: d => { const a = prios(d.k), i = +d.i, j = i + +d.n; if (!a[i] || !a[j]) return; [a[i], a[j]] = [a[j], a[i]]; commit(); },
  well: d => {
    const k = d.k;
    if (d.id === 'water') { D.water[k] = (D.water[k] || 0) + 1; commit(); toast(`${D.water[k]} glasses — keep sipping`); }
    else if (d.id === 'sleep') sleepSheet(k);
    else if (d.id === 'supps') { const sup = D.habits.filter(h => h.group === 'supplements'), lg = dayLog(k), all = sup.every(h => lg[h.id]); sup.forEach(h => { lg[h.id] = !all; }); commit(); }
    else if (d.id === 'move') { S.mvSel = k; go('movement'); }
    else { const lg = dayLog(k); lg[d.id] = !lg[d.id]; commit(); }
  },
  hab: d => { const lg = dayLog(d.k); lg[d.id] = !lg[d.id]; commit(); },
  water: d => { const k = S.day; D.water[k] = Math.max(0, (D.water[k] || 0) + +d.n); commit(); },
  waterSet: d => { const k = S.day; D.water[k] = (D.water[k] || 0) === +d.n ? +d.n - 1 : +d.n; commit(); },
  sleep: d => { const k = S.day, s = D.sleep[k] = D.sleep[k] || {}; s.h = clamp((s.h ?? 7) + +d.n, 0, 16); commit(); },
  sleepQ: d => { const s = D.sleep[S.day] = D.sleep[S.day] || {}; s.q = s.q === +d.n ? null : +d.n; commit(); },
  mood: d => { const m = D.mood[S.day] = D.mood[S.day] || {}; m[d.f] = m[d.f] === +d.n ? null : +d.n; commit(); },
  editHabits: () => { S.editHabits = !S.editHabits; render(); },
  habitDash: d => { const h = D.habits.find(x => x.id === d.id); h.dash = !h.dash; commit(); },
  habitDel: d => { const snap = snapshot(); D.habits = D.habits.filter(x => x.id !== d.id); commit(); undoable('Habit removed', snap); },
  task: d => { toggleTask(d.id); commit(); },
  taskEdit: d => taskSheet(D.tasks.find(x => x.id === d.id)),
  taskTomorrow: d => { const t = D.tasks.find(x => x.id === d.id), snap = snapshot(), n = addDays(today(), 1); t.week = null; t.date = n; commit(); undoable('Moved to tomorrow', snap); },
  rollover: d => { const snap = snapshot(); D.tasks.filter(isOverdue).forEach(t => { if (d.v === 'today') { t.date = today(); } else { t.date = null; t.due = null; } }); commit(); undoable(d.v === 'today' ? 'Moved to today' : 'Moved to someday', snap); },
  ttab: d => { S.ttab = d.v; render(); },
  tcat: d => { S.tcat = d.v; render(); },
  calView: d => { S.calView = d.v; if (d.v !== 'month') S.calCur = S.calSel; render(); },
  calNav: d => { const n = +d.n; S.calCur = S.calView === 'month' ? addMonths(S.calCur.slice(0, 8) + '01', n) : addDays(S.calCur, S.calView === 'week' ? 7 * n : n); render(); },
  calToday: () => { S.calCur = S.calSel = today(); render(); },
  calSel: d => { S.calSel = d.k; render(); },
  calDayView: d => { S.calView = 'day'; S.calCur = S.calSel = d.k; render(); },
  evNew: d => eventSheet(null, d.k),
  evEdit: d => eventSheet(D.events.find(x => x.id === d.id), d.k),
  evDelSeries: d => { const snap = snapshot(); D.events = D.events.filter(x => x.id !== d.id); closeSheet(); commit(); undoable('Series deleted', snap); },
  icsExport: () => shareFile('daily-edit-calendar.ics', 'text/calendar', toICS()),
  syncInfo: () => openSheet({ title: 'Calendar syncing', body: `<p style="margin-bottom:10px">The Daily Edit keeps your data private on your phone, so it does not log into Apple or Google on your behalf. Live two-way sync would need a server holding your calendar passwords.</p><p style="margin-bottom:6px"><b>To bring events in:</b></p><ul class="steps-l"><li><b>Google Calendar:</b> Settings → Import & export → Export, then use “Import .ics”.</li><li><b>Apple Calendar (Mac):</b> select a calendar → File → Export, then import the file here.</li></ul><p style="margin:10px 0 6px"><b>To send events out:</b> tap “Export .ics” and open the file with Calendar on your iPhone, or import it into Google Calendar.</p><p class="small muted">Recurring events come across with their repeat rule; time zones are converted to your local time.</p>` }),
  mtab: d => { S.mtab = d.v; render(); },
  mweek: d => { S.mweek = +d.n === 0 ? today() : addDays(S.mweek, +d.n); render(); },
  mealAdd: d => mealSheet(d.k || S.day, d.s || 'dinner', { name: d.name, rid: d.rid || null, eaten: !!d.eaten }),
  fillName: d => { const i = $('#f-name'); if (i) { i.value = d.v; i.focus(); } },
  mealMenu: d => mealMenu(d.k, d.s, d.id),
  mealEaten: d => { const m = dayMeals(d.k)[d.s].find(x => x.id === d.id); if (m) { m.eaten = !m.eaten; commit(); } },
  recipeNew: () => recipeSheet(null),
  recipeEdit: d => recipeSheet(recipe(d.id)),
  recipeFav: d => { const r = recipe(d.id); r.fav = !r.fav; commit(); },
  gCheck: d => { const c = D.grocery.checked; c[d.n] ? delete c[d.n] : (c[d.n] = true); commit(); },
  gManual: d => { const m = D.grocery.manual.find(x => x.id === d.id); m.done = !m.done; commit(); },
  gDel: d => { D.grocery.manual = D.grocery.manual.filter(x => x.id !== d.id); commit(); },
  gClear: () => {
    const snap = snapshot(), wk = weekStart(S.mweek);
    D.grocery.manual = D.grocery.manual.filter(m => !m.done);
    D.pantry.forEach(p => { if (D.grocery.checked['p:' + p.id]) { p.status = 'in'; delete D.grocery.checked['p:' + p.id]; } });
    commit(); undoable('Cleared — restocked items marked in stock', snap); void wk;
  },
  gCopy: async () => {
    const wk = weekStart(S.mweek), ck = n => D.grocery.checked[wk + '|' + n];
    const lines = [...groceryFor(wk).filter(x => !x.pantry && !ck(x.key)).map(x => `${x.name}${x.qtyText ? ' (' + x.qtyText + ')' : ''}`), ...D.pantry.filter(p => p.status !== 'in' && !D.grocery.checked['p:' + p.id]).map(p => p.name), ...D.grocery.manual.filter(m => !m.done).map(m => m.name)];
    try { await navigator.clipboard.writeText(lines.map(l => '• ' + l).join('\n')); toast('Grocery list copied'); } catch (e) { toast('Copy is not available here'); }
  },
  pStatus: d => { const p = D.pantry.find(x => x.id === d.id); p.status = { in: 'low', low: 'out', out: 'in' }[p.status]; commit(); },
  pDel: d => { const snap = snapshot(); D.pantry = D.pantry.filter(x => x.id !== d.id); commit(); undoable('Removed', snap); },
  mvSel: d => { S.mvSel = d.k; render(); },
  mvWeek: d => { S.mvSel = addDays(S.mvSel, +d.n); render(); },
  mvNew: d => moveSheet(null, d.k),
  mvEdit: d => moveSheet(D.workouts.find(x => x.id === d.id)),
  mvDone: d => { const w = D.workouts.find(x => x.id === d.id); w.done = !w.done; commit(); if (w.done) toast('Logged. Your body thanks you.'); },
  mvIdea: d => moveSheet(null, S.mvSel, { type: d.t, minutes: +d.m, title: d.title, done: false }),
  mvGoal: () => go('settings'),
  steps: d => { const k = S.mvSel; D.steps[k] = Math.max(0, (D.steps[k] || 0) + +d.n); commit(); },
  liDone: d => { const x = getList(d.p).find(i => i.id === d.id); x.done = !x.done; commit(); },
  liDel: d => { const snap = snapshot(), l = getList(d.p), i = l.findIndex(x => x.id === d.id); l.splice(i, 1); commit(); undoable('Removed', snap); },
  noteDel: d => { const snap = snapshot(); D.notes = D.notes.filter(n => n.id !== d.id); commit(); undoable('Note deleted', snap); },
  qa: d => {
    closeSheet();
    const k = S.route === 'calendar' ? S.calSel : S.day;
    ({ task: () => taskSheet(null, { date: k }), event: () => eventSheet(null, k), meal: () => mealSheet(k, new Date().getHours() < 10 ? 'breakfast' : new Date().getHours() < 14 ? 'lunch' : 'dinner'), habit: habitSheet, move: () => moveSheet(null, k), note: () => { go('plan'); setTimeout(() => $('#note-new')?.focus(), 80); } })[d.v]();
  },
  ecDel: d => { const snap = snapshot(), fb = D.eventCats.find(c => c.id !== d.id); D.eventCats = D.eventCats.filter(c => c.id !== d.id); D.events.forEach(e => { if (e.cat === d.id) e.cat = fb.id; }); commit(); undoable('Category removed', snap); },
  tcDel: d => { const snap = snapshot(), old = D.taskCats[+d.i]; D.taskCats.splice(+d.i, 1); D.tasks.forEach(t => { if (t.cat === old) t.cat = D.taskCats[0]; }); if (S.tcat === old) S.tcat = 'all'; commit(); undoable('Category removed', snap); },
  pinSet: pinSheet,
  pinOff: () => { D.settings.pin = null; D.settings.salt = null; commit(); toast('Passcode off'); },
  lockNow: () => { S.locked = true; render(); },
  backup: () => shareFile(`daily-edit-backup-${today()}.json`, 'application/json', JSON.stringify(D, null, 1)),
  eraseAll: () => openSheet({ title: 'Erase everything?', body: '<p style="margin-bottom:12px">This removes every event, task, habit, meal and note from this device. Export a backup first if you might want them later.</p>', saveLabel: 'Erase all data', onSave: () => { D = blank(); D.sample = false; D.settings.pin = null; toast('Everything erased. A fresh start.'); } }),
};
const C = {
  prio: el => { const a = prios(el.dataset.k), i = +el.dataset.i, v = el.value.trim(); if (a[i]) { if (v) a[i].text = v; else a.splice(i, 1); } else if (v) a.push({ id: uid(), text: v, done: false }); commit(); },
  core: el => { D.settings.core[el.dataset.id] = el.checked; commit(); },
  habitName: el => { const h = D.habits.find(x => x.id === el.dataset.id); if (el.value.trim()) h.name = el.value.trim(); commit(); },
  liText: el => { const x = getList(el.dataset.p).find(i => i.id === el.dataset.id); if (x && el.value.trim()) x.text = el.value.trim(); save(); },
  steps: el => { D.steps[el.dataset.k] = Math.max(0, parseInt(el.value, 10) || 0); commit(); },
  setting: el => { D.settings[el.dataset.f] = el.dataset.num ? (+el.value || D.settings[el.dataset.f]) : el.value.trim(); save(); },
  ecName: el => { const c = D.eventCats.find(x => x.id === el.dataset.id); if (el.value.trim()) c.name = el.value.trim(); save(); },
  ecColor: el => { D.eventCats.find(x => x.id === el.dataset.id).color = el.value; save(); },
  tcName: el => { const i = +el.dataset.i, old = D.taskCats[i], v = el.value.trim(); if (!v || D.taskCats.includes(v)) return; D.taskCats[i] = v; D.tasks.forEach(t => { if (t.cat === old) t.cat = v; }); save(); },
  affs: el => { D.affirmations = el.value.split('\n').map(x => x.trim()).filter(Boolean); save(); },
  icsImport: el => { const f = el.files[0]; if (!f) return; f.text().then(txt => { const evs = parseICS(txt); const keys = new Set(D.events.map(e => e.title + e.date + e.start)); const fresh = evs.filter(e => !keys.has(e.title + e.date + e.start)); D.events.push(...fresh); commit(); toast(`Imported ${fresh.length} event${fresh.length === 1 ? '' : 's'}`); }); el.value = ''; },
  restore: el => { const f = el.files[0]; if (!f) return; f.text().then(txt => { try { const d = JSON.parse(txt); if (!d || !d.settings || !Array.isArray(d.tasks)) throw 0; const snap = snapshot(); D = migrate(d); commit(); undoable('Backup restored', snap); } catch (e) { toast('That file is not a Daily Edit backup'); } }); el.value = ''; },
};
const I = {
  journal: el => { if (el.value.trim()) D.journal[el.dataset.k] = el.value; else delete D.journal[el.dataset.k]; save(); },
  review: el => { const r = D.reviews[el.dataset.w] = D.reviews[el.dataset.w] || {}; r[el.dataset.f] = el.value; save(); },
  rq: el => { S.rq = el.value; render(); },
};
const F = {
  quickTask: f => { const v = f.t.value.trim(); if (!v) return; D.tasks.push({ id: uid(), title: v, cat: D.taskCats[1] || D.taskCats[0], prio: 'med', date: f.dataset.k, due: null, week: null, recur: 'none', notes: '', done: false, doneAt: null, created: Date.now() }); commit(); toast('Task added'); $('#home-qt')?.focus(); },
  capture: f => {
    const v = f.t.value.trim(); if (!v) return; const w = f.when.value, t = today();
    D.tasks.push({ id: uid(), title: v, cat: f.cat.value, prio: 'med', date: w === 'today' ? t : w === 'tomorrow' ? addDays(t, 1) : null, due: null, week: w === 'week' ? weekStart(t) : null, recur: 'none', notes: '', done: false, doneAt: null, created: Date.now() });
    commit(); toast('Captured'); $('#cap-t')?.focus();
  },
  liAdd: f => { const v = f.t.value.trim(); if (!v) return; getList(f.dataset.p).push({ id: uid(), text: v, done: false }); commit(); const id = f.querySelector('input').id; setTimeout(() => document.getElementById(id)?.focus(), 0); },
  habitAdd: f => { const v = f.t.value.trim(); if (!v) return; D.habits.push({ id: uid(), name: v, group: f.dataset.g, dash: false }); commit(); },
  gAdd: f => { const v = f.t.value.trim(); if (!v) return; D.grocery.manual.push({ id: uid(), name: v, done: false }); commit(); $('#g-add')?.focus(); },
  pAdd: f => { const v = f.t.value.trim(); if (!v) return; D.pantry.push({ id: uid(), name: v, loc: f.dataset.loc, status: 'in' }); commit(); },
  noteAdd: f => { const v = f.t.value.trim(); if (!v) return; D.notes.push({ id: uid(), date: today(), text: v }); commit(); toast('Note saved'); },
  ecAdd: f => { const v = f.t.value.trim(); if (!v) return; D.eventCats.push({ id: uid(), name: v, color: PALETTE[D.eventCats.length % PALETTE.length] }); commit(); },
  tcAdd: f => { const v = f.t.value.trim(); if (!v || D.taskCats.includes(v)) return; D.taskCats.push(v); commit(); },
  unlock: async f => {
    const h = await hashPin(f.pin.value, D.settings.salt);
    if (h === D.settings.pin) { S.locked = false; render(); }
    else { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); f.pin.value = ''; toast('Not quite — try again'); }
  },
};

/* =========================================================
   Boot
   ========================================================= */
D = load();
if (D.settings.pin) S.locked = true;
document.addEventListener('click', e => {
  const a = e.target.closest('[data-a]'); if (!a || a.disabled) return;
  const fn = A[a.dataset.a]; if (!fn) return;
  if (a.tagName === 'BUTTON' && a.closest('form') && a.type === 'submit') e.preventDefault();
  fn(a.dataset, a, e);
});
document.addEventListener('change', e => { const el = e.target, fn = el.dataset && C[el.dataset.c]; if (fn) fn(el); });
document.addEventListener('input', e => { const el = e.target, fn = el.dataset && I[el.dataset.i]; if (fn) fn(el); });
document.addEventListener('submit', e => { const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault(); F[f.dataset.f]?.(f); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheetCfg) closeSheet();
  if (e.key === 'Enter' && e.target.dataset?.c === 'prio') e.target.blur();
});
$('#fab').addEventListener('click', quickAdd);
addEventListener('hashchange', route);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
  else {
    if (D.settings.pin && Date.now() - hiddenAt > 5 * 60e3 && hiddenAt) { S.locked = true; closeSheet(); }
    if (S.day < today() && Date.now() - hiddenAt > 6 * 36e5) S.day = today();
    render();
  }
});
let lastW = innerWidth;
addEventListener('resize', () => { if ((innerWidth >= 900) === (lastW >= 900)) return; lastW = innerWidth; render(); });
route();
try { navigator.storage?.persist?.(); } catch (e) {}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch (e) {}
}
}
