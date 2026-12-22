/* Body journal: screens, storage and interactions. Scoring and pattern-finding live in analysis.js. */
(() => {
'use strict';
const B = window.BJ, { AREAS, OPT, FLAGS, f1, addDays, pd, dk, areaName, plural } = B;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => dk(new Date());
const nowTime = () => new Date().toTimeString().slice(0, 5);
const fmt = (k, o = { weekday: 'short', month: 'short', day: 'numeric' }) => pd(k).toLocaleDateString(undefined, o);
const span = (a, b) => `${fmt(a, { month: 'short', day: 'numeric' })} – ${fmt(b, { month: 'short', day: 'numeric' })}`;
const clock = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
const rel = k => k === today() ? 'Today' : k === addDays(today(), -1) ? 'Yesterday' : fmt(k);
const monthName = k => pd(k + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const clone = o => JSON.parse(JSON.stringify(o));
const PATHS = { check: 'm5 12.5 4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6 6 18', left: 'M15 5l-7 7 7 7', right: 'm9 5 7 7-7 7', leaf: 'M5 19c0-8 5-14 15-15 0 10-6 15-14 15ZM5 19c3-4 6-7 10-9', heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z', edit: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5Z' };
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

/* ---------- state ---------- */
const S = { entries: {}, profile: {}, demo: null, loading: false, mode: 'local', slow: false, dead: false, drafts: {}, slot: null, map: { mode: 'freq', days: 30, a: null, b: null, cmp: 't' }, week: null, month: null, open: null, jf: 'all', locked: false };
const LS = 'bodyJournal.v1', LD = 'bodyJournal.drafts';
let local = { entries: {}, profile: null, seenWeek: '' }, lsOK = true;
try { local = { ...local, ...JSON.parse(localStorage.getItem(LS) || '{}') }; S.drafts = JSON.parse(localStorage.getItem(LD) || '{}') || {}; } catch (e) { lsOK = false; }
const saveLocal = () => { try { localStorage.setItem(LS, JSON.stringify(local)); lsOK = true; } catch (e) { lsOK = false; } };
let dT; const saveDrafts = () => { clearTimeout(dT); dT = 0; try { localStorage.setItem(LD, JSON.stringify(S.drafts)); } catch (e) {} };
const saveDraftsSoon = () => { clearTimeout(dT); dT = setTimeout(saveDrafts, 200); };
addEventListener('pagehide', () => dT && saveDrafts());

let cacheKey = null, cacheDays = [];
let rev = 0; const bump = () => { rev++; };
const all = () => S.demo || Object.values(S.entries);
const live = () => all().filter(e => !e.aside);
const byNewest = (a, b) => (b.date + b.time).localeCompare(a.date + a.time) || (b.at || '').localeCompare(a.at || '');
function days() { const k = rev + (S.demo ? 'd' : ''); if (k !== cacheKey) { cacheDays = B.byDay(live()); cacheKey = k; } return cacheDays; }
const prof = () => S.demo ? { birth: addDays(today(), -84), type: 'v' } : S.profile;

/* ---------- storage ----------
   On claude.ai the journal is kept in the viewer's own private part of the page's database.
   Anywhere else (The Daily Edit on a phone) it stays in this browser. Anything not yet
   confirmed by the database is also held locally and sent again later. */
let col = null, user = null, confirmed = false;
async function connect() {
  const use = window.claude && window.claude.use;
  if (!use) { S.entries = { ...local.entries }; S.profile = local.profile || {}; return; }
  S.loading = true; S.entries = { ...local.entries }; S.profile = local.profile || {};
  const slow = setTimeout(() => { S.slow = true; S.loading = false; bump(); render(); }, 10000);
  const settle = () => { clearTimeout(slow); S.slow = false; S.loading = false; };
  let db = null, id = null;
  try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); id = user && await user.id(); } catch (e) {}
  if (!db || !id) { settle(); bump(); softRender(); return; }
  S.mode = 'db';
  col = db.collection('data/users/' + id);
  col.onSnapshot(snap => {
    const seen = {}; let p = null;
    for (const d of snap.docs) { const v = d.data(); if (d.id === 'profile') p = v; else if (v && v.a && v.date) seen[d.id] = v; }
    if (!snap.metadata.fromCache) { settle(); confirmed = true; }
    S.entries = { ...seen };
    for (const k in local.entries) { const l = local.entries[k], s = seen[k]; if (!s || stamp(l) > stamp(s)) S.entries[k] = l; else if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) { delete local.entries[k]; saveLocal(); } }
    if (!local.profile) S.profile = p || {};
    bump(); softRender();
    if (confirmed) flush();
  }, () => { settle(); S.dead = true; col = null; bump(); softRender(); });
}
const stamp = e => e.editedAt || e.at || '';
let flushing = false;
async function flush() {
  if (!col || !confirmed || flushing) return; flushing = true;
  try {
    for (const k of Object.keys(local.entries)) { const e = local.entries[k]; await col.doc(k).set(clone(e)); if (local.entries[k] === e) { delete local.entries[k]; saveLocal(); } }
    if (local.profile) { const p = local.profile; await col.doc('profile').set(clone(p)); if (local.profile === p) { local.profile = null; saveLocal(); } }
  } catch (e) { S.failed = true; toast(e && e.code === 'quota_exceeded' ? 'Storage is full. This check-in is kept in this browser only. Export a backup.' : 'Kept in this browser for now. It will sync when the connection returns.'); }
  flushing = false; notice();
}
function putEntry(e) { S.entries[e.id] = e; local.entries[e.id] = e; saveLocal(); bump(); if (S.mode === 'db') flush(); else if (!lsOK) toast('This browser is blocking storage. Export a backup before you close the page.'); }
function putProfile(p) { S.profile = p; local.profile = p; saveLocal(); bump(); if (S.mode === 'db') flush(); }
addEventListener('online', flush);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { flush(); lockCheck(); if (S.day !== today()) { S.day = today(); softRender(); } } else hiddenAt = Date.now(); });

/* The Daily Edit's optional passcode also covers this page. */
let hiddenAt = 0;
function lockCheck() {
  let pin = null, ok = false;
  try { pin = JSON.parse(localStorage.getItem('dailyEdit.v1') || '{}').settings?.pin; if (hiddenAt && Date.now() - hiddenAt > 3e5) sessionStorage.removeItem('bodyOk'); ok = !!sessionStorage.getItem('bodyOk'); } catch (e) {}
  const was = S.locked; S.locked = !!pin && !ok; if (was !== S.locked) render();
}

/* ---------- small ui ---------- */
let tT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 4200); }
const btn = (a, label, cls = '', x = '') => `<button type="button" class="btn ${cls}" data-a="${a}" ${x}>${label}</button>`;
const inkOn = lv => lv >= 4 ? 'var(--hi)' : 'var(--ink)';
const level = v => v == null || v <= 0 ? 0 : Math.min(5, Math.ceil(v / 2));

/* ---------- body figure ----------
   One smooth silhouette per side; regions are simple shapes clipped to it. */
const mirror = p => p.map(([x, y]) => [200 - x, y]);
function smooth(p) {
  const n = p.length, r = v => Math.round(v * 10) / 10; let d = `M${p[0]}`;
  for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n]; d += `C${r(b[0] + (c[0] - a[0]) / 6)} ${r(b[1] + (c[1] - a[1]) / 6)} ${r(c[0] - (e[0] - b[0]) / 6)} ${r(c[1] - (e[1] - b[1]) / 6)} ${c[0]} ${c[1]}`; }
  return d + 'Z';
}
const HALF = [[107, 56], [108, 70], [114, 79], [128, 85], [138, 94], [136, 112], [133, 128], [130, 146], [124, 166], [122, 182], [127, 200], [136, 220], [140, 242], [138, 272], [132, 306], [126, 338], [127, 362], [122, 396], [115, 430], [117, 446], [115, 455], [106, 456], [104, 446], [106, 426], [107, 392], [106, 362], [106, 338], [104, 300], [101.5, 262]];
const ARM = [[132, 86], [143, 91], [150, 104], [153, 126], [156, 150], [162, 178], [167, 206], [172, 222], [172, 240], [166, 248], [160, 240], [159, 222], [155, 204], [148, 180], [142, 156], [137, 132], [133, 110]];
const TORSO = smooth([...HALF, ...mirror(HALF).reverse()]), ARMR = smooth(ARM), ARML = smooth(mirror(ARM));
const HEAD = 'M100 14C112 14 119 23 118.5 36C118 50 110 63 100 63C90 63 82 50 81.5 36C81 23 88 14 100 14Z', BUN = 'M88 14C86 4 94 0 100 0S114 4 112 14Z';
const REG = {
  front: [
    ['neck', 'M20 64H86C92 68 108 68 114 64H180V104C150 96 124 100 100 104C76 100 50 96 20 104Z', 100, 90],
    ['chest', 'M66 98C80 98 92 102 100 104C108 102 120 98 134 98V150C120 155 80 155 66 150Z', 100, 130],
    ['core', 'M60 150C80 155 120 155 140 150V204C126 218 74 218 60 204Z', 100, 186],
    ['hips', 'M40 200C70 216 130 216 160 200V262H40Z', 100, 224.5],
    ['pelvic', 'M81 231C92 228 108 228 119 231C117 249 110 263 100 272C90 263 83 249 81 231Z', 100, 247],
    ['legs', 'M40 262H92C96 268 104 268 108 262H160V470H40Z', 118, 318],
    ['jaw', 'M70 42C84 46 116 46 130 42V70H70Z', 100, 57],
  ],
  back: [
    ['neck', 'M20 62H180V106C150 96 124 98 100 102C76 98 50 96 20 106Z', 100, 88],
    ['upper', 'M60 98C76 98 92 100 100 102C108 100 124 98 140 98V152C124 156 76 156 60 152Z', 100, 131],
    ['lower', 'M60 152C76 156 124 156 140 152V198C124 202 76 202 60 198Z', 100, 182],
    ['hips', 'M40 198C76 202 124 202 160 198V222C130 212 112 214 100 224C88 214 70 212 40 222Z', 100, 215],
    ['glutes', 'M40 222C70 210 88 214 100 224C112 214 130 210 160 222V268C136 276 112 274 100 264C88 274 64 276 40 268Z', 121, 246],
    ['pelvic', 'M100 226C107 236 108 252 100 264C92 252 93 236 100 226Z', 100, 249],
    ['legs', 'M40 268C64 276 88 274 100 264C112 274 136 276 160 268V470H40Z', 118, 320],
  ],
};
let figN = 0;
/* paint(id) -> {fill, num, ink}; act makes the regions tappable. */
function figure(side, paint, act, label) {
  const id = 'fg' + (++figN), one = ([a, d, x, y], arms) => {
    const p = paint(a) || {}, fill = p.fill || 'var(--h0)';
    const shape = arms ? `<path class="reg" d="${ARMR}" fill="${fill}"/><path class="reg" d="${ARML}" fill="${fill}"/>` : `<g clip-path="url(#${id}${a === 'jaw' ? 'h' : a === 'neck' ? 'n' : 't'})"><path class="reg" d="${d}" fill="${fill}"/></g>`;
    const num = p.num != null && p.num !== '' ? `<text class="rnum" x="${x}" y="${y}" fill="${p.ink || 'var(--ink)'}">${esc(p.num)}</text>` : '';
    return `<g ${act ? `class="hit" role="button" tabindex="0" data-a="${act}" data-id="${a}" data-k="${side}${a}" aria-pressed="${!!p.on}"` : ''} aria-label="${esc(areaName(a))}${p.say ? ': ' + esc(p.say) : ''}"><title>${esc(areaName(a))}${p.say ? ': ' + esc(p.say) : ''}</title>${shape}${num}</g>`;
  };
  const hair = 'light-dark(#B79F8C,#6F5C4E)', R = REG[side];
  return `<figure><svg viewBox="22 -4 156 466" ${act ? 'role="group"' : 'role="img"'} aria-label="${esc(label || side + ' of body')}">
  <defs><clipPath id="${id}t"><path d="${TORSO}"/></clipPath><clipPath id="${id}n"><path d="${TORSO}"/><path d="${ARMR}"/><path d="${ARML}"/></clipPath><clipPath id="${id}h"><path d="${HEAD}"/></clipPath></defs>
  <path d="${BUN}" fill="${hair}"/>${side === 'front' ? `<path d="${HEAD}" fill="var(--h0)"/>` : ''}<path d="${TORSO}" fill="var(--h0)"/>
  ${one(['arms', '', 157, 172], true)}${R.map(r => one(r)).join('')}
  ${side === 'front' ? `<path d="M81 38C80 20 88 12 100 12S120 20 119 38C116 28 108 23 98 24C90 25 84 30 81 38Z" fill="${hair}"/>` : `<path d="M81 36C80 20 88 12 100 12S120 20 119 36C119 50 112 61 100 61S81 50 81 36Z" fill="${hair}"/>`}
  </svg><figcaption>${side === 'front' ? 'Front' : 'Back'}</figcaption></figure>`;
}
const bodies = (paint, act, label) => `<div class="bodies">${figure('front', paint, act, label && 'Front of body, ' + label)}${figure('back', paint, act, label && 'Back of body, ' + label)}</div>`;
const legend = (a, b, v = 'h', n = 5) => `<div class="scale"><span>${a}</span><div>${Array.from({ length: n }, (_, i) => `<i style="background:var(--${v}${i + 1})"></i>`).join('')}</div><span>${b}</span></div>`;

/* ---------- charts ---------- */
const CH = new Map(); let chN = 0;
/* series: [{name, color, k}], pts: day records. Gaps longer than 3 days break the line. */
function chart(title, pts, series, from, to, max = 10) {
  const id = 'ch' + (++chN); CH.set(id, { title, pts, series, from, to, max });
  return `${series.length > 1 ? `<div class="leg">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` : ''}<div class="chart" id="${id}"></div>
  <details><summary>See as a table</summary><div class="scroll"><table><thead><tr><th>Day</th>${series.map(s => `<th>${s.name}</th>`).join('')}</tr></thead><tbody>${pts.map(d => `<tr><td>${esc(fmt(d.date))}</td>${series.map(s => `<td>${f1(d[s.k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
function drawChart(el) {
  const c = CH.get(el.id); if (!c) return; const W = el.clientWidth, H = 210; if (!W) return;
  const L = 24, R = 40, T = 12, BT = 28, n = Math.max(1, B.diffDays(c.from, c.to)), X = k => L + (W - L - R) * B.diffDays(c.from, k) / n, Y = v => T + (H - T - BT) * (1 - v / c.max);
  let s = [0, 5, 10].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="0" y="${Y(v) + 4}">${v}</text>`).join('');
  const ticks = n <= 7 ? (W < 420 ? 2 : 3) : W < 420 ? 2 : 4; for (let i = 0; i <= ticks; i++) { const k = addDays(c.from, Math.round(n * i / ticks)); s += `<text x="${X(k)}" y="${H - 6}" text-anchor="${i ? i === ticks ? 'end' : 'middle' : 'start'}">${esc(fmt(k, { month: 'short', day: 'numeric' }))}</text>`; }
  const ends = [];
  for (const z of c.series) {
    const p = c.pts.filter(d => d[z.k] != null); if (!p.length) continue; let d = '', prev = null;
    p.forEach((q, i) => { const brk = !prev || B.diffDays(prev, q.date) > 3; d += `${brk ? 'M' : 'L'}${X(q.date).toFixed(1)} ${Y(q[z.k]).toFixed(1)}`; const nx = p[i + 1]; if (brk && (!nx || B.diffDays(q.date, nx.date) > 3)) s += `<circle cx="${X(q.date)}" cy="${Y(q[z.k])}" r="4" fill="${z.color}"/>`; prev = q.date; });
    const e = p[p.length - 1]; s += `<path d="${d}" fill="none" stroke="${z.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(e.date)}" cy="${Y(e[z.k])}" r="5" fill="${z.color}" stroke="var(--card)" stroke-width="2"/>`;
    ends.push({ x: X(e.date) + 10, y: Y(e[z.k]) + 4, v: f1(e[z.k]) });
  }
  if (ends.length < 2 || Math.abs(ends[0].y - ends[1].y) > 15) s += ends.map(e => `<text class="v" x="${e.x}" y="${e.y}">${e.v}</text>`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(c.title)}. Use left and right arrow keys to read values, or open the table below.">${s}<g class="cur"></g></svg>`;
  const svg = el.firstChild, cur = $('.cur', svg); let at = c.pts.length - 1;
  const show = i => { at = Math.max(0, Math.min(c.pts.length - 1, i)); const d = c.pts[at]; if (!d) return; const x = X(d.date);
    cur.innerHTML = `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - BT}" stroke="var(--taupe)"/>` + c.series.filter(z => d[z.k] != null).map(z => `<circle cx="${x}" cy="${Y(d[z.k])}" r="5" fill="${z.color}" stroke="var(--card)" stroke-width="2"/>`).join('');
    const t = $('#tip'), r = svg.getBoundingClientRect(); t.innerHTML = `${esc(fmt(d.date))}${c.series.map(z => `<br><b>${f1(d[z.k])}</b> ${z.name}`).join('')}`; t.classList.add('on');
    t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, r.left + x - t.offsetWidth / 2)) + 'px'; t.style.top = Math.max(8, r.top - t.offsetHeight - 4) + 'px'; };
  const hide = () => { cur.innerHTML = ''; $('#tip').classList.remove('on'); };
  const near = e => { const x = e.clientX - svg.getBoundingClientRect().left; let b = 0, g = 1e9; c.pts.forEach((d, i) => { const q = Math.abs(X(d.date) - x); if (q < g) { g = q; b = i; } }); show(b); };
  svg.onpointermove = near; svg.onpointerdown = near; svg.onpointerleave = hide; svg.onblur = hide;
  svg.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(at + (e.key === 'ArrowLeft' ? -1 : 1)); } };
}
const ro = new ResizeObserver(es => es.forEach(e => { if (e.target._w !== e.contentRect.width) { e.target._w = e.contentRect.width; drawChart(e.target); } }));
const bars = (rows, max, cls = '') => `<ul class="hb ${cls}">${rows.map(r => `<li><span>${esc(r.t)}</span><b>${r.n}</b><i><u style="width:${Math.max(r.v > 0 ? 2 : 0, r.v / max * 100)}%${r.c ? `;background:${r.c}` : ''}"></u></i>${r.m ? `<span class="m">${esc(r.m)}</span>` : ''}</li>`).join('')}</ul>`;

/* ---------- safety guidance ---------- */
const urgentCard = harm => `<section class="urgent" role="alert"><h2>Please get medical help now</h2><p>What you marked can be a sign of something serious after birth. Call your emergency number (911 in the US and Canada, 999 in the UK, 112 in the EU) or go to the emergency room. Say that you recently gave birth.</p>${harm !== false ? '<p>If you have thoughts of harming yourself or your baby, you deserve support right away. In the US, call or text <a href="tel:988">988</a>, or call the National Maternal Mental Health Hotline at <a href="tel:18338526262">1-833-852-6262</a>. Both are free and open 24/7.</p>' : ''}</section>`;
const safety = open => `<details class="card" ${open ? 'open' : ''}><summary><b>When to get medical care</b></summary>
  <p class="small muted">This journal helps you notice and describe what you feel. It cannot examine you, diagnose you or tell you that something is fine.</p>
  <div class="grid g2" style="margin-top:14px"><div><h3>Get emergency care now</h3><ul class="small" style="display:grid;gap:8px;margin-top:8px">${FLAGS.map(f => `<li>${esc(f.t)}</li>`).join('')}</ul><p class="small" style="margin-top:10px">Call 911 in the US and Canada, 999 in the UK or 112 in the EU, and say you recently gave birth. These signs matter for a full year after birth. For thoughts of self-harm in the US, call or text 988.</p></div>
  <div><h3>Call your provider soon</h3><ul class="small" style="display:grid;gap:8px;margin-top:8px"><li>Pain that is getting worse, wakes you, or stops you doing everyday things</li><li>Pelvic heaviness, or a bulge you can see or feel</li><li>Leaking urine or stool that isn’t improving</li><li>Burning when you pee, or bowel movements that stay painful</li><li>A sore, hot or red area on a breast</li><li>Low mood, worry or overwhelm on most days for two weeks</li><li>Anything that worries you, even if it isn’t listed here</li></ul></div></div></details>`;

/* ---------- home ---------- */
const doneToday = () => live().filter(e => e.date === today()).sort(byNewest);
const latest = () => live().sort(byNewest)[0];
function resumeCard() { const d = S.drafts.new; return d && !S.demo && Object.keys(d.a).length ? `<div class="note" style="margin-bottom:16px"><span>You have an unfinished check-in from ${esc(rel(d.started).toLowerCase())}.</span><span class="row"><button class="link" data-a="start">Continue</button><button class="link" data-a="dropDraft">Discard</button></span></div>` : ''; }
const paintEntry = (e, k) => id => { const t = e?.a.t?.[id]?.v, p = e?.a.p?.[id]?.v, v = k === 't' ? t : k === 'p' ? p : t == null && p == null ? null : Math.max(t ?? 0, p ?? 0), lv = level(v); return { fill: `var(--h${lv})`, num: v || '', ink: inkOn(lv), say: v ? `${v} out of 10` : 'nothing marked' }; };
function insight() {
  const ds = days(), W = B.weeks(ds, today()); if (!W.length) return null;
  const done = [...W].reverse().find(w => w.done && w.ready), cur = W[W.length - 1], w = done && B.diffDays(done.end, today()) <= 7 ? done : cur.ready ? cur : null;
  if (!w) return { t: `Your first insight arrives after three days of check-ins`, d: `You have ${cur.n} so far this week.`, w: null };
  const r = B.weekReport(ds, W, w.i, prof(), today()), g = r.good[0] || r.quiet[0], c = r.care[0], fresh = w.done && local.seenWeek !== w.start && !S.demo;
  return { t: fresh ? `Your week ${w.i + 1} summary is ready` : `${g.t}`, d: fresh ? `${g.t}. ${g.d}` : g.d, c: c ? `Keep an eye on: ${c.t.charAt(0).toLowerCase() + c.t.slice(1)}.` : '', w: w.i };
}
function vHome() {
  const td = doneToday(), e = latest(), ds = days(), wk = B.weeksSince(prof(), today());
  const strip = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6)), has = new Set(ds.map(d => d.date));
  const hour = new Date().getHours(), hi = hour < 5 || hour >= 17 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon';
  const top = e && B.topArea(e.a), T = e && B.tensionOf(e.a), P = e && B.painOf(e.a), I = insight();
  const when = e ? (e.date === today() ? `Today, ${clock(e.time)}` : `${rel(e.date)}, ${clock(e.time)}`) : '';
  const stat = (l, v, max, g, sub) => `<div class="stat"><span>${l}</span><b>${v == null ? '–' : max ? f1(v).replace('.0', '') : v}${max && v != null ? '<small> / 10</small>' : ''}</b>${max ? `<div class="meter ${g || ''}"><i style="width:${(v || 0) * 10}%"></i></div>` : ''}${sub ? `<span>${sub}</span>` : ''}</div>`;
  const flagged = e && e.date >= addDays(today(), -1) && (e.a.flags || []).length;
  return `${flagged ? urgentCard(e.a.flags.includes('harm')) + '<br>' : ''}${resumeCard()}
  <section class="hero"><div class="go"><div><p class="muted">${hi}. ${esc(new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}</p><h1 style="margin-top:8px">${td.length ? 'You’ve checked in today' : 'How does your body feel today?'}</h1></div>
    <p>${td.length ? `Saved at ${esc(clock(td[0].time))}${td.length > 1 ? `, your ${td.length === 2 ? 'second' : td.length + 'th'.replace('3th', '3rd')} today` : ''}. You can add another if things change.` : 'A two to three minute scan, one tap at a time. Skip anything you like.'}${wk != null ? ` You are ${plural(wk, 'week')} postpartum.` : ''}</p>
    ${btn('start', td.length ? 'Add another check-in' : 'Start today’s check-in', 'big')}
    ${ds.length ? `<ul class="dots7" aria-label="Last seven days">${strip.map(k => `<li class="${has.has(k) ? 'y' : ''} ${k === today() ? 't' : ''}"><i>${has.has(k) ? ic('check') : ''}</i><span aria-hidden="true">${esc(fmt(k, { weekday: 'narrow' }))}</span><span class="sr">${esc(fmt(k))}: ${has.has(k) ? 'checked in' : 'no check-in'}</span></li>`).join('')}</ul>` : `<button class="link" style="text-align:start" data-a="demo">See an example with seven weeks of entries</button>`}</div>
    <div>${bodies(paintEntry(e), null, e ? 'latest check-in' : 'no check-ins yet')}<p class="small muted" style="text-align:center;margin-top:6px">${e ? `${esc(when)}. <a href="#map">Open the tension map</a>` : 'Your tension and pain will colour this map.'}</p></div></section>
  ${e ? `<section class="stats" aria-label="Latest check-in">${stat('Overall tension', T, 10)}${stat('Current pain', P, 10)}<div class="stat wide"><span>Most affected area</span><b class="w">${top ? esc(areaName(top.id)) : 'Nothing marked'}</b>${top ? `<span>${top.t ? `Tension ${top.t}` : ''}${top.t && top.p ? ', ' : ''}${top.p ? `${top.t ? 'pain' : 'Pain'} ${top.p}` : ''}</span>` : ''}</div>${stat('Stress', e.a.stress, 10)}${stat('Energy', e.a.energy, 10, 'g')}</section>` : '<br>'}
  <div class="grid ${e ? 'g2' : ''}">${I ? `<section class="card sg"><p class="small muted">Weekly insight</p><h2 style="margin-top:4px">${esc(I.t)}</h2><p>${esc(I.d)}</p>${I.c ? `<p style="margin-top:8px">${esc(I.c)}</p>` : ''}${I.w != null ? `<button class="link" data-a="week" data-n="${I.w}">Read week ${I.w + 1}</button>` : ''}</section>` : ''}
  ${e ? firstPractice() : ''}<div class="span">${safety(false)}</div></div>`;
}
function firstPractice() {
  const r = B.recommend(days(), prof(), today()); if (r.urgent || !r.items.length) return '';
  const { p, why } = r.items[0];
  return `<section class="card"><p class="small muted">A gentle idea, about ${p.min} min</p><h2 style="margin-top:4px">${p.t}</h2><p>${esc(why)} ${p.how}</p><a class="link" style="display:inline-flex;align-items:center" href="#scan">More ideas for today</a></section>`;
}

/* ---------- daily scan ---------- */
const STEPS = [['Body and energy', 'How are you arriving?'], ['Tension', 'Where are you holding tension?'], ['Pain', 'Does anything hurt?'], ['Pelvic health', 'A gentle pelvic check'], ['Nervous system', 'How settled do you feel?'], ['Your day', 'Sleep, movement and load'], ['Finish', 'Anything else to note?']];
const D = () => S.drafts[S.slot];
const slider = (k, q, lo, hi, max = 10, min = 1, val = D().a[k], key = k) => `<div class="q"><label class="ql" for="s-${key}"><span>${q}</span><output id="o-${key}" class="${val == null ? 'no' : ''}">${val == null ? 'Slide to rate' : val}</output></label><input type="range" id="s-${key}" data-s="${key}" min="${min}" max="${max}" step="1" value="${val ?? Math.round((min + max) / 2)}" class="${val == null ? 'no' : ''}" style="--v:${val == null ? 0 : (val - min) / (max - min) * 100}%" ${val == null ? 'aria-valuetext="Not rated yet"' : ''}><div class="ends"><span>${lo}</span><span>${hi}</span></div></div>`;
const chips = (opts, cur, a, x, multi) => `<div class="chips">${opts.map((o, i) => `<button type="button" class="chip" data-a="${a}" ${x} data-n="${i}" data-c="${a}${x.replace(/[^a-z]/gi, '')}${i}" aria-pressed="${multi ? (cur || []).includes(i) : cur === i}">${o}</button>`).join('')}</div>`;
const ask = (k, q, opts = OPT[k], multi) => `<fieldset class="q"><legend class="ql">${q}</legend>${chips(opts, D().a[k], multi ? 'multi' : 'one', `data-f="${k}"`, multi)}</fieldset>`;
const prevEntry = () => live().filter(e => e.id !== D().id && Object.keys(e.a.t || {}).length + Object.keys(e.a.p || {}).length).sort(byNewest)[0];

function areaStep(f) {
  const a = D().a, sel = a[f] || {}, none = a[f + 'None'], ids = AREAS.filter(x => f === 'p' || !x.painOnly), pe = prevEntry(), can = pe && Object.keys(pe.a[f] || {}).length && !Object.keys(sel).length && !none;
  const paint = id => { const x = sel[id], lv = x ? Math.max(1, level(x.v)) : 0; return f === 't' && (id === 'arms' || id === 'chest') ? { say: 'not part of the tension scan' } : { fill: x ? `var(--h${x.v == null ? 2 : lv})` : 'var(--h0)', num: x ? x.v ?? '·' : '', ink: inkOn(lv), on: !!x, say: x ? x.v == null ? 'selected' : `${x.v} out of 10` : '' }; };
  const verb = f === 't' ? 'tense' : 'painful';
  return `<p class="muted">Tap each ${verb} area on the body or in the list. Leave the rest alone.</p>
  <div class="card" style="margin:14px 0">${bodies(paint, 'area', 'tap an area')}</div>
  <div class="chips"><button type="button" class="chip" data-a="none" data-f="${f}" aria-pressed="${!!none}">${f === 't' ? 'No tension today' : 'No pain today'}</button>${ids.map(x => `<button type="button" class="chip" data-a="area" data-id="${x.id}" data-c="ar${x.id}" aria-pressed="${!!sel[x.id]}">${x.name}</button>`).join('')}</div>
  ${can ? `<button type="button" class="link" data-a="same" data-f="${f}">Use the same areas as last time</button>` : ''}
  <div id="areas">${ids.filter(x => sel[x.id]).map(x => f === 't' ? tCard(x, sel[x.id]) : pCard(x, sel[x.id])).join('')}</div>`;
}
const cardHead = x => `<header><h3>${x.name}</h3><button type="button" class="ib" data-a="area" data-id="${x.id}" aria-label="Remove ${x.name}">${ic('x')}</button></header>`;
const tCard = (x, v) => `<section class="area" id="card-${x.id}">${cardHead(x)}${slider(null, 'Tension', 'None', 'Very strong', 10, 0, v.v, 't.' + x.id)}<p class="sub">It feels</p>${chips(OPT.tq, v.q, 'sub', `data-f="t" data-id="${x.id}" data-p="q" data-m="1"`, true)}</section>`;
const pCard = (x, v) => { const s = (p, m) => `data-f="p" data-id="${x.id}" data-p="${p}"${m ? ' data-m="1"' : ''}`; return `<section class="area" id="card-${x.id}">${cardHead(x)}${slider(null, 'Pain', 'None', 'Worst', 10, 0, v.v, 'p.' + x.id)}<p class="sub">The pain is</p>${chips(OPT.pq, v.q, 'sub', s('q', 1), true)}<p class="sub">Compared with recent days</p>${chips(OPT.chg, v.chg, 'sub', s('chg'))}
  <details data-d="${x.id}" ${S.more === x.id || v.pat != null || (v.better || []).length || (v.worse || []).length ? 'open' : ''}><summary>What changes it (optional)</summary><p class="sub">Timing</p>${chips(OPT.pat, v.pat, 'sub', s('pat'))}<p class="sub">Feels better with</p>${chips(OPT.trig, v.better, 'sub', s('better', 1), true)}<p class="sub">Feels worse with</p>${chips(OPT.trig, v.worse, 'sub', s('worse', 1), true)}</details></section>`; };
const stepper = (k, q, unit, st, val) => `<div class="q"><p>${q}</p><div class="stepper"><button type="button" class="ib" data-a="step" data-f="${k}" data-n="${-st}" data-c="${k}m" aria-label="Less">−</button><b aria-live="polite">${val == null ? '–' : `${val} ${unit}`}</b><button type="button" class="ib" data-a="step" data-f="${k}" data-n="${st}" data-c="${k}p" aria-label="More">+</button></div></div>`;
function stepBody(i) {
  const d = D(), a = d.a;
  if (i === 0) return slider('comfort', 'Overall body comfort', 'Very uncomfortable', 'Comfortable') + slider('energy', 'Energy', 'Empty', 'Full') + slider('fatigue', 'Physical fatigue', 'None', 'Exhausted') + ask('rested', 'How rested do you feel?') + ask('feel', 'My body feels', OPT.feel, true);
  if (i === 1) return areaStep('t');
  if (i === 2) return areaStep('p');
  if (i === 3) return `<p class="muted">These are common after birth and worth tracking. Skip any you’d rather not answer.</p>${ask('press', 'Pelvic pressure or heaviness', OPT.sev)}${ask('leak', 'Urine leaking')}${ask('abdo', 'Belly or core discomfort', OPT.sev)}${ask('tail', 'Tailbone discomfort', OPT.sev)}${ask('bowel', 'Bowel movements')}${ask('later', 'Do symptoms grow as the day goes on?')}`;
  if (i === 4) return slider('stress', 'Stressed or overwhelmed', 'Not at all', 'Extremely') + slider('calm', 'Calm and regulated', 'Not at all', 'Deeply') + ask('hold', 'Did you catch yourself holding tension?') + ask('relax', 'Relaxing your body right now is') + ask('over', 'Do you feel overstimulated?');
  if (i === 5) return stepper('sleep', 'Sleep in the last 24 hours, naps included', 'h', 0.5, a.sleep) + ask('sleepQ', 'Sleep quality') + stepper('water', 'Water so far today', 'glasses', 1, a.water) + ask('move', 'Movement today') + ask('sit', 'Time sitting today') + ask('ex', 'Exercise or stretching', OPT.ex, true) + ask('feed', 'Body position while feeding baby') + ask('load', 'Physical demands of the day');
  const w = d.when;
  return `<fieldset class="q"><legend class="ql">Any of these in the last day?</legend><p class="small muted" style="margin:-4px 0 10px">Warning signs that need medical care.</p><div class="chips"><button type="button" class="chip" data-a="flagNone" aria-pressed="${!!a.flagsNone}">None of these</button>${FLAGS.map(f => `<button type="button" class="chip" style="border-radius:18px" data-a="flag" data-id="${f.id}" data-c="fl${f.id}" aria-pressed="${(a.flags || []).includes(f.id)}">${esc(f.t)}</button>`).join('')}</div></fieldset>${(a.flags || []).length ? urgentCard(a.flags.includes('harm')) : ''}
  <div class="q"><label class="ql" for="f-note">Note for yourself</label><textarea id="f-note" data-i="note" placeholder="What helped, what was hard, what to ask your therapist">${esc(a.note || '')}</textarea></div>
  <div class="q"><p>Date and time</p>${w ? `<div class="grid" style="grid-template-columns:1fr 1fr"><label class="f">Date<input type="date" id="f-date" data-i="date" max="${today()}" value="${esc(w.date)}"></label><label class="f">Time<input type="time" id="f-time" data-i="time" value="${esc(w.time)}"></label></div>` : `<div class="row"><span class="muted">Saved with the time you finish.</span><button type="button" class="link" data-a="when">Log for another day</button></div>`}</div>
  ${missing(a)}`;
}
function missing(a) { const m = []; if (a.comfort == null && a.energy == null && a.fatigue == null) m.push(0); if (B.tensionOf(a) == null) m.push(1); if (B.painOf(a) == null) m.push(2); if (B.pelvicOf(a) == null) m.push(3); if (a.stress == null && a.calm == null) m.push(4); if (a.sleep == null) m.push(5); return m.length ? `<div class="q"><p>Skipped or unrated</p><div class="chips">${m.map(i => `<button type="button" class="chip" data-a="goStep" data-n="${i}">${STEPS[i][0]}</button>`).join('')}</div><p class="small muted" style="margin:10px 0 0">You can save without these. They’ll be left out of your averages.</p></div>` : ''; }
function vWizard() {
  const d = D(), i = d.step, last = i === STEPS.length - 1, edit = S.slot === 'edit';
  return `<div class="wiz"><div class="row" style="justify-content:space-between"><p class="muted">${edit ? `Editing ${esc(rel(d.orig.date))}, ${esc(clock(d.orig.time))}` : `${STEPS[i][0]}, step ${i + 1} of ${STEPS.length}`}</p><button type="button" class="link" data-a="leave">${edit ? 'Cancel edit' : 'Save for later'}</button></div>
  <div class="steps">${STEPS.map((s, j) => `<button type="button" class="${j < i ? 'd' : ''}" data-a="goStep" data-n="${j}" aria-label="Step ${j + 1}: ${s[0]}" ${j === i ? 'aria-current="step"' : ''}><i></i></button>`).join('')}</div>
  <h1 id="stepT" tabindex="-1" style="margin-bottom:14px">${STEPS[i][1]}</h1>${stepBody(i)}
  <div class="bar"><button type="button" class="btn soft" data-a="goStep" data-n="${i - 1}" ${i ? '' : 'disabled'}>Back</button><span class="row">${edit && !last ? btn('save', 'Save changes', 'soft') : ''}${last ? btn('save', edit ? 'Save changes' : 'Save check-in') : btn('goStep', 'Next', '', `data-n="${i + 1}"`)}</span></div></div>`;
}
function vScan() {
  if (S.slot) return vWizard();
  const td = doneToday(), r = B.recommend(days(), prof(), today()), L = days()[days().length - 1], old = L && L.date < addDays(today(), -2);
  return `<div class="top"><div><h1>Daily body scan</h1><p>${td.length ? `${plural(td.length, 'check-in')} saved today.` : 'Seven short steps, about two to three minutes.'}</p></div>${btn('start', td.length ? 'Add another check-in' : 'Start today’s check-in')}</div>${resumeCard()}
  <div class="grid">${td.map(e => `<section class="card">${entryHead(e)}${entryBody(e)}</section>`).join('') || `<section class="card"><h2>What you’ll go through</h2><div class="hb" style="gap:0">${STEPS.map(s => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${s[0]}</span><span class="muted">${s[1]}</span></div>`).join('')}</div></section>`}
  ${r.urgent ? urgentCard(L.flags.includes('harm')) : r.items.length && !old ? `<section><h2 style="margin:12px 0 6px">Gentle ideas for ${L.date === today() ? 'today' : 'now'}</h2><p class="muted" style="margin-bottom:14px">Chosen from ${L.date === today() ? 'today’s check-in' : `your check-in on ${esc(fmt(L.date))}`}.${r.hold ? ' Your symptoms were stronger or worsening, so these are rest-based only. Please tell your provider if that continues.' : r.early ? ' You’re early in recovery, so these stay very light.' : ''}</p><ul class="prac">${r.items.map(({ p, why }) => `<li><span class="small muted">${p.kind}, about ${p.min} min</span><h3>${p.t}</h3><p class="small muted">${esc(why)}</p><p>${p.how}</p>${p.stop ? `<p class="small muted">${p.stop}</p>` : ''}</li>`).join('')}</ul><p class="small muted" style="margin-top:12px">Follow your own provider’s advice first, especially after a cesarean, a tear or a complicated birth. Stop anything that increases pain, heaviness, leaking or bleeding.</p></section>` : ''}
  ${safety(false)}</div>`;
}

/* ---------- map ---------- */
const MODES = { freq: ['Most often tense', 'How often you marked tension'], pain: ['Highest pain', 'Average pain over all days, counting pain-free days as 0'], ease: ['Improving', 'Areas that eased by 0.75 points or more between the first and second half'], linger: ['Persisting', 'Areas present on most recent days, or becoming more frequent'] };
function vMap() {
  const M = S.map, ds = days().filter(d => !M.days || d.date > addDays(today(), -M.days));
  if (!days().length) return emptyView('Body tension map', 'After your first check-in, this map shows where tension and pain gather, and which areas are easing.');
  const st = B.areaStats(ds), need = M.mode === 'ease' || M.mode === 'linger', enough = !need || ds.length >= 6;
  const val = { freq: a => a.freqT * 10, pain: a => a.p, ease: a => a.easing ? -a.delta : 0, linger: a => a.lingering || a.rising ? Math.max(a.s2, 2) : 0 }[M.mode];
  const rows = st.map(a => ({ a, v: enough ? val(a) : 0 })).filter(r => r.v > 0.05).sort((x, y) => y.v - x.v);
  const paint = id => { const a = st.find(x => x.id === id), v = enough ? val(a) : 0, lv = M.mode === 'ease' ? v <= 0 ? 0 : v < 1.5 ? 1 : v < 2.5 ? 2 : 3 : level(v); return { fill: lv ? `var(--${M.mode === 'ease' ? 'g' : 'h'}${lv})` : 'var(--h0)', ink: M.mode === 'ease' ? lv === 3 ? 'var(--hi)' : 'var(--ink)' : inkOn(lv), num: v > 0.05 ? M.mode === 'freq' ? Math.round(v * 10) + '%' : f1(v) : '', say: v > 0.05 ? M.mode === 'freq' ? `tense on ${Math.round(v * 10)}% of days` : f1(v) : 'none' }; };
  const row = ({ a, v }) => M.mode === 'freq' ? { t: a.name, n: Math.round(v * 10) + '%', v, m: `Average tension ${f1(a.t)}` } : M.mode === 'pain' ? { t: a.name, n: f1(v), v, m: `Marked on ${plural(a.pDays, 'day')}` } : M.mode === 'ease' ? { t: a.name, n: '−' + f1(v), v: v * 2, m: `From ${f1(a.s1)} to ${f1(a.s2)}` } : { t: a.name, n: Math.round(a.f2 * 100) + '%', v: a.f2 * 10, m: `${a.rising ? 'Building' : 'Holding steady'}: ${Math.round(a.f1 * 100)}% of earlier days, ${Math.round(a.f2 * 100)}% of recent days` };
  const seg = (o, cur, k) => `<div class="seg" role="group">${o.map(([v, l]) => `<button type="button" data-a="mapSet" data-f="${k}" data-v="${v}" data-c="ms${k}${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  const es = live().sort(byNewest), A = es.find(e => e.id === M.a) || es[1], Z = es.find(e => e.id === M.b) || es[0];
  const pick = (k, cur, l) => `<label class="f">${l}<select id="cmp-${k}" data-m="${k}">${es.map(e => `<option value="${esc(e.id)}" ${cur && e.id === cur.id ? 'selected' : ''}>${esc(rel(e.date))}, ${esc(clock(e.time))}</option>`).join('')}</select></label>`;
  const diffs = A && Z ? AREAS.map(x => { const g = e => e.a[M.cmp]?.[x.id]?.v ?? 0; return { x, a: g(A), b: g(Z) }; }).filter(r => r.a || r.b).sort((p, q) => Math.abs(q.b - q.a) - Math.abs(p.b - p.a)) : [];
  return `<div class="top"><div><h1>Body tension map</h1><p>${plural(ds.length, 'day')} of check-ins in this view.</p></div></div>
  <div class="grid" style="margin-bottom:16px">${seg([[7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All']], M.days, 'days')}${seg(Object.entries(MODES).map(([k, v]) => [k, v[0]]), M.mode, 'mode')}</div>
  <div class="grid g2"><section class="card">${bodies(paint, null, MODES[M.mode][0])}${M.mode === 'ease' ? legend('A little easier', 'Much easier', 'g', 3) : M.mode === 'freq' ? legend('Rarely', 'Every day') : legend('Mild', 'Strong')}</section>
  <section class="card"><h2>${MODES[M.mode][0]}</h2><p class="small muted">${MODES[M.mode][1]}.</p><div style="margin-top:16px">${!enough ? `<p>Needs at least six days of check-ins in this period to compare earlier and later days. You have ${ds.length}.</p>` : rows.length ? bars(rows.map(row), 10, M.mode === 'ease' ? 'g' : '') : `<p>${M.mode === 'ease' ? 'No area has clearly eased in this period yet.' : 'Nothing to show here for this period.'}</p>`}</div></section>
  <section class="card span"><h2>Compare two check-ins</h2>${es.length < 2 ? '<p>Save a second check-in to compare them side by side.</p>' : `<div class="grid">${seg([['t', 'Tension'], ['p', 'Pain']], M.cmp, 'cmp')}<div class="grid g2"><div class="grid">${pick('a', A, 'Earlier')}${bodies(paintEntry(A, M.cmp), null, rel(A.date))}</div><div class="grid">${pick('b', Z, 'Later')}${bodies(paintEntry(Z, M.cmp), null, rel(Z.date))}</div></div>
  ${diffs.length ? `<ul class="hb" style="gap:0">${diffs.map(r => `<li style="padding:9px 0;border-bottom:1px solid var(--line)"><span>${r.x.name}</span><span>${r.a} → ${r.b} ${r.a === r.b ? '<span class="muted">same</span>' : `<span class="${r.b < r.a ? 'up' : 'dn'}">${r.b < r.a ? 'easier' : 'stronger'}</span>`}</span></li>`).join('')}</ul>` : '<p>Neither check-in marked anything here.</p>'}</div>`}</section></div>`;
}

/* ---------- week ---------- */
const emptyView = (t, d) => `<div class="top"><h1>${t}</h1></div><section class="card bl" style="display:grid;gap:20px;justify-items:center;text-align:center;padding:32px 20px"><div style="width:min(300px,100%)">${bodies(() => ({}))}</div><p style="max-width:46ch">${d}</p><div class="row" style="justify-content:center">${btn('start', 'Start a check-in')}${days().length ? '' : `<button class="link" data-a="demo">See an example</button>`}</div></section>`;
function find(l, icon, cls) { return `<ul class="find ${cls}">${l.map(x => `<li>${ic(icon)}<div><b>${esc(x.t)}</b><p>${x.date ? esc(fmt(x.date)) + '. ' : ''}${esc(x.d)}</p></div></li>`).join('')}</ul>`; }
const cutText = p => p.x === 'posture' ? (p.cut <= 1 ? 'mixed or strained' : 'strained') : p.x === 'sleep' ? `${p.cut} h or more` : p.x === 'stress' ? `stress ${f1(p.cut).replace('.0', '')} or higher` : OPT[p.x]?.[Math.round(p.cut)] ? `“${OPT[p.x][Math.round(p.cut)]}” or above` : '';
function vWeek() {
  const ds = days(), W = B.weeks(ds, today());
  if (!W.length) return emptyView('Weekly insights', 'Your check-ins are read together every seven days, starting from your first one. Four days in a week is enough for a full summary, and an early look appears after three.');
  let i = S.week; if (i == null || !W[i]) { const d = [...W].reverse().find(w => w.ready && w.done); const c = W[W.length - 1]; i = c.ready ? c.i : d ? d.i : c.i; if (d && d.i === c.i - 1 && c.n < 4) i = d.i; }
  const w = W[i]; if (w.done && w.ready && !S.demo && local.seenWeek < w.start) { local.seenWeek = w.start; saveLocal(); }
  const head = `<div class="top"><div><h1>Weekly insights</h1><p>Week ${i + 1}, ${esc(span(w.start, w.end))}. ${w.done ? `${w.n} of 7 days logged.` : `In progress, ${w.n} of 7 days logged. The full summary arrives ${esc(fmt(addDays(w.end, 1)))}.`}</p></div><div class="row"><button class="ib" data-a="week" data-n="${i - 1}" ${i ? '' : 'disabled style="opacity:.3"'} aria-label="Previous week">${ic('left')}</button><button class="ib" data-a="week" data-n="${i + 1}" ${W[i + 1] ? '' : 'disabled style="opacity:.3"'} aria-label="Next week">${ic('right')}</button></div></div>`;
  if (!w.ready) return head + `<section class="card"><h2>${w.done ? 'Too few check-ins to summarize' : 'A few more days to go'}</h2><p>${w.done ? `This week has ${plural(w.n, 'day')} logged. A summary needs four, so that one unusual day doesn’t tell the whole story.` : `An early look appears after three days of check-ins. You have ${w.n}.`}</p></section>`;
  const r = B.weekReport(ds, W, i, prof(), today()), H = r.work;
  const delta = k => { const c = r.cmp.find(x => x.k === k); return !c ? '' : !c.good ? '<span>About the same</span>' : `<span class="${c.good > 0 ? 'up' : 'dn'}">${c.d > 0 ? 'Up' : 'Down'} ${f1(Math.abs(c.d))}</span>`; };
  const st = (l, v, k) => `<div class="stat"><span>${l}</span><b>${f1(v)}<small> / 10</small></b>${delta(k)}</div>`;
  const pv = r.pelvicCmp;
  return head + `${r.urgent.length ? urgentCard(r.urgent.includes('harm')) + '<br>' : ''}
  <section class="stats" style="margin-top:0">${st('Average tension', r.tension, 'tension')}${st('Average pain', r.pain, 'pain')}${st('Pelvic symptoms', r.pelvic, 'pelvic')}<div class="stat"><span>Average stress</span><b>${f1(B.avg(r.cur, 'stress'))}<small> / 10</small></b>${delta('stress')}</div><div class="stat wide"><span>Most affected</span><b class="w">${esc(r.top[0]?.name || 'Nothing marked')}</b>${r.top[0] ? `<span>${r.top[0].onDays} of ${r.top[0].days} days</span>` : ''}</div></section>
  <div class="grid g2">
  <section class="card sg"><h2>What improved</h2>${r.good.length ? find(r.good, 'leaf', 'good') : `<p>No clear change this week. ${r.prev ? 'Steady is still information.' : 'Once there are two weeks to compare, progress shows up here.'}</p>`}<h3 style="margin:20px 0 0">Easy to overlook</h3>${find(r.quiet, 'heart', 'good')}</section>
  <section class="card bl"><h2>What needs attention</h2>${r.care.length ? find(r.care, 'heart', 'care') : '<p>Nothing stood out as persistent or increasing in what you logged.</p>'}</section>
  <section class="card span"><h2>Pain and tension this week</h2>${chart('Pain and tension this week', r.cur, [{ name: 'Tension', color: 'var(--c1)', k: 'tension' }, { name: 'Pain', color: 'var(--c2)', k: 'pain' }], w.start, w.end)}${pv ? `<p class="small" style="margin-top:6px">Pelvic symptoms: ${pv.good > 0 ? 'easing' : pv.good < 0 ? 'increasing' : 'about the same'}, ${f1(pv.a)} to ${f1(pv.b)} (${r.basis}).</p>` : ''}</section>
  <section class="card span"><h2>Emerging patterns</h2><p class="muted small">From ${plural(r.relDays, 'day')} of check-ins up to ${esc(fmt(w.end < today() ? w.end : today()))}. Two things happening on the same days doesn’t mean one causes the other. Both may simply be changing as you recover.</p>
    ${r.relDays < 7 ? '<p>Patterns need at least seven days of check-ins.</p>' : r.rel.found.map(p => `<article class="pat"><header><h3>${p.topic}</h3><span class="tag">${p.strength}, ${p.n} days</span></header><div class="two"><div><h4>What your entries show</h4><p style="margin-bottom:10px">Average ${p.yn} was ${p.mh > p.ml ? 'higher' : 'lower'} on ${p.hi}${cutText(p) ? ` (${esc(cutText(p))})` : ''}.</p>${bars([{ t: `${p.lo.charAt(0).toUpperCase() + p.lo.slice(1)} (${p.nl})`, n: f1(p.ml), v: p.ml }, { t: `${p.hi.charAt(0).toUpperCase() + p.hi.slice(1)} (${p.nh})`, n: f1(p.mh), v: p.mh }], 10)}</div><div class="may"><h4>A possible explanation</h4><p>${p.why}</p></div></div></article>`).join('') || '<p>No clear link stood out this time.</p>'}
    ${H.hard.length || H.pair ? `<article class="pat"><header><h3>Areas working hard</h3><span class="tag">Last ${r.workDays} days logged</span></header><div class="two"><div><h4>What your entries show</h4><ul style="display:grid;gap:6px">${H.hard.map(a => `<li>${a.name} was marked on ${a.onDays} of ${a.days} days, averaging ${f1(a.sOn)}.</li>`).join('')}${H.pair ? `<li>${areaName(H.pair.a)} and ${areaName(H.pair.b).charAt(0).toLowerCase() + areaName(H.pair.b).slice(1)} were both at 4 or more on ${H.pair.both} days.</li>` : ''}</ul></div><div class="may"><h4>A possible explanation</h4><p>Areas that stay tense most days may be doing extra work while others recover their strength. Only a hands-on assessment can tell, so this is a good question for your physical therapist.</p></div></div></article>` : ''}
    ${r.rel.clear.length ? `<p class="small muted" style="margin-top:12px">Also checked, with no clear link: ${esc(r.rel.clear.map(s => s.charAt(0).toLowerCase() + s.slice(1)).join('; '))}.</p>` : ''}</section>
  <section class="card sg span"><h2>${w.done ? 'Your focus for the next week' : 'Three gentle priorities'}</h2><ol class="foc">${r.focus.map(f => { const p = B.practice(f.p); return `<li><h3>${esc(f.t)}</h3><p>${esc(f.d)}</p>${r.urgent.length ? '' : `<details><summary>${p.t}</summary><p>${p.how} ${p.stop}</p></details>`}</li>`; }).join('')}</ol></section>
  <div class="span">${safety(false)}</div></div>`;
}

/* ---------- month ---------- */
function vMonth() {
  const ds = days(); if (!ds.length) return emptyView('Monthly trends', 'Your monthly overview grows as you check in: tension, pain, pelvic symptoms, stress and energy over time.');
  const keys = [...new Set(ds.map(d => d.date.slice(0, 7)))], key = keys.includes(S.month) ? S.month : keys[keys.length - 1], i = keys.indexOf(key), r = B.monthReport(ds, key), [y, m] = key.split('-').map(Number);
  const from = key + '-01', end = dk(new Date(y, m, 0)), to = end > today() ? today() : end, D2 = r.days;
  const nice = c => `${c.name.toLowerCase()} (${f1(c.a)} to ${f1(c.b)}${c.unit || ''})`, P = r.path;
  const pel = [['press', 'Pressure or heaviness'], ['leak', 'Urine leaking'], ['abdo', 'Belly or core'], ['tail', 'Tailbone'], ['bowel', 'Bowel movements']].map(([k, t]) => { const n = D2.filter(d => d[k] != null); return { t, n: n.length ? `${n.filter(d => d[k] >= 1).length} of ${n.length} days` : 'Not logged', v: n.length ? n.filter(d => d[k] >= 1).length / n.length * 10 : 0 }; });
  const at = to === from ? addDays(from, 1) : to;
  return `<div class="top"><div><h1>Monthly trends</h1><p>${esc(monthName(key))}, ${plural(D2.length, 'day')} logged${end > today() ? ' so far' : ''}.</p></div><div class="row"><button class="ib" data-a="month" data-v="${keys[i - 1] || ''}" ${i ? '' : 'disabled style="opacity:.3"'} aria-label="Previous month">${ic('left')}</button><button class="ib" data-a="month" data-v="${keys[i + 1] || ''}" ${keys[i + 1] ? '' : 'disabled style="opacity:.3"'} aria-label="Next month">${ic('right')}</button></div></div>
  <div class="grid g2"><section class="card ${P && P.up.length >= P.dn.length ? 'sg' : 'bl'}"><p class="small muted">Overall trajectory</p>${P ? `<h2 style="font-size:40px;margin-top:4px">${P.word}</h2><p>${P.up.length ? `Better by month’s end: ${esc(B.list(P.up.map(nice)))}. ` : ''}${P.dn.length ? `Harder: ${esc(B.list(P.dn.map(nice)))}.` : ''}${!P.up.length && !P.dn.length ? 'The start and end of the month look much alike.' : ''}</p><p class="small muted" style="margin-top:10px">Compares the first and last third of your logged days. It describes how you felt, not how you are healing.</p>` : `<h2>Still taking shape</h2><p>Your trajectory appears after eight days of check-ins this month. You have ${D2.length}.</p>`}</section>
  <section class="card"><h2>Month averages</h2>${bars([['Tension', 'tension'], ['Pain', 'pain'], ['Pelvic symptoms', 'pelvic'], ['Stress', 'stress'], ['Energy', 'energy', 1]].map(([t, k, g]) => ({ t, n: f1(B.avg(D2, k)), v: B.avg(D2, k) || 0, c: g ? 'var(--c2)' : '' })), 10)}</section>
  <section class="card span"><h2>Tension and pain</h2>${chart('Tension and pain by day', D2, [{ name: 'Tension', color: 'var(--c1)', k: 'tension' }, { name: 'Pain', color: 'var(--c2)', k: 'pain' }], from, at)}</section>
  <section class="card"><h2>Pelvic symptoms</h2>${chart('Pelvic symptom score by day', D2, [{ name: 'Pelvic symptoms', color: 'var(--c1)', k: 'pelvic' }], from, at)}</section>
  <section class="card"><h2>Stress and energy</h2>${chart('Stress and energy by day', D2, [{ name: 'Stress', color: 'var(--c1)', k: 'stress' }, { name: 'Energy', color: 'var(--c2)', k: 'energy' }], from, at)}</section>
  <section class="card"><h2>Most common tension areas</h2>${bars(r.areas.filter(a => a.freqT > 0).sort((a, b) => b.freqT - a.freqT).slice(0, 6).map(a => ({ t: a.name, n: Math.round(a.freqT * 100) + '%', v: a.freqT * 10, m: `Average ${f1(a.t)}` })), 10) || ''}${r.areas.some(a => a.freqT > 0) ? '' : '<p>No tension marked this month.</p>'}</section>
  <section class="card"><h2>Pelvic health, day by day</h2><p class="small muted">Days with any symptom, even mild.</p><div style="margin-top:14px">${bars(pel, 10)}</div></section>
  <section class="card span"><h2>Compared with ${esc(monthName(r.prevKey).split(' ')[0])}</h2>${r.cmp ? `<table><thead><tr><th>Daily average</th><th>Before</th><th>Now</th><th>Change</th></tr></thead><tbody>${r.cmp.map(c => `<tr><td>${c.name}</td><td>${f1(c.a)}</td><td>${f1(c.b)}</td><td class="${c.good > 0 ? 'up' : c.good < 0 ? 'dn' : 'muted'}">${c.good > 0 ? 'Better' : c.good < 0 ? 'Harder' : 'Similar'}</td></tr>`).join('')}</tbody></table>${end > today() ? '<p class="small muted" style="margin-top:10px">This month isn’t finished yet, so this may shift.</p>' : ''}` : '<p>A comparison appears once both months have at least five days logged.</p>'}</section></div>`;
}

/* ---------- journal ---------- */
const opt = (k, v) => v == null ? null : OPT[k][v];
function entryHead(e) { const T = B.tensionOf(e.a), P = B.painOf(e.a); return `<header style="display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:space-between;align-items:baseline"><h3>${esc(rel(e.date))}, ${esc(clock(e.time))}</h3><span class="muted small">Tension ${f1(T)}, pain ${P ?? '–'}${e.editedAt ? ', edited' : ''}</span></header>`; }
function rowsOf(e) {
  const a = e.a, j = (k, l) => (l || []).map(i => OPT[k][i].toLowerCase()).join(', '), r = [];
  const add = (k, v) => { if (v != null && v !== '') r.push([k, v]); };
  add('Body comfort', a.comfort); add('Energy', a.energy); add('Fatigue', a.fatigue); add('Rested', opt('rested', a.rested)); add('Body feels', j('feel', a.feel));
  if (a.tNone) add('Tension', 'None');
  for (const { id, name } of AREAS) if (a.t?.[id]) add(`${name}, tension`, `${a.t[id].v ?? 'not rated'}${a.t[id].q?.length ? ', ' + j('tq', a.t[id].q) : ''}`);
  if (a.pNone) add('Pain', 'None');
  for (const { id, name } of AREAS) if (a.p?.[id]) { const p = a.p[id]; add(`${name}, pain`, [p.v ?? 'not rated', j('pq', p.q), opt('pat', p.pat)?.toLowerCase(), opt('chg', p.chg)?.toLowerCase(), p.better?.length && 'better with ' + j('trig', p.better), p.worse?.length && 'worse with ' + j('trig', p.worse)].filter(x => x !== '' && x != null && x !== 0 || x === 0 && p.v === 0).join(', ')); }
  add('Pelvic pressure', opt('sev', a.press)); add('Urine leaking', opt('leak', a.leak)); add('Belly or core', opt('sev', a.abdo)); add('Tailbone', opt('sev', a.tail)); add('Bowel movements', opt('bowel', a.bowel)); add('Grows through the day', opt('later', a.later));
  add('Stress', a.stress); add('Calm', a.calm); add('Holding tension', opt('hold', a.hold)); add('Relaxing', opt('relax', a.relax)); add('Overstimulated', opt('over', a.over));
  add('Sleep', a.sleep == null ? null : a.sleep + ' h'); add('Sleep quality', opt('sleepQ', a.sleepQ)); add('Water', a.water == null ? null : plural(a.water, 'glass').replace('glasss', 'glasses')); add('Movement', opt('move', a.move)); add('Sitting', opt('sit', a.sit)); add('Exercise', j('ex', a.ex)); add('Feeding position', opt('feed', a.feed)); add('Physical demands', opt('load', a.load));
  if ((a.flags || []).length) add('Warning signs', a.flags.map(f => FLAGS.find(x => x.id === f)?.t || f).join('; '));
  return r;
}
function entryBody(e) {
  const kv = a => `<dl class="kv">${rowsOf({ a }).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  return `${e.a.note ? `<p class="nb">${esc(e.a.note)}</p>` : ''}<details><summary>All answers</summary>${kv(e.a)}</details>${(e.revs || []).length ? `<details><summary>${plural(e.revs.length, 'earlier version')}</summary>${[...e.revs].reverse().map(v => `<p class="small muted" style="margin:10px 0 4px">Replaced ${esc(new Date(v.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }))} (was ${esc(fmt(v.date))}, ${esc(clock(v.time))})</p>${v.a.note ? `<p class="nb">${esc(v.a.note)}</p>` : ''}${kv(v.a)}`).join('')}</details>` : ''}
  ${S.demo ? '' : `<div class="row"><button class="link" data-a="edit" data-id="${esc(e.id)}">Edit</button><button class="link" data-a="aside" data-id="${esc(e.id)}">${e.aside ? 'Put back' : 'Set aside'}</button></div>`}`;
}
let shown = 20;
function vJournal() {
  const every = all().sort(byNewest), L = every.filter(e => S.jf === 'aside' ? e.aside : !e.aside && (S.jf === 'all' || (e.a.note || '').trim())), p = prof();
  const f = (v, l) => `<button type="button" data-a="jf" data-v="${v}" data-c="jf${v}" aria-pressed="${S.jf === v}">${l}</button>`;
  return `<div class="top"><div><h1>Recovery journal</h1><p>${plural(every.filter(e => !e.aside).length, 'check-in')} saved. Editing keeps the earlier version.</p></div>${btn('start', 'New check-in')}</div>
  <div class="grid g2"><section class="card span"><div class="seg" style="margin-bottom:8px">${f('all', 'All')}${f('notes', 'With notes')}${f('aside', 'Set aside')}</div>
  ${L.slice(0, shown).map(e => `<article class="ent">${entryHead(e)}${entryBody(e)}</article>`).join('') || `<p class="pad muted">${S.jf === 'aside' ? 'Nothing set aside. Entries you set aside stay here, but don’t count in your trends.' : S.jf === 'notes' ? 'No notes yet. You can add one in the last step of a check-in.' : 'Your check-ins will be listed here.'}</p>`}
  ${L.length > shown ? btn('moreJ', `Show ${Math.min(20, L.length - shown)} more`, 'soft') : ''}</section>
  <section class="card"><h2>Share with your care team</h2><p class="small muted">The PDF has a summary, your most affected areas and a day-by-day log.</p><div class="grid" style="margin-top:14px"><label class="f">Period<select id="ex-days"><option value="14">Last 2 weeks</option><option value="30" selected>Last 30 days</option><option value="90">Last 90 days</option><option value="0">Everything</option></select></label><label class="sw"><input type="checkbox" id="ex-notes">Include my private notes</label><div class="row">${btn('pdf', 'Save PDF')}${btn('csv', 'Save spreadsheet', 'soft')}</div><button class="link" data-a="copy" style="justify-self:start">Copy a short summary</button></div></section>
  <section class="card"><h2>About your recovery</h2><p class="small muted">Optional. Keeps suggestions lighter in the early weeks.</p><div class="grid" style="margin-top:14px"><label class="f">Baby’s birth date<input type="date" id="pf-birth" data-pf="birth" max="${today()}" value="${esc(p.birth || '')}" ${S.demo ? 'disabled' : ''}></label><label class="f">Type of birth<select id="pf-type" data-pf="type" ${S.demo ? 'disabled' : ''}>${[['', 'Prefer not to say'], ['v', 'Vaginal'], ['c', 'Cesarean']].map(([v, l]) => `<option value="${v}" ${(p.type || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div></section>
  <section class="card"><h2>Backup</h2><p class="small muted">${S.mode === 'db' ? 'Your check-ins are saved to your account and private to you.' : 'Your check-ins are saved in this browser on this device only. Save a backup now and then.'}</p><div class="row" style="margin-top:14px">${btn('backup', 'Save backup', 'soft')}<label class="btn line" for="restore">Restore backup</label><input class="sr" type="file" id="restore" accept=".json,application/json"></div></section>
  <section class="card"><h2>How scores work</h2><ul class="small" style="display:grid;gap:8px"><li><b>Tension</b> is the average of your three tightest areas, 0 to 10.</li><li><b>Pain</b> is your most painful area that day.</li><li><b>Pelvic symptoms</b> averages your answers, from none (0) to strong (10).</li><li>Several check-ins on one day are averaged. Skipped questions are left out, never counted as zero.</li></ul></section>
  <div class="span">${safety(false)}</div></div>`;
}

/* ---------- export ---------- */
const range = () => { const n = +($('#ex-days')?.value ?? 30); return live().filter(e => !n || e.date > addDays(today(), -n)).sort(byNewest).reverse(); };
async function saveFile(name, data, type) {
  if (window.claude && window.claude.use) {
    const d = await window.claude.use('downloads').catch(() => null);
    if (!d) return toast('Saving files isn’t available here. Open this page on claude.ai.');
    try { await d.save({ filename: name, data }); toast('Saved.'); } catch (e) { if (e.code !== 'declined') toast('That file could not be saved. Please try again.'); }
    return;
  }
  const blob = new Blob([data], { type }), file = window.File && new File([blob], name, { type });
  if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/.test(navigator.userAgent)) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Saved.');
}
function csv(es, notes) {
  const j = (k, l) => (l || []).map(i => OPT[k][i]).join('; '), cols = ['Date', 'Time', 'Tension score', 'Pain score', 'Pelvic score', 'Comfort', 'Energy', 'Fatigue', 'Rested', 'Body feels', ...AREAS.filter(a => !a.painOnly).flatMap(a => [`${a.name} tension`, `${a.name} tension type`]), ...AREAS.flatMap(a => [`${a.name} pain`, `${a.name} pain details`]), 'Pelvic pressure', 'Urine leaking', 'Belly or core discomfort', 'Tailbone', 'Bowel movements', 'Grows through day', 'Stress', 'Calm', 'Holding tension', 'Relaxing', 'Overstimulated', 'Sleep hours', 'Sleep quality', 'Water glasses', 'Movement', 'Sitting', 'Exercise', 'Feeding position', 'Physical demands', 'Warning signs', ...(notes ? ['Note'] : [])];
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const rows = es.map(({ date, time, a }) => { const n = v => v == null ? '' : Math.round(v * 10) / 10, o = (k, v) => v == null ? '' : OPT[k][v];
    return [date, time, n(B.tensionOf(a)), n(B.painOf(a)), n(B.pelvicOf(a)), a.comfort, a.energy, a.fatigue, o('rested', a.rested), j('feel', a.feel), ...AREAS.filter(x => !x.painOnly).flatMap(x => [a.t?.[x.id]?.v ?? (a.t?.[x.id] ? 'not rated' : B.tensionOf(a) == null ? '' : 0), j('tq', a.t?.[x.id]?.q)]), ...AREAS.flatMap(x => { const p = a.p?.[x.id]; return [p ? p.v ?? 'not rated' : B.painOf(a) == null ? '' : 0, p ? [j('pq', p.q), o('pat', p.pat), o('chg', p.chg), p.better?.length && 'better with ' + j('trig', p.better), p.worse?.length && 'worse with ' + j('trig', p.worse)].filter(Boolean).join('; ') : '']; }), o('sev', a.press), o('leak', a.leak), o('sev', a.abdo), o('sev', a.tail), o('bowel', a.bowel), o('later', a.later), a.stress, a.calm, o('hold', a.hold), o('relax', a.relax), o('over', a.over), a.sleep, o('sleepQ', a.sleepQ), a.water, o('move', a.move), o('sit', a.sit), j('ex', a.ex), o('feed', a.feed), o('load', a.load), (a.flags || []).map(f => FLAGS.find(x => x.id === f)?.t).join('; '), ...(notes ? [a.note || ''] : [])].map(q).join(','); });
  return '\ufeff' + [cols.map(q).join(','), ...rows].join('\r\n');
}
/* What a clinician would want first: shared by the PDF and the copied text. */
function summary(es) {
  const ds = B.byDay(es), st = B.areaStats(ds).filter(a => a.onDays).sort((a, b) => b.s - a.s), h = Math.floor(ds.length / 2), a = ds.slice(0, h), b = ds.slice(ds.length - h), split = ds.length >= 6;
  const wk = B.weeksSince(prof(), today()), ty = { v: 'vaginal birth', c: 'cesarean birth' }[prof().type];
  const count = (k, n) => ds.filter(d => d[k] != null && d[k] >= n).length;
  return { ds, st, split, line: [wk != null && `${wk} weeks postpartum`, ty, plural(es.length, 'check-in') + ` on ${plural(ds.length, 'day')}`].filter(Boolean).join(', '),
    metrics: B.METRICS.map(m => ({ name: m.name + (m.unit ? ' (hours)' : ''), all: B.avg(ds, m.k), a: split ? B.avg(a, m.k) : null, b: split ? B.avg(b, m.k) : null })),
    pelvic: [['press', 'Pressure or heaviness'], ['leak', 'Urine leaking'], ['abdo', 'Belly or core discomfort'], ['tail', 'Tailbone discomfort'], ['bowel', 'Uncomfortable bowel movements']].map(([k, t]) => ({ t, any: count(k, 1), mod: count(k, 2), n: ds.filter(d => d[k] != null).length })),
    kinds: id => { const c = {}; es.forEach(e => { (e.a.t?.[id]?.q || []).forEach(i => { const w = OPT.tq[i].toLowerCase(); c[w] = (c[w] || 0) + 1; }); (e.a.p?.[id]?.q || []).forEach(i => { const w = OPT.pq[i].toLowerCase(); c[w] = (c[w] || 0) + 1; }); }); return Object.entries(c).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]).join(', '); },
    trig: id => { const g = k => { const c = {}; es.forEach(e => (e.a.p?.[id]?.[k] || []).forEach(i => { c[i] = (c[i] || 0) + 1; })); return Object.entries(c).sort((x, y) => y[1] - x[1]).slice(0, 2).map(x => OPT.trig[x[0]].toLowerCase()).join(', '); }; return [g('worse') && 'worse with ' + g('worse'), g('better') && 'better with ' + g('better')].filter(Boolean).join('; '); },
    flags: ds.filter(d => d.flags.length), rel: B.relationships(ds.slice(-28)).found };
}
function textSummary(es) {
  const s = summary(es), m = n => s.metrics.find(x => x.name === n);
  return [`Postpartum body journal, ${fmt(es[0].date)} to ${fmt(es[es.length - 1].date)}`, s.line, '', `Average tension ${f1(m('Overall tension').all)}/10, worst daily pain ${f1(m('Pain').all)}/10, stress ${f1(m('Stress').all)}/10, sleep ${f1(m('Sleep (hours)').all)} h`, ...(s.split ? [`Pain went from ${f1(m('Pain').a)} (first half) to ${f1(m('Pain').b)} (second half)`] : []), '', 'Most affected areas:', ...s.st.slice(0, 5).map(a => `- ${a.name}: ${a.onDays} of ${a.days} days, tension ${f1(a.t)}, pain ${f1(a.p)}${s.kinds(a.id) ? ` (${s.kinds(a.id)})` : ''}${s.trig(a.id) ? `, ${s.trig(a.id)}` : ''}`), '', 'Pelvic symptoms (days noted):', ...s.pelvic.filter(p => p.n).map(p => `- ${p.t}: ${p.any} of ${p.n}, moderate or more on ${p.mod}`), ...(s.flags.length ? ['', 'Warning signs marked:', ...s.flags.map(d => `- ${fmt(d.date)}: ${d.flags.map(f => FLAGS.find(x => x.id === f)?.t).join('; ')}`)] : []), '', 'Self-reported. Not a medical assessment.'].join('\n');
}
/* A small PDF writer: Letter pages, Helvetica, lines and rectangles. */
function pdf(es, notes) {
  const cv = document.createElement('canvas').getContext('2d'), W = 612, H = 792, M = 50, pages = []; let o, y;
  const clean = s => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').replace(/→/g, 'to').replace(/…/g, '...').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  const pe = s => clean(s).replace(/[\\()]/g, '\\$&'), wid = (s, z, b) => { cv.font = `${b ? 'bold ' : ''}${z}px Helvetica, Arial, sans-serif`; return cv.measureText(clean(s)).width; };
  const page = () => { o = []; pages.push(o); y = H - M; }, need = h => { if (y - h < M + 10) page(); }, col = c => c.map(v => (v / 255).toFixed(3)).join(' ');
  const INK = [58, 49, 44], TP = [122, 106, 93], RO = [201, 100, 116], SG = [69, 111, 51], LN = [226, 216, 204];
  const put = (s, x, yy, z = 10, b, c = INK) => o.push(`BT /F${b ? 2 : 1} ${z} Tf ${col(c)} rg ${x.toFixed(1)} ${yy.toFixed(1)} Td (${pe(s)}) Tj ET`);
  const rule = () => { o.push(`${col(LN)} RG 0.7 w ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S`); };
  const wrap = (s, z, w, b) => { const out = []; for (const para of String(s).split(/\n/)) { let l = ''; for (let word of para.split(/\s+/)) { while (wid(word, z, b) > w) { let n = word.length; while (n > 1 && wid(word.slice(0, n), z, b) > w) n--; if (l) { out.push(l); l = ''; } out.push(word.slice(0, n)); word = word.slice(n); } const t = l ? l + ' ' + word : word; if (wid(t, z, b) > w) { out.push(l); l = word; } else l = t; } out.push(l); } return out; };
  const para = (s, z = 10, c = INK, b) => { for (const l of wrap(s, z, W - 2 * M, b)) { need(z + 4); y -= z + 3; put(l, M, y, z, b, c); } };
  const head = s => { need(60); y -= 26; put(s, M, y, 14, true); y -= 7; rule(); };
  const table = (cols, rows) => { const line = (r, b, c) => { const cells = r.map((t, i) => wrap(t, 9, cols[i][1] - 6, b)), h = Math.max(...cells.map(x => x.length)) * 11 + 5; need(h); cells.forEach((ls, i) => { const x = M + cols.slice(0, i).reduce((s, q) => s + q[1], 0); ls.forEach((l, k) => put(l, x, y - 11 - k * 11, 9, b, c)); }); y -= h; }; line(cols.map(c => c[0]), true, TP); rows.forEach(r => line(r)); };
  const s = summary(es); page();
  y -= 16; put('Postpartum body journal', M, y, 20, true); y -= 4;
  para(`${fmt(es[0].date, { dateStyle: 'medium' })} to ${fmt(es[es.length - 1].date, { dateStyle: 'medium' })}. ${s.line}.`); para('Self-reported symptoms, recorded with a daily check-in. This is not a medical assessment or diagnosis.', 9, TP);
  if (s.flags.length) { head('Warning signs marked'); s.flags.forEach(d => para(`${fmt(d.date)}: ${d.flags.map(f => FLAGS.find(x => x.id === f)?.t).join('; ')}`)); }
  head('Averages'); table([['Measure (0-10 unless noted)', 232], ['Whole period', 90], ['First half', 90], ['Second half', 90]], s.metrics.map(m => [m.name, f1(m.all), f1(m.a), f1(m.b)]));
  if (s.ds.length > 1) { need(150); y -= 22; put('Tension', M + 14, y, 9); put('Pain (most painful area)', M + 90, y, 9); o.push(`${col(RO)} rg ${M} ${y + 1} 10 4 re f ${col(SG)} rg ${M + 76} ${y + 1} 10 4 re f`); y -= 10; const h = 90, y0 = y - h, n = B.diffDays(s.ds[0].date, s.ds[s.ds.length - 1].date), X = d => M + 16 + (W - 2 * M - 16) * B.diffDays(s.ds[0].date, d.date) / n; [0, 5, 10].forEach(v => { const yy = y0 + h * v / 10; o.push(`${col(LN)} RG 0.6 w ${M + 16} ${yy} m ${W - M} ${yy} l S`); put(String(v), M, yy - 3, 8, false, TP); });
    for (const [k, c] of [['tension', RO], ['pain', SG]]) { const p = s.ds.filter(d => d[k] != null); if (p.length > 1) o.push(`${col(c)} RG 1.4 w 1 j ` + p.map((d, i) => `${X(d).toFixed(1)} ${(y0 + h * d[k] / 10).toFixed(1)} ${i ? 'l' : 'm'}`).join(' ') + ' S'); } y = y0 - 14; put(fmt(s.ds[0].date), M + 16, y, 8, false, TP); const e = fmt(s.ds[s.ds.length - 1].date); put(e, W - M - wid(e, 8), y, 8, false, TP); }
  if (s.st.length) { head('Most affected areas'); table([['Area', 104], ['Days', 60], ['Tension', 48], ['Pain', 40], ['Described as', 118], ['Pain changes', 142]], s.st.slice(0, 8).map(a => [a.name, `${a.onDays} of ${a.days}`, f1(a.t), f1(a.p), s.kinds(a.id), s.trig(a.id)])); }
  if (s.pelvic.some(p => p.n)) { head('Pelvic health'); table([['Symptom', 232], ['Days noted', 120], ['Moderate or more', 120]], s.pelvic.filter(p => p.n).map(p => [p.t, `${p.any} of ${p.n}`, `${p.mod}`])); }
  if (s.rel.length) { head('Patterns in the last 28 logged days'); s.rel.forEach(p => para(`${p.topic}: average ${p.yn} ${f1(p.ml)} on ${p.lo} (${p.nl}) and ${f1(p.mh)} on ${p.hi} (${p.nh}).`)); para('These happened on the same days. That does not show one causes the other.', 9, TP); }
  head('Day-by-day log'); table([['Date', 84], ['Tension', 46], ['Pain', 34], ['Pelvic', 40], ['Stress', 40], ['Sleep', 40], ['Most affected areas', 228]], es.map(e => { const a = e.a, top = AREAS.map(x => ({ n: x.name, v: Math.max(a.t?.[x.id]?.v ?? 0, a.p?.[x.id]?.v ?? 0) })).filter(x => x.v).sort((p, q) => q.v - p.v).slice(0, 3); return [`${fmt(e.date, { month: 'short', day: 'numeric' })} ${e.time}`, f1(B.tensionOf(a)), f1(B.painOf(a)), f1(B.pelvicOf(a)), a.stress ?? '-', a.sleep ?? '-', top.map(x => `${x.n} ${x.v}`).join(', ') || '-']; }));
  const nt = notes ? es.filter(e => (e.a.note || '').trim()) : []; if (nt.length) { head('Notes'); nt.forEach(e => { para(fmt(e.date), 9, TP, true); para(e.a.note); y -= 5; }); }
  pages.forEach((p, i) => { o = p; put(`Page ${i + 1} of ${pages.length}`, W - M - 60, 30, 8, false, TP); });
  const ob = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, ...['Helvetica', 'Helvetica-Bold'].map(f => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)];
  pages.forEach((p, i) => { const b = p.join('\n'); ob.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${b.length} >>\nstream\n${b}\nendstream`); });
  let out = '%PDF-1.4\n'; const at = []; ob.forEach((b, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; }); const x = out.length;
  out += `xref\n0 ${ob.length + 1}\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${ob.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(out, c => c.charCodeAt(0) & 255);
}

/* ---------- render ---------- */
const VIEWS = { home: vHome, scan: vScan, map: vMap, week: vWeek, month: vMonth, journal: vJournal };
const route = () => { const r = location.hash.slice(1); return VIEWS[r] ? r : 'home'; };
function notice() {
  const n = [], pend = Object.keys(local.entries).length;
  if (S.demo) n.push(`<div class="note"><span>Example entries, made up to show how the journal looks over time. Nothing here is saved.</span><button class="link" data-a="undemo">Close example</button></div>`);
  else if (S.locked) {}
  else if (S.slow) n.push('<div class="note"><span>Your saved check-ins can’t be reached yet. You can still check in, and it will sync when they load.</span></div>');
  else if (S.dead) n.push('<div class="note"><span>The connection to your saved check-ins closed. New ones are kept in this browser until you reopen the page.</span></div>');
  else if (S.mode === 'local' && window.claude?.use && !S.loading) n.push('<div class="note"><span>Not connected to your account, so check-ins are saved in this browser only.</span></div>');
  else if (S.mode === 'db' && pend && S.failed) n.push(`<div class="note"><span>${plural(pend, 'check-in')} waiting to sync.</span><button class="link" data-a="retry">Try now</button></div>`);
  if (!lsOK && S.mode === 'local') n.push('<div class="note"><span>This browser is blocking storage, so entries will be lost when you close the page. Save a backup from the Journal tab.</span></div>');
  $('#notice').innerHTML = n.join('');
}
let lastRoute = null;
function render(top) {
  const r = route(), v = $('#view'), f = document.activeElement, key = f && v.contains(f) ? f.dataset.k ? `[data-k="${f.dataset.k}"]` : f.dataset.c ? `[data-c="${f.dataset.c}"]` : f.id ? '#' + CSS.escape(f.id) : null : null;
  CH.clear(); ro.disconnect(); $('#tip').classList.remove('on'); S.day = today(); notice();
  if (S.locked) { v.innerHTML = '<div class="wiz pad"><h1>Your journal is locked</h1><p style="margin:14px 0 20px">Unlock The Daily Edit first, then open Body journal from the More tab.</p><a class="btn" href="../">Open The Daily Edit</a></div>'; $('#nav').style.display = 'none'; return; }
  $('#nav').style.display = '';
  $$('#nav a').forEach(a => { const on = a.dataset.r === r; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (S.loading && !Object.keys(S.entries).length && !S.demo && !S.slot) { v.innerHTML = '<p class="muted pad">Opening your saved check-ins…</p>'; return; }
  v.innerHTML = VIEWS[r]();
  $$('.chart', v).forEach(e => { drawChart(e); e._w = e.clientWidth; ro.observe(e); });
  if (top || lastRoute !== r) { scrollTo(0, 0); if (lastRoute !== null) (S.slot && r === 'scan' ? $('#stepT') : v)?.focus({ preventScroll: true }); }
  else if (key) $(key)?.focus({ preventScroll: true });
  lastRoute = r;
}
/* Data arriving from another device must not disturb a check-in or a field in use. */
function softRender() { if (S.slot && route() === 'scan' && $('.wiz')) return notice(); const f = document.activeElement; if (f && /^(SELECT|TEXTAREA|INPUT)$/.test(f.tagName) && $('#view').contains(f)) return notice(); render(); }
addEventListener('hashchange', () => render(true));
const go = r => { if (route() === r) render(true); else location.hash = r; };

/* ---------- actions ---------- */
function setSlider(el) {
  const v = +el.value, key = el.dataset.s, a = D().a; el.classList.remove('no'); el.removeAttribute('aria-valuetext');
  el.style.setProperty('--v', (v - el.min) / (el.max - el.min) * 100 + '%'); const o = document.getElementById('o-' + key); o.textContent = v; o.className = '';
  if (key.includes('.')) { const [f, id] = key.split('.'); a[f][id].v = v; const lv = Math.max(1, level(v)); $$(`g.hit[data-id="${id}"]`).forEach(g => { $$('.reg', g).forEach(p => p.setAttribute('fill', `var(--h${lv})`)); const t = $('.rnum', g); if (t) { t.textContent = v; t.setAttribute('fill', inkOn(lv)); } }); }
  else a[key] = v;
  saveDraftsSoon();
}
const upd = () => { saveDrafts(); render(); };
const toggle = (l, i) => { l = [...(l || [])]; const k = l.indexOf(i); k < 0 ? l.push(i) : l.splice(k, 1); return l.sort((x, y) => x - y); };
const A = {
  start() { if (S.demo) { S.demo = null; bump(); } S.slot = 'new'; if (!S.drafts.new) S.drafts.new = { a: {}, step: 0, when: null, started: today() }; saveDrafts(); go('scan'); },
  dropDraft() { delete S.drafts.new; upd(); },
  demo() { S.demo = B.example(today()); S.week = S.month = null; S.map.a = S.map.b = null; bump(); go('home'); },
  undemo() { S.demo = null; S.week = S.month = null; S.map.a = S.map.b = null; bump(); go('home'); },
  leave() { const e = S.slot === 'edit'; if (e) delete S.drafts.edit; S.slot = null; saveDrafts(); if (e) go('journal'); else { toast('Kept for later.'); go('home'); } },
  goStep(b) { const n = +b.dataset.n; if (n < 0 || n >= STEPS.length) return; D().step = n; saveDrafts(); render(true); },
  one(b) { const a = D().a, k = b.dataset.f, n = +b.dataset.n; a[k] === n ? delete a[k] : a[k] = n; upd(); },
  multi(b) { const a = D().a, k = b.dataset.f, n = +b.dataset.n; let l = toggle(a[k], n); if (k === 'ex') l = n === 0 && l.includes(0) ? [0] : l.filter(x => x || n === 0); if (l.length) a[k] = l; else delete a[k]; upd(); },
  sub(b) { const d = b.dataset, x = D().a[d.f][d.id], n = +d.n; if (d.m) { x[d.p] = toggle(x[d.p], n); const op = { better: 'worse', worse: 'better' }[d.p]; if (op && x[op]) x[op] = x[op].filter(i => i !== n); } else x[d.p] === n ? delete x[d.p] : x[d.p] = n; if (['pat', 'better', 'worse'].includes(d.p)) S.more = d.id; upd(); },
  none(b) { const a = D().a, f = b.dataset.f; if (a[f + 'None']) delete a[f + 'None']; else { a[f + 'None'] = true; a[f] = {}; } upd(); },
  area(b) { const a = D().a, f = D().step === 1 ? 't' : 'p', id = b.dataset.id; if (f === 't' && AREAS.find(x => x.id === id).painOnly) return toast('You can mark this area in the pain step.'); a[f] = a[f] || {}; delete a[f + 'None']; if (a[f][id]) { D().undo = { f, id, v: a[f][id] }; delete a[f][id]; } else { const u = D().undo; a[f][id] = u && u.f === f && u.id === id ? u.v : {}; } upd(); },
  same(b) { const f = b.dataset.f, p = prevEntry(), a = D().a; a[f] = {}; for (const id in p.a[f]) { const x = clone(p.a[f][id]); delete x.v; delete x.chg; a[f][id] = x; } delete a[f + 'None']; upd(); toast('Added. Rate how each one feels today.'); },
  step(b) { const a = D().a, k = b.dataset.f, n = +b.dataset.n, start = { sleep: 6, water: 4 }[k]; a[k] = a[k] == null ? start : Math.max(0, Math.min(k === 'sleep' ? 16 : 24, a[k] + n)); upd(); },
  flag(b) { const a = D().a, l = new Set(a.flags || []), id = b.dataset.id; l.has(id) ? l.delete(id) : l.add(id); a.flags = [...l]; delete a.flagsNone; upd(); },
  flagNone() { const a = D().a; a.flagsNone = !a.flagsNone; a.flags = []; upd(); },
  when() { D().when = { date: today(), time: nowTime() }; upd(); },
  save() {
    const d = D(), a = clone(d.a), now = new Date().toISOString(), w = d.when;
    if (!Object.keys(a).some(k => !['t', 'p', 'flags'].includes(k) ? a[k] !== '' : Object.keys(a[k] || {}).length)) return toast('Answer at least one question first.');
    if (w && (!w.date || !w.time || w.date > today())) return toast('Choose a date that isn’t in the future, and a time.');
    if (S.slot === 'edit') { const o = S.entries[d.id] || d.orig, next = { ...clone(o), a, date: w.date, time: w.time, editedAt: now, revs: [...(o.revs || []), { at: now, a: clone(o.a), date: o.date, time: o.time }] }; delete S.drafts.edit; S.slot = null; saveDrafts(); putEntry(next); toast('Changes saved. The earlier version is kept.'); S.jf = 'all'; go('journal'); return; }
    const id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    delete S.drafts.new; S.slot = null; saveDrafts(); putEntry({ id, at: now, date: w ? w.date : today(), time: w ? w.time : nowTime(), a }); toast('Check-in saved.'); go('scan');
  },
  edit(b) { const e = S.entries[b.dataset.id]; if (!e) return; S.drafts.edit = { id: e.id, a: clone(e.a), when: { date: e.date, time: e.time }, step: 0, orig: clone(e) }; S.slot = 'edit'; saveDrafts(); go('scan'); },
  aside(b) { const e = S.entries[b.dataset.id]; if (!e) return; putEntry({ ...clone(e), aside: !e.aside, editedAt: new Date().toISOString() }); toast(e.aside ? 'Back in your trends.' : 'Set aside. Find it under Set aside.'); render(); },
  mapSet(b) { const v = b.dataset.v; S.map[b.dataset.f] = b.dataset.f === 'days' ? +v : v; render(); },
  week(b) { S.week = +b.dataset.n; if (route() === 'week') render(); else go('week'); },
  month(b) { S.month = b.dataset.v; render(); },
  jf(b) { S.jf = b.dataset.v; shown = 20; render(); }, moreJ() { shown += 20; render(); }, retry: () => flush(),
  pdf() { const es = range(); if (!es.length) return toast('No check-ins in that period.'); saveFile(`body-journal-${S.demo ? 'example-' : ''}${today()}.pdf`, pdf(es, $('#ex-notes').checked), 'application/pdf'); },
  csv() { const es = range(); if (!es.length) return toast('No check-ins in that period.'); saveFile(`body-journal-${S.demo ? 'example-' : ''}${today()}.csv`, csv(es, $('#ex-notes').checked), 'text/csv'); },
  copy() { const es = range(); if (!es.length) return toast('No check-ins in that period.'); navigator.clipboard.writeText(textSummary(es)).then(() => toast('Summary copied.'), () => toast('Copying isn’t allowed here. Try the PDF.')); },
  backup() { if (S.demo) return toast('Close the example first.'); saveFile(`body-journal-backup-${today()}.json`, JSON.stringify({ app: 'body-journal', v: 1, profile: S.profile, entries: Object.values(S.entries) }, null, 1), 'application/json'); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b); });
document.addEventListener('keydown', e => { const g = e.target.closest?.('g.hit'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); A.area(g); } });
document.addEventListener('input', e => { const t = e.target; if (t.dataset.s) return setSlider(t); if (!S.slot) return; const i = t.dataset.i; if (i === 'note') { D().a.note = t.value; saveDraftsSoon(); } if (i === 'date' || i === 'time') { D().when[i] = t.value; saveDrafts(); } });
/* Tapping a slider exactly where it already rests counts as an answer. */
document.addEventListener('click', e => { if (e.target.dataset?.s && e.target.classList.contains('no')) setSlider(e.target); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.m && t.id.startsWith('cmp-')) { S.map[t.dataset.m] = t.value; render(); }
  if (t.dataset.pf && !S.demo) { const v = t.value; if (t.dataset.pf === 'birth' && v > today()) return toast('Choose a date that isn’t in the future.'); putProfile({ ...S.profile, [t.dataset.pf]: v }); toast('Saved.'); }
  if (t.id === 'restore' && t.files[0]) { t.files[0].text().then(x => {
    const j = JSON.parse(x); if (j.app !== 'body-journal' || !Array.isArray(j.entries)) throw 0; let n = 0; S.demo = null;
    for (const r of j.entries) { if (!r || !/^[\w-]{3,60}$/.test(r.id) || !/^\d{4}-\d\d-\d\d$/.test(r.date) || !/^\d\d:\d\d$/.test(r.time) || !r.a || typeof r.a !== 'object') continue; const c = S.entries[r.id]; if (!c || stamp(r) > stamp(c)) { S.entries[r.id] = r; local.entries[r.id] = r; n++; } }
    if (j.profile && !S.profile.birth && !S.profile.type) putProfile(j.profile); saveLocal(); bump(); if (S.mode === 'db') flush(); toast(`${plural(n, 'check-in')} restored. Nothing you had was replaced by an older version.`); render();
  }).catch(() => toast('That isn’t a Body journal backup.')); t.value = ''; }
});
addEventListener('claude:export', e => { if (route() === 'journal') try { e.detail.setRows('article.ent', live().sort(byNewest).map(x => ({ Date: x.date, Time: x.time, Tension: f1(B.tensionOf(x.a)), Pain: f1(B.painOf(x.a)), Answers: rowsOf(x).map(r => r.join(': ')).join('; '), Note: x.a.note || '' }))); } catch (_) {} });

/* ---------- start ---------- */
if (S.drafts.edit) S.slot = 'edit'; else if (S.drafts.new && route() === 'scan') S.slot = 'new';
if (S.slot === 'edit' && route() !== 'scan') { S.slot = null; delete S.drafts.edit; }
S.day = today(); lockCheck(); connect(); bump(); render();
})();
