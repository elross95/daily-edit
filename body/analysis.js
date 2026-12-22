/* Body journal: data model and analysis.
   Pure functions only (no page, no storage), so they can be tested with node. */
(function (root) {
'use strict';

/* ---------- vocabulary ---------- */
const AREAS = [
  { id: 'neck', name: 'Neck & shoulders' }, { id: 'jaw', name: 'Jaw & face' },
  { id: 'upper', name: 'Upper back' }, { id: 'lower', name: 'Lower back' },
  { id: 'hips', name: 'Hips & SI joint' }, { id: 'glutes', name: 'Glutes' },
  { id: 'pelvic', name: 'Pelvic floor' }, { id: 'core', name: 'Abdomen & core' },
  { id: 'legs', name: 'Legs & feet' },
  { id: 'chest', name: 'Chest & breasts', painOnly: true }, { id: 'arms', name: 'Arms & wrists', painOnly: true },
];
const areaName = id => (AREAS.find(a => a.id === id) || { name: id }).name;
const OPT = {
  rested: ['Not at all', 'A little', 'Somewhat', 'Mostly', 'Fully'],
  feel: ['Heavy', 'Light', 'Stiff', 'Comfortable'],
  tq: ['Tight', 'Achy', 'Sore', 'Stiff', 'Pulling', 'Uncomfortable'],
  pq: ['Dull', 'Sharp', 'Aching', 'Throbbing', 'Burning', 'Pressure-like'],
  pat: ['Constant', 'Comes and goes'],
  chg: ['New', 'Improving', 'Unchanged', 'Worsening'],
  trig: ['Movement', 'Rest', 'Sitting', 'Standing', 'Walking'],
  sev: ['None', 'Mild', 'Moderate', 'Strong'],
  leak: ['None', 'A few drops', 'Some', 'A lot'],
  bowel: ['Comfortable', 'A little uncomfortable', 'Straining', 'Painful', 'None today'],
  later: ['No', 'A little', 'Clearly', 'Not sure yet'],
  hold: ['No', 'Caught it a few times', 'Much of the day'],
  relax: ['Easy', 'Takes some effort', 'Hard', 'Very hard'],
  over: ['Neither', 'Mentally', 'Physically', 'Both'],
  sleepQ: ['Poor', 'Light', 'Fair', 'Good', 'Deep'],
  move: ['Very little', 'Under 15 min', '15–30 min', '30–60 min', 'Over an hour'],
  sit: ['Under 2 h', '2–4 h', '4–6 h', '6–8 h', 'Over 8 h'],
  ex: ['None', 'Stretching', 'Walk', 'Pelvic PT exercises', 'Strength', 'Other'],
  feed: ['Well supported', 'Mixed', 'Hunched or strained', 'Not feeding'],
  load: ['Very light', 'Light', 'Moderate', 'Heavy', 'Very heavy'],
};
const FLAGS = [
  { id: 'bleed', t: 'Heavy bleeding: soaking a pad in an hour, or clots bigger than an egg' },
  { id: 'chest', t: 'Chest pain, trouble breathing, or a racing heartbeat' },
  { id: 'head', t: 'Severe headache, vision changes, fainting, or a seizure' },
  { id: 'leg', t: 'Swelling, redness, warmth or pain in one leg' },
  { id: 'fever', t: 'Fever of 38°C (100.4°F) or higher' },
  { id: 'belly', t: 'Severe belly pain, or a wound that is opening, leaking or very red' },
  { id: 'nerve', t: 'New numbness between the legs, new leg weakness, being unable to pee, or sudden loss of bladder or bowel control' },
  { id: 'harm', t: 'Thoughts of harming myself or my baby, or seeing or hearing things others don’t' },
];

/* ---------- small helpers ---------- */
const pad = n => String(n).padStart(2, '0');
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = pd(k); d.setDate(d.getDate() + n); return dk(d); };
const diffDays = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const nums = a => a.filter(v => typeof v === 'number' && isFinite(v));
const mean = a => { const n = nums(a); return n.length ? n.reduce((s, v) => s + v, 0) / n.length : null; };
const avg = (days, k) => mean(days.map(d => d[k]));
const f1 = v => v == null ? '–' : (Math.round(v * 10) / 10).toFixed(1);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- scores for one check-in ----------
   Tension: average of the three tightest areas (unmarked areas count as 0).
   Pain: the most painful area. Pelvic: average of the answered pelvic questions, scaled to 0–10.
   Unanswered is always null, never 0. */
function tensionOf(a) {
  if (a.tNone) return 0;
  const v = nums(Object.values(a.t || {}).map(x => x.v));
  if (!v.length) return null;
  v.sort((x, y) => y - x);
  return ((v[0] || 0) + (v[1] || 0) + (v[2] || 0)) / 3;
}
function painOf(a) {
  if (a.pNone) return 0;
  const v = nums(Object.values(a.p || {}).map(x => x.v));
  return v.length ? Math.max(...v) : null;
}
function pelvicOf(a) {
  const v = nums([a.press, a.leak, a.abdo, a.tail, a.bowel === 4 ? null : a.bowel]);
  return v.length >= 2 ? mean(v) / 3 * 10 : null;
}
function topArea(a) {
  let best = null;
  for (const { id } of AREAS) {
    const t = a.t?.[id]?.v ?? 0, p = a.p?.[id]?.v ?? 0, s = Math.max(t, p) + Math.min(t, p) / 100;
    if (s > 0 && (!best || s > best.s)) best = { id, s, t, p };
  }
  return best;
}

/* ---------- one record per day (check-ins on the same day are averaged) ---------- */
const DIRECT = ['comfort', 'energy', 'fatigue', 'stress', 'calm', 'sleep', 'water', 'rested', 'sleepQ', 'move', 'sit', 'load', 'press', 'leak', 'abdo', 'tail', 'hold', 'relax'];
function byDay(entries) {
  const g = {};
  for (const e of entries) if (!e.aside) (g[e.date] = g[e.date] || []).push(e);
  return Object.keys(g).sort().map(date => {
    const es = g[date].slice().sort((x, y) => (x.time || '').localeCompare(y.time || '')), A = es.map(e => e.a);
    const d = { date, n: es.length, entries: es };
    for (const k of DIRECT) d[k] = mean(A.map(a => a[k]));
    d.bowel = mean(A.map(a => a.bowel === 4 ? null : a.bowel));
    d.posture = mean(A.map(a => a.feed === 3 ? null : a.feed));
    d.tension = mean(A.map(tensionOf)); d.pain = mean(A.map(painOf)); d.pelvic = mean(A.map(pelvicOf));
    d.areas = {};
    for (const { id } of AREAS) {
      const t = mean(A.map(a => tensionOf(a) == null && !a.t?.[id] ? null : a.t?.[id] ? a.t[id].v : 0));
      const p = mean(A.map(a => painOf(a) == null && !a.p?.[id] ? null : a.p?.[id] ? a.p[id].v : 0));
      const on = A.some(a => a.t?.[id] || a.p?.[id]);
      const s = t == null && p == null ? null : Math.max(t ?? 0, p ?? 0);
      d.areas[id] = { t, p, s, on, onT: A.some(a => a.t?.[id]), onP: A.some(a => a.p?.[id]) };
    }
    const m = ids => mean([Math.max(...ids.map(i => d.areas[i].s ?? -1))].filter(v => v >= 0));
    d.lowback = m(['lower', 'hips', 'glutes']); d.upperbody = m(['neck', 'upper']);
    d.flags = [...new Set(A.flatMap(a => a.flags || []))];
    return d;
  });
}

/* ---------- area summary over a window ---------- */
function areaStats(days) {
  const half = Math.floor(days.length / 2), first = days.slice(0, half), last = days.slice(days.length - half);
  return AREAS.map(({ id, name }) => {
    const col = (ds, k) => ds.map(d => d.areas[id][k]);
    const known = ds => ds.filter(d => d.areas[id].s != null || d.areas[id].on);
    const freq = ds => { const k = known(ds); return k.length ? k.filter(d => d.areas[id].on).length / k.length : 0; };
    const on = days.filter(d => d.areas[id].on), r = { id, name, days: known(days).length, onDays: on.length, freq: freq(days) };
    const kt = days.filter(d => d.areas[id].t != null || d.areas[id].onT);
    r.freqT = kt.length ? kt.filter(d => d.areas[id].onT).length / kt.length : 0;
    r.t = mean(col(days, 't')) ?? 0; r.p = mean(col(days, 'p')) ?? 0; r.s = mean(col(days, 's')) ?? 0;
    r.sOn = mean(on.map(d => d.areas[id].s)) ?? 0;
    r.pDays = days.filter(d => d.areas[id].onP).length;
    r.split = days.length >= 6;
    if (r.split) {
      r.s1 = mean(col(first, 's')) ?? 0; r.s2 = mean(col(last, 's')) ?? 0; r.f1 = freq(first); r.f2 = freq(last); r.delta = r.s2 - r.s1;
      r.easing = r.delta <= -0.75;
      r.lingering = !r.easing && r.f2 >= 0.6 && r.s2 >= 2;
      r.rising = !r.easing && (r.f2 - r.f1 >= 0.25 || r.delta >= 0.75) && r.s2 >= 1;
    }
    return r;
  });
}

/* ---------- relationships ---------- */
function ranks(a) {
  const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = [];
  for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) r[s[k][1]] = (i + j - 1) / 2; i = j; }
  return r;
}
function spearman(x, y) {
  const a = ranks(x), b = ranks(y), ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0;
  a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); da += (v - ma) ** 2; db += (b[i] - mb) ** 2; });
  return da && db ? n / Math.sqrt(da * db) : null;
}
const PAIRS = [
  { x: 'sleep', y: 'tension', dir: -1, lo: 'shorter-sleep days', hi: 'longer-sleep days', yn: 'tension', topic: 'Sleep and tension', why: 'Muscles and the nervous system have less chance to settle on short sleep. It can also run the other way: a tense body can make sleep harder.' },
  { x: 'sleep', y: 'pain', dir: -1, lo: 'shorter-sleep days', hi: 'longer-sleep days', yn: 'pain', topic: 'Sleep and pain', why: 'Many people feel pain more strongly when tired, and pain can also break up sleep.' },
  { x: 'stress', y: 'tension', dir: 1, lo: 'calmer days', hi: 'more stressful days', yn: 'tension', topic: 'Stress and tension', why: 'Bracing the shoulders, jaw or belly is a common response to feeling overwhelmed. Discomfort can also be what makes a day feel stressful.' },
  { x: 'stress', y: 'pain', dir: 1, lo: 'calmer days', hi: 'more stressful days', yn: 'pain', topic: 'Stress and pain', why: 'Stress can turn up how strongly pain is felt, and pain is stressful in itself.' },
  { x: 'sit', y: 'lowback', dir: 1, lo: 'days with less sitting', hi: 'days with more sitting', yn: 'low back, hip or glute discomfort', topic: 'Sitting and your low back and hips', why: 'Staying in one position for long stretches can leave these areas stiff. You may also sit more on days when they already hurt.' },
  { x: 'sit', y: 'tension', dir: 1, lo: 'days with less sitting', hi: 'days with more sitting', yn: 'tension', topic: 'Sitting and tension', why: 'Long stretches in one position can build stiffness, and a sore day can also mean more sitting.' },
  { x: 'move', y: 'pain', dir: 1, lo: 'less active days', hi: 'more active days', yn: 'pain', topic: 'Activity and pain', why: 'You may be doing slightly more than your body is ready for on busier days.', whyRev: 'Gentle movement may be helping, or you may naturally move more on days that already feel good.' },
  { x: 'move', y: 'pelvic', dir: 1, lo: 'less active days', hi: 'more active days', yn: 'pelvic symptoms', topic: 'Activity and pelvic symptoms', why: 'Time on your feet adds load to the pelvic floor, which may still be recovering.', whyRev: 'Gentle movement may be helping, or you may move more on days with fewer symptoms.' },
  { x: 'load', y: 'tension', dir: 1, lo: 'lighter-load days', hi: 'heavier-load days', yn: 'tension', topic: 'Workload and tension', why: 'Lifting, carrying and long days of care ask a lot of the same few muscles.' },
  { x: 'load', y: 'pelvic', dir: 1, lo: 'lighter-load days', hi: 'heavier-load days', yn: 'pelvic symptoms', topic: 'Workload and pelvic symptoms', why: 'Lifting and long periods standing add load to the pelvic floor.' },
  { x: 'posture', y: 'upperbody', dir: 1, lo: 'days with better-supported feeding', hi: 'days with more strained feeding', yn: 'neck, shoulder or upper back tension', topic: 'Feeding posture and your upper body', why: 'Leaning down toward your baby can hold the neck and shoulders in one strained position.' },
];
function relationships(days) {
  const found = [], checked = [];
  for (const P of PAIRS) {
    const pts = days.filter(d => d[P.x] != null && d[P.y] != null);
    if (pts.length < 7) continue;
    const r = spearman(pts.map(d => d[P.x]), pts.map(d => d[P.y]));
    if (r == null) continue;
    checked.push(P.topic);
    // Compare the lower and upper end of what she logged, at the split that divides the days most evenly.
    const vals = [...new Set(pts.map(d => d[P.x]))].sort((a, b) => a - b);
    let cut = null, gap = 1e9;
    for (let i = 1; i < vals.length; i++) { const n = pts.filter(d => d[P.x] < vals[i]).length, g = Math.abs(n - pts.length / 2); if (g < gap) { gap = g; cut = vals[i]; } }
    const lo = pts.filter(d => d[P.x] < cut), hi = pts.filter(d => d[P.x] >= cut);
    if (lo.length < 3 || hi.length < 3) continue;
    const ml = avg(lo, P.y), mh = avg(hi, P.y), need = pts.length >= 14 ? 0.45 : 0.6;
    if (Math.abs(r) < need || Math.abs(mh - ml) < 0.7 || Math.sign(mh - ml) !== Math.sign(r)) continue;
    const expected = Math.sign(r) === P.dir;
    found.push({ ...P, r, n: pts.length, cut, ml, mh, nl: lo.length, nh: hi.length, expected,
      strength: pts.length >= 14 ? 'Seen repeatedly' : 'Early hint',
      why: expected ? P.why : (P.whyRev || 'This runs the other way from what people often notice. It could be chance, or something else that changed on the same days.') });
  }
  found.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  // One card per cause-and-area theme: keep the strongest version of each driver.
  const seen = {}, out = [];
  for (const f of found) { seen[f.x] = (seen[f.x] || 0) + 1; if (seen[f.x] <= 2) out.push(f); }
  return { found: out, checked, clear: checked.filter(t => !found.some(f => f.topic === t)) };
}
/* Areas that carry load most days, and pairs that flare together. */
function workingHard(days) {
  if (days.length < 5) return { hard: [], pair: null };
  const st = areaStats(days), hard = st.filter(a => a.freq >= 0.7 && a.sOn >= 4).sort((a, b) => b.freq * b.sOn - a.freq * a.sOn).slice(0, 3);
  let pair = null;
  for (let i = 0; i < AREAS.length; i++) for (let j = i + 1; j < AREAS.length; j++) {
    const a = AREAS[i].id, b = AREAS[j].id, A = days.filter(d => d.areas[a].s >= 4), B = days.filter(d => d.areas[b].s >= 4);
    const both = days.filter(d => d.areas[a].s >= 4 && d.areas[b].s >= 4).length, either = new Set([...A, ...B]).size;
    if (both >= 4 && either && both / either >= 0.6 && (!pair || both > pair.both)) pair = { a, b, both, either, n: days.length };
  }
  return { hard, pair };
}

/* ---------- weeks: seven-day blocks counted from the first check-in ---------- */
function weeks(days, today) {
  if (!days.length) return [];
  const start = days[0].date, out = [], last = Math.max(0, Math.floor(diffDays(start, today) / 7));
  for (let i = 0; i <= last; i++) {
    const s = addDays(start, i * 7), e = addDays(s, 6), ds = days.filter(d => d.date >= s && d.date <= e);
    out.push({ i, start: s, end: e, days: ds, n: ds.length, done: today > e, ready: ds.length >= 4 || (today <= e && ds.length >= 3) });
  }
  return out;
}

const METRICS = [
  { k: 'pain', name: 'Pain', up: false, min: 0.5 }, { k: 'tension', name: 'Overall tension', up: false, min: 0.5 },
  { k: 'pelvic', name: 'Pelvic symptoms', up: false, min: 0.5 }, { k: 'comfort', name: 'Body comfort', up: true, min: 0.5 },
  { k: 'energy', name: 'Energy', up: true, min: 0.5 }, { k: 'fatigue', name: 'Physical fatigue', up: false, min: 0.5 },
  { k: 'stress', name: 'Stress', up: false, min: 0.5 }, { k: 'calm', name: 'Feeling calm', up: true, min: 0.5 },
  { k: 'sleep', name: 'Sleep', up: true, min: 0.5, unit: ' h' },
];
function compare(now, before, m) {
  const a = avg(before, m.k), b = avg(now, m.k);
  if (a == null || b == null || nums(now.map(d => d[m.k])).length < 3 || nums(before.map(d => d[m.k])).length < 3) return null;
  const d = b - a;
  return { ...m, a, b, d, good: Math.abs(d) < m.min ? 0 : (d > 0) === m.up ? 1 : -1 };
}

function weekReport(all, blocks, i, profile, today) {
  const w = blocks[i], cur = w.days, prev = blocks[i - 1] && blocks[i - 1].n >= 3 ? blocks[i - 1].days : null;
  const upto = all.filter(d => d.date <= w.end), recent = upto.filter(d => d.date > addDays(w.end, -28)), two = upto.filter(d => d.date > addDays(w.end, -14));
  let now = cur, before = prev, basis = 'compared with the week before';
  if (!prev && cur.length >= 6) { now = cur.slice(-3); before = cur.slice(0, 3); basis = 'comparing the end of this week with its start'; }
  const cmp = before ? METRICS.map(m => compare(now, before, m)).filter(Boolean) : [];
  const areas = areaStats(cur).sort((a, b) => b.freq * 10 + b.s - a.freq * 10 - a.s);
  const top = areas.filter(a => a.onDays);
  const good = [], care = [];
  const say = c => `Averaged ${f1(c.b)}${c.unit || ''}, from ${f1(c.a)}${c.unit || ''} (${basis}).`;

  for (const c of cmp) if (c.good > 0) good.push({ t: c.up ? `${c.name} rose` : `${c.name} eased`, d: say(c), k: c.k, w: Math.abs(c.d) });
  if (before) for (const { id, name } of AREAS) {
    const a = mean(before.map(d => d.areas[id].s)), b = mean(now.map(d => d.areas[id].s));
    if (a == null || b == null) continue;
    if (a >= 1.5 && a - b >= 1) good.push({ t: `${name} feels easier`, d: `Averaged ${f1(b)}, from ${f1(a)} (${basis}).`, w: a - b, area: id });
    if (b >= 2 && b - a >= 1) care.push({ t: `${name} is building`, d: `Averaged ${f1(b)}, from ${f1(a)} (${basis}).`, w: 2 + b - a, area: id });
  }
  good.sort((a, b) => b.w - a.w);
  // Progress that is easy to overlook
  const quiet = [], painKnown = cur.filter(d => d.pain != null), free = painKnown.filter(d => d.pain === 0).length;
  if (free) quiet.push({ t: `${plural(free, 'pain-free day')}`, d: `Out of ${plural(painKnown.length, 'day')} logged.` });
  const low = cur.filter(d => d.tension != null && d.tension <= 2).length;
  if (low) quiet.push({ t: `${plural(low, 'low-tension day')}`, d: 'Your tension score stayed at 2 or below.' });
  if (prev) for (const { id, name } of AREAS) if (prev.filter(d => d.areas[id].on).length >= 2 && !cur.some(d => d.areas[id].on)) quiet.push({ t: `${name} went quiet`, d: 'You marked it last week and not once this week.' });
  const best = cur.filter(d => d.comfort != null).sort((a, b) => b.comfort - a.comfort)[0];
  if (best && best.comfort >= 6) quiet.push({ t: 'Your most comfortable day', d: `Comfort reached ${f1(best.comfort)} out of 10.`, date: best.date });
  quiet.push({ t: `You checked in on ${cur.length} of 7 days`, d: cur.length >= 6 ? 'That gives these patterns a solid footing.' : 'Every one makes the picture clearer.' });

  for (const c of cmp) if (c.good < 0) care.push({ t: c.up ? `${c.name} dipped` : `${c.name} increased`, d: say(c), k: c.k, w: (['pain', 'pelvic'].includes(c.k) ? 3 : 1) + Math.abs(c.d) });
  for (const a of top) if (cur.length >= 4 && a.freq >= 0.6 && a.sOn >= 4 && !care.some(c => c.area === a.id)) care.push({ t: `${a.name} is persistent`, d: `Marked on ${a.onDays} of ${plural(a.days, 'day')}, averaging ${f1(a.sOn)} when present.`, w: a.freq * a.sOn / 2, area: a.id });
  const strong = cur.filter(d => d.pain >= 7);
  if (strong.length) care.push({ t: `Strong pain on ${plural(strong.length, 'day')}`, d: 'You rated pain at 7 or more. Please tell your provider about pain this strong.', w: 9 });
  const wors = {};
  cur.forEach(d => d.entries.forEach(e => Object.entries(e.a.p || {}).forEach(([id, p]) => { if (p.chg === 3) (wors[id] = wors[id] || new Set()).add(d.date); })));
  for (const id in wors) if (wors[id].size >= 2) care.push({ t: `You described ${areaName(id).toLowerCase()} pain as worsening`, d: `On ${wors[id].size} separate days. Worth raising with your provider.`, w: 6 });
  const later = cur.filter(d => d.entries.some(e => e.a.later === 2)).length;
  if (later >= 3) care.push({ t: 'Pelvic symptoms build through the day', d: `You noted a clear increase later in the day on ${plural(later, 'day')}. Useful detail for a pelvic floor therapist.`, w: 4 });
  const heavy = cur.filter(d => d.press >= 2).length;
  if (heavy >= 2) care.push({ t: 'Pelvic pressure or heaviness', d: `Moderate or strong on ${plural(heavy, 'day')}. Worth raising with your provider or pelvic floor therapist.`, w: 5 });
  const flg = [...new Set(cur.flatMap(d => d.flags))];
  if (flg.length) care.push({ t: 'You marked a warning sign this week', d: 'If you have not already been seen for it, please get medical care now.', w: 99, urgent: true });
  const st = avg(two, 'stress');
  if (two.length >= 7 && st >= 7) care.push({ t: 'Stress has stayed high', d: `Averaging ${f1(st)} over the last two weeks. Feeling overwhelmed most days is common after birth, and support helps. Please tell your provider.`, w: 7 });
  care.sort((a, b) => b.w - a.w);

  const rel = relationships(recent), work = workingHard(two);
  return { w, cur, prev, basis, cmp, top, good: good.slice(0, 5), quiet: quiet.slice(0, 4), care: care.slice(0, 6), rel, relDays: recent.length, work, workDays: two.length,
    tension: avg(cur, 'tension'), pain: avg(cur, 'pain'), pelvic: avg(cur, 'pelvic'), pelvicCmp: cmp.find(c => c.k === 'pelvic') || null,
    urgent: flg, focus: focus(cur, top, profile, today) };
}

/* ---------- practices ---------- */
/* calm: suitable even in early weeks or when symptoms are strong. areas: what it is for. */
const PRACTICES = [
  { id: 'breath', t: 'Slow belly breathing', kind: 'Diaphragmatic breathing', calm: true, min: 2, how: 'Lie on your side or back with your knees supported and a hand on your ribs. Breathe in and let your ribs and belly widen. Breathe out slowly. Repeat 6 to 8 times.', stop: 'Keep it soft. No straining or breath-holding.' },
  { id: 'soften', t: 'Pelvic floor softening', kind: 'Pelvic floor relaxation', calm: true, min: 3, areas: ['pelvic', 'hips'], how: 'Lie on your back with your calves resting on a chair, or on your side with a pillow between your knees. As you breathe in, imagine the space between your sit bones widening. Let go a little more with each breath out.', stop: 'Don’t push or bear down. Stop if pressure or pain increases.' },
  { id: 'rest', t: 'Ten minutes lying down', kind: 'Rest and recovery', calm: true, min: 10, how: 'Take the weight off your pelvic floor and back. Lie on your side with a pillow between your knees, or on your back with your knees over a pillow. Nothing else to do.', stop: '' },
  { id: 'settle', t: 'Longer exhale', kind: 'Nervous system regulation', calm: true, min: 2, how: 'Breathe in for a count of 3 and out for a count of 5 or 6. On each breath out, let your shoulders and belly go. Look around and name three things you can see.', stop: 'If counting feels stressful, just sigh out slowly.' },
  { id: 'quiet', t: 'Lower the input', kind: 'Nervous system regulation', calm: true, min: 5, how: 'Dim the lights, put your phone in another room and sit somewhere quiet for five minutes. If someone can hold the baby, ask.', stop: '' },
  { id: 'feed', t: 'Bring baby up to you', kind: 'Posture adjustment', calm: true, min: 1, areas: ['neck', 'upper'], how: 'Before you feed, put a pillow under your baby and your forearm, support your lower back and rest your feet flat. Bring baby to you instead of leaning down, and switch sides.', stop: '' },
  { id: 'sit', t: 'Break up sitting', kind: 'Posture adjustment', calm: true, min: 1, areas: ['lower', 'hips', 'glutes'], how: 'Stand or change position about every 30 to 45 minutes. When you sit, use a small cushion behind your lower back and keep both feet supported.', stop: '' },
  { id: 'jaw', t: 'Unclench', kind: 'Nervous system regulation', calm: true, min: 1, areas: ['jaw'], how: 'Lips together, teeth apart, tongue resting softly behind your top teeth. Take five slow breaths. Tie it to something you do often, like filling your water.', stop: '' },
  { id: 'ankle', t: 'Ankle pumps', kind: 'Circulation', calm: true, min: 1, areas: ['legs'], how: 'Sitting or lying down, point and flex your feet 15 to 20 times, then circle your ankles each way.', stop: 'New swelling, redness, warmth or pain in one leg needs urgent care, not exercise.' },
  { id: 'bowel', t: 'Easier bathroom position', kind: 'Pelvic floor relaxation', calm: true, min: 1, how: 'Rest your feet on a low stool, lean forward with your forearms on your thighs, and breathe out slowly instead of straining. Water and fiber help too.', stop: '' },
  { id: 'water', t: 'A glass with each feed', kind: 'Rest and recovery', calm: true, min: 1, how: 'Keep a full bottle where you usually sit, and drink each time you settle in with your baby.', stop: '' },
  { id: 'neck', t: 'Shoulder rolls', kind: 'Gentle mobility', min: 2, areas: ['neck', 'upper'], how: 'Roll your shoulders slowly up, back and down eight times. Then turn your head gently to one side and the other, only as far as is comfortable.', stop: 'Stop if you feel dizzy, tingling or sharp pain.' },
  { id: 'chest', t: 'Seated chest opener', kind: 'Gentle mobility', min: 2, areas: ['upper', 'chest'], how: 'Sit tall against a chair back with your hands resting behind your head or on your shoulders. Breathe in and lift your breastbone slightly, breathe out and return. Repeat five times.', stop: 'Keep it small. No pulling across your belly or a scar.' },
  { id: 'knees', t: 'Small knee sways', kind: 'Gentle mobility', min: 2, areas: ['lower', 'hips', 'glutes'], how: 'Lie on your back with your knees bent and feet down. Let both knees drift a few inches to one side, then the other, breathing slowly. Ten sways.', stop: 'Keep knees together if your pelvis is sore. Stop if anything pinches.' },
  { id: 'walk', t: 'Short, easy walk', kind: 'Walking and circulation', min: 8, walk: true, how: 'Walk 5 to 10 minutes on flat ground at a pace where you can chat. Notice how your body feels that evening before going further next time.', stop: 'Shorten it or rest if heaviness, leaking or bleeding increases.' },
];
const practice = id => PRACTICES.find(p => p.id === id);
function weeksSince(profile, today) { const b = profile?.birth; return b && b <= today ? Math.floor(diffDays(b, today) / 7) : null; }

/* Which practices suit the recent check-ins. Returns {hold, urgent, items:[{p, why}]} */
function recommend(days, profile, today) {
  const last = days.slice(-3), L = days[days.length - 1];
  if (!L) return { items: [], urgent: false, hold: false };
  if (L.flags.length) return { items: [], urgent: true, hold: true };
  const wk = weeksSince(profile, today), early = wk != null && wk < (profile.type === 'c' ? 8 : 6);
  const painful = L.pain >= 7, pressure = L.press >= 2;
  const worsening = L.entries.some(e => Object.values(e.a.p || {}).some(p => p.chg === 3));
  const hold = painful || pressure || worsening, A = L.entries.map(e => e.a), any = f => A.some(f);
  const hurtsMoving = new Set(), hurtsWalking = any(a => Object.values(a.p || {}).some(p => (p.worse || []).includes(4)));
  A.forEach(a => Object.entries(a.p || {}).forEach(([id, p]) => { if ((p.worse || []).includes(0)) hurtsMoving.add(id); }));
  const score = {}, why = {}, add = (id, n, w) => { score[id] = (score[id] || 0) + n; if (!why[id]) why[id] = w; };
  if (pressure || L.pelvic >= 3) { add('soften', 6, 'You noted pelvic symptoms.'); add('rest', 5, 'Lying down takes load off your pelvic floor.'); }
  if (L.bowel >= 1) add('bowel', 4, 'Bowel movements were uncomfortable.');
  for (const [id, v] of Object.entries(L.areas)) if (v.s >= 3) for (const p of PRACTICES) if (p.areas?.includes(id)) add(p.id, v.s / 2, `You marked ${areaName(id).toLowerCase()} at ${f1(v.s)}.`);
  if (L.posture >= 1) add('feed', 3 + L.posture, 'Your feeding position felt strained.'); else if (L.posture == null) score.feed = -9;
  if (L.sit >= 3) add('sit', 4, 'You sat for much of the day.');
  if (L.stress >= 6) { add('settle', L.stress / 1.6, `Stress was ${f1(L.stress)} out of 10.`); add('breath', 3, 'Slow breathing can help on a stressful day.'); }
  if (any(a => a.over > 0)) add('quiet', 4, 'You felt overstimulated.');
  if (L.hold >= 1 || L.relax >= 2) add('breath', 4, 'You noticed yourself holding tension.');
  if ((avg(last, 'sleep') ?? 9) < 6 || L.fatigue >= 7) add('rest', 5, 'Sleep has been short or fatigue high.');
  if (L.water != null && L.water < 5) add('water', 3, `You logged ${plural(Math.round(L.water), 'glass')}.`.replace('glasss', 'glasses'));
  if (L.move != null && L.move <= 1) add('walk', 3, 'It was a quieter day for movement.');
  add('breath', 1.5, 'A good everyday base.'); add('walk', 1, 'Gentle movement, at your own pace.'); add('rest', 1, 'Rest is part of recovery.');
  const ok = p => {
    if (score[p.id] == null || score[p.id] < 0) return false;
    if (p.walk) return !hold && !hurtsWalking;
    if (p.calm) return true;
    return !hold && !early && !(p.areas || []).some(a => hurtsMoving.has(a) || L.areas[a].p >= 5);
  };
  const items = PRACTICES.filter(ok).sort((a, b) => score[b.id] - score[a.id]).slice(0, 4).map(p => ({ p, why: why[p.id] }));
  return { items, urgent: false, hold, early };
}

/* Exactly three gentle priorities for the week ahead. */
function focus(cur, top, profile, today) {
  if (!cur.length) return [];
  const c = [], A = (k) => avg(cur, k), push = (s, t, d, p) => c.push({ s, t, d, p });
  const sl = A('sleep'), st = A('stress'), pe = A('pelvic'), si = A('sit'), po = A('posture'), wa = A('water'), lo = A('load'), hot = top[0];
  if (pe >= 2) push(6 + pe, 'Unload your pelvic floor', 'Plan one lying-down rest in the afternoon, before symptoms usually build.', 'soften');
  if (sl != null && sl < 6.5) push(5 + (6.5 - sl), 'Protect one stretch of rest', `Sleep averaged ${f1(sl)} hours. Choose one feed or task someone else can take, and rest then.`, 'rest');
  if (st >= 5) push(4 + st / 2, 'Settle once a day', `Stress averaged ${f1(st)}. Pick one fixed moment, like the first feed, for two minutes of slow exhales.`, 'settle');
  if (po >= 0.8) push(5 + po, 'Set up before you feed', 'Get pillows, back support and water in place first, so your neck and shoulders can let go.', 'feed');
  if (si >= 2.5) push(4 + si, 'Break up long sitting', 'Change position every 30 to 45 minutes, even just to stand and breathe.', 'sit');
  if (hot && hot.s >= 2 && !['pelvic'].includes(hot.id)) push(4.5 + hot.s / 2, `Be kind to your ${hot.name.toLowerCase().replace('si joint', 'SI joint')}`, 'This was your most affected area. Support it with pillows and position changes, and avoid pushing into pain.', 'breath');
  if (lo >= 2.6) push(4 + lo, 'Share the lifting', 'Your days have been physically heavy. Hand over one carrying or bending job.', 'rest');
  if (wa != null && wa < 6) push(3, 'Keep water within reach', `You averaged ${f1(wa)} glasses. Drink each time you settle in with your baby.`, 'water');
  push(2, 'Keep one breathing pause', 'Two minutes of slow belly breathing, tied to something you already do.', 'breath');
  push(1.5, 'Leave room for rest', 'Keep one short rest a day, even in a good week.', 'rest');
  push(1, 'Keep checking in', 'A few more days will make your patterns clearer.', 'settle');
  c.sort((a, b) => b.s - a.s);
  const used = new Set(), out = [];
  for (const x of c) { if (out.length === 3) break; if (used.has(x.p) && c.filter(y => !used.has(y.p)).length) continue; used.add(x.p); out.push(x); }
  return out;
}

/* ---------- months ---------- */
function monthReport(all, key) {
  const days = all.filter(d => d.date.startsWith(key)), [y, m] = key.split('-').map(Number), pk = dk(new Date(y, m - 2, 1)).slice(0, 7);
  const prev = all.filter(d => d.date.startsWith(pk));
  const cmp = prev.length >= 5 && days.length >= 5 ? METRICS.map(x => compare(days, prev, x)).filter(Boolean) : null;
  let path = null;
  if (days.length >= 8) {
    const n = Math.floor(days.length / 3), a = days.slice(0, n < 3 ? 3 : n), b = days.slice(-(n < 3 ? 3 : n));
    const cs = METRICS.filter(x => ['comfort', 'tension', 'pain', 'pelvic', 'energy'].includes(x.k)).map(x => compare(b, a, x)).filter(Boolean);
    const up = cs.filter(c => c.good > 0), dn = cs.filter(c => c.good < 0);
    path = { cs, up, dn, word: up.length >= 2 && !dn.length ? 'Easing' : up.length > dn.length + 1 ? 'Mostly easing' : dn.length >= 2 && !up.length ? 'Asking for more care' : dn.length > up.length + 1 ? 'Mostly harder' : !up.length && !dn.length ? 'Steady' : 'Mixed' };
  }
  return { key, days, prev, prevKey: pk, cmp, path, areas: areaStats(days).filter(a => a.onDays).sort((a, b) => b.freq * 10 + b.s - a.freq * 10 - a.s) };
}

/* ---------- example data, clearly separate from anything saved ---------- */
function example(today) {
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, n = (a, b) => a + R() * (b - a), c = (v, a, b) => Math.max(a, Math.min(b, Math.round(v))), out = [];
  for (let i = 50; i >= 0; i--) {
    if (i && R() < 0.13) continue;
    const q = 1 - (50 - i) / 50 * 0.6, sleep = Math.round(n(4, 8) * 2) / 2, poor = (6.2 - sleep) * 0.75, stress = c(4 + poor * 0.8 + n(-1.8, 2.2), 1, 10), sit = c(n(0.6, 4.2), 0, 4), feed = c(n(-0.3, 2.3), 0, 2);
    const v = (b, x = 0) => c(b * q + x + n(-1, 1), 0, 10), T = {}, P = {}, set = (id, val, qs) => { if (val > 1) T[id] = { v: val, q: qs }; };
    set('neck', v(5, poor * 0.6 + feed * 0.9), [0, 1]); set('lower', v(5, sit * 0.7 + poor * 0.4 - 1), [1, 3]); set('hips', v(4.6, sit * 0.4), [4]); set('upper', v(3.2, feed * 0.8), [0]);
    if (R() < 0.45 * q + 0.1) set('pelvic', v(4), [5]); if (stress > 6) set('jaw', v(3, 1), [0]); if (R() < 0.3 * q) set('core', v(3), [4]);
    const lp = v(3.4, sit * 0.6 + poor * 0.3 - 1.2); if (lp > 1) P.lower = { v: lp, q: [2], pat: 1, chg: i > 25 ? 2 : 1, better: [1], worse: [2] };
    if (R() < 0.3) { const w = v(3); if (w > 0) P.arms = { v: w, q: [2], pat: 1, chg: 2, better: [1], worse: [0] }; }
    const t = Object.keys(T).length, p = Object.keys(P).length, date = addDays(today, -i);
    out.push({ id: 'x' + i, date, time: `20:${pad(c(n(0, 59), 0, 59))}`, at: pd(date).toISOString(), a: {
      comfort: c(8.6 - 4 * q - poor * 0.4 + n(-0.8, 0.8), 1, 10), energy: c(7.5 - 2.2 * q - poor * 0.7 + n(-1, 1), 1, 10), fatigue: c(3.2 + 2 * q + poor * 0.8 + n(-1, 1), 1, 10), rested: c(sleep / 2 - 1.6, 0, 4), feel: [sleep < 5.5 ? 0 : R() < 0.4 ? 2 : 3],
      t: T, tNone: !t, p: P, pNone: !p, press: c(1.7 * q + n(-0.6, 0.5), 0, 3), leak: c(1.3 * q + n(-0.7, 0.5), 0, 3), abdo: c(1.2 * q + n(-0.6, 0.6), 0, 3), tail: c(0.9 * q + n(-0.6, 0.6), 0, 3), bowel: c(1.1 * q + n(-0.7, 0.6), 0, 3), later: c(n(0, 2.2), 0, 2),
      stress, calm: c(10 - stress + n(-1, 1), 1, 10), hold: stress > 6 ? 2 : stress > 3 ? 1 : 0, relax: c(stress / 3 - 0.6, 0, 3), over: stress > 6 ? 3 : stress > 4 ? 1 : 0,
      sleep, sleepQ: c(sleep / 2 - 1.6 + n(-0.5, 0.5), 0, 4), water: c(n(4, 9), 0, 14), move: c(n(0, 3.6), 0, 4), sit, ex: [R() < 0.5 ? 1 : 2], feed, load: c(n(0.8, 3.6), 0, 4), flags: [], flagsNone: true, note: '' } });
  }
  return out;
}

const api = { AREAS, areaName, OPT, FLAGS, METRICS, PRACTICES, practice, dk, pd, addDays, diffDays, mean, avg, f1, list, plural, tensionOf, painOf, pelvicOf, topArea, byDay, areaStats, spearman, relationships, workingHard, weeks, weekReport, recommend, weeksSince, focus, monthReport, compare, example };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BJ = api;
})(typeof window !== 'undefined' ? window : globalThis);
