// Canvas in Schedule: your assignments and events, from Canvas's calendar feed (Canvas → Calendar → Calendar Feed).
// A browser can't read Canvas directly (Canvas doesn't let other sites ask it), so your Database does it: Settings →
// Home → Canvas keeps the feed's link in canvas.url on Database's canvas branch, and a GitHub Action there
// (.github/workflows/canvas.yml) fetches the feed every hour into canvas.ics next to it. This reads that file with the
// same sign-in Schedule uses, keeps a copy in this browser ('fluentio:canvas', not part of your progress), and tells the
// page when it has something new ('fluence:plan').
(function (root) {
  const KEY = 'fluentio:canvas', BRANCH = 'canvas', DAY = 86400000, FRESH = 20 * 60000;
  const read = (k) => { try { return JSON.parse(root.localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { if (v == null) root.localStorage.removeItem(k); else root.localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const conn = () => ['fluentio:music', 'fluentio:github'].map(read).find((c) => c?.token && /^[\w.-]+\/[\w.-]+$/.test(String(c.repo || '').trim())) || null;
  async function gh(path, { method = 'GET', body, raw = false } = {}) {
    const c = conn();
    if (!c) throw Object.assign(new Error('Connect your Database in Settings first.'), { status: 0 });
    const r = await fetch(`${c.api || 'https://api.github.com'}/repos/${c.repo.trim()}${path}`, {
      method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: `Bearer ${c.token}`, Accept: raw ? 'application/vnd.github.raw' : 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    });
    if (!r.ok) { let m = ''; try { m = (await r.json()).message; } catch {} throw Object.assign(new Error(m || `GitHub said ${r.status}`), { status: r.status }); }
    return raw ? r.text() : r.status === 204 ? null : r.json();
  }
  const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

  // ---------- the feed, read ----------
  // (lines folded onto the next with a space put back together, text unescaped, and each event's name, course, day,
  // time and link; Canvas names an assignment "Title [Course]")
  const unescape = (s) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
  function when(v, params) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(v.trim());
    if (!m) return null;
    const [, y, mo, d, h, mi, , z] = m;
    if (h == null || /VALUE=DATE(?!-)/i.test(params)) { const t = new Date(+y, +mo - 1, +d); return { t: t.getTime(), at: null }; }
    const at = z ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)) : new Date(+y, +mo - 1, +d, +h, +mi);
    return { t: new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime(), at: at.getHours() * 60 + at.getMinutes(), exact: at.getTime() };
  }
  function parse(text) {
    const lines = String(text).replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'), out = [];
    let ev = null;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { ev = {}; continue; }
      if (line === 'END:VEVENT') { if (ev?.summary && ev.start) out.push(ev); ev = null; continue; }
      if (!ev) continue;
      const i = line.indexOf(':');
      if (i < 0) continue;
      const [name, ...params] = line.slice(0, i).split(';'), value = line.slice(i + 1);
      if (name === 'SUMMARY') ev.summary = unescape(value);
      else if (name === 'DTSTART') ev.start = when(value, params.join(';'));
      else if (name === 'URL') ev.url = value.trim();
      else if (name === 'UID') ev.uid = value.trim();
    }
    return out.map((e) => {
      const m = /^(.*?)\s*\[([^\]]+)\]\s*$/.exec(e.summary), what = m ? m[1] : e.summary;
      return { id: e.uid || `${e.start.t}|${what}`, what, course: m ? m[2] : '', t: e.start.t, end: e.start.t, at: e.start.at, url: /^https:\/\//.test(e.url || '') ? e.url : '', task: /assignment/i.test(`${e.uid} ${e.url}`), canvas: true };
    }).sort((a, b) => a.t - b.t || (a.at ?? 1440) - (b.at ?? 1440));
  }

  // ---------- what this browser has ----------
  const state = () => read(KEY) || { items: [], at: 0, error: '' };
  // the items from two weeks back to four months on
  function items(now = Date.now()) {
    const s = state();
    return (s.items || []).filter((x) => x.t >= now - 14 * DAY && x.t <= now + 120 * DAY);
  }
  let busy = null;
  function refresh(force = false) {
    const s = state();
    if (!conn() || (!force && Date.now() - (s.tried || 0) < FRESH)) return Promise.resolve(s);
    if (busy) return busy;
    busy = gh(`/contents/canvas.ics?ref=${BRANCH}`, { raw: true })
      .then((text) => ({ items: parse(text), at: Date.now(), tried: Date.now(), error: '', linked: true }))
      .catch((e) => ({ ...s, tried: Date.now(), linked: e.status === 404 ? !!s.linked : s.linked, error: e.status === 404 ? '' : e.message }))
      .then((next) => {
        const changed = JSON.stringify(next.items) !== JSON.stringify(s.items);
        write(KEY, next);
        if (changed) root.dispatchEvent(new Event('fluence:plan'));
        return next;
      })
      .finally(() => { busy = null; });
    return busy;
  }

  // ---------- connecting (Settings) ----------
  // the feed's link goes in canvas.url on the canvas branch (made from the repo's main branch the first time), and the
  // Action is asked to fetch it now; if the sign-in can't ask that, it runs on the hour anyway
  async function connect(link) {
    let url = String(link || '').trim().replace(/^webcal:\/\//i, 'https://');
    if (!/^https:\/\/[^\s/]+\/feeds\/calendars\/[^\s]+\.ics$/i.test(url)) throw new Error('That isn’t a Canvas calendar feed link. In Canvas: Calendar → Calendar Feed, then copy the link it shows.');
    const repo = await gh('');
    try { await gh(`/git/ref/heads/${BRANCH}`); } catch (e) {
      if (e.status !== 404) throw e;
      const base = await gh(`/git/ref/heads/${repo.default_branch}`);
      await gh('/git/refs', { method: 'POST', body: { ref: `refs/heads/${BRANCH}`, sha: base.object.sha } });
    }
    let sha;
    try { sha = (await gh(`/contents/canvas.url?ref=${BRANCH}`)).sha; } catch (e) { if (e.status !== 404) throw e; }
    await gh('/contents/canvas.url', { method: 'PUT', body: { message: 'Update', content: b64(`${url}\n`), branch: BRANCH, ...(sha ? { sha } : {}) } });
    let now = true;
    try { await gh('/actions/workflows/canvas.yml/dispatches', { method: 'POST', body: { ref: repo.default_branch } }); } catch { now = false; }
    write(KEY, { ...state(), linked: true, error: '', tried: 0 });
    return { now };
  }
  async function disconnect() {
    try { const f = await gh(`/contents/canvas.url?ref=${BRANCH}`); await gh('/contents/canvas.url', { method: 'DELETE', body: { message: 'Update', sha: f.sha, branch: BRANCH } }); } catch (e) { if (e.status !== 404) throw e; }
    try { const f = await gh(`/contents/canvas.ics?ref=${BRANCH}`); await gh('/contents/canvas.ics', { method: 'DELETE', body: { message: 'Update', sha: f.sha, branch: BRANCH } }); } catch (e) { if (e.status !== 404) throw e; }
    write(KEY, null);
    root.dispatchEvent(new Event('fluence:plan'));
  }

  const api = { KEY, parse, items, state, refresh, connect, disconnect, connected: () => !!conn() };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.fluentioCanvas = api;
})(typeof window === 'object' ? window : globalThis);
