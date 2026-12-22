// A to-do list on dusk blue. The moon waxes with each tick. The tasks come from data.json: {id, text}.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};

const GROUND = { light: "#34547F", dark: "#1B2B47" }, INK = "#F6EEDC", GRAY = "#F6EEDCCC", WHEAT = "#E8D3A2";
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const main = (label, action, o = {}) => Button({ action }, HStack({ height: 40, padding: { horizontal: 16 }, background: WHEAT, clip: "capsule", ...o }, t(label, 15, "semibold", { color: "#1B2B47" })));
const refresh = align => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: GRAY, width: 32, height: 32, frameAlign: align }));

// The lit part is ONE path: the right limb, then the edge of the shadow. share 0 still shows a thin crescent.
const moon = (d, share, floor = 0.12) => {
  const k = 0.2761, lit = floor + (1 - floor) * share, e = (1 - 2 * lit) / 2;
  return ZStack({ width: d, height: d, rotation: share < 1 ? -24 : 0, label: share >= 1 ? "All done" : share > 0 ? "Partly done" : "Nothing done yet" },
    Circle({ fill: "#F6EEDC2B", width: d, height: d }),
    lit > 0 ? Path({ width: d, height: d, fill: WHEAT, accentable: true, d: [["M", 0.5, 0], ["C", 0.5 + k, 0, 1, 0.5 - k, 1, 0.5], ["C", 1, 0.5 + k, 0.5 + k, 1, 0.5, 1],
      ["C", 0.5 + e * 2 * k, 1, 0.5 + e, 0.5 + k, 0.5 + e, 0.5], ["C", 0.5 + e, 0.5 - k, 0.5 + e * 2 * k, 0, 0.5, 0], ["Z"]] }) : null);
};

const read = ctx => {
  const tasks = ctx.state.tasks ?? [], isDone = x => ctx.state.done.includes(x.id), done = tasks.filter(isDone).length;
  return { tasks, isDone, done, left: tasks.length - done, share: tasks.length ? done / tasks.length : 0 };
};
const note = ctx => {   // how full the moon was, by day
  const today = dayOf(ctx.now, ctx.timeZone), log = { ...ctx.state.log, [today]: read(ctx).share };
  ctx.state.log = Object.fromEntries(Object.entries(log).filter(([day]) => +day > today - 14));
};

widget = {
  layout: 2,
  initialState: { tasks: null, done: [], log: {} },   // done: ids in the order of the taps
  refreshMinutes: 60,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const data = await storage.get("data", null);
    if (!data) return;
    ctx.state.tasks = (data.tasks ?? []).filter(x => x?.id && x.text).slice(0, 40);
    ctx.state.done = ctx.state.done.filter(id => ctx.state.tasks.some(x => x.id === id));
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    toggle(ctx, { id }) { const d = ctx.state.done; ctx.state.done = d.includes(id) ? d.filter(x => x !== id) : [...d, id]; note(ctx); },
    undo(ctx) { ctx.state.done = ctx.state.done.slice(0, -1); note(ctx); },
    reset(ctx) { ctx.state.done = []; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  lockScreen: {
    circular: ctx => { const { tasks, done, left } = read(ctx); return Gauge({ value: done, max: Math.max(tasks.length, 1), valueLabel: String(left), label: "To do", style: "circularCapacity" }); },
    rectangular: ctx => { const { tasks, isDone, done, left } = read(ctx), next = tasks.find(x => !isDone(x));
      return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(left ? left + " to do" : "All done", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(next ? next.text : "Nothing left today", { font: 15, lineLimit: 1, minScale: 0.6 }), Progress({ value: done, total: Math.max(tasks.length, 1) })); },
    inline: ctx => { const { left } = read(ctx); return Text(left ? left + " to do" : "All done"); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const { tasks, isDone, done, left, share } = read(ctx), f = ctx.family, H = ctx.height;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: WHEAT, color: INK, design: "serif", padding: 4, ...FULL, align: "leading", spacing: 0 };
    const gap = () => Spacer({ minLength: 0 });
    const words = !tasks.length ? "No tasks" : left ? left + " to do" : "All done";
    const hero = (font, o) => t(words, font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.75, ...o });
    const tick = on => Icon(on ? "check-circle" : "circle", { style: on ? "fill" : "regular", label: on ? "Done" : "Not done", font: 20, color: on ? WHEAT : GRAY });
    const row = (h, font = 15) => x => { const on = isDone(x), o = { ...LEFT, lineLimit: font === 13 ? 2 : 1 };
      return Button({ action: "toggle", args: { id: x.id } }, HStack({ spacing: font === 13 ? 8 : 12, height: h, maxWidth: "infinity" }, tick(on), on ? second(x.text, font, o) : t(x.text, font, "semibold", o))); };
    const again = o => tasks.length ? main("Start fresh", "reset", o) : main("Refresh", "refresh", o);

    if (f === "small") {
      const next = tasks.find(x => !isDone(x));
      return VStack(root,
        HStack({ align: "top", spacing: 0, height: 40, maxWidth: "infinity" }, moon(40, share), gap(),
          Button({ action: "undo", hidden: !done }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, color: GRAY, width: 32, height: 32, frameAlign: "topTrailing" }))),
        gap(), hero(28), gap(),
        next ? VStack({ margin: { bottom: -4 } }, row(36, 13)(next)) : again({ height: 36, maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } }));
    }
    if (!left) {   // all done, or an empty list
      const buttons = HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, again({ maxWidth: "infinity", padding: { horizontal: 8 } }), done ? Button({ action: "undo" }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, color: INK, width: 40, height: 40, border: { color: "#F6EEDC55", width: 1 }, clip: "circle" })) : null);
      if (f === "medium") return HStack({ ...root, align: "center", spacing: 24 }, moon(H - 48, share), VStack({ align: "leading", spacing: 0, ...FULL }, hero(28), gap(), buttons));
      return VStack({ ...root, align: "center" }, gap(), moon(f === "extraLarge" ? 280 : 190, share), gap(), hero(34), Spacer({ minLength: 16 }), VStack({ width: 302 }, buttons));
    }
    if (f === "medium") return HStack({ ...root, align: "top", spacing: 12 },
      VStack({ align: "leading", spacing: 0, width: 100, maxHeight: "infinity" }, moon(76, share), gap(), hero(28)),
      ZStack({ align: "topTrailing", ...FULL, margin: { vertical: -4 } },
        List({ id: "tasks", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, second("Today", 13, { minScale: 0.8, ...LEFT })), tasks.map(row((H - 64) / 3, 13))), refresh("trailing")));

    const top = (d, font, button = true) => ZStack({ align: "topTrailing", height: d, maxWidth: "infinity" }, HStack({ align: "center", spacing: 16, height: d, maxWidth: "infinity" }, moon(d, share),
      VStack({ align: "leading", spacing: 2, ...LEFT }, second("Today", 15), hero(font), second(done + " done", 15))), button ? refresh("topTrailing") : null);
    const list = (h, font, head) => List({ id: "tasks", spacing: 0 }, head, tasks.map(row(h, font)));
    if (f === "large") return VStack({ ...root, spacing: 14 }, top(88, 34), list((H - 40 - 102) / 6));

    // The week in moons: how full each day's moon got.
    const today = dayOf(ctx.now, ctx.timeZone);
    const week = VStack({ align: "leading", spacing: 12, height: 88, maxWidth: "infinity" }, t("This week", 15, "semibold"),
      HStack({ spacing: 0 }, weekOf(today).map(day => VStack({ spacing: 6, maxWidth: "infinity" },
        moon(28, day === today ? share : ctx.state.log[day] ?? 0, day === today ? 0.12 : 0),
        t(sayDay(day, ctx.locale, { weekday: "short" }), 13, day === today ? "bold" : "regular", { color: day === today ? INK : GRAY })))));
    if (f === "extraWide") return HStack({ ...root, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 0, ...FULL }, top(160, 34, false), gap(), week),
      ZStack({ align: "topTrailing", ...FULL }, list((H - 72) / 6, 17, Header({ height: 32, padding: { trailing: 32 } }, second("Tasks", 15, LEFT))), refresh("trailing")));
    return VStack({ ...root, spacing: 16 }, top(172, 28), list((H - 40 - 172 - 88 - 32) / 6, 17), week);
  },
};
