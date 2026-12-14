// Habits: Today (cards you can turn off, recolor, resize and move, in a grid, columns or a list), Goals, Reading,
// Review (Sunday's look back at the week) and Report (a month, to print). The numbers come from kit/habits.js.
const f = window.fluentio, H = f?.habits, box = document.getElementById('hb');
if (f && H && box) {
  const { el, svg } = f;
  const fmt = (k, o) => H.dateOf(k).toLocaleDateString('en-US', o);
  const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
  const route = () => { const [tab = 'today', arg = ''] = decodeURIComponent(location.hash.slice(1)).split('/'); return { tab, arg }; };
  let editing = false;
  const bar = (pct, cls = '') => el('div', { className: `hb-bar ${cls}` }, el('i', { style: `width:${Math.round(Math.max(0, Math.min(1, pct)) * 100)}%` }));
  const field = (value, place, save, area) => {
    const e = el(area ? 'textarea' : 'input', { className: 'hb-in', placeholder: place, value: value || '', rows: area ? 3 : null });
    let t = 0;
    e.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => save(e.value), 400); });
    e.addEventListener('blur', () => { clearTimeout(t); save(e.value); });
    return e;
  };

  // ---------- the cards on Today ----------
  const W = {
    level() {
      const L = H.level(), wk = H.summary(H.add(H.today(), -6), H.today());
      return [el('div', { className: 'hb-level' }, el('b', {}, `Level ${L.level}`), el('span', {}, `${L.into} / ${L.need} XP`), el('small', {}, `${L.xp.toLocaleString('en-US')} XP in all · ${wk.xp} this week · ${H.xpOn(H.today())} today`)), bar(L.pct, 'big')];
    },
    daily() { return [f.dailyCard ? f.dailyCard() : el('p', {}, 'The Daily 5 needs kit/daily.js.')]; },
    now() {
      const n = H.now();
      if (!n) return [el('p', { className: 'muted' }, 'Your plan isn’t in this browser yet: open Schedule once.')];
      return [n.now ? el('div', { className: 'hb-now' }, el('small', {}, `Now · until ${n.clock(n.now.end)}`), el('b', {}, n.now.name), bar(n.now.pct), el('span', { className: 'muted' }, `${n.now.left} min left`)) : el('p', { className: 'muted' }, 'Nothing on right now.'),
        n.next ? el('p', { className: 'hb-next' }, 'Next: ', el('b', {}, n.next.name), ` ${n.clock(n.next.at)}`) : null];
    },
    sessions() {
      const k = H.today(), log = H.daysOf('log')[k] || {}, x = H.look().xp;
      return [el('div', { className: 'hb-sessions' }, ...H.SESSIONS.map(([id, name]) => el('button', {
        type: 'button', className: `hb-sess${log[id] ? ' on' : ''}`, 'aria-pressed': String(!!log[id]),
        onclick: () => { H.setDay('log', k, { [id]: log[id] ? null : 1 }); draw(); },
      }, el('span', {}, name), el('small', {}, `+${x[id] || 0} XP`))))];
    },
    countdown(size) {
      const list = H.upcoming(size === 's' ? 3 : size === 'l' ? 10 : 6);
      if (!list.length) return [el('p', { className: 'muted' }, 'Nothing due on your Deadlines page.')];
      return [el('div', { className: 'hb-rows' }, ...list.map((x) => el('div', { className: `hb-row${x.test ? ' test' : ''}` },
        el('b', { className: 'hb-days' }, x.days <= 0 ? 'today' : x.days === 1 ? '1 day' : `${x.days} days`), el('span', {}, x.what.replace(/,? due 9 AM$/, '')))))];
    },
    streak() {
      const st = H.streak(), best = Math.max(H.bestStreak(), st.n), MIL = [3, 7, 14, 30, 60, 100];
      return [el('div', { className: 'hb-streak' }, el('span', { className: `hb-flame${st.n ? ' lit' : ''}` }, '🔥'), el('b', {}, String(st.n)), el('span', { className: 'muted' }, `day${st.n === 1 ? '' : 's'} · best ${best}`)),
        st.rescue ? el('p', { className: 'dl-rescue' }, 'Rescue day. One miss is fine. Three today keeps it going.') : null,
        el('div', { className: 'hb-badges' }, ...MIL.map((m) => el('span', { className: `hb-badge${best >= m ? ' got' : ''}`, title: `${m} days` }, String(m))))];
    },
    heatmap(size) {
      const weeks = size === 's' ? 18 : size === 'm' ? 27 : 53, end = H.today(), endDay = H.dateOf(end).getDay();
      const start = H.add(end, -(weeks * 7 - 1) - (6 - endDay)), ks = H.days(start, H.add(end, 6 - endDay));
      const grid = el('div', { className: 'hb-heat', style: `--weeks:${weeks}` }, ...ks.map((k) => {
        const n = k > end ? -1 : H.dailyScore(k);
        return el('i', { className: n < 0 ? 'later' : '', style: n > 0 ? `--a:${20 + n * 16}%` : '', title: `${fmt(k, { month: 'short', day: 'numeric' })}: ${Math.max(0, n)} of 5` });
      }));
      const s = H.summary(start, end);
      return [grid, el('p', { className: 'muted small' }, `${s.gold} gold · ${s.good} good days in ${weeks} weeks`)];
    },
    reading() {
      const r = H.get('reading', () => ({ days: {}, shelf: [] })), k = H.today(), n = H.pagesOn(k);
      return [el('p', {}, r.book?.title ? el('b', {}, r.book.title) : el('a', { href: '#reading' }, 'Start a book')),
        el('div', { className: 'hb-pages' }, el('b', {}, String(n)), el('span', { className: 'muted' }, 'pages today'),
          ...[1, 5, 10].map((d) => el('button', { type: 'button', className: 'btn', onclick: () => { H.setDay('reading', k, { pages: n + d }); draw(); } }, `+${d}`)))];
    },
    mood() {
      const jn = H.daysOf('journal'), ks = H.days(H.add(H.today(), -6), H.today());
      return [el('div', { className: 'hb-mood' }, ...ks.map((k) => { const m = Number(jn[k]?.mood) || 0; return el('div', { className: 'hb-mcol', title: m ? `${m} of 5` : 'no entry' }, el('i', { style: `height:${m * 20}%` }), el('small', {}, fmt(k, { weekday: 'narrow' }))); })),
        H.look().journal ? el('a', { className: 'muted small', href: f.link('pad/#journal') }, 'Write tonight’s journal') : null];
    },
  };

  // a card, and its controls in Customize
  function card(id, w, i, n, lk) {
    const name = Object.fromEntries(H.WIDGETS)[id];
    const c = el('article', { className: `hb-card size-${w.size}${w.on ? '' : ' off'}`, style: w.color ? `--w-color:${w.color}` : '' });
    c.append(el('h2', {}, name));
    if (editing) {
      const set = (ch) => { const widgets = { ...lk.widgets, [id]: { ...w, ...ch } }; H.setLook({ widgets }); draw(); };
      const move = (d) => { const order = [...lk.order], j = order.indexOf(id), to = j + d; if (to < 0 || to >= order.length) return; [order[j], order[to]] = [order[to], order[j]]; H.setLook({ order }); draw(); };
      c.append(el('div', { className: 'hb-tools' },
        el('button', { type: 'button', className: 'btn', title: 'Move up', disabled: i === 0, onclick: () => move(-1) }, '↑'),
        el('button', { type: 'button', className: 'btn', title: 'Move down', disabled: i === n - 1, onclick: () => move(1) }, '↓'),
        el('div', { className: 'seg' }, ...[['s', 'S'], ['m', 'M'], ['l', 'L']].map(([v, t]) => el('button', { type: 'button', className: w.size === v ? 'on' : '', onclick: () => set({ size: v }) }, t))),
        el('input', { type: 'color', title: 'Color', value: w.color || '#ededed', oninput: (e) => { c.style.setProperty('--w-color', e.target.value); }, onchange: (e) => set({ color: e.target.value }) }),
        w.color ? el('button', { type: 'button', className: 'btn', onclick: () => set({ color: '' }) }, 'Theme color') : null,
        el('button', { type: 'button', className: 'btn', onclick: () => set({ on: !w.on }) }, w.on ? 'Hide' : 'Show')));
    }
    if (w.on) c.append(...(W[id](w.size) || []).filter(Boolean));
    return c;
  }
  function today() {
    const lk = H.look(), ids = lk.order.filter((id) => editing || lk.widgets[id].on);
    const grid = el('div', { className: `hb-grid layout-${lk.layout}`, style: `--cols:${lk.cols}` }, ...ids.map((id, i) => card(id, lk.widgets[id], i, ids.length, lk)));
    const out = [grid];
    if (editing) {
      const x = lk.xp, row = (k, label) => el('label', { className: 'hb-xp' }, el('span', {}, label), el('input', { type: 'number', min: 0, max: 999, value: x[k], onchange: (e) => { H.setLook({ xp: { ...x, [k]: Math.max(0, Number(e.target.value) || 0) } }); } }));
      out.unshift(el('section', { className: 'hb-custom' },
        el('div', { className: 'hb-crow' }, el('b', {}, 'Layout'), el('div', { className: 'seg' }, ...[['grid', 'Grid'], ['columns', 'Columns'], ['list', 'List']].map(([v, t]) => el('button', { type: 'button', className: lk.layout === v ? 'on' : '', onclick: () => { H.setLook({ layout: v }); draw(); } }, t))),
          lk.layout !== 'list' ? el('div', { className: 'seg' }, ...[2, 3, 4].map((v) => el('button', { type: 'button', className: lk.cols === v ? 'on' : '', onclick: () => { H.setLook({ cols: v }); draw(); } }, `${v} across`))) : null),
        el('div', { className: 'hb-crow' }, el('b', {}, 'On Home'),
          ...[['level', 'Level bar'], ['now', 'Now bar']].map(([k, t]) => el('label', { className: 'hb-check' }, el('input', { type: 'checkbox', checked: lk.home[k], onchange: (e) => H.setLook({ home: { ...lk.home, [k]: e.target.checked } }) }), t)),
          el('label', { className: 'hb-check' }, el('input', { type: 'checkbox', checked: f.settings.dailyFive !== false, onchange: (e) => f.save({ ...f.settings, dailyFive: e.target.checked }) }), 'Daily 5'),
          el('label', { className: 'hb-check' }, el('input', { type: 'checkbox', checked: f.settings.dailySound !== false, onchange: (e) => f.save({ ...f.settings, dailySound: e.target.checked }) }), 'Click sound'),
          el('label', { className: 'hb-check' }, el('input', { type: 'checkbox', checked: !!lk.journal, onchange: (e) => H.setLook({ journal: e.target.checked }) }), 'Journal in Notes'),
          el('label', { className: 'hb-check' }, el('input', { type: 'checkbox', checked: lk.bar !== false, onchange: (e) => H.setLook({ bar: e.target.checked }) }), 'Habits in the bar')),
        el('div', { className: 'hb-crow wrap' }, el('b', {}, 'XP'), row('daily', 'Each Daily 5'), row('page', 'A page'), lk.journal ? row('journal', 'Journal') : null, ...H.SESSIONS.map(([id, name]) => row(id, name))),
        el('div', { className: 'hb-crow' }, el('button', { type: 'button', className: 'btn', onclick: () => { if (confirm('Put Habits back the way it started? (What you’ve logged stays.)')) { f.save({ ...f.settings, habits: H.DEFAULTS }); draw(); } } }, 'Reset the look'))));
    }
    return out;
  }

  // ---------- Goals ----------
  const GROUPS = ['Foundation', 'Learning', 'Tech', 'Body', 'Mind'];
  function goals() {
    const g = H.get('goals', () => ({ goals: [] })), list = Array.isArray(g.goals) ? g.goals : [];
    const groups = Array.isArray(g.groups) && g.groups.length ? g.groups : [...GROUPS];
    const save = () => { g.goals = list; g.groups = groups; g.at = Date.now(); H.put('goals', g); };
    const one = (x) => {
      const pct = el('b', {}, `${x.progress || 0}%`), b = bar((x.progress || 0) / 100);
      return el('article', { className: 'hb-goal' },
        el('div', { className: 'hb-ghead' }, field(x.title, 'Goal', (v) => { x.title = v; save(); }),
          el('button', { type: 'button', className: 'btn', title: 'Delete', onclick: () => { if (confirm(`Delete “${x.title || 'this goal'}”?`)) { list.splice(list.indexOf(x), 1); save(); draw(); } } }, svg('x'))),
        el('div', { className: 'hb-gfields' },
          el('label', {}, el('small', {}, 'Target'), field(x.target, 'What done looks like', (v) => { x.target = v; save(); })),
          el('label', {}, el('small', {}, 'First step'), field(x.first, 'The very next thing', (v) => { x.first = v; save(); })),
          el('label', {}, el('small', {}, 'In a month'), field(x.month, 'Where it should be', (v) => { x.month = v; save(); })),
          el('label', {}, el('small', {}, 'By June 18'), field(x.june, 'Where it should be', (v) => { x.june = v; save(); }))),
        el('div', { className: 'hb-gprog' }, b, pct, el('input', { type: 'range', min: 0, max: 100, step: 5, value: x.progress || 0, 'aria-label': 'Progress', oninput: (e) => { x.progress = Number(e.target.value); pct.textContent = `${x.progress}%`; b.firstChild.style.width = `${x.progress}%`; }, onchange: save })));
    };
    // (the groups are yours too: rename one by its name, take an empty one away, or add one at the end)
    const rename = (grp, v) => { v = v.trim(); if (!v || v === grp || groups.includes(v)) return; groups[groups.indexOf(grp)] = v; for (const x of list) if (x.group === grp) x.group = v; save(); draw(); };
    return [...groups.map((grp) => {
      const mine = list.filter((x) => x.group === grp), avg = mine.length ? mine.reduce((n, x) => n + (x.progress || 0), 0) / mine.length : 0;
      return el('section', { className: 'hb-group' },
        el('div', { className: 'hb-gtitle' }, el('input', { className: 'hb-gname', value: grp, 'aria-label': 'Group name', onchange: (e) => rename(grp, e.target.value) }), mine.length ? el('span', { className: 'muted' }, `${Math.round(avg)}%`) : null,
          !mine.length ? el('button', { type: 'button', className: 'btn', title: 'Remove this group', onclick: () => { groups.splice(groups.indexOf(grp), 1); save(); draw(); } }, svg('x')) : null,
          el('button', { type: 'button', className: 'btn', onclick: () => { list.push({ id: `g${Date.now().toString(36)}`, group: grp, title: '', progress: 0 }); save(); draw(); } }, '+ Goal')),
        mine.length ? el('div', { className: 'hb-goals' }, ...mine.map(one)) : el('p', { className: 'muted small' }, `No ${grp.toLowerCase()} goals yet.`));
    }), el('button', { type: 'button', className: 'btn', style: 'justify-self:start', onclick: () => { let n = 'New group', i = 2; while (groups.includes(n)) n = `New group ${i++}`; groups.push(n); save(); draw(); } }, '+ Group'),
    // (a goal in a group that's gone stays, under its old name, until you move it)
    ...[...new Set(list.map((x) => x.group).filter((x) => !groups.includes(x)))].map((grp) => el('p', { className: 'muted small' }, `${list.filter((x) => x.group === grp).length} in “${grp}”, a group that’s gone.`))];
  }

  // ---------- Reading ----------
  function reading() {
    const r = H.get('reading', () => ({ days: {}, shelf: [] })), k = H.today(), n = H.pagesOn(k);
    r.shelf = Array.isArray(r.shelf) ? r.shelf : [];
    const save = () => { r.at = Date.now(); H.put('reading', r); };
    const ks = H.days(H.add(k, -13), k), most = Math.max(10, ...ks.map(H.pagesOn));
    const read = r.book?.title ? Object.entries(r.days || {}).filter(([d]) => d >= (r.book.start || '0')).reduce((a, [, v]) => a + (Number(v.pages) || 0), 0) : 0;
    return [
      el('section', { className: 'hb-card size-l' }, el('h2', {}, 'Reading now'),
        r.book?.title ? el('div', { className: 'hb-book' }, el('b', {}, r.book.title), el('span', { className: 'muted' }, r.book.pages ? `${read} of ${r.book.pages} pages` : `${read} pages so far`), r.book.pages ? bar(read / r.book.pages) : null,
          el('div', { className: 'hb-pages' }, el('span', {}, 'Today'), el('input', { type: 'number', min: 0, className: 'hb-in short', value: n, onchange: (e) => { H.setDay('reading', k, { pages: Math.max(0, Number(e.target.value) || 0) || null }); draw(); } }), el('span', { className: 'muted' }, 'pages'),
            el('button', { type: 'button', className: 'btn', onclick: () => { r.shelf.unshift({ title: r.book.title, pages: r.book.pages || read, done: k }); r.book = null; save(); draw(); } }, 'Finished it')))
          : el('form', { className: 'hb-pages', onsubmit: (e) => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; r.book = { title: t, pages: Number(e.target.p.value) || 0, start: k }; save(); draw(); } },
            el('input', { name: 't', className: 'hb-in', placeholder: 'Book title' }), el('input', { name: 'p', type: 'number', min: 0, className: 'hb-in short', placeholder: 'Pages' }), el('button', { className: 'btn' }, 'Start'))),
      el('section', { className: 'hb-card size-l' }, el('h2', {}, 'Pages a day'), el('div', { className: 'hb-chart' }, ...ks.map((d) => el('div', { className: 'hb-mcol', title: `${fmt(d, { month: 'short', day: 'numeric' })}: ${H.pagesOn(d)}` }, el('i', { style: `height:${(H.pagesOn(d) / most) * 100}%` }), el('small', {}, fmt(d, { weekday: 'narrow' })))))),
      el('section', { className: 'hb-card size-l' }, el('h2', {}, `Shelf · ${plural(r.shelf.length, 'book')}`),
        r.shelf.length ? el('div', { className: 'hb-shelf' }, ...r.shelf.map((b) => el('div', { className: 'hb-spine' }, el('b', {}, b.title), el('small', {}, `${b.pages ? `${b.pages} pages · ` : ''}${fmt(b.done, { month: 'short', day: 'numeric', year: 'numeric' })}`)))) : el('p', { className: 'muted small' }, 'Books you finish go here.')),
    ];
  }

  // ---------- Review (the week up to Sunday) ----------
  const sundayOf = (k) => H.add(k, (7 - H.dateOf(k).getDay()) % 7);
  function review(arg) {
    const sun = /^\d{4}-\d\d-\d\d$/.test(arg) ? sundayOf(arg) : sundayOf(H.today()), mon = H.add(sun, -6), s = H.summary(mon, sun < H.today() ? sun : H.today());
    const rv = H.get('reviews', () => ({ weeks: {} })), w = rv.weeks?.[sun] || {};
    const save = (k, v) => { rv.weeks = rv.weeks || {}; rv.weeks[sun] = { ...(rv.weeks[sun] || {}), [k]: v, at: Date.now() }; H.put('reviews', rv); };
    const stat = (n, label) => el('div', { className: 'hb-stat' }, el('b', {}, n), el('small', {}, label));
    return [
      el('div', { className: 'hb-week' }, el('a', { className: 'btn', href: `#review/${H.add(sun, -7)}` }, '‹'), el('h2', {}, `${fmt(mon, { month: 'short', day: 'numeric' })} – ${fmt(sun, { month: 'short', day: 'numeric' })}`), el('a', { className: 'btn', href: `#review/${H.add(sun, 7)}` }, '›')),
      el('div', { className: 'hb-stats' }, stat(String(H.streak().n), 'streak'), stat(String(s.xp), 'XP'), stat(String(s.pages), 'pages'), stat(String(s.sessionCount), 'sessions'), stat(`${s.gym}`, 'gym days'), stat(`${s.gold}`, 'gold days'), H.look().journal ? stat(s.mood ? s.mood.toFixed(1) : '–', 'mood') : null),
      el('div', { className: 'hb-reflect' },
        el('label', {}, el('b', {}, 'What went well'), field(w.a, 'A few lines', (v) => save('a', v), true)),
        el('label', {}, el('b', {}, 'What was hard'), field(w.b, 'A few lines', (v) => save('b', v), true)),
        el('label', {}, el('b', {}, 'Next week’s focus'), field(w.c, 'One thing', (v) => save('c', v), true))),
    ];
  }

  // ---------- Report (a month, to print for your parents) ----------
  function report(arg) {
    const m = /^\d{4}-\d\d$/.test(arg) ? arg : H.today().slice(0, 7), [y, mo] = m.split('-').map(Number);
    const first = `${m}-01`, last = H.add(`${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}-01`, -1), s = H.summary(first, last < H.today() ? last : H.today());
    const rp = H.get('report', () => ({ months: {} })), r = rp.months?.[m] || {};
    const save = (k, v) => { rp.months = rp.months || {}; rp.months[m] = { ...(rp.months[m] || {}), [k]: v, at: Date.now() }; H.put('report', rp); };
    const grades = Array.isArray(r.grades) ? r.grades : [];
    const shelf = (H.get('reading', () => ({})).shelf || []).filter((b) => String(b.done || '').startsWith(m));
    const prev = `${mo === 1 ? y - 1 : y}-${String(mo === 1 ? 12 : mo - 1).padStart(2, '0')}`, next = `${mo === 12 ? y + 1 : y}-${String(mo === 12 ? 1 : mo + 1).padStart(2, '0')}`;
    const stat = (n, label) => el('div', { className: 'hb-stat' }, el('b', {}, n), el('small', {}, label));
    return [
      el('div', { className: 'hb-week' }, el('a', { className: 'btn no-print', href: `#report/${prev}` }, '‹'), el('h2', {}, `${H.dateOf(first).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} report`), el('a', { className: 'btn no-print', href: `#report/${next}` }, '›'),
        el('button', { type: 'button', className: 'btn no-print', onclick: () => print() }, 'Print')),
      el('div', { className: 'hb-stats' }, stat(String(s.good), 'good days'), stat(String(s.gold), 'gold days'), stat(String(H.bestStreak()), 'best streak'), stat(String(s.xp), 'XP'), stat(String(s.pages), 'pages read'), stat(String(shelf.length), 'books finished'), stat(String(s.sessionCount), 'sessions'), H.look().journal ? stat(s.mood ? s.mood.toFixed(1) : '–', 'mood') : null),
      el('p', { className: 'muted' }, H.SESSIONS.map(([id, name]) => `${name} ${s.sessions[id]}`).join(' · ')),
      el('div', { className: 'hb-reflect' },
        el('label', {}, el('b', {}, 'Topics learned'), field(r.topics, 'One a line', (v) => save('topics', v), true)),
        el('label', {}, el('b', {}, 'Projects shipped'), field(r.projects, 'One a line', (v) => save('projects', v), true))),
      el('section', { className: 'hb-grades' }, el('h2', {}, 'Grades'),
        el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Class'), el('th', {}, 'What'), el('th', {}, 'Grade'), el('th', { className: 'no-print' }))),
          el('tbody', {}, ...grades.map((g, i) => el('tr', {}, ...['cls', 'what', 'grade'].map((k) => el('td', {}, field(g[k], '', (v) => { grades[i] = { ...grades[i], [k]: v }; save('grades', grades); }))),
            el('td', { className: 'no-print' }, el('button', { type: 'button', className: 'btn', onclick: () => { grades.splice(i, 1); save('grades', grades); draw(); } }, svg('x'))))))),
        el('button', { type: 'button', className: 'btn no-print', onclick: () => { grades.push({}); save('grades', grades); draw(); } }, '+ Grade')),
      shelf.length ? el('p', {}, el('b', {}, 'Books: '), shelf.map((b) => b.title).join(', ')) : null,
    ];
  }

  const TABS = [['today', 'Today'], ['goals', 'Goals'], ['reading', 'Reading'], ['review', 'Review'], ['report', 'Report']];
  function draw() {
    const { tab, arg } = route(), here = TABS.some(([id]) => id === tab) ? tab : 'today';
    const head = el('nav', { className: 'hb-tabs no-print' }, ...TABS.map(([id, t]) => el('a', { href: `#${id}`, className: id === here ? 'on' : '' }, t)),
      here === 'today' ? el('button', { type: 'button', className: `btn hb-edit${editing ? ' on' : ''}`, onclick: () => { editing = !editing; draw(); } }, editing ? 'Done' : 'Customize') : null);
    const body = here === 'goals' ? goals() : here === 'reading' ? reading() : here === 'review' ? review(arg) : here === 'report' ? report(arg) : today();
    box.className = `hb tab-${here}`;
    box.replaceChildren(head, ...body.filter(Boolean));
  }
  draw();
  addEventListener('hashchange', draw);
  addEventListener('storage', (e) => { if (/^fluentio\.(daily|habits|reading|journal|goals|look)$/.test(e.key || '') && !box.contains(document.activeElement)) draw(); });
  addEventListener('fluentio:daily', () => { if (route().tab === 'today') setTimeout(draw, 350); });
  addEventListener('fluentio:settings', () => { if (!box.contains(document.activeElement) || editing) draw(); });
  setInterval(() => { if (!document.hidden && route().tab === 'today' && !editing && !box.contains(document.activeElement)) draw(); }, 60000);
}
