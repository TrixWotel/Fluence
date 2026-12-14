// The Daily 5 on Home: five things to tick each night (phone out at 10:30, lights out at 11, homework started on time,
// 10 pages read, a 3-line note), a ring that fills as you tick them, and a streak. 5 of 5 is a gold day (a short burst of
// confetti), 3 or 4 a good day, 0 to 2 a reset day. The streak counts days with 3 or more, and never on one missed day:
// one miss shows a calm "rescue day" line instead, and only two in a row start it over. Milestones at 3, 7, 14, 30, 60
// and 100 days. A day runs until 4 AM, so ticking lights out after midnight still counts for the night before.
// Kept as 'fluentio.daily' ({ days: { 'YYYY-MM-DD': { phone, lights, hw, read, note, at } } }): with your progress, a day
// at a time, the newer copy winning. A soft click when you tick (Settings → Home, 'dailySound').
(() => {
  const f = window.fluentio;
  if (!f) return;
  const { el, read, write } = f;
  const KEY = 'fluentio.daily', DAY = 86400000, ROLL = 4;   // (the day turns over at 4 AM)
  const ITEMS = [['phone', 'Phone out', '10:30'], ['lights', 'Lights out', '11:00'], ['hw', 'Homework', 'on time'], ['read', '10 pages', 'read'], ['note', '3-line note', 'written']];
  const MILESTONES = [3, 7, 14, 30, 60, 100];
  const keyOf = (t) => { const d = new Date(t - ROLL * 3600000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const load = () => { const v = read(KEY); return v && typeof v.days === 'object' && v.days ? v : { days: {} }; };
  const scoreOf = (d) => (d ? ITEMS.filter(([k]) => d[k]).length : 0);
  const kindOf = (n) => (n === 5 ? 'gold' : n >= 3 ? 'good' : 'reset');

  // the streak: days with 3+, going back from yesterday (today counts once it has 3); one missed day is skipped over,
  // two in a row end it. Also whether yesterday was a miss after a streak (a rescue day)
  function streak(days, now = Date.now()) {
    const today = keyOf(now), back = (i) => keyOf(now - i * DAY);
    let n = scoreOf(days[today]) >= 3 ? 1 : 0, missed = 0, i = 1, firstMiss = null;
    for (; i < 800; i++) {
      const s = scoreOf(days[back(i)]);
      if (s >= 3) { n++; missed = 0; continue; }
      if (!days[back(i)] && !Object.keys(days).some((k) => k < back(i))) break;   // (nothing kept before this)
      missed++;
      if (firstMiss == null) firstMiss = i;
      if (missed >= 2) break;
    }
    const rescue = scoreOf(days[back(1)]) < 3 && scoreOf(days[back(2)]) >= 3 && scoreOf(days[today]) < 3;
    return { n, rescue };
  }

  // a soft click (a short filtered tick, no sound file)
  let ac = null;
  function click(up) {
    if (f.settings.dailySound === false) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(up ? 880 : 520, t); o.frequency.exponentialRampToValueAtTime(up ? 1320 : 390, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.14);
    } catch {}
  }
  // a short burst of confetti from the ring, in the page's own colors
  function confetti(from) {
    if (!f.moving()) return;
    const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, cs = getComputedStyle(document.documentElement);
    const colors = ['#e8c46a', cs.getPropertyValue('--accent').trim() || '#ededed', cs.getPropertyValue('--accent-2').trim() || '#b48cff', '#f2f2f2'];
    for (let i = 0; i < 38; i++) {
      const p = el('i', { className: 'dl-bit' }), a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 110;
      p.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i % colors.length]};--x:${Math.cos(a) * v}px;--y:${Math.sin(a) * v - 40}px;--r:${Math.random() * 540 - 270}deg`;
      document.body.append(p);
      setTimeout(() => p.remove(), 1100);
    }
  }

  const R = 30, C = 2 * Math.PI * R;
  function draw(box, burst) {
    const s = load(), today = keyOf(Date.now()), d = s.days[today] || {}, n = scoreOf(d), st = streak(s.days), kind = kindOf(n);
    const ring = el('div', { className: `dl-ring ${kind}`, role: 'img', 'aria-label': `${n} of 5 today` });
    ring.innerHTML = `<svg viewBox="0 0 72 72"><circle class="dl-track" cx="36" cy="36" r="${R}"/><circle class="dl-fill" cx="36" cy="36" r="${R}" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - n / 5)}"/></svg>`;
    ring.append(el('b', {}, `${n}`), el('small', {}, n === 5 ? 'gold' : n >= 3 ? 'good' : 'of 5'));
    const checks = el('div', { className: 'dl-checks' }, ...ITEMS.map(([k, name, sub]) => el('button', {
      type: 'button', className: `dl-check${d[k] ? ' on' : ''}`, 'aria-pressed': String(!!d[k]),
      onclick: () => {
        const v = load(), day = v.days[today] || {}, was = scoreOf(day);
        if (day[k]) delete day[k]; else day[k] = 1;
        day.at = Date.now();
        v.days[today] = day;
        write(KEY, v);
        dispatchEvent(new CustomEvent('fluentio:daily'));
        click(!!day[k]);
        draw(box, was < 5 && scoreOf(day) === 5);
      },
    }, el('span', { className: 'dl-box', 'aria-hidden': 'true' }), el('span', { className: 'dl-name' }, name), el('small', {}, sub))));
    const next = MILESTONES.find((m) => m > st.n), hit = [...MILESTONES].reverse().find((m) => m <= st.n);
    const flame = el('div', { className: `dl-streak${st.n ? ' lit' : ''}` },
      el('span', { className: 'dl-flame', 'aria-hidden': 'true' }, '🔥'),
      el('b', {}, String(st.n)), el('small', {}, st.n === 1 ? 'day' : 'days'),
      el('span', { className: 'dl-badge' }, [hit ? `${hit}-day badge` : '', next ? `next at ${next}` : ''].filter(Boolean).join(' · ')));
    box.replaceChildren(...[ring, checks, flame,
      st.rescue ? el('p', { className: 'dl-rescue' }, 'Rescue day. Yesterday slipped, and that’s fine. Three today keeps the streak.') : null].filter(Boolean));
    if (burst) { click(true); confetti(ring); }
  }

  // (the journal ticks the note when its three lines are written)
  const tick = (k, on = true) => { const v = load(), t = keyOf(Date.now()), day = v.days[t] || {}; if (!!day[k] === on) return; if (on) day[k] = 1; else delete day[k]; day.at = Date.now(); v.days[t] = day; write(KEY, v); dispatchEvent(new CustomEvent('fluentio:daily')); };
  f.daily = { load, streak, scoreOf, keyOf, ITEMS, tick };
  f.dailyCard = () => {
    const box = el('section', { className: 'daily', 'aria-label': 'Daily 5' });
    draw(box, false);
    addEventListener('storage', (e) => { if (e.key === KEY) draw(box, false); });
    addEventListener('fluentio:daily', () => { if (box.isConnected && !box.contains(document.activeElement)) draw(box, false); });
    // (a new day at 4 AM, or coming back to the tab)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(box, false); });
    return box;
  };
})();
