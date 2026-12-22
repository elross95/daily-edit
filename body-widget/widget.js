const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);                                       // "1 day", "2 days", "0 days"
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const JOURNAL = "https://claude.ai/artifact/2ag92LXWZsCsAbsDpCVjjq";
const P = (light, dark) => ({ light, dark });
// One gentle, rest-based practice a day. Kept to ideas that suit any stage of recovery.
const IDEAS = [
  { t: "Slow belly breathing", m: 2, how: "Let your ribs and belly widen as you breathe in. Breathe out slowly. 6 times." },
  { t: "Longer exhale", m: 2, how: "Breathe in for 3 and out for 5. Let your shoulders drop as you breathe out." },
  { t: "Unclench your jaw", m: 1, how: "Lips together, teeth apart, tongue soft. Take 5 slow breaths." },
  { t: "Lie down for a while", m: 10, how: "Lie on your side with a pillow between your knees. Let the bed hold your weight." },
  { t: "Lower the noise", m: 5, how: "Dim the lights and put your phone away. Sit somewhere quiet." },
];
// Dusk sky, warm sand and rose, in the serif of the person's own Home Screen.
const { t, second, quiet, root, ground, ink, accent } = system({ ground: P("#2F4263", "#1C2740"), well: P("#3B5075", "#28365A"), ink: P("#F3E8D2", "#EFE2C8"), gray: P("#F3E8D2CC", "#EFE2C8BF"), accent: P("#EBD2A0", "#E3C890") });
const RIDGE = P("#3A4F74", "#25324F"), PRINT = P("#F1E6D3", "#33405E"), SEPIA = P("#40352A", "#EFE2C8"), SEPIA2 = P("#40352ACC", "#EFE2C8BF"), ROSE = P("#DDA49C", "#D09A94");
const serif = (s, font, o = {}) => t(s, font, "semibold", { design: "serif", ...o });
const now = ctx => dayOf(ctx.now, ctx.timeZone);
const did = (ctx, day) => !!ctx.state.log[day];
const last = (ctx, n) => daysFrom(now(ctx) - n + 1, n);
const kept = (ctx, n) => last(ctx, n).filter(d => did(ctx, d)).length;
const idea = ctx => IDEAS[(now(ctx) + (ctx.state.skipDay === now(ctx) ? ctx.state.skip : 0)) % IDEAS.length];

widget = {
  layout: 2,
  initialState: { log: {}, skip: 0, skipDay: 0 }, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },   // a new day opens at midnight, with no tap
  actions: {
    done(ctx) { const d = now(ctx); ctx.state.log = Object.fromEntries([...Object.entries(ctx.state.log).filter(([k]) => +k > d - 40 && +k !== d), [d, 1]]); },
    undo(ctx) { const log = { ...ctx.state.log }; delete log[now(ctx)]; ctx.state.log = log; },
    another(ctx) { const s = ctx.state, d = now(ctx); s.skip = s.skipDay === d ? (s.skip + 1) % IDEAS.length : 1; s.skipDay = d; },
  },
  leftOut: { small: ["another"], medium: ["another"] },
  render(ctx) {
    const f = ctx.family, isDone = did(ctx, now(ctx)), it = idea(ctx), gap = Spacer({ minLength: 0 });
    const state = isDone ? "Done today" : "Today is open";
    // The moons: 1 for each of the last 7 days. A full moon is a day checked in, a thin one is not. Today has a ring.
    const arc = (cx, cy, r, from, to) => Array.from({ length: 19 }, (_, i) => { const a = (from + (to - from) * i / 18) * Math.PI / 180; return ["L", +(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]; });
    const CRESCENT = [...arc(0.5, 0.5, 0.48, 17, 253), ...arc(0.585, 0.415, 0.437, 238.9, 31.1), ["Z"]].map((q, i) => (i ? q : ["M", q[1], q[2]]));
    const pad = w => (w < 14 ? 6 : 10);
    const moon = (d, w) => did(ctx, d) ? Circle({ fill: accent, width: w, height: w, accentable: true }) : Path({ d: CRESCENT, fill: ROSE, opacity: 0.75, width: w, height: w });
    const moons = (w, letters) => HStack({ spacing: 0, align: "top", maxWidth: "infinity", ...(letters ? {} : { label: kept(ctx, 7) + " of the last 7 days checked in" }) }, last(ctx, 7).map((d, i) => [VStack({ spacing: 6, width: w + pad(w) },
      ZStack({ width: w + pad(w), height: w + pad(w) }, i === 6 ? Circle({ stroke: ink, lineWidth: 1.5, width: w + pad(w) - 2, height: w + pad(w) - 2 }) : null, moon(d, w)),
      letters ? (i === 6 ? t : second)(sayDay(d, ctx.locale, { weekday: "narrow" }), 13, i === 6 ? "bold" : { label: sayDay(d, ctx.locale, { weekday: "long" }) + (did(ctx, d) ? ", checked in" : ", no check-in") }, i === 6 ? { label: did(ctx, d) ? "Today, checked in" : "Today, open" } : undefined) : null), i < 6 ? Spacer({ minLength: 0 }) : null]));
    // The ridge: 1 flat, quiet shape along the foot of the widget.
    const W = ctx.width, H = ctx.height, h = Math.min(H * 0.5, 130);
    const scene = (...kids) => ZStack({ align: "bottom", ...FULL, fullBleed: true, padding: 0, containerBackground: root.containerBackground, tint: root.tint, color: root.color, lineGap: 3 },
      Path({ d: [["M", 0, 0.62], ["L", 0.1, 0.44], ["L", 0.17, 0.52], ["L", 0.3, 0.2], ["L", 0.37, 0.34], ["L", 0.43, 0.27], ["L", 0.55, 0.55], ["L", 0.66, 0.3], ["L", 0.78, 0], ["L", 0.86, 0.2], ["L", 0.91, 0.14], ["L", 1, 0.38], ["L", 1, 1], ["L", 0, 1], ["Z"]], fill: RIDGE, width: W, height: h }),
      VStack({ ...FULL, spacing: 0, align: "leading", padding: 20 }, kids));
    const open = (label, o = {}) => Link(JOURNAL, HStack({ height: 40, padding: { horizontal: 16 }, background: ink, clip: "capsule", ...o }, t(label, 15, "semibold", { color: ground })));
    const mark = (o = {}) => quiet(isDone ? "Undo" : "Mark done", isDone ? "undo" : "done", {}, { height: 40, padding: 0, maxWidth: "infinity", ...o });
    const row = HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, open(isDone ? "Open journal" : "Start check-in", { height: f === "medium" ? 36 : 40, padding: 0, maxWidth: "infinity" }), mark({ height: f === "medium" ? 36 : 40 }));
    const top = font => VStack({ align: "leading", spacing: 2 }, second("Body check-in"), serif(state, font, { accentable: true }));

    if (f === "small") return scene(top(17), gap, moons(10), gap,
      HStack({ spacing: 8, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }, mark({ height: 36, font: 13 }), Link(JOURNAL, Icon("arrow-up-right", { label: "Open journal", font: 17, weight: "semibold", color: ground, width: 32, height: 32, background: ink, clip: "circle" }))));
    if (f === "medium") return scene(HStack({ spacing: 8, align: "top", maxWidth: "infinity" }, VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" }, serif(state, 20, { accentable: true }), second("Try: " + it.t)), second("Body check-in", 15, { fixedSize: true })),
      gap, moons(16), gap, row);

    const practice = VStack({ align: "leading", spacing: 6, padding: f === "large" ? 12 : 16, background: PRINT, cornerRadius: f === "extraWide" ? "concentric" : 16, maxWidth: "infinity", margin: { horizontal: f === "extraWide" ? 0 : -4 } },
      HStack({ spacing: 8, maxWidth: "infinity" }, serif(it.t, 17, { color: SEPIA, maxWidth: "infinity", frameAlign: "leading" }), Button({ action: "another" }, Icon("arrow-clockwise", { label: "Another idea", font: 17, color: SEPIA, width: 32, height: 32, frameAlign: "trailing" }))),
      t(it.how, 15, "regular", { color: SEPIA, lineLimit: 3, height: 62, maxWidth: "infinity", frameAlign: "topLeading" }), second("About " + it.m + " min", 13, { color: SEPIA2 }));
    const month = VStack({ align: "leading", spacing: 12, maxWidth: "infinity" }, HStack({ maxWidth: "infinity" }, t("Last 4 weeks", 15, "semibold"), Spacer(), second(count(kept(ctx, 28), "day"))),
      Dots({ data: last(ctx, 28).map(d => did(ctx, d) ? 1 : 0), columns: 14, gap: 0.35, color: accent, empty: { color: ink, opacity: 0.2 }, today: 27, maxWidth: "infinity", label: kept(ctx, 28) + " of the last 28 days checked in" }));
    if (f === "extraWide") return scene(HStack({ ...FULL, spacing: 32 }, VStack({ ...FULL, spacing: 0, align: "leading" }, top(34), gap, moons(28, true), gap, row), VStack({ ...FULL, spacing: 0, align: "leading" }, practice, gap, month)));
    if (f === "extraLarge") return scene(top(34), gap, moons(28, true), gap, practice, gap, month, gap, row);
    return scene(top(28), gap, moons(22, true), gap, practice, gap, row);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: kept(ctx, 7), max: 7, valueLabel: kept(ctx, 7) + "/7", label: "Days checked in", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("Body check-in", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(did(ctx, now(ctx)) ? "Done today" : "Today is open", { font: 15, lineLimit: 1 }), Text(kept(ctx, 7) + " of last 7 days", { font: 15, color: "secondary", lineLimit: 1 })),
    inline: ctx => Text(did(ctx, now(ctx)) ? "Check-in done today" : "Check-in open today"),
  },
  control: ctx => ({ title: "Mark done", value: did(ctx, now(ctx)) ? "Checked in" : "Check-in open", icon: "check", action: "done" }),
};
