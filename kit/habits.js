// Habits: what the Daily 5, your sessions, your reading and your journal add up to. XP for each (the amounts are in
// Customize), a level from it, scores by day for the heatmap, and a week's or a month's summary. Nothing is sent
// anywhere: it all comes from what this browser keeps under 'fluentio.' (and goes with your progress to your private
// Database repo):
//   fluentio.daily    the Daily 5 (kit/daily.js)        fluentio.habits   sessions: { days: { date: { gym, stem, … } } }
//   fluentio.reading  { book, days: { date: { pages } }, shelf, at }       fluentio.journal  { days: { date: { win, hard, next, mood } } }
//   fluentio.goals    { goals: [ … ], at }               fluentio.reviews  { weeks: { date: { a, b, c } } }
//   fluentio.report   { months: { 'YYYY-MM': { topics, grades, projects } } }
// How Habits and Home look (which cards, their colors, sizes and order, the layout) is in the settings, under habits.
(() => {
  const f = window.fluentio;
  if (!f) return;
  const { read, write } = f;
  const DAY = 86400000;
  const KEYS = { daily: 'fluentio.daily', log: 'fluentio.habits', reading: 'fluentio.reading', journal: 'fluentio.journal', goals: 'fluentio.goals', reviews: 'fluentio.reviews', report: 'fluentio.report' };
  const SESSIONS = [['gym', 'Gym', 'gym'], ['stem', 'STEM', 'stem'], ['spanish', 'Spanish', 'spanish'], ['french', 'French', 'french'], ['vocal', 'Vocal', 'vocal'], ['coding', 'Coding', 'coding']];
  const XP = { daily: 10, gym: 15, page: 1, stem: 20, spanish: 15, french: 10, vocal: 10, coding: 20, journal: 5 };
  const DAILY = ['phone', 'lights', 'hw', 'read', 'note'];
  // the cards Habits can show, in their first order, and the ones Home can
  const WIDGETS = [['level', 'Level'], ['daily', 'Daily 5'], ['now', 'Now and next'], ['sessions', 'Sessions'], ['countdown', 'Coming up'], ['streak', 'Streak and badges'], ['heatmap', 'Year'], ['reading', 'Reading'], ['mood', 'Mood this week']];
  const DEFAULTS = {
    on: true, bar: true, journal: false, layout: 'grid', cols: 2, xp: XP,
    widgets: Object.fromEntries(WIDGETS.map(([id]) => [id, { on: id !== 'mood', color: '', size: ['heatmap', 'daily', 'level'].includes(id) ? 'l' : 'm' }])),
    order: WIDGETS.map(([id]) => id),
    home: { level: true, now: true },
  };
  const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  // the settings for Habits, with the defaults under them (a card added later still shows)
  function look() {
    const h = plain(f.settings.habits) ? f.settings.habits : {};
    const widgets = {};
    for (const [id] of WIDGETS) widgets[id] = { ...DEFAULTS.widgets[id], ...(plain(h.widgets?.[id]) ? h.widgets[id] : {}) };
    const order = [...new Set([...(Array.isArray(h.order) ? h.order : []).filter((id) => widgets[id]), ...DEFAULTS.order])];
    return { ...DEFAULTS, ...h, xp: { ...XP, ...(plain(h.xp) ? h.xp : {}) }, widgets, order, home: { ...DEFAULTS.home, ...(plain(h.home) ? h.home : {}) } };
  }
  function setLook(change) { const next = { ...look(), ...change }; f.save({ ...f.settings, habits: next }); return next; }

  const keyOf = (t) => { const d = new Date(t - 4 * 3600000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const today = () => keyOf(Date.now());
  const dateOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const add = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d.getTime() + 4 * 3600000); };
  const days = (from, to) => { const out = []; for (let k = from; k <= to && out.length < 800; k = add(k, 1)) out.push(k); return out; };
  const get = (name, empty) => { const v = read(KEYS[name]); return plain(v) ? v : empty(); };
  const daysOf = (name) => get(name, () => ({ days: {} })).days || {};
  const put = (name, v) => write(KEYS[name], v);
  // change one day of one of them, stamped so the newer copy wins
  function setDay(name, k, change) {
    const v = get(name, () => ({ days: {} }));
    v.days = v.days || {};
    const d = { ...(v.days[k] || {}), ...change, at: Date.now() };
    for (const x of Object.keys(d)) if (d[x] === null || d[x] === false || d[x] === '') delete d[x];
    v.days[k] = d;
    put(name, v);
    return d;
  }

  const dailyScore = (k) => { const d = daysOf('daily')[k]; return d ? DAILY.filter((x) => d[x]).length : 0; };
  const pagesOn = (k) => Number(daysOf('reading')[k]?.pages) || 0;
  const journalDone = (j) => !!(j && String(j.win || '').trim() && String(j.hard || '').trim() && String(j.next || '').trim());
  function xpOn(k, x = look().xp) {
    const log = daysOf('log')[k] || {}, j = daysOf('journal')[k];
    let n = dailyScore(k) * x.daily + pagesOn(k) * x.page + (journalDone(j) ? x.journal : 0);
    for (const [id] of SESSIONS) if (log[id]) n += x[id] || 0;
    return n;
  }
  // every day anything was kept, from the first
  function allDays() {
    const ks = new Set();
    for (const name of ['daily', 'log', 'reading', 'journal']) for (const k of Object.keys(daysOf(name))) ks.add(k);
    return [...ks].filter((k) => /^\d{4}-\d\d-\d\d$/.test(k)).sort();
  }
  const totalXp = () => { const x = look().xp; return allDays().reduce((n, k) => n + xpOn(k, x), 0); };
  // level L takes 100 × L XP to pass: 100 to reach 2, 300 to reach 3, 600 to reach 4…
  function level(xp = totalXp()) {
    let L = 1, floor = 0;
    while (xp >= floor + 100 * L) { floor += 100 * L; L++; }
    return { level: L, xp, into: xp - floor, need: 100 * L, pct: (xp - floor) / (100 * L) };
  }
  const streak = () => f.daily?.streak(daysOf('daily')) || { n: 0, rescue: false };
  // the longest run there's been, by the same rule (one missed day doesn't end it)
  function bestStreak() {
    const all = allDays();
    if (!all.length) return 0;
    let best = 0, n = 0, missed = 0;
    for (const k of days(all[0], today())) {
      if (dailyScore(k) >= 3) { n++; missed = 0; best = Math.max(best, n); } else if (++missed >= 2) n = 0;
    }
    return best;
  }
  // a stretch of days added up: for the week's review and the month's report
  function summary(from, to) {
    const ks = days(from, to), log = daysOf('log'), jn = daysOf('journal');
    const sessions = Object.fromEntries(SESSIONS.map(([id]) => [id, ks.filter((k) => log[k]?.[id]).length]));
    const moods = ks.map((k) => Number(jn[k]?.mood)).filter((m) => m >= 1 && m <= 5);
    return {
      days: ks.length, xp: ks.reduce((n, k) => n + xpOn(k), 0), pages: ks.reduce((n, k) => n + pagesOn(k), 0),
      gold: ks.filter((k) => dailyScore(k) === 5).length, good: ks.filter((k) => dailyScore(k) >= 3).length,
      sessions, sessionCount: Object.values(sessions).reduce((a, b) => a + b, 0), gym: sessions.gym,
      mood: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null, journal: ks.filter((k) => journalDone(jn[k])).length,
    };
  }
  // what's due, from your plan's Deadlines (tests first among the same day)
  function upcoming(n = 6) {
    const p = window.fluentioPlan, plan = p?.current?.();
    if (!plan) return [];
    const t0 = dateOf(today()).setHours(0, 0, 0, 0);
    return plan.deadlines.filter((x) => !x.done && !x.event && x.end >= t0).map((x) => ({ ...x, days: Math.round((x.t - t0) / DAY), test: /test|exam|quiz|assessment|AMC|AIME/i.test(x.what) })).slice(0, n);
  }
  // what's on now, how far it's got, and what's next
  function now() {
    const p = window.fluentioPlan, plan = p?.current?.();
    if (!plan) return null;
    const st = p.status(plan, read('fluentio.plan') || {});
    if (!st) return null;
    const it = st.now, m = st.m;
    return { now: it ? { name: it.name.replace(/:.*$/, ''), at: it.at, end: it.end, pct: Math.min(1, Math.max(0, (m - it.at) / Math.max(1, it.end - it.at))), left: Math.max(1, Math.round(it.end - m)) } : null, next: st.next ? { name: st.next.name.replace(/:.*$/, ''), at: st.next.at } : null, clock: p.clock };
  }

  // Home's strip: the level bar and what's on now with how far it's got (each can be off: Habits → Customize)
  function homeStrip() {
    const el = f.el, box = el('section', { className: 'hb-home', 'aria-label': 'Level and now' });
    const draw = () => {
      const lk = look(), parts = [];
      if (lk.home.level) {
        const L = level(), c = lk.widgets.level.color;
        parts.push(el('a', { className: 'hbh-part', href: f.link('habits/'), style: c ? `--w-color:${c}` : '' }, el('span', { className: 'hbh-label' }, el('b', {}, `Level ${L.level}`), el('small', {}, `${L.into} / ${L.need} XP`)), el('div', { className: 'hbh-bar' }, el('i', { style: `width:${Math.round(L.pct * 100)}%` }))));
      }
      const n = lk.home.now ? now() : null;
      if (n && (n.now || n.next)) {
        const c = lk.widgets.now.color;
        parts.push(el('a', { className: 'hbh-part', href: f.link('schedule/#today'), style: c ? `--w-color:${c}` : '' },
          el('span', { className: 'hbh-label' }, n.now ? el('b', {}, n.now.name) : el('b', {}, 'Free'), el('small', {}, [n.now ? `${n.now.left} min left` : '', n.next ? `next: ${n.next.name} ${n.clock(n.next.at)}` : ''].filter(Boolean).join(' · '))),
          el('div', { className: 'hbh-bar' }, el('i', { style: `width:${Math.round((n.now?.pct || 0) * 100)}%` }))));
      }
      box.hidden = !parts.length;
      box.replaceChildren(...parts);
    };
    draw();
    addEventListener('fluentio:daily', () => setTimeout(draw, 50));
    addEventListener('fluentio:settings', draw);
    setInterval(() => { if (!document.hidden) draw(); }, 30000);
    return box;
  }

  f.habits = { homeStrip, KEYS, SESSIONS, XP, WIDGETS, DEFAULTS, DAILY, look, setLook, keyOf, today, dateOf, add, days, get, daysOf, put, setDay, dailyScore, pagesOn, journalDone, xpOn, totalXp, level, streak, bestStreak, summary, upcoming, now };
})();
