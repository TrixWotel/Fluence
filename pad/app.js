// Notes: plain notes, a list on the left and the open one beside it, with no tools. ⌘B, ⌘I and ⌘U make text bold,
// italic or underlined (and that's all it keeps); a web address you type or paste becomes a link (⌘-click opens it), and
// pointing at a link offers Open and Remove link, which makes it plain text that stays plain. The first line is a note's
// name. They're kept in this browser ('fluentio.pad') and go with your progress to GitHub (kit/progress.js), a note at a
// time, the newer copy winning. Links: #<id> opens a note.
const f = window.fluentio, box = document.getElementById('pd');
if (f && box) {
  const { el, svg, read, write } = f;
  const KEY = 'fluentio.pad';
  const load = () => { const s = read(KEY); return s && typeof s.notes === 'object' ? s : { v: 1, notes: {} }; };
  const save = (s) => write(KEY, s);
  const newId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  // ---------- what a note may hold: bold, italic, underline, links, lines ----------
  const KEEP = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', BR: 'br', DIV: 'div', P: 'div', A: 'a' };
  const WEB = /\b(?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]}]/gi;
  function clean(html) {
    const t = document.createElement('template');
    t.innerHTML = String(html || '');
    const walk = (from, to) => {
      for (const n of [...from.childNodes]) {
        if (n.nodeType === 3) { to.append(n.textContent); continue; }
        if (n.nodeType !== 1) continue;
        const tag = KEEP[n.tagName];
        if (n.tagName === 'SPAN' && n.hasAttribute('data-plain')) { const s = document.createElement('span'); s.setAttribute('data-plain', ''); walk(n, s); to.append(s); continue; }
        if (!tag) { walk(n, to); continue; }
        const e = document.createElement(tag);
        if (tag === 'a') {
          const href = n.getAttribute('href') || '';
          if (!/^https?:\/\//i.test(href)) { walk(n, to); continue; }
          e.href = href; e.target = '_blank'; e.rel = 'noopener';
        }
        walk(n, e);
        to.append(e);
      }
    };
    const out = document.createElement('div');
    walk(t.content, out);
    return out.innerHTML;
  }
  const textOf = (html) => { const d = document.createElement('div'); d.innerHTML = html.replace(/<(div|br)[^>]*>/gi, '\n$&'); return d.textContent; };
  const titleOf = (n) => textOf(n.html).split('\n').map((l) => l.trim()).find(Boolean) || 'New note';
  const lineTwo = (n) => textOf(n.html).split('\n').map((l) => l.trim()).filter(Boolean)[1] || '';
  const when = (t) => { const d = new Date(t), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }); };

  // ---------- links that make themselves ----------
  // (a web address in the text, outside a link and outside text you made plain, becomes a link; the caret stays put)
  function linkify(root) {
    const sel = getSelection(), at = sel.rangeCount ? sel.getRangeAt(0) : null;
    const caret = at && root.contains(at.startContainer) ? { node: at.startContainer, off: at.startOffset } : null;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('a, [data-plain]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let changed = false;
    for (const node of nodes) {
      const text = node.textContent;
      WEB.lastIndex = 0;
      let m;
      while ((m = WEB.exec(text))) {
        // (not while you're still typing it: the caret right at its end means it isn't finished)
        if (caret && caret.node === node && caret.off === m.index + m[0].length) continue;
        const start = m.index, word = m[0], rest = node.splitText(start), after = rest.splitText(word.length);
        const a = document.createElement('a');
        a.href = /^www\./i.test(word) ? `https://${word}` : word; a.target = '_blank'; a.rel = 'noopener';
        rest.replaceWith(a); a.append(rest);
        if (caret && caret.node === node && caret.off > start) {
          // (the caret was after the link: put it back in the text after it)
          const r = document.createRange(), off = caret.off - start - word.length;
          if (off >= 0) { r.setStart(after, Math.min(off, after.length)); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); }
        }
        changed = true;
        break;
      }
    }
    if (changed) linkify(root);
    return changed;
  }

  // ---------- the page ----------
  let open = decodeURIComponent(location.hash.slice(1)), ed = null, soon = 0, pop = null;
  const list = () => Object.entries(load().notes).map(([id, n]) => ({ id, ...n })).sort((a, b) => b.at - a.at);
  const isJournal = () => /^journal(\/|$)/.test(open);
  function keep() {
    if (!ed || !open || isJournal()) return;
    clearTimeout(soon); soon = 0;
    const s = load(), html = clean(ed.innerHTML), was = s.notes[open];
    if (was && was.html === html) return;
    s.notes[open] = { html, made: was?.made || Date.now(), at: Date.now() };
    save(s);
    drawSide();
  }
  function make() {
    keep();
    const s = load(), id = newId();
    s.notes[id] = { html: '', made: Date.now(), at: Date.now() };
    save(s);
    go(id);
    ed?.focus();
  }
  function remove(id) {
    const s = load();
    delete s.notes[id];
    save(s);
    if (id === open) { open = list()[0]?.id || ''; history.replaceState(null, '', open ? `#${open}` : location.pathname); }
    draw();
  }
  function go(id) { keep(); open = id; history.replaceState(null, '', `#${id}`); draw(); }

  const side = el('nav', { className: 'pd-side', 'aria-label': 'Notes' });
  function drawSide() {
    const H = f.habits?.look().journal ? f.habits : null, jt = H ? H.daysOf('journal')[H.today()] : null;
    side.replaceChildren(el('button', { type: 'button', className: 'pd-new', onclick: make }, '+ New note'),
      H ? el('div', { className: `pd-note pd-journal${isJournal() ? ' on' : ''}`, role: 'link', tabIndex: 0, onclick: () => go('journal'), onkeydown: (e) => { if (e.key === 'Enter') go('journal'); } }, el('b', {}, 'Journal'), el('small', {}, H.journalDone(jt) ? 'Tonight’s is written' : 'Win · Hard · Tomorrow')) : null,
      ...list().map((n) => {
        const del = el('button', { type: 'button', className: 'pd-del', title: 'Delete this note', 'aria-label': `Delete ${titleOf(n)}`, onclick: (e) => {
          e.stopPropagation();
          if (del.classList.contains('sure')) { remove(n.id); return; }
          del.classList.add('sure'); del.textContent = 'Delete?';
          setTimeout(() => { if (del.isConnected) { del.classList.remove('sure'); del.replaceChildren(svg('x')); } }, 3000);
        } }, svg('x'));
        return el('div', { className: `pd-note${n.id === open ? ' on' : ''}`, role: 'link', tabIndex: 0, onclick: () => go(n.id), onkeydown: (e) => { if (e.key === 'Enter') go(n.id); } },
          el('b', {}, titleOf(n)), el('small', {}, [when(n.at), lineTwo(n)].filter(Boolean).join(' · ')), del);
      }));
  }
  // ---------- the journal: three lines a night and your mood (kit/habits.js keeps them, 'fluentio.journal') ----------
  function journal() {
    const H = f.habits, arg = open.split('/')[1], k = /^\d{4}-\d\d-\d\d$/.test(arg || '') ? arg : H.today(), j = H.daysOf('journal')[k] || {};
    const save = (ch) => {
      const d = H.setDay('journal', k, ch);
      if (k === H.today() && f.daily?.tick) f.daily.tick('note', H.journalDone(d));
      drawSide();
    };
    const line = (key, label, place) => {
      const t = el('textarea', { className: 'pd-jl', rows: 2, placeholder: place, value: j[key] || '' });
      let w = 0;
      t.addEventListener('input', () => { clearTimeout(w); w = setTimeout(() => save({ [key]: t.value }), 400); });
      t.addEventListener('blur', () => { clearTimeout(w); save({ [key]: t.value }); });
      return el('label', { className: 'pd-jrow' }, el('b', {}, label), t);
    };
    const moods = el('div', { className: 'pd-moods', role: 'radiogroup', 'aria-label': 'Mood' }, ...[1, 2, 3, 4, 5].map((m) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(Number(j.mood) === m), className: Number(j.mood) === m ? 'on' : '', onclick: () => { j.mood = Number(j.mood) === m ? null : m; save({ mood: j.mood }); for (const b of moods.children) { const on = Number(b.textContent) === j.mood; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } } }, String(m))));
    const jn = H.daysOf('journal'), week = H.days(H.add(k, -6), k);
    const graph = el('div', { className: 'pd-mgraph' }, ...week.map((d) => { const m = Number(jn[d]?.mood) || 0; return el('a', { href: `#journal/${d}`, className: d === k ? 'on' : '', title: m ? `${m} of 5` : 'no mood' }, el('i', { style: `height:${m * 20}%` }), el('small', {}, H.dateOf(d).toLocaleDateString('en-US', { weekday: 'narrow' }))); }));
    const past = Object.keys(jn).filter((d) => d !== k && /^\d{4}/.test(d)).sort().reverse().slice(0, 10);
    return el('div', { className: 'pd-journal-view' },
      el('div', { className: 'pd-jhead' }, el('a', { href: `#journal/${H.add(k, -1)}`, className: 'pd-jnav', 'aria-label': 'The day before' }, '‹'),
        el('h1', {}, k === H.today() ? 'Tonight' : H.dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })),
        k < H.today() ? el('a', { href: `#journal/${H.add(k, 1)}`, className: 'pd-jnav', 'aria-label': 'The day after' }, '›') : null),
      line('win', 'Win', 'Something that went right'), line('hard', 'Hard', 'Something that was hard'), line('next', 'Tomorrow’s one thing', 'The one thing that matters most'),
      el('div', { className: 'pd-jrow' }, el('b', {}, 'Mood'), moods),
      el('div', { className: 'pd-jrow' }, el('b', {}, 'This week'), graph),
      past.length ? el('div', { className: 'pd-jrow' }, el('b', {}, 'Before'), el('div', { className: 'pd-jpast' }, ...past.map((d) => el('a', { href: `#journal/${d}` }, el('span', {}, H.dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })), el('small', {}, jn[d].win || jn[d].next || ''))))) : null);
  }
  function closePop() { pop?.remove(); pop = null; }
  function linkPop(a) {
    closePop();
    const r = a.getBoundingClientRect();
    pop = el('div', { className: 'pd-link', role: 'toolbar', 'aria-label': 'Link' },
      el('button', { type: 'button', onclick: () => { window.open(a.href, '_blank', 'noopener'); closePop(); } }, 'Open'),
      el('button', { type: 'button', onclick: () => {
        // (its words stay, as plain text that won't turn back into a link)
        const s = document.createElement('span');
        s.setAttribute('data-plain', '');
        s.append(...a.childNodes);
        a.replaceWith(s);
        closePop();
        keep();
      } }, 'Remove link'));
    document.body.append(pop);
    pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8))}px`;
    pop.style.top = `${r.bottom + 6}px`;
    pop.addEventListener('mouseleave', () => setTimeout(() => { if (pop && !pop.matches(':hover') && !a.matches(':hover')) closePop(); }, 250));
  }
  function draw() {
    if (isJournal() && !f.habits?.look().journal) { open = ''; history.replaceState(null, '', location.pathname); }
    if (isJournal() && f.habits) { closePop(); ed = null; drawSide(); box.replaceChildren(side, journal()); return; }
    const notes = list();
    if (!notes.length) { const s = load(), id = newId(); s.notes[id] = { html: '', made: Date.now(), at: Date.now() }; save(s); open = id; }
    else if (!load().notes[open]) open = notes[0].id;
    drawSide();
    ed = el('div', { className: 'pd-ed', contentEditable: 'true', spellcheck: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note' });
    ed.innerHTML = load().notes[open]?.html || '';
    ed.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(keep, 400); });
    ed.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'Tab' || e.key.startsWith('Arrow')) { if (linkify(ed)) keep(); } });
    ed.addEventListener('blur', () => { linkify(ed); keep(); });
    // (only bold, italic and underline: the browser's other shortcuts that add formatting are left out)
    ed.addEventListener('beforeinput', (e) => { if (/^format(?!Bold|Italic|Underline)/.test(e.inputType)) e.preventDefault(); });
    // (what's pasted comes in as plain text, its web addresses as links)
    ed.addEventListener('paste', (e) => {
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
      requestAnimationFrame(() => { linkify(ed); keep(); });
    });
    // (⌘-click or ctrl-click opens a link; pointing at one offers Open and Remove link)
    ed.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && (e.metaKey || e.ctrlKey)) { e.preventDefault(); window.open(a.href, '_blank', 'noopener'); } });
    ed.addEventListener('mouseover', (e) => { const a = e.target.closest('a'); if (a && ed.contains(a) && pop?.dataset.for !== a.href) { linkPop(a); pop.dataset.for = a.href; } });
    ed.addEventListener('mouseleave', () => setTimeout(() => { if (pop && !pop.matches(':hover')) closePop(); }, 250));
    box.replaceChildren(side, ed);
  }

  draw();
  if (ed && !load().notes[open]?.html) ed.focus();
  addEventListener('pagehide', keep);
  addEventListener('hashchange', () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && id !== open) { if (/^journal/.test(id)) { keep(); open = id; draw(); } else go(id); } });
  // (another tab, or your progress arriving from another browser: drawn again unless you're typing here)
  addEventListener('storage', (e) => { if (e.key === KEY && document.activeElement !== ed) draw(); });
  addEventListener('scroll', closePop, true);
}
