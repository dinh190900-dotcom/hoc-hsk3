/* Học HSK3 — giáo trình tự học tiếng Trung. Plain script, no build step. */
{
'use strict';
// stroke data that fails to load offline is already shown to the learner inside the writer box
window.addEventListener('unhandledrejection', e => { const m = String((e.reason && e.reason.message) || e.reason || ''); if (/character data|stroke data/i.test(m)) e.preventDefault(); });
const W = window.HSK_WORDS || [], L = window.HSK_LESSONS || [];
const WB = {}; W.forEach(w => { WB[w.h] = w; });
const LB = {}; L.forEach(l => { LB[l.id] = l; });
const TOTAL = W.length;

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const x = parseD(s); x.setDate(x.getDate() + n); return dstr(x); };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const uniq = a => Array.from(new Set(a));
const hanOnly = s => (String(s).match(/[\u3400-\u9fff]/g) || []).join('');
const view = () => $('#view');

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  slow: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3z"/><text x="14" y="17" font-size="9" font-weight="700" font-family="sans-serif">½</text></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 17V5l11-2v12"/><circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="15.5" r="3"/><path d="M9 5l11-2v3L9 8z"/></svg>',
  yt: '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="5" width="20" height="14" rx="4" fill="#ff0033"/><path d="M10 9l5 3-5 3z" fill="#fff"/></svg>'
};

function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms);
}

/* ---------- pinyin & tones ---------- */
const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ' };
const UNMARK = {}; Object.entries(MARKS).forEach(([b, m]) => [...m].forEach((c, k) => { UNMARK[c] = [b, k + 1]; UNMARK[c.toUpperCase()] = [b.toUpperCase(), k + 1]; }));
function toneOf(s) { for (const c of s) if (UNMARK[c]) return UNMARK[c][1]; return 5; }
function bare(s) { return [...s].map(c => UNMARK[c] ? UNMARK[c][0] : c).join(''); }
function withTone(syl, t) {
  const cap = /^[A-ZÜ]/.test(bare(syl)); let b = bare(syl).toLowerCase();
  if (t === 5) return cap ? b[0].toUpperCase() + b.slice(1) : b;
  let idx = b.indexOf('a'); if (idx < 0) idx = b.indexOf('e');
  if (idx < 0 && b.includes('ou')) idx = b.indexOf('o');
  if (idx < 0) { for (let k = b.length - 1; k >= 0; k--) if ('iouü'.includes(b[k])) { idx = k; break; } }
  if (idx < 0) return syl;
  const v = b[idx]; b = b.slice(0, idx) + MARKS[v][t - 1] + b.slice(idx + 1);
  return cap ? b[0].toUpperCase() + b.slice(1) : b;
}
const pyHTML = sy => sy.map(s => `<span class="t${toneOf(s)}">${esc(s)}</span>`).join('');
function hzHTML(w) {
  const ch = [...w.h];
  if (!S.settings.toneColor || ch.length !== w.sy.length) return esc(w.h);
  return ch.map((c, i) => `<span class="t${toneOf(w.sy[i])}">${esc(c)}</span>`).join('');
}
function sentHTML(ex) {
  return ex.t.map((t, i) => {
    const sy = ex.p[i] || [];
    if (!sy.length) return /^[\s\p{P}]+$/u.test(t) ? `<span class="punc">${esc(t)}</span>` : esc(t);
    const ch = [...t];
    const inner = (S.settings.toneColor && ch.length === sy.length) ? ch.map((c, k) => `<span class="t${toneOf(sy[k])}">${esc(c)}</span>`).join('') : esc(t);
    return `<ruby>${inner}<rt>${pyHTML(sy)}</rt></ruby>`;
  }).join('');
}
const sentText = ex => ex.t.join('');
// text with Chinese runs shown as tappable pinyin ruby (grammar explanations and patterns)
function segHTML(segs, fallback = '') {
  if (!Array.isArray(segs)) return esc(fallback);
  return segs.map(x => typeof x === 'string' ? esc(x) : `<span class="zseg" data-say="${esc(x.t)}" role="button" tabindex="0" lang="zh">${sentHTML({ t: [x.t], p: [x.p] })}</span>`).join('');
}
const sentPy = ex => ex.p.map(s => s.join('')).filter(Boolean).join(' ');

/* ---------- state ---------- */
const KEY = 'hsk3-state-v1';
const DEF_SETTINGS = { voiceSrc: 'auto', rate: 0.8, py: true, toneColor: true, voice: '', pace: 3, goal: 30, outline: true, modes: { read: true, listen: true, recall: true }, maxReview: 60 };
function fresh() { return { v: 1, start: today(), setT: 0, settings: { ...DEF_SETTINGS, modes: { ...DEF_SETTINGS.modes } }, days: {}, done: {}, steps: {}, srs: {}, lib: {}, notes: {}, resetT: 0 }; }
// keep only object entries (one bad entry must never blank the app)
function objOf(o, ok = () => true) { const r = {}; if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !Array.isArray(v) && ok(v)) r[k] = v; return r; }
// Settings come from this device, from sync and from old versions: force every field to its expected type and range.
function cleanSettings(x) {
  const d = DEF_SETTINGS; x = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const num = (v, lo, hi, def) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  const bool = (v, def) => typeof v === 'boolean' ? v : def;
  const m = x.modes && typeof x.modes === 'object' ? x.modes : {};
  const out = {
    voiceSrc: ['auto', 'device', 'claude'].includes(x.voiceSrc) ? x.voiceSrc : d.voiceSrc,
    rate: num(x.rate, 0.5, 1.2, d.rate), py: bool(x.py, d.py), toneColor: bool(x.toneColor, d.toneColor),
    voice: typeof x.voice === 'string' ? x.voice.slice(0, 200) : '', pace: Math.round(num(x.pace, 1, 4, d.pace)),
    goal: Math.round(num(x.goal, 5, 180, d.goal)), outline: bool(x.outline, d.outline), maxReview: Math.round(num(x.maxReview, 5, 500, d.maxReview)),
    modes: { read: bool(m.read, d.modes.read), listen: bool(m.listen, d.modes.listen), recall: bool(m.recall, d.modes.recall) }
  };
  if (!Object.values(out.modes).some(Boolean)) out.modes.read = true;
  for (const k of Object.keys(x)) if (!(k in out) && /^[a-zA-Z]{1,20}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof x[k])) out[k] = typeof x[k] === 'string' ? x[k].slice(0, 200) : x[k];
  return out;
}
function normalize(s) {
  const f = fresh(); s = s && typeof s === 'object' ? s : {};
  return {
    v: 1, start: typeof s.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.start) ? s.start : f.start, setT: +s.setT || 0,
    settings: cleanSettings(s.settings),
    resetT: +s.resetT || 0,
    days: objOf(s.days), done: objOf(s.done), steps: objOf(s.steps), srs: objOf(s.srs, v => typeof v.d === 'string' || v.del), lib: s.lib && typeof s.lib === 'object' && !Array.isArray(s.lib) ? s.lib : {},
    notes: objOf(s.notes, v => typeof v.h === 'string' && typeof v.id === 'string')
  };
}
function loadLocal() {
  let r = null;
  try { r = localStorage.getItem(KEY); return r ? normalize(JSON.parse(r)) : null; }
  catch { // keep the unreadable copy instead of silently overwriting it
    try { if (r) localStorage.setItem(KEY + '-corrupt-' + Date.now(), r.slice(0, 2e6)); } catch { }
    return null;
  }
}
let S = loadLocal() || fresh();
let warnedFull = false;
function saveLocal() {
  const txt = JSON.stringify(S);
  try { localStorage.setItem(KEY, txt); return; } catch { }
  // storage full: free handwriting pages first (progress matters more), then retry
  try { localStorage.removeItem('hsk3-sheets-v2'); sheetStore = {}; localStorage.setItem(KEY, txt); toast('Bộ nhớ đầy: đã xóa bớt trang ô li cũ để giữ tiến độ học'); return; } catch { }
  if (!warnedFull) { warnedFull = true; toast(sync.ready ? 'Bộ nhớ của trình duyệt đã đầy; tiến độ vẫn được lưu vào tài khoản' : 'Bộ nhớ của trình duyệt đã đầy, tiến độ mới có thể không được lưu', 5000); }
}

function dayRec(d = today()) { return S.days[d] || (S.days[d] = { m: 0, n: 0 }); }
function bump(field, n = 1) { const r = dayRec(); r[field] = (r[field] || 0) + n; touch('profile'); }
function markStep(lid, step) {
  const s = S.steps[lid] || (S.steps[lid] = {});
  if (!s[step]) { s[step] = Date.now(); bump(lid > 0 ? 'st' : 'n'); }
  if (lid > 0 && LB[lid]) { const lp = lessonPlanToday(LB[lid]); const g = lp.G.find(x => x.includes(step)); if (lp.next && g && g.every(k => s[k]) && lp.next !== g) { const h = location.hash; setTimeout(() => { if (location.hash === h) toast('Xong phần học hôm nay theo nhịp của bạn. Nghỉ ngơi hoặc học tiếp đều được!', 3500); }, 400); } }
  touch('profile');
}

/* ---------- merge (for sync & backup import) ---------- */
function mergeProfile(a, b) {
  const out = { start: [a.start, b.start].filter(Boolean).sort()[0] || today() };
  if ((b.setT || 0) > (a.setT || 0)) { out.settings = b.settings; out.setT = b.setT; } else { out.settings = a.settings; out.setT = a.setT || 0; }
  out.days = { ...a.days };
  for (const [d, r] of Object.entries(b.days || {})) {
    const x = out.days[d] || {}; const m = {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(r)])) if (k !== 'dm') m[k] = Math.max(+x[k] || 0, +r[k] || 0);
    const da = x.dm && typeof x.dm === 'object' ? x.dm : null, db = r.dm && typeof r.dm === 'object' ? r.dm : null;
    if (da || db) {
      const dm = {};
      for (const o of [da, db]) if (o) for (const [dv, v] of Object.entries(o)) dm[dv] = Math.max(dm[dv] || 0, +v || 0);
      m.dm = dm; const legacy = (da ? 0 : +x.m || 0) + (db ? 0 : +r.m || 0); // a side from an older version has minutes but no per-device split
      m.m = Math.max(m.m || 0, Math.round((legacy + Object.values(dm).reduce((p, q) => p + q, 0)) * 100) / 100);
    }
    out.days[d] = m;
  }
  out.done = { ...a.done };
  for (const [k, v] of Object.entries(b.done || {})) if (!out.done[k] || (v.score || 0) > (out.done[k].score || 0)) out.done[k] = v;
  out.steps = JSON.parse(JSON.stringify(a.steps || {}));
  for (const [k, v] of Object.entries(b.steps || {})) out.steps[k] = { ...(v || {}), ...(out.steps[k] || {}) };
  // lib: read marks are timestamps (keep the earliest non-zero), saved links are {u,t} (newest wins)
  out.lib = { ...(b.lib || {}) };
  for (const [k, v] of Object.entries(a.lib || {})) {
    const o = out.lib[k];
    if (v && typeof v === 'object') out.lib[k] = o && typeof o === 'object' && (o.t || 0) > (v.t || 0) ? o : v;
    else if (!(o && typeof o === 'object')) out.lib[k] = o && v ? Math.min(+o, +v) : (v || o);
  }
  return out;
}
function mergeSrs(a, b) {
  const out = { ...a };
  for (const [h, c] of Object.entries(b || {})) if (!out[h] || (c.t || 0) > (out[h].t || 0)) out[h] = c;
  return out;
}
function dropBefore(o, T) { const r = {}; for (const [k, v] of Object.entries(o || {})) if (v && (v.t || 0) >= T) r[k] = v; return r; }
function applyMerge(remote) {
  // A reset on any device wins over everything recorded before it.
  const rr = +remote.resetT || 0;
  if (rr > (S.resetT || 0)) {
    S.srs = dropBefore(S.srs, rr); S.notes = dropBefore(S.notes, rr); S.done = dropBefore(S.done, rr);
    S.days = {}; S.steps = {}; S.lib = {}; S.resetT = rr;
  }
  const T = S.resetT || 0;
  if (T) {
    remote = { ...remote, srs: dropBefore(remote.srs, T), notes: dropBefore(remote.notes, T), done: dropBefore(remote.done, T) };
    if (rr < T) { remote.days = {}; remote.steps = {}; remote.lib = {}; }
  }
  const p = mergeProfile(S, normalize(remote));
  S.start = p.start; S.settings = normalize({ settings: p.settings }).settings; S.setT = p.setT;
  S.days = p.days; S.done = p.done; S.steps = p.steps;
  S.srs = mergeSrs(S.srs, remote.srs || {});
  S.lib = p.lib;
  S.notes = mergeNotes(S.notes, remote.notes || {});
  Object.values(S.notes).forEach(registerCustom);
}

/* ---------- cloud sync (claude db, per-person private docs) ---------- */
const sync = { db: null, base: '', dirty: new Set(), timer: 0, busy: false, state: 'local', lastPull: 0, ready: false };
const DOCS = ['profile', 'srs1', 'srs2', 'srs3', 'notes'];
function docPayload(name) {
  if (name === 'profile') return { start: S.start, setT: S.setT, resetT: S.resetT || 0, settings: S.settings, days: S.days, done: S.done, steps: S.steps, lib: S.lib };
  if (name === 'notes') return { notes: S.notes };
  const lv = +name.slice(3), o = {};
  for (const [h, c] of Object.entries(S.srs)) if ((WB[h]?.lv || 3) === lv) o[h] = c;
  return { srs: o };
}
let saveQueued = false;
function touch(...names) {
  // Several touches in one handler (grade + bump + …) write localStorage once.
  if (!saveQueued) { saveQueued = true; queueMicrotask(() => { saveQueued = false; saveLocal(); }); }
  names.forEach(n => sync.dirty.add(n));
  if (sync.db && sync.ready) { clearTimeout(sync.timer); sync.timer = setTimeout(push, 2000); }
}
function touchSrs(h) { touch('srs' + (WB[h]?.lv || 3)); }
function setSync(state) {
  sync.state = state;
  const el = $('#sync'); if (!el) return;
  el.textContent = { local: 'Lưu trên thiết bị này', connecting: 'Đang kết nối…', synced: 'Đã đồng bộ', saving: 'Đang lưu…', error: 'Lỗi đồng bộ' }[state] || state;
  el.title = state === 'local' ? 'Tiến độ chỉ lưu trên thiết bị này. Hãy đăng nhập claude.ai để đồng bộ giữa các thiết bị.' : 'Tiến độ được đồng bộ với tài khoản của bạn';
}
async function initSync() {
  setSync('connecting');
  const timeout = setTimeout(() => { if (!sync.ready) setSync('local'); }, 10000);
  try {
    const c = window.claude;
    if (!c || !c.use) throw new Error('no claude');
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    if (!db || !user) throw new Error('no db');
    const uid = await user.id();
    if (!uid) throw new Error('no uid');
    sync.db = db; sync.base = 'data/users/' + uid;
    await pull(true);
    sync.ready = true;
    clearTimeout(timeout);
    if (sync.dirty.size) push(); else setSync('synced');
  } catch (e) {
    clearTimeout(timeout);
    if (!sync.ready) setSync('local');
  }
}
async function pull(first) {
  if (!sync.db) return;
  const remote = { srs: {} }; let gotAny = false; const cachedEmpty = [];
  for (const name of DOCS) {
    const snap = await sync.db.doc(sync.base + '/' + name).get();
    if (snap.exists) {
      gotAny = true;
      const d = snap.data();
      if (name === 'profile') Object.assign(remote, d); else if (name === 'notes') remote.notes = d.notes || {}; else Object.assign(remote.srs, d.srs || {});
    } else if (snap.metadata && snap.metadata.fromCache) cachedEmpty.push(name);
  }
  const before = JSON.stringify(DOCS.map(docPayload));
  if (gotAny) applyMerge(remote);
  saveLocal();
  sync.lastPull = Date.now();
  // Push only docs whose merged copy differs from what the server holds, and never over an unconfirmed cache miss.
  const hasProgress = S.setT || Object.keys(S.days).length || Object.keys(S.done).length || Object.keys(S.srs).length || Object.keys(S.steps).length || Object.keys(S.notes).length;
  for (const name of DOCS) {
    if (cachedEmpty.includes(name) || !hasProgress) continue;
    const mine = JSON.stringify(docPayload(name));
    const theirs = name === 'profile' ? JSON.stringify(remote.start ? { start: remote.start, setT: remote.setT, resetT: remote.resetT || 0, settings: remote.settings, days: remote.days, done: remote.done, steps: remote.steps, lib: remote.lib } : null) : null;
    if (name === 'profile' ? mine !== theirs : true) {
      if (name === 'notes') { if (JSON.stringify({ notes: remote.notes || {} }) === mine) continue; }
      else if (name !== 'profile') {
        const lv = +name.slice(3); const part = {};
        for (const [h, c] of Object.entries(remote.srs)) if ((WB[h]?.lv || 3) === lv) part[h] = c;
        if (JSON.stringify({ srs: part }) === mine) continue;
      }
      sync.dirty.add(name);
    }
  }
  if (!first && before !== JSON.stringify(DOCS.map(docPayload))) softRerender();
}
async function push() {
  if (!sync.db || sync.busy || !sync.dirty.size) return;
  sync.busy = true; setSync('saving');
  try {
    while (sync.dirty.size) {
      const name = sync.dirty.values().next().value;
      sync.dirty.delete(name);
      // read-merge-write, so a change made on another device since our last pull is never overwritten
      const ref = sync.db.doc(sync.base + '/' + name);
      const snap = await ref.get();
      if (snap.exists) {
        const d = snap.data() || {};
        applyMerge(name === 'profile' ? { ...d, srs: {} } : name === 'notes' ? { notes: d.notes || {}, resetT: S.resetT } : { srs: d.srs || {}, resetT: S.resetT });
        saveLocal();
      }
      await ref.set({ ...docPayload(name), u: Date.now() });
    }
    setSync('synced'); sync.fails = 0;
  } catch (e) {
    DOCS.forEach(n => sync.dirty.add(n));
    sync.fails = (sync.fails || 0) + 1;
    // Someone opening a shared link may read but not write: stop retrying and keep progress on this device.
    if (/permission|denied|forbidden|not allowed|unauthori|read.?only|403/i.test(String((e && (e.code || e.message)) || e)) || sync.fails >= 6) {
      sync.db = null; sync.ready = false; setSync('local');
      toast('Không lưu được vào tài khoản (có thể bạn đang mở bằng link chia sẻ). Tiến độ vẫn được lưu trên thiết bị này.', 6000);
      return;
    }
    setSync('error');
    clearTimeout(sync.timer); sync.timer = setTimeout(push, Math.min(300000, 15000 * 2 ** (sync.fails - 1)));
  } finally { sync.busy = false; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { clearTimeout(sync.timer); push(); }
  else {
    if (renderTop.day && renderTop.day !== today() && !busyRoute()) rerender();
    if (sync.ready && Date.now() - sync.lastPull > 60000) pull(false).then(push).catch(() => {});
  }
});

// Another tab of this app saved: merge its progress so neither tab overwrites the other.
addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  let o; try { o = normalize(JSON.parse(e.newValue)); } catch { return; }
  const before = JSON.stringify(S);
  applyMerge(o);
  const after = JSON.stringify(S);
  if (after !== before) { if (after !== e.newValue) saveLocal(); softRerender(); }
});
// Roll the Today page over at midnight even if the tab stays open.
setInterval(() => { if (document.visibilityState === 'visible' && renderTop.day && renderTop.day !== today() && !busyRoute()) rerender(); }, 60000);

/* ---------- study-time tracking ---------- */
let lastAct = Date.now();
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, true));
const DEV = (() => { try { let d = localStorage.getItem('hsk3-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('hsk3-dev', d); } return d; } catch { return 'x'; } })();
setInterval(() => {
  if (document.visibilityState !== 'visible' || Date.now() - lastAct > 90000) return;
  if (!/^(lesson|review|drill|sounds|test)/.test(curRoute())) return;
  const r = dayRec(); const dm = r.dm && typeof r.dm === 'object' ? r.dm : (r.dm = {});
  if (!Object.keys(dm).length && r.m) dm[DEV] = r.m;
  dm[DEV] = Math.round(((dm[DEV] || 0) + 0.25) * 100) / 100;
  r.m = Math.round(Object.values(dm).reduce((x, y) => x + (+y || 0), 0) * 100) / 100;
  saveLocal(); sync.dirty.add('profile');
  if (r.m % 2 === 0) touch('profile');
  if (curRoute() === 'today') renderTop();
}, 15000);

function studiedOn(d) { const r = S.days[d]; return !!r && ((r.n || 0) > 0 || (r.m || 0) >= 1 || (r.st || 0) > 0); }
function streak() {
  let d = today(), n = 0;
  if (!studiedOn(d)) d = addDays(d, -1);
  while (studiedOn(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- SRS ---------- */
function dueList() { const t = today(); return Object.entries(S.srs).filter(([h, c]) => WB[h] && c.d <= t).sort((a, b) => a[1].d < b[1].d ? -1 : 1).map(([h]) => h); }
function status(h) { const c = S.srs[h]; if (!c) return 0; return c.i >= 21 ? 2 : 1; }
function schedule(c, g) {
  const f = (c && c.f) || today();
  let { i = 0, e = 2.5, r = 0, l = 0 } = c || {};
  if (g === 0) { r = 0; l++; e = Math.max(1.3, e - 0.2); i = 0; }
  else if (g === 1) { i = r === 0 ? 1 : Math.max(i + 1, Math.round(i * 1.2)); e = Math.max(1.3, e - 0.15); r++; }
  else if (g === 2) { i = r === 0 ? 1 : r === 1 ? 3 : Math.max(i + 1, Math.round(i * e)); r++; }
  else { i = r === 0 ? 3 : r === 1 ? 6 : Math.max(i + 2, Math.round(i * e * 1.3)); e += 0.15; r++; }
  i = Math.min(i, 365);
  return { i, e: Math.round(e * 100) / 100, r, l, d: addDays(today(), i), t: Date.now(), f };
}
const ivlLabel = i => i === 0 ? 'Hôm nay' : i === 1 ? '1 ngày' : i < 30 ? i + ' ngày' : i < 365 ? Math.round(i / 30) + ' tháng' : '1 năm';
function learn(h, ok) {
  if (S.srs[h] && !S.srs[h].del) return;
  S.srs[h] = { i: ok ? 1 : 0, e: 2.5, r: ok ? 1 : 0, l: 0, d: ok ? addDays(today(), 1) : today(), t: Date.now(), f: today() };
  touchSrs(h);
}

/* ---------- speech ---------- */
let voices = [], ttsCap = null, dictCap = null, assetsCap = null, sampleCap = null; const dict = { listening: false };
function loadVoices() { try { voices = (speechSynthesis.getVoices() || []).filter(v => /^(zh|cmn)/i.test(v.lang.replace('_', '-'))); } catch { voices = []; } }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = () => { loadVoices(); if (curRoute() === 'settings') rerender(); }; }
function zhVoice() {
  if (!voices.length) return null;
  if (S.settings.voice) { const v = voices.find(x => x.name === S.settings.voice); if (v) return v; }
  const score = v => (/zh[-_]CN/i.test(v.lang) ? 4 : /zh[-_]TW/i.test(v.lang) ? 2 : /HK|yue/i.test(v.lang) ? 0 : 1) + (v.localService ? 0.5 : 0);
  return voices.slice().sort((a, b) => score(b) - score(a))[0];
}
function allVoicesLoaded() { try { return speechSynthesis.getVoices().length > 0; } catch { return false; } }
let sayTimer = 0;
// iOS only lets speech start from a user gesture; speak a silent utterance on the first touch so later timed calls work.
// Keep a focused field visible above the iPad keyboard inside bottom sheets.
document.addEventListener('focusin', e => {
  const el = e.target; if (!el.matches || !el.matches('input,textarea,select') || !el.closest('.sheet')) return;
  setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { } }, 300);
});
(function unlockSpeech() {
  if (!('speechSynthesis' in window)) return;
  const go = () => { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { } removeEventListener('touchend', go, true); removeEventListener('click', go, true); };
  addEventListener('touchend', go, true); addEventListener('click', go, true);
})();
function say(text, rate) {
  rate = rate || S.settings.rate;
  const v = zhVoice();
  const src = S.settings.voiceSrc || 'auto';
  if (src === 'claude' && ttsCap) { ttsCap.speak(text, { language: 'zh-CN', rate: Math.min(1.5, Math.max(0.7, rate)) }).catch(() => toast('Giọng Claude chưa phát được, thử “Giọng của thiết bị”.')); return; }
  const canNative = 'speechSynthesis' in window && (src === 'device' || v || !allVoicesLoaded() || !ttsCap);
  if (canNative) {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = v ? v.lang : 'zh-CN'; if (v) u.voice = v; u.rate = rate;
      clearTimeout(sayTimer);
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        // iOS Safari drops an utterance queued in the same tick as cancel(); wait a moment.
        speechSynthesis.cancel();
        sayTimer = setTimeout(() => { try { speechSynthesis.speak(u); } catch { } }, 80);
      } else speechSynthesis.speak(u);
      return;
    } catch { /* fall through */ }
  }
  if (ttsCap) { ttsCap.speak(text, { language: 'zh-CN', rate: Math.min(1.5, Math.max(0.7, rate)) }).catch(() => {}); return; }
  toast('Thiết bị chưa có giọng đọc tiếng Trung. Xem Cài đặt → Giọng đọc.');
}
function initCaps() {
  const c = window.claude; if (!c || !c.use) return;
  c.use('tts').then(t => { ttsCap = t; }).catch(() => {});
  c.use('assets').then(a => { assetsCap = a || null; }).catch(() => {});
  c.use('sample').then(a => { sampleCap = a || null; }).catch(() => {});
  c.use('dictation').then(d => {
    dictCap = d; if (!d) return;
    d.onFinal(({ text }) => { const inp = $('#said'); if (inp) { inp.value = (inp.value + text).trim(); const b = $('#check'); if (b) b.click(); } });
    d.onPartial(({ text }) => { const inp = $('#said'); if (inp) inp.placeholder = text; });
    d.onState(({ state }) => { dict.listening = state === 'listening'; const m = $('#mic'); if (m) { m.style.background = dict.listening ? 'var(--red)' : ''; m.style.color = dict.listening ? '#fff' : ''; } });
    $$('.micbtn').forEach(b => { b.hidden = false; });
  }).catch(() => {});
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]');
  if (b) { e.preventDefault(); say(b.dataset.say, b.dataset.rate ? +b.dataset.rate : undefined); }
});
const sayBtn = (text, cls = '', label = 'Nghe') => `<button class="iconbtn ${cls}" data-say="${esc(text)}" aria-label="${label}">${ICON.play}</button>`;
const slowBtn = text => `<button class="iconbtn slowb" data-say="${esc(text)}" data-rate="0.55" aria-label="Nghe chậm" title="Nghe chậm">${ICON.slow}<small>Chậm</small></button>`;

/* ---------- stroke data & writer ---------- */
const strokeCache = {}, strokeLoads = {};
function loadLevel(lv) {
  if (!strokeLoads[lv]) strokeLoads[lv] = fetch('strokes-' + lv + '.json').then(r => { if (!r.ok) throw new Error('strokes'); return r.json(); }).then(d => { Object.assign(strokeCache, d); return d; });
  return strokeLoads[lv];
}
async function getStroke(ch) {
  if (strokeCache[ch]) return strokeCache[ch];
  for (const lv of [1, 2, 3]) { try { await loadLevel(lv); } catch { strokeLoads[lv] = null; } if (strokeCache[ch]) return strokeCache[ch]; }
  throw new Error('no stroke data for ' + ch);
}
function cssColor(v) { const p = document.createElement('i'); p.style.color = `var(${v})`; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c; }
function gridSVG() { return '<svg class="guide" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" y1="0" x2="100" y2="100"/><line x1="100" y1="0" x2="0" y2="100"/><line x1="50" y1="0" x2="50" y2="100"/><line x1="0" y1="50" x2="100" y2="50"/></svg>'; }
function makeWriter(el, ch, size, opts = {}) {
  if (!window.HanziWriter) { el.innerHTML = '<p class="mute small">Không tải được thư viện viết chữ. Kiểm tra kết nối mạng.</p>'; return null; }
  el.style.width = size + 'px'; el.style.height = size + 'px';
  el.innerHTML = gridSVG();
  return HanziWriter.create(el, ch, {
    width: size, height: size, padding: 8,
    strokeColor: cssColor('--ink'), radicalColor: cssColor('--red'), outlineColor: cssColor('--line'),
    drawingColor: cssColor('--red'), highlightColor: cssColor('--gold'),
    strokeAnimationSpeed: 1.1, delayBetweenStrokes: 220, showHintAfterMisses: 2, drawingWidth: Math.max(16, size / 14),
    charDataLoader: (c, onLoad, onErr) => { getStroke(c).then(onLoad, onErr); },
    onLoadCharDataError: () => { el.innerHTML = '<p class="mute small">Chưa có dữ liệu nét cho chữ này.</p>'; },
    ...opts
  });
}
const writerSize = (max = 320) => Math.max(200, Math.min(max, (view().clientWidth || 360) - 48));

/* ---------- character structure ---------- */
let charInfo = null, charLoad = null;
function loadChars() {
  if (!charLoad) charLoad = fetch('chars.json').then(r => { if (!r.ok) throw new Error('chars'); return r.json(); }).then(d => { charInfo = d; return d; }).catch(e => { charLoad = null; throw e; });
  return charLoad;
}
const OPS = { '⿰': 'trái – phải', '⿱': 'trên – dưới', '⿲': 'trái – giữa – phải', '⿳': 'trên – giữa – dưới', '⿴': 'bao quanh', '⿵': 'bao ba phía (mở dưới)', '⿶': 'bao ba phía (mở trên)', '⿷': 'bao ba phía (mở phải)', '⿸': 'bao góc trên – trái', '⿹': 'bao góc trên – phải', '⿺': 'bao góc dưới – trái', '⿻': 'đan chồng lên nhau' };
const TYPES = { pictographic: ['Chữ tượng hình', 'vẽ lại hình dáng sự vật'], ideographic: ['Chữ hội ý', 'ghép nghĩa của các bộ phận'], pictophonetic: ['Chữ hình thanh', 'một phần gợi nghĩa, một phần gợi âm'] };
const COMP_COLORS = ['var(--t4)', 'var(--t2)', 'var(--t3)', 'var(--t1)'];
const GRID_SVG = (mi) => `<path class="gl d" d="M0 512H1024M512 0V1024"/>${mi ? '<path class="gl d" d="M0 0L1024 1024M1024 0L0 1024"/>' : ''}`;
function charSVG(d, opt = {}) {
  // d: stroke data {strokes}; opt.colors: per stroke colour; opt.upto: draw strokes < upto; opt.cur: highlight index
  const n = opt.upto ?? d.strokes.length;
  const paths = d.strokes.slice(0, n).map((p, i) => {
    const col = opt.cur === i ? 'var(--red)' : opt.colors ? opt.colors[i] : opt.fill || 'var(--ink)';
    return `<path d="${p}" style="fill:${col}" ${opt.op ? `fill-opacity="${opt.op}"` : ''}/>`;
  }).join('');
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true">${opt.grid !== false ? GRID_SVG(opt.mi) : ''}<g transform="translate(0,900) scale(1,-1)">${paths}</g></svg>`;
}

/* ---------- writing sheet (trang ô li) ---------- */
const SHEET_KEY = 'hsk3-sheets-v2';
let sheetStore = (() => { try { const o = JSON.parse(localStorage.getItem(SHEET_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } })();
try { localStorage.removeItem('hsk3-sheets-v1'); } catch { }
const SHEET_BUDGET = 1500000; // characters of JSON kept for handwriting; progress always has priority
function saveSheets() {
  for (const k of Object.keys(sheetStore)) if (!sheetStore[k] || !Array.isArray(sheetStore[k].strokes) || !sheetStore[k].strokes.length) delete sheetStore[k];
  let txt = JSON.stringify(sheetStore);
  const keys = Object.keys(sheetStore).sort((a, b) => sheetStore[a].t - sheetStore[b].t);
  while (txt.length > SHEET_BUDGET && keys.length > 1) { delete sheetStore[keys.shift()]; txt = JSON.stringify(sheetStore); }
  try { localStorage.setItem(SHEET_KEY, txt); } catch { try { localStorage.removeItem(SHEET_KEY); } catch { } }
}
const paperPrefs = { mi: true, size: 'm', ink: '#1b1b1f', penOnly: false, rows: 6 };
function renderSheet(host, ch, w) {
  host.innerHTML = '<p class="mute">Đang chuẩn bị trang ô li…</p>';
  Promise.all([getStroke(ch), loadChars().catch(() => ({}))]).then(([sd, ci]) => {
    if (!document.body.contains(host)) return;
    const info = (ci || {})[ch] || null;
    const n = sd.strokes.length;
    const m = info ? info.m : [];
    const colors = m.length === n ? m.map(k => k < 0 ? 'var(--ink)' : COMP_COLORS[k % 4]) : null;
    const comps = info ? info.k : [];
    const ty = info && TYPES[info.ty];
    let how = '';
    if (info && info.ty === 'pictophonetic' && (info.se || info.ph)) {
      const se = comps.find(k => k.c === info.se), ph = comps.find(k => k.c === info.ph);
      how = `${info.se ? `<b lang="zh">${esc(info.se)}</b> ${se && se.m ? '(' + esc(se.m) + ') ' : ''}gợi nghĩa` : ''}${info.se && info.ph ? ', ' : ''}${info.ph ? `<b lang="zh">${esc(info.ph)}</b> ${ph && ph.n ? '(' + esc(ph.n) + ') ' : ''}gợi cách đọc` : ''}.`;
    }
    const wordLine = w ? `<div class="mute">Trong từ <span lang="zh">${esc(w.h)}</span> ${pyHTML(w.sy)} — ${esc(w.vi)}</div>` : '';
    host.innerHTML = `
    <div class="card">
      <div class="si">
        <div><div class="si-big hzgrid">${charSVG(sd, { colors, mi: true })}</div><div class="row" style="justify-content:center;margin-top:8px">${sayBtn(ch)}<button class="btn" id="shAnim">${ICON.pen} Xem viết</button></div></div>
        <div>
          <div class="row" style="align-items:baseline;gap:14px"><span lang="zh" style="font-size:52px;line-height:1">${esc(ch)}</span>${w && [...w.h].length === 1 ? `<span style="font-size:24px;font-weight:600">${pyHTML(w.sy)}</span>` : ''}</div>
          ${wordLine}
          <dl class="meta" style="margin-top:10px">
            <dt>Số nét</dt><dd>${n} nét</dd>
            ${info ? `<dt>Bộ thủ</dt><dd><span lang="zh" style="font-size:22px">${esc(info.r.c)}</span> ${esc(info.r.n)}${info.r.m ? ' – ' + esc(info.r.m) : ''}</dd>` : ''}
            ${info && info.op ? `<dt>Cấu tạo</dt><dd>Kiểu ${esc(OPS[info.op] || '')}</dd>` : ''}
            ${ty ? `<dt>Loại chữ</dt><dd>${ty[0]}: ${ty[1]}</dd>` : ''}
          </dl>
          ${comps.length ? `<div class="legend">${comps.map((k, i) => `<span style="border-left:6px solid ${COMP_COLORS[i % 4]}"><b lang="zh" style="color:${COMP_COLORS[i % 4]}">${esc(k.c)}</b>${k.n ? esc(k.n) : ''}${k.m ? ' · ' + esc(k.m) : ''}</span>`).join('<span style="background:none;padding:4px 0">+</span>')}</div>` : ''}
          ${how ? `<p style="margin:6px 0 0">${how}</p>` : ''}
          ${info && info.h ? `<p style="margin:6px 0 0"><b>Gợi ý nhớ:</b> ${esc(info.h)}</p>` : ''}
        </div>
      </div>
      <h3 style="margin-top:18px">Thứ tự viết ${n} nét</h3>
      <div class="ords">${sd.strokes.map((_, i) => `<div class="ord"><div>${charSVG(sd, { upto: i + 1, cur: i, fill: 'var(--t5)', mi: false })}</div>${i + 1}</div>`).join('')}</div>
      <p class="small mute" style="margin-top:8px">Nét đỏ là nét viết tiếp theo. Quy tắc chung: trên trước dưới sau, trái trước phải sau, ngang trước sổ sau, ngoài trước trong sau.</p>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="row" style="justify-content:space-between"><h3 style="margin:0">Trang ô li luyện viết</h3><span class="small mute">Hàng 1: tô theo chữ mờ · Hàng 2: tô cách ô · Hàng 3 trở đi: tự viết, nhìn mẫu ở ô đầu</span></div>
      <div class="ptools">
        <div class="seg" role="group" aria-label="Kiểu ô"><button data-grid="0" class="${paperPrefs.mi ? '' : 'on'}">Ô điền 田</button><button data-grid="1" class="${paperPrefs.mi ? 'on' : ''}">Ô mễ 米</button></div>
        <div class="seg" role="group" aria-label="Cỡ ô"><button data-size="s" class="${paperPrefs.size === 's' ? 'on' : ''}">Nhỏ</button><button data-size="m" class="${paperPrefs.size === 'm' ? 'on' : ''}">Vừa</button><button data-size="l" class="${paperPrefs.size === 'l' ? 'on' : ''}">To</button></div>
        ${['#1b1b1f', '#c62828', '#1d5fbf'].map(c => `<button class="ink-swatch ${paperPrefs.ink === c ? 'on' : ''}" data-ink="${c}" style="background:${c}" aria-label="Màu mực"></button>`).join('')}
        <label class="row" style="gap:8px"><input type="checkbox" class="switch" id="penOnly" ${paperPrefs.penOnly ? 'checked' : ''}> Chỉ viết bằng Apple Pencil</label>
      </div>
      <div class="paper-wrap"><div class="paper" id="paper"><div class="cells" id="cells"></div><canvas id="ink" aria-label="Vùng viết chữ"></canvas></div></div>
      <div class="ptools"><button class="btn" id="pUndo">Hoàn tác nét</button><button class="btn" id="pClear">Xóa trang</button><button class="btn" id="pMore">Thêm 2 hàng</button><span class="small mute" id="pInfo"></span></div>
    </div>`;
    const animBox = $('.si-big', host);
    $('#shAnim', host).onclick = () => {
      const size = animBox.clientWidth || 200;
      const wr = makeWriter(animBox, ch, size, { showOutline: true, padding: 0 });
      if (wr) wr.animateCharacter({ onComplete: () => setTimeout(() => { animBox.innerHTML = charSVG(sd, { colors, mi: true }); }, 1500) });
    };
    setupPaper(host, ch, sd);
  }).catch(() => { host.innerHTML = '<div class="card"><p>Chưa có dữ liệu nét cho chữ này. Kiểm tra kết nối mạng rồi thử lại.</p></div>'; });
}
function setupPaper(host, ch, sd) {
  const paper = $('#paper', host), cellsEl = $('#cells', host), cv = $('#ink', host);
  // Points are stored in cell units (1 = one cell) with the column count used when drawn,
  // so ink follows its cell when the iPad rotates or the cell size changes.
  const saved = sheetStore[ch];
  const rec = saved && Array.isArray(saved.strokes) ? saved : { strokes: [], rows: paperPrefs.rows, t: Date.now() };
  const keep = () => { rec.t = Date.now(); if (rec.strokes.length) sheetStore[ch] = rec; else delete sheetStore[ch]; saveSheets(); };
  let cols = 6, cell = 96, ctx, W = 0, H = 0;
  const place = s => { const p = s.p[0]; const c0 = Math.floor(p[0]), r0 = Math.floor(p[1]); const idx = r0 * s.k + Math.min(c0, s.k - 1); return [(idx % cols) - c0, Math.floor(idx / cols) - r0, idx]; };
  const rowsNeeded = () => Math.max(rec.rows, ...rec.strokes.map(s => Math.floor(place(s)[2] / cols) + 1));
  const drawCells = () => {
    const w = paper.clientWidth || 600;
    const target = { s: 70, m: 96, l: 130 }[paperPrefs.size];
    cols = Math.max(3, Math.floor(w / target));
    const rows = rowsNeeded();
    cellsEl.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let fig = '';
      if (r === 0) fig = charSVG(sd, { grid: false, fill: '#1b1b1f', op: c === 0 ? 1 : 0.18 });
      else if (r === 1) fig = c % 2 === 0 ? charSVG(sd, { grid: false, fill: '#1b1b1f', op: 0.14 }) : '';
      else if (r === 2) fig = c === 0 ? charSVG(sd, { grid: false, fill: '#1b1b1f', op: 0.12 }) : '';
      cells.push(`<div class="cell"><svg viewBox="0 0 1024 1024" aria-hidden="true">${GRID_SVG(paperPrefs.mi)}</svg>${fig ? `<div style="position:relative;margin-top:-100%;aspect-ratio:1">${fig}</div>` : ''}</div>`);
    }
    cellsEl.innerHTML = cells.join('');
    $('#pInfo', host).textContent = `${rows} hàng × ${cols} ô`;
    sizeCanvas();
  };
  const sizeCanvas = () => {
    const r = cellsEl.getBoundingClientRect(); W = r.width; H = r.height; cell = W / cols || 1;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    redraw();
  };
  const width = (s, b) => Math.max(2.5, cell / 26) * (s.pen ? 0.55 + (b[2] ?? 0.5) : 1);
  const seg = (s, a, b, off) => {
    ctx.strokeStyle = s.c; ctx.lineWidth = width(s, b);
    ctx.beginPath(); ctx.moveTo((a[0] + off[0]) * cell, (a[1] + off[1]) * cell); ctx.lineTo((b[0] + off[0]) * cell, (b[1] + off[1]) * cell); ctx.stroke();
  };
  const redraw = () => {
    if (!ctx) return; ctx.clearRect(0, 0, W, H);
    for (const s of rec.strokes) { const off = place(s); if (s.p.length === 1) seg(s, s.p[0], s.p[0], off); for (let i = 1; i < s.p.length; i++) seg(s, s.p[i - 1], s.p[i], off); }
  };
  let cur = null, curId = null, scrollY0 = null;
  const pt = e => { const r = cv.getBoundingClientRect(); return [+((e.clientX - r.left) / cell).toFixed(3), +((e.clientY - r.top) / cell).toFixed(3), +(e.pressure || 0.5).toFixed(2)]; };
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen' && !paperPrefs.penOnly) { paperPrefs.penOnly = true; const t = $('#penOnly', host); if (t) t.checked = true; toast('Đã nhận Apple Pencil: ngón tay giờ dùng để cuộn trang'); }
    if (paperPrefs.penOnly && e.pointerType === 'touch') { if (!cur) scrollY0 = [e.clientY, window.scrollY]; return; }
    if (cur) return; // ignore a second finger or the palm while a stroke is being drawn
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { }
    curId = e.pointerId;
    cur = { c: paperPrefs.ink, pen: e.pointerType === 'pen', k: cols, p: [pt(e)] };
    rec.strokes.push(cur); seg(cur, cur.p[0], cur.p[0], [0, 0]);
  });
  cv.addEventListener('pointermove', e => {
    if (scrollY0 && e.pointerType === 'touch' && !cur) { window.scrollTo(0, scrollY0[1] - (e.clientY - scrollY0[0])); return; }
    if (!cur || e.pointerId !== curId) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) { const p = pt(ev); const last = cur.p[cur.p.length - 1]; if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 0.004) continue; seg(cur, last, p, [0, 0]); cur.p.push(p); }
  });
  let sess = 0, counted = false;
  const end = e => {
    if (e && e.pointerId !== curId) { if (e.pointerType === 'touch') scrollY0 = null; return; }
    if (cur) { keep(); sess++; if (!counted && sess >= sd.strokes.length * 2) { counted = true; bump('wr'); } }
    cur = null; curId = null; scrollY0 = null;
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);
  $('#pUndo', host).onclick = () => { rec.strokes.pop(); redraw(); keep(); };
  $('#pClear', host).onclick = () => { rec.strokes = []; rec.rows = paperPrefs.rows; keep(); drawCells(); toast('Đã xóa trang, viết lại nào!'); };
  $('#pMore', host).onclick = () => { rec.rows = rowsNeeded() + 2; if (rec.strokes.length) keep(); drawCells(); };
  $$('[data-grid]', host).forEach(b => b.onclick = () => { paperPrefs.mi = b.dataset.grid === '1'; $$('[data-grid]', host).forEach(x => x.classList.toggle('on', x === b)); drawCells(); });
  $$('[data-size]', host).forEach(b => b.onclick = () => { paperPrefs.size = b.dataset.size; $$('[data-size]', host).forEach(x => x.classList.toggle('on', x === b)); drawCells(); });
  $$('[data-ink]', host).forEach(b => b.onclick = () => { paperPrefs.ink = b.dataset.ink; $$('[data-ink]', host).forEach(x => x.classList.toggle('on', x === b)); });
  $('#penOnly', host).onchange = e => { paperPrefs.penOnly = e.target.checked; };
  drawCells();
  let lastW = paper.clientWidth;
  const ro = new ResizeObserver(() => { const w = paper.clientWidth; if (Math.abs(w - lastW) > 2) { lastW = w; drawCells(); } });
  ro.observe(paper); cleanup.push(() => ro.disconnect());
}
const charCode = ch => [...ch].map(c => c.codePointAt(0).toString(16)).join('-');
const fromCode = s => s.split('-').map(x => String.fromCodePoint(parseInt(x, 16))).join('');
function renderWritePage(code) {
  let ch = ''; try { ch = fromCode(code); } catch { }
  if (!/^[\u3400-\u9fff]$/.test(ch)) { view().innerHTML = '<p>Không tìm thấy chữ này.</p>'; return; }
  const w = W.find(x => x.h.includes(ch));
  view().innerHTML = `<a class="back" href="#notebook">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Sổ tay</a><h1>Tập viết chữ <span lang="zh">${esc(ch)}</span></h1><div id="sheetHost"></div>`;
  renderSheet($('#sheetHost'), ch, w);
}

/* ---------- library ---------- */
const LIB = window.HSK_LIBRARY || { stories: [], songs: [], poems: [], extra: {} };
const ART = {
  cat: `<rect width="400" height="260" fill="#ffe3d6"/><circle cx="330" cy="58" r="28" fill="#ffc94a"/><rect y="200" width="400" height="60" fill="#9ccf7a"/><ellipse cx="200" cy="190" rx="70" ry="48" fill="#f29b4b"/><circle cx="200" cy="128" r="44" fill="#f29b4b"/><path d="M166 98l-6-34 28 22zM234 98l6-34-28 22z" fill="#f29b4b"/><circle cx="185" cy="124" r="6" fill="#222"/><circle cx="215" cy="124" r="6" fill="#222"/><path d="M193 142q7 6 14 0" stroke="#222" stroke-width="3" fill="none"/><path d="M150 140h-30M150 148h-28M250 140h30M250 148h28" stroke="#7a4a1f" stroke-width="2"/><path d="M268 196q40-6 36-44" stroke="#f29b4b" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="196" cy="140" r="3" fill="#d65a5a"/>`,
  day: `<rect width="400" height="260" fill="#d9ecff"/><circle cx="70" cy="60" r="30" fill="#ffc94a"/><rect x="220" y="80" width="140" height="120" fill="#f5f0e6" stroke="#c44" stroke-width="4"/><path d="M210 82l80-50 80 50z" fill="#d62828"/><rect x="275" y="140" width="30" height="60" fill="#8a5a3c"/><rect x="235" y="100" width="30" height="26" fill="#9fd3ff"/><rect x="315" y="100" width="30" height="26" fill="#9fd3ff"/><rect y="200" width="400" height="60" fill="#a6d98a"/><circle cx="120" cy="120" r="24" fill="#ffd9b8"/><path d="M96 112q24-30 48 0" fill="#333"/><rect x="100" y="144" width="40" height="50" rx="8" fill="#1d5fbf"/><rect x="132" y="150" width="22" height="30" rx="4" fill="#d62828"/><path d="M108 194v20M132 194v20" stroke="#333" stroke-width="7"/>`,
  stump: `<rect width="400" height="260" fill="#fff1c9"/><rect y="190" width="400" height="70" fill="#c9a86a"/><path d="M0 200h400M0 220h400M0 240h400" stroke="#b08f52" stroke-width="3"/><rect x="250" y="110" width="60" height="90" fill="#8a5a3c"/><ellipse cx="280" cy="110" rx="30" ry="9" fill="#c79a6a"/><ellipse cx="120" cy="170" rx="30" ry="20" fill="#eee"/><circle cx="146" cy="152" r="14" fill="#eee"/><path d="M144 140l-4-30M152 140l6-28" stroke="#eee" stroke-width="9" stroke-linecap="round"/><circle cx="150" cy="150" r="2.5" fill="#222"/><circle cx="60" cy="140" r="20" fill="#ffd9b8"/><path d="M36 130q24-28 48 0z" fill="#e0b64a"/><rect x="44" y="160" width="32" height="40" rx="6" fill="#4a7d3a"/>`,
  crow: `<rect width="400" height="260" fill="#e6f4ff"/><rect y="210" width="400" height="50" fill="#d8c3a0"/><path d="M230 210h70l-6-90h-14l-4-26h-22l-4 26h-14z" fill="#9fd3ff" stroke="#5a8fb8" stroke-width="4"/><rect x="238" y="170" width="56" height="38" fill="#4fa3e0" opacity=".7"/><ellipse cx="140" cy="140" rx="54" ry="32" fill="#2b2b33"/><circle cx="188" cy="112" r="22" fill="#2b2b33"/><path d="M206 108l26 8-26 6z" fill="#f2b705"/><circle cx="194" cy="106" r="4" fill="#fff"/><path d="M110 168l-6 40M140 170l2 40" stroke="#555" stroke-width="5"/><circle cx="60" cy="226" r="10" fill="#9a9aa4"/><circle cx="84" cy="230" r="8" fill="#b0b0b8"/><circle cx="330" cy="230" r="9" fill="#9a9aa4"/>`,
  race: `<rect width="400" height="260" fill="#e8f7e0"/><path d="M0 190q200-30 400 0v70H0z" fill="#9ccf7a"/><rect x="340" y="120" width="6" height="80" fill="#555"/><path d="M346 120h40v24h-40z" fill="#d62828"/><ellipse cx="110" cy="196" rx="46" ry="26" fill="#4a8d3a"/><path d="M78 190q32-40 64 0" fill="#6fb04f"/><circle cx="162" cy="196" r="13" fill="#8fc46f"/><circle cx="166" cy="192" r="2.5" fill="#222"/><ellipse cx="260" cy="150" rx="34" ry="22" fill="#f3f3f3"/><circle cx="288" cy="134" r="16" fill="#f3f3f3"/><path d="M286 120l-4-34M294 120l8-30" stroke="#f3f3f3" stroke-width="9" stroke-linecap="round"/><path d="M296 138q4 2 8 0" stroke="#222" stroke-width="2" fill="none"/><text x="230" y="112" font-size="22" fill="#5d5d66" font-family="sans-serif">z z</text>`,
  sprout: `<rect width="400" height="260" fill="#fff5dc"/><rect y="180" width="400" height="80" fill="#a3784e"/>${[40, 100, 160, 220, 280, 340].map(x => `<path d="M${x} 182v-34M${x} 160q-14-8-18-22M${x} 156q14-8 18-24" stroke="#4a9d3a" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}<circle cx="330" cy="52" r="26" fill="#ffc94a"/><circle cx="200" cy="96" r="18" fill="#ffd9b8"/><path d="M178 90q22-26 44 0z" fill="#e0b64a"/><rect x="186" y="114" width="28" height="36" rx="6" fill="#1d5fbf"/>`,
  snake: `<rect width="400" height="260" fill="#fdecea"/><rect y="200" width="400" height="60" fill="#e6d3b3"/><path d="M60 170q40-60 80 0t80 0 80 0" stroke="#3f9d5a" stroke-width="22" fill="none" stroke-linecap="round"/><circle cx="300" cy="170" r="16" fill="#3f9d5a"/><circle cx="305" cy="165" r="3" fill="#222"/><path d="M316 172l14 4" stroke="#d62828" stroke-width="3"/><path d="M110 180l-10 22M130 180l10 22M190 180l-10 22M210 180l10 22" stroke="#3f9d5a" stroke-width="6" stroke-linecap="round"/><path d="M320 80q10-30 30-20 10 30-10 40h-20z" fill="#b5651d"/><rect x="326" y="52" width="12" height="12" fill="#8a4a1f"/>`,
  panda: `<rect width="400" height="260" fill="#eaf7ea"/><rect y="205" width="400" height="55" fill="#8fc46f"/><path d="M40 205V60M60 205V80M350 205V50" stroke="#5aa04a" stroke-width="10"/><ellipse cx="200" cy="170" rx="62" ry="50" fill="#fff" stroke="#222" stroke-width="3"/><circle cx="200" cy="104" r="44" fill="#fff" stroke="#222" stroke-width="3"/><circle cx="166" cy="70" r="14" fill="#222"/><circle cx="234" cy="70" r="14" fill="#222"/><ellipse cx="184" cy="102" rx="11" ry="14" fill="#222"/><ellipse cx="216" cy="102" rx="11" ry="14" fill="#222"/><circle cx="186" cy="100" r="3" fill="#fff"/><circle cx="218" cy="100" r="3" fill="#fff"/><ellipse cx="200" cy="118" rx="6" ry="4" fill="#222"/><path d="M200 46l-14-26h28z" fill="#d62828"/><rect x="270" y="170" width="70" height="36" rx="6" fill="#f7b7c8"/><rect x="270" y="160" width="70" height="12" rx="6" fill="#fff"/><path d="M290 160v-14M305 160v-14M320 160v-14" stroke="#ffc94a" stroke-width="4"/>`
};
const artSVG = (k, page) => `<svg viewBox="0 0 400 ${page ? 220 : 260}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[k] || ''}</svg>`;
function gloss(t, sy) {
  const py = (sy || []).join('');
  const w = WB[t];
  if (w && (!py || bare(w.sy.join('')).toLowerCase() === bare(py).toLowerCase())) return { h: t, sy: w.sy, hv: w.hv, vi: w.vi, hsk: !w.custom };
  const e = LIB.extra[t + '/' + py] || LIB.extra[t];
  if (e) return { h: t, sy: sy || [], hv: e.hv, vi: e.vi };
  if (w) return { h: t, sy: w.sy, hv: w.hv, vi: w.vi, hsk: !w.custom };
  return { h: t, sy: sy || [], hv: '', vi: '' };
}
function tokHTML(item, opts = {}) {
  return item.t.map((t, i) => {
    const sy = item.p[i] || [];
    if (!sy.length) return esc(t);
    const ch = [...t];
    const inner = (S.settings.toneColor && ch.length === sy.length) ? ch.map((c, k) => `<span class="t${toneOf(sy[k])}">${esc(c)}</span>`).join('') : esc(t);
    return `<ruby class="tok" data-t="${esc(t)}" data-p="${esc(sy.join(' '))}">${inner}<rt>${pyHTML(sy)}</rt></ruby>`;
  }).join('');
}
const itemText = it => it.t.join('');
function closePop() { const p = $('.pop'); if (p) p.remove(); $$('.tok.sel').forEach(x => x.classList.remove('sel')); }
function bindTokens(root) {
  root.addEventListener('click', e => {
    const tk = e.target.closest('.tok'); if (!tk) return;
    closePop(); tk.classList.add('sel');
    const g = gloss(tk.dataset.t, tk.dataset.p ? tk.dataset.p.split(' ') : []);
    say(g.h);
    const inBook = !!noteFor(g.h) || !!S.srs[g.h];
    const pop = document.createElement('div'); pop.className = 'pop'; pop.setAttribute('role', 'dialog');
    pop.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div class="row" style="flex-wrap:nowrap"><span class="hz">${esc(g.h)}</span><div><div style="font-size:20px;font-weight:600">${pyHTML(g.sy)}</div><div>${esc(g.vi || 'Chưa có nghĩa trong từ điển của trang')}</div>${g.hv && g.hv !== '—' ? `<div class="small mute">Hán Việt: ${esc(g.hv)}${g.hsk ? ' · từ HSK' : ''}</div>` : ''}</div></div><button class="iconbtn" data-close aria-label="Đóng">${ICON.close}</button></div>
      <div class="row" style="margin-top:10px">${sayBtn(g.h)}${inBook ? '<span class="pill ok">Đã có trong sổ tay</span>' : `<button class="btn pri" data-add>Thêm vào sổ tay</button>`}${[...g.h].length === 1 && /[\u3400-\u9fff]/.test(g.h) ? `<a class="btn" href="#write-${charCode(g.h)}">Tập viết</a>` : ''}</div>`;
    document.body.appendChild(pop);
    pop.querySelector('[data-close]').onclick = closePop;
    const add = pop.querySelector('[data-add]');
    if (add) add.onclick = () => {
      if (WB[g.h] && !WB[g.h].custom) { learn(g.h, true); ensureNote(g.h); }
      else saveNote({ id: 'c-' + charCode(g.h), h: g.h, p: g.sy.join(' '), hv: g.hv === '—' ? '' : g.hv, vi: g.vi, c: 1, d: today(), ex: [] }, true);
      toast('Đã thêm “' + g.h + '” vào sổ tay hôm nay'); closePop();
    };
  });
  cleanup.push(closePop);
}
const libUI = { tab: 'stories' };
function renderLibrary() {
  const read = S.lib || {};
  const tabs = [['stories', 'Truyện tranh'], ['songs', 'Bài hát'], ['poems', 'Thơ Đường']];
  const list = LIB[libUI.tab];
  view().innerHTML = `<h1>Thư viện</h1><p class="mute">Truyện thiếu nhi, đồng dao và thơ Đường có pinyin và nghĩa tiếng Việt. Chạm vào bất kỳ từ nào để xem nghĩa, nghe đọc và lưu vào sổ tay.</p>
  <div class="seg" role="tablist" style="margin:8px 0 16px">${tabs.map(([k, n]) => `<button role="tab" data-lt="${k}" class="${libUI.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
  <div class="books">${list.map(b => {
    const href = '#' + (b.kind === 'story' ? 'story' : b.kind) + '-' + b.id;
    const art = b.kind === 'story' ? artSVG(b.art) : `<div style="display:grid;place-items:center;height:100%;font-family:var(--zh);font-size:40px;background:${b.kind === 'song' ? 'var(--gold-soft)' : 'var(--red-soft)'};color:var(--ink);padding:10px;text-align:center">${esc(b.zh)}</div>`;
    return `<a class="book" href="${href}"><div class="art">${art}</div><div class="bt"><div class="zh" lang="zh">${esc(b.zh)}</div><div style="font-weight:600">${esc(b.vi)}</div><div class="small mute">${b.kind === 'story' ? `HSK ${b.lv} · ${b.pages.length} trang` : b.kind === 'song' ? b.lines.length + ' câu hát' : esc(b.auvi)}</div>${read[b.id] ? '<span class="pill ok" style="margin-top:6px">Đã đọc</span>' : ''}</div></a>`;
  }).join('')}</div>
  <p class="small mute" style="margin-top:18px">Truyện: truyện tự soạn và truyện ngụ ngôn cổ được kể lại bằng từ vựng HSK. Bài hát: đồng dao dân gian phổ biến. Thơ: thơ Đường (thế kỷ 7–9).</p>`;
  $$('[data-lt]').forEach(b => b.onclick = () => { libUI.tab = b.dataset.lt; renderLibrary(); });
}
function markRead(id) { S.lib = S.lib || {}; if (!S.lib[id]) { S.lib[id] = Date.now(); touch('profile'); } }
const readerUI = {};
function renderStory(st) {
  const ui = readerUI[st.id] || (readerUI[st.id] = { pg: 0, vi: true });
  const n = st.pages.length;
  const draw = () => {
    closePop();
    const pg = st.pages[ui.pg];
    view().innerHTML = `<div class="reader"><a class="back" href="#library">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Thư viện</a>
      <div class="row" style="justify-content:space-between;margin:6px 0 12px"><div><h1 style="margin:0" lang="zh">${esc(st.zh)}</h1><div class="mute">${esc(st.vi)} · HSK ${st.lv}</div></div>
      <div class="row"><label class="row" style="gap:8px"><input type="checkbox" class="switch" id="rPy" ${S.settings.py ? 'checked' : ''}> Pinyin</label><label class="row" style="gap:8px"><input type="checkbox" class="switch" id="rVi" ${ui.vi ? 'checked' : ''}> Tiếng Việt</label></div></div>
      ${ui.pg === 0 ? `<p class="mute">${esc(st.sum)}</p>` : ''}
      <div class="page"><div class="art">${artSVG(st.art, true)}</div><div class="txt ${S.settings.py ? '' : 'nopy'} ${ui.vi ? '' : 'hidevi'}" id="ptxt">
        ${pg.map(it => `<div class="rline">${sayBtn(itemText(it))}<div><div class="zhl" lang="zh">${tokHTML(it)}</div><div class="vi">${esc(it.vi)}</div></div></div>`).join('')}
        <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn" id="readPage">${ICON.play.replace('<svg', '<svg width="22" height="22"')} Đọc cả trang</button><span class="mute">Trang ${ui.pg + 1}/${n}</span></div>
      </div></div>
      <div class="dots" style="margin:14px 0">${st.pages.map((_, i) => `<i class="${i === ui.pg ? 'on' : i < ui.pg ? 'seen' : ''}"></i>`).join('')}</div>
      <div class="row" style="justify-content:space-between"><button class="btn big" id="pPrev" ${ui.pg ? '' : 'disabled'}>${ICON.left.replace('<svg', '<svg width="20" height="20"')} Trang trước</button>
      ${ui.pg < n - 1 ? `<button class="btn pri big" id="pNext">Trang sau ${ICON.right.replace('<svg', '<svg width="20" height="20"')}</button>` : `<button class="btn pri big" id="pDone">Đọc xong!</button>`}</div></div>`;
    $('#readPage').onclick = () => say(pg.map(itemText).join(''));
    $('#rPy').onchange = e => { S.settings.py = e.target.checked; S.setT = Date.now(); touch('profile'); draw(); };
    $('#rVi').onchange = e => { ui.vi = e.target.checked; draw(); };
    if ($('#pPrev')) $('#pPrev').onclick = () => { ui.pg--; draw(); };
    if ($('#pNext')) $('#pNext').onclick = () => { ui.pg++; bump('n'); draw(); };
    if ($('#pDone')) $('#pDone').onclick = () => { markRead(st.id); bump('n'); ui.pg = 0; toast('Tuyệt vời! Bạn đã đọc xong “' + st.vi + '”'); location.hash = '#library'; };
    bindTokens($('#ptxt'));
  };
  draw();
  let sx = null;
  const down = e => { if (e.target.closest('.tok,button,a,input,.pop')) return; sx = e.clientX; };
  const up = e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) < 80) return; if (dx < 0 && ui.pg < n - 1) { ui.pg++; draw(); } else if (dx > 0 && ui.pg > 0) { ui.pg--; draw(); } };
  const key = e => { if (e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight' && ui.pg < n - 1) { ui.pg++; draw(); } if (e.key === 'ArrowLeft' && ui.pg > 0) { ui.pg--; draw(); } };
  view().addEventListener('pointerdown', down); view().addEventListener('pointerup', up); addEventListener('keydown', key);
  cleanup.push(() => { view().removeEventListener('pointerdown', down); view().removeEventListener('pointerup', up); removeEventListener('keydown', key); });
}
function renderSong(so) {
  const poem = so.kind === 'poem';
  let vi = true;
  const draw = () => {
    closePop();
    view().innerHTML = `<div class="reader"><a class="back" href="#library">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Thư viện</a>
      <div class="band" style="margin:8px 0 14px"><div class="row" style="justify-content:space-between"><div><h1 style="margin:0;font-size:44px" lang="zh">${esc(so.zh)}</h1><div style="font-size:19px">${esc(so.vi)}</div>${poem ? `<div class="mute"><span lang="zh">${esc(so.au)}</span> · ${esc(so.auvi)}</div>` : ''}</div>
      <button class="btn pri big" id="playAll">${ICON.play.replace('<svg', '<svg width="22" height="22"')} ${poem ? 'Đọc cả bài' : 'Đọc lời bài hát'}</button></div>
      <p style="margin:10px 0 0">${esc(so.note)}</p>
      ${poem ? '' : `<p style="margin:6px 0 0"><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(so.q)}" target="_blank" rel="noopener" style="color:#fff;font-weight:600">Nghe giai điệu bài hát trên YouTube ↗</a></p>`}</div>
      <div class="row" style="margin-bottom:6px"><label class="row" style="gap:8px"><input type="checkbox" class="switch" id="rPy" ${S.settings.py ? 'checked' : ''}> Pinyin</label><label class="row" style="gap:8px"><input type="checkbox" class="switch" id="rVi" ${vi ? 'checked' : ''}> Tiếng Việt</label></div>
      <div class="card ${S.settings.py ? '' : 'nopy'} ${vi ? '' : 'hidevi'}" id="ptxt">${so.lines.map(it => `<div class="lyric">${sayBtn(itemText(it))}<div><div class="rline" style="padding:0"><div class="zhl" lang="zh">${tokHTML(it)}</div></div>${it.hv ? `<div class="hv">${esc(it.hv)}</div>` : ''}<div class="vi mute">${esc(it.vi)}</div></div></div>`).join('')}</div>
      ${poem ? '<p class="small mute" style="margin-top:10px">Dòng chữ nghiêng màu đỏ là âm Hán Việt: người Việt thường thuộc thơ Đường theo cách đọc này.</p>' : '<p class="small mute" style="margin-top:10px">Mẹo: nghe từng câu, hát theo chậm, rồi hát cả bài theo giai điệu trên YouTube.</p>'}
      <div class="row" style="justify-content:center;margin-top:14px"><button class="btn pri big" id="pDone">Đã học thuộc bài này</button></div></div>`;
    $('#playAll').onclick = () => say(so.lines.map(itemText).join(''), Math.min(S.settings.rate, 0.8));
    $('#rPy').onchange = e => { S.settings.py = e.target.checked; S.setT = Date.now(); touch('profile'); draw(); };
    $('#rVi').onchange = e => { vi = e.target.checked; draw(); };
    $('#pDone').onclick = () => { markRead(so.id); bump('n'); toast('Giỏi lắm! 很棒！'); location.hash = '#library'; };
    bindTokens($('#ptxt'));
  };
  draw();
}

/* ---------- notebook (sổ tay) ---------- */
const noteId = h => 'w-' + charCode(h);
function noteFor(h) { const n = S.notes[noteId(h)] || S.notes['c-' + charCode(h)]; return n && !n.del ? n : null; }
function registerCustom(n) {
  if (!n || !n.c) return;
  if (n.del) { if (WB[n.h] && WB[n.h].custom) delete WB[n.h]; return; }
  if (WB[n.h] && !WB[n.h].custom) return;
  const sy = String(n.p || '').trim().split(/\s+/).filter(Boolean);
  WB[n.h] = { h: n.h, p: n.p || '', sy: sy.length ? sy : [''], hv: n.hv || '', vi: n.vi || '', lv: 0, ls: 0, custom: true };
}
function saveNote(n, isNew) {
  n.t = Date.now(); if (!n.d) n.d = today();
  S.notes[n.id] = n; registerCustom(n);
  if (isNew && n.c && (!S.srs[n.h] || S.srs[n.h].del)) learn(n.h, true);
  touch('notes');
}
const exKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// example sentences of a note; every sentence has a key k so two devices' edits merge, deleted ones keep del:1
function liveEx(n) { return ((n && n.ex) || []).map(x => x.k ? x : { ...x, k: 'z' + x.zh }).filter(x => !x.del); }
function mergeNotes(a, b) {
  const out = { ...a };
  for (const [id, nb] of Object.entries(b || {})) {
    const na = out[id];
    if (!na) { out[id] = nb; continue; }
    const base = (nb.t || 0) > (na.t || 0) ? nb : na;
    const ex = new Map();
    for (const x of [...(na.ex || []), ...(nb.ex || [])]) { const k = x.k || 'z' + x.zh; const y = ex.get(k); ex.set(k, y && (y.del || !x.del) ? (x.del ? x : y) : x); }
    out[id] = { ...base, ex: [...ex.values()] };
  }
  return out;
}
function ensureNote(h) { return noteFor(h) || { id: noteId(h), h, d: today(), ex: [] }; }
function libExamples(h) {
  const out = [];
  const scan = (items, src) => items.forEach(it => { if (it.t.includes(h) && out.length < 4) out.push({ it, src }); });
  LIB.stories.forEach(s => s.pages.forEach(p => scan(p, s.vi)));
  LIB.songs.forEach(s => scan(s.lines, s.vi));
  return out;
}
function dayGroups() {
  const g = {};
  const add = (d, h) => { const k = d || 'old'; (g[k] = g[k] || new Set()).add(h); };
  for (const [h, c] of Object.entries(S.srs)) if (WB[h]) add(c.f, h);
  for (const n of Object.values(S.notes)) if (!n.del && n.c && WB[n.h] && !S.srs[n.h]) add(n.d, n.h);
  return Object.entries(g).sort((a, b) => a[0] === 'old' ? 1 : b[0] === 'old' ? -1 : a[0] < b[0] ? 1 : -1);
}
function dayLabel(d) {
  if (d === 'old') return 'Trước đây';
  const t = today();
  return d === t ? 'Hôm nay' : d === addDays(t, -1) ? 'Hôm qua' : ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][parseD(d).getDay()];
}
const nbUI = { q: '', open: 7 };
function noteCard(h) {
  const w = WB[h], n = noteFor(h);
  const img = n && n.img ? `<img src="/_blob/${encodeURIComponent(n.img)}" alt="" loading="lazy">` : esc(h);
  const tags = [n && n.img ? 'có ảnh' : '', n && liveEx(n).length ? liveEx(n).length + ' câu' : '', n && n.note ? 'ghi chú' : '', w.custom ? 'từ riêng' : ''].filter(Boolean).join(' · ');
  return `<button class="ncard" data-h="${esc(h)}"><div class="thumb" lang="zh">${img}</div><div class="nb"><b lang="zh">${esc(h)}</b> ${pyHTML(w.sy)}<div>${esc(w.vi)}</div>${tags ? `<div class="tags">${esc(tags)}</div>` : ''}</div></button>`;
}
function renderNotebook() {
  const groups = dayGroups();
  const total = groups.reduce((a, [, s]) => a + s.size, 0);
  const notes = Object.values(S.notes).filter(n => !n.del);
  const q = normVi(nbUI.q.trim());
  const match = h => { if (!q) return true; const w = WB[h], n = noteFor(h); return h.includes(nbUI.q.trim()) || normVi(w.p).replace(/\s/g, '').includes(q.replace(/\s/g, '')) || normVi(w.vi).includes(q) || normVi(w.hv).includes(q) || (n && normVi(n.note || '').includes(q)); };
  view().innerHTML = `<div class="row" style="justify-content:space-between"><h1 style="margin:0">Sổ tay của tôi</h1><div class="row"><button class="btn pri" id="nbAdd">+ Thêm từ của riêng tôi</button><a class="btn" href="#words">Tra ${TOTAL} từ HSK</a></div></div>
  <p class="mute">Mọi từ bạn học được tự động ghi vào đây theo từng ngày. Bấm vào một từ để thêm ảnh minh họa, ghi chú ý nghĩa và câu ví dụ của riêng bạn.</p>
  <div class="stats" style="max-width:560px"><div><div class="stat">${total}</div><div class="small mute">từ trong sổ</div></div><div><div class="stat">${notes.filter(n => n.img).length}</div><div class="small mute">ảnh minh họa</div></div><div><div class="stat">${notes.reduce((a, n) => a + liveEx(n).length, 0)}</div><div class="small mute">câu của bạn</div></div></div>
  <div class="search" style="margin-top:14px"><input id="nbq" type="search" placeholder="Tìm trong sổ tay…" value="${esc(nbUI.q)}" aria-label="Tìm trong sổ tay"></div>
  <div id="nbDays">${groups.length ? '' : '<div class="card"><h3>Sổ tay đang trống</h3><p>Học xong bước Luyện tập của một bài, các từ sẽ được ghi vào đây. Bạn cũng có thể thêm từ của riêng mình, hoặc chạm vào từ trong Thư viện để lưu.</p><a class="btn pri" href="#lesson-1">Học Bài 1</a></div>'}</div>`;
  const days = $('#nbDays');
  const drawDays = () => {
    days.innerHTML = groups.map(([d, set], i) => {
      const hs = [...set].filter(match); if (!hs.length) return '';
      const open = q || i < nbUI.open;
      return `<section class="day"><div class="dayh"><div><h2>${dayLabel(d)}</h2><div class="small mute">${d === 'old' ? '' : fmtDate(d) + ' · '}${set.size} từ</div></div><button class="btn" data-rev="${esc(d)}">Ôn lại ${set.size} từ này</button></div>${open ? `<div class="ncards">${hs.map(noteCard).join('')}</div>` : `<button class="btn ghost" data-open="${i}">Hiện ${hs.length} từ</button>`}</section>`;
    }).join('') || (groups.length ? '<p class="mute">Không tìm thấy từ nào.</p>' : days.innerHTML);
  };
  if (groups.length) drawDays();
  $('#nbq').oninput = e => { nbUI.q = e.target.value; drawDays(); };
  days.onclick = e => {
    const c = e.target.closest('.ncard'); if (c) return openWord(c.dataset.h);
    const r = e.target.closest('[data-rev]'); if (r) { const set = groups.find(([d]) => d === r.dataset.rev)[1]; location.hash = '#review'; setTimeout(() => startReview(shuffle([...set]), true), 0); return; }
    const o = e.target.closest('[data-open]'); if (o) { nbUI.open = +o.dataset.open + 1; drawDays(); }
  };
  $('#nbAdd').onclick = () => openCustomForm();
}
async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b), 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
async function uploadImage(file) {
  if (!assetsCap) throw new Error('no-assets');
  const blob = await shrinkImage(file);
  if (!blob) throw new Error('bad-image');
  const r = await assetsCap.upload(blob);
  return r.id;
}
function noteSection(h, host) {
  const w = WB[h];
  const draw = () => {
    const n = noteFor(h) || { ex: [] };
    host.innerHTML = `<h3 style="margin-top:18px">Ghi chép của tôi</h3>
    <div class="form">
      ${n.img ? `<img class="nimg" src="/_blob/${encodeURIComponent(n.img)}" alt="Ảnh minh họa cho ${esc(h)}">` : ''}
      ${assetsCap ? `<div class="row"><label class="btn" style="cursor:pointer">${n.img ? 'Đổi ảnh' : 'Thêm ảnh minh họa'}<input type="file" accept="image/*" id="nImg" hidden></label>${n.img ? '<button class="btn" id="nImgDel">Bỏ ảnh</button>' : ''}<span class="small mute" id="nImgMsg"></span></div>` : ''}
      <label for="nNote">Ý nghĩa, cách nhớ của riêng bạn</label>
      <textarea id="nNote" placeholder="Ví dụ: 好 = 女 (phụ nữ) + 子 (con) → có mẹ có con là tốt">${esc(n.note || '')}</textarea>
      <label>Câu ví dụ của bạn</label>
      <div id="nEx">${liveEx(n).map(x => `<div class="myex">${sayBtn(x.zh)}<div style="flex:1"><div lang="zh" style="font-size:22px">${esc(x.zh)}</div><div class="mute">${esc(x.vi || '')}</div></div><button class="iconbtn" data-del="${esc(x.k)}" aria-label="Xóa câu">${ICON.close}</button></div>`).join('') || '<p class="small mute">Chưa có câu nào. Hãy tự đặt một câu có từ này nhé!</p>'}</div>
      <input id="nExZh" lang="zh" placeholder="Câu tiếng Trung có chứa ${esc(h)}" style="margin-top:8px">
      <input id="nExVi" placeholder="Nghĩa tiếng Việt" style="margin-top:8px">
      <div class="row" style="margin-top:8px"><button class="btn pri" id="nExAdd">Thêm câu</button>${sampleCap ? '<button class="btn" id="nAi">Nhờ Claude gợi ý câu</button>' : ''}<span class="small mute" id="nAiMsg"></span></div>
    </div>`;
    const save = mut => { const cur = JSON.parse(JSON.stringify(ensureNote(h))); mut(cur); saveNote(cur); draw(); };
    $('#nNote', host).onchange = e => { const cur = JSON.parse(JSON.stringify(ensureNote(h))); cur.note = e.target.value.trim(); saveNote(cur); };
    $('#nExAdd', host).onclick = () => {
      const zh = $('#nExZh', host).value.trim(), vi = $('#nExVi', host).value.trim();
      if (!zh) { toast('Hãy viết một câu tiếng Trung'); return; }
      save(x => { x.ex = (x.ex || []).concat([{ zh, vi, k: exKey() }]); }); toast('Đã lưu câu ví dụ');
    };
    $$('[data-del]', host).forEach(b => b.onclick = () => save(x => { x.ex = x.ex.map(e => e.k === b.dataset.del ? { ...e, del: 1 } : e); }));
    const fi = $('#nImg', host);
    if (fi) fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      $('#nImgMsg', host).textContent = 'Đang tải ảnh lên…';
      try { const id = await uploadImage(f); save(x => { x.img = id; }); toast('Đã lưu ảnh'); }
      catch (e) { $('#nImgMsg', host).textContent = e && e.message === 'bad-image' ? 'Không đọc được ảnh này, thử ảnh khác.' : (e && e.code === 'unsupported_type' ? e.message : 'Chưa tải được ảnh, thử lại sau.'); }
    };
    const del = $('#nImgDel', host);
    if (del) del.onclick = () => save(x => { delete x.img; });
    const ai = $('#nAi', host);
    if (ai) ai.onclick = async () => {
      ai.disabled = true; $('#nAiMsg', host).textContent = 'Claude đang nghĩ…';
      try {
        const r = await sampleCap.json(`Bạn là giáo viên tiếng Trung cho người Việt mới học (trình độ HSK1–3). Đặt 2 câu ví dụ ngắn, đơn giản, tự nhiên có chứa từ "${h}" (nghĩa: ${w.vi}). Chỉ dùng từ vựng dễ. Trả về JSON dạng {"examples":[{"zh":"câu chữ Hán giản thể","vi":"nghĩa tiếng Việt"}]}.`, { modelTier: 'default' });
        const ex = (r && Array.isArray(r.examples) ? r.examples : []).filter(x => x && typeof x.zh === 'string').slice(0, 2).map(x => ({ zh: String(x.zh).slice(0, 120), vi: String(x.vi || '').slice(0, 200) }));
        if (!ex.length) throw new Error('empty');
        save(x => { x.ex = (x.ex || []).concat(ex.map(e => ({ ...e, k: exKey() }))); }); toast('Đã thêm ' + ex.length + ' câu gợi ý');
      } catch (e) { $('#nAiMsg', host).textContent = e && e.code === 'not_granted' ? 'Bạn chưa cho phép dùng Claude ở đây.' : 'Chưa gợi ý được, thử lại sau.'; ai.disabled = false; }
    };
  };
  draw();
}
// "xi1 hong2 shi4" → "xī hóng shì"
function numToMarks(str) {
  return String(str).replace(/v/g, 'ü').replace(/([a-zü]+?)([1-5])(?=[a-zü])(?!r(?:[\s\d]|$))/gi, '$1$2 ').split(/\s+/).filter(Boolean).map(syl => {
    const er = syl.match(/^([a-zü]+[1-5])r$/i); if (er) return numToMarks(er[1]) + 'r';
    const m = syl.match(/^([a-zü]+)([1-5])$/i); if (!m) return syl;
    const base = m[1], t = +m[2]; if (t === 5) return base;
    const MARK = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ' };
    const lo = base.toLowerCase();
    let k = lo.indexOf('a'); if (k < 0) k = lo.indexOf('e'); if (k < 0) k = lo.indexOf('ou'); if (k < 0) { for (let j = lo.length - 1; j >= 0; j--) if ('iouü'.includes(lo[j])) { k = j; break; } }
    if (k < 0) return base;
    return base.slice(0, k) + MARK[lo[k]][t - 1] + base.slice(k + 1);
  }).join(' ');
}
function openCustomForm(prefill = {}) {
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Thêm từ mới"><button class="iconbtn close" aria-label="Đóng">${ICON.close}</button>
    <h2>Thêm từ của riêng tôi</h2><p class="mute small">Từ này sẽ vào sổ tay hôm nay và xuất hiện trong mục Ôn tập từ ngày mai.</p>
    <div class="form">
      <label for="cH">Chữ Hán *</label><input id="cH" lang="zh" value="${esc(prefill.h || '')}" placeholder="Ví dụ: 西红柿">
      ${sampleCap ? '<div class="row" style="margin-top:8px"><button class="btn" id="cAi">Nhờ Claude điền pinyin, nghĩa, Hán Việt</button><span class="small mute" id="cAiMsg"></span></div>' : ''}
      <label for="cP">Pinyin</label><input id="cP" value="${esc(prefill.p || '')}" placeholder="xi1 hong2 shi4 → tự đổi thành xī hóng shì">
      <label for="cHv">Hán Việt</label><input id="cHv" value="${esc(prefill.hv || '')}" placeholder="tây hồng thị">
      <label for="cVi">Nghĩa tiếng Việt *</label><input id="cVi" value="${esc(prefill.vi || '')}" placeholder="quả cà chua">
      <label for="cZh">Câu ví dụ (không bắt buộc)</label><input id="cZh" lang="zh" placeholder="我很喜欢吃西红柿。">
      <input id="cZv" placeholder="Nghĩa câu ví dụ" style="margin-top:8px">
      <div class="row" style="margin-top:14px"><button class="btn pri big" id="cSave">Lưu vào sổ tay</button></div>
    </div></div>`;
  document.body.appendChild(sh);
  const close = () => sh.remove();
  sh.onclick = e => { if (e.target === sh || e.target.closest('.close')) close(); };
  cleanup.push(close);
  const ai = $('#cAi', sh);
  if (ai) ai.onclick = async () => {
    const h = hanOnly($('#cH', sh).value); if (!h) { toast('Hãy nhập chữ Hán trước'); return; }
    ai.disabled = true; $('#cAiMsg', sh).textContent = 'Claude đang tra…';
    try {
      const r = await sampleCap.json(`Từ tiếng Trung giản thể: "${h}". Trả về JSON {"pinyin":"pinyin có dấu thanh, mỗi âm tiết cách nhau một dấu cách","hanviet":"âm Hán Việt viết thường","vi":"nghĩa tiếng Việt ngắn gọn","zh":"một câu ví dụ rất đơn giản (trình độ HSK2) có chứa từ này","zhvi":"nghĩa tiếng Việt của câu"}.`, { modelTier: 'default' });
      const s = v => typeof v === 'string' ? v.slice(0, 200) : '';
      if (r) { $('#cP', sh).value = s(r.pinyin); $('#cHv', sh).value = s(r.hanviet); $('#cVi', sh).value = s(r.vi); if (!$('#cZh', sh).value) { $('#cZh', sh).value = s(r.zh); $('#cZv', sh).value = s(r.zhvi); } }
      $('#cAiMsg', sh).textContent = 'Hãy kiểm tra lại rồi bấm Lưu.';
    } catch (e) { $('#cAiMsg', sh).textContent = 'Chưa tra được, bạn tự điền nhé.'; }
    ai.disabled = false;
  };
  $('#cH', sh).oninput = () => {
    const h = hanOnly($('#cH', sh).value), w = WB[h];
    let m = $('#cHint', sh); if (!m) { m = document.createElement('p'); m.id = 'cHint'; m.className = 'small'; $('#cH', sh).after(m); }
    if (w && !w.custom) { m.innerHTML = `Từ này đã có trong <b>Bài ${w.ls}</b>: ${pyHTML(w.sy)} · ${esc(w.vi)}. Bấm Lưu để thêm vào sổ tay.`; $('#cP', sh).value = w.sy.join(' '); $('#cHv', sh).value = w.hv; $('#cVi', sh).value = w.vi; }
    else m.innerHTML = h ? '' : 'Chưa biết gõ chữ Hán? Thêm bàn phím <b>Tiếng Trung giản thể – Viết tay</b> trong Cài đặt iPad → Bàn phím, rồi vẽ chữ bằng ngón tay.';
  };
  $('#cP', sh).onchange = () => { $('#cP', sh).value = numToMarks($('#cP', sh).value); };
  $('#cSave', sh).onclick = () => {
    $('#cP', sh).value = numToMarks($('#cP', sh).value);
    const h = hanOnly($('#cH', sh).value), vi = $('#cVi', sh).value.trim();
    if (!h) { toast('Cần nhập chữ Hán'); return; }
    if (!vi) { toast('Cần nhập nghĩa tiếng Việt'); return; }
    if (WB[h] && !WB[h].custom) { learn(h, true); ensureNote(h); close(); toast('“' + h + '” là từ HSK, đã thêm vào sổ tay'); openWord(h); return; }
    const zh = $('#cZh', sh).value.trim();
    saveNote({ id: 'c-' + charCode(h), h, p: $('#cP', sh).value.trim(), hv: $('#cHv', sh).value.trim(), vi, c: 1, d: today(), ex: zh ? [{ zh, vi: $('#cZv', sh).value.trim(), k: exKey() }] : [] }, true);
    close(); toast('Đã lưu “' + h + '” vào sổ tay'); rerender();
  };
}

const illCache = {};
function illSrc(k) {
  if (illCache[k]) return illCache[k];
  const t = window.HSK_ILL && window.HSK_ILL[k]; if (!t) return '';
  return (illCache[k] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t));
}
function pic(w, cls = '') {
  const n = w && noteFor(w.h); if (!w || (n && n.img)) return '';
  if (w.ph) return `<figure class="wpic ph ${cls}"><img src="photo/${w.ph.f}.webp" alt="" loading="lazy" onerror="this.closest('figure').remove()"><figcaption><a href="${esc(w.ph.u)}" target="_blank" rel="noopener">Ảnh: ${esc(w.ph.a)}</a> · ${w.ph.lu ? `<a href="${esc(w.ph.lu)}" target="_blank" rel="noopener">${esc(w.ph.l)}</a>` : esc(w.ph.l)}</figcaption></figure>`;
  if (w.il) return `<div class="wpic ill ${cls}" aria-hidden="true"><img src="${illSrc(w.il)}" alt="" loading="lazy" onerror="this.closest('.wpic').remove()"></div>`;
  return '';
}
function reviewExtras(h) {
  const n = noteFor(h); if (!n) return '';
  const ex = liveEx(n)[0];
  return `${n.img ? `<img class="nimg" style="max-height:180px;margin:10px auto 0;display:block" src="/_blob/${encodeURIComponent(n.img)}" alt="">` : ''}${n.note ? `<div class="small" style="margin-top:8px">${esc(n.note)}</div>` : ''}${ex ? `<div style="margin-top:8px"><span lang="zh" style="font-size:20px">${esc(ex.zh)}</span><div class="small mute">${esc(ex.vi || '')}</div></div>` : ''}`;
}
Object.values(S.notes).forEach(registerCustom);

/* ---------- sing-along player (bài hát) ---------- */
// Melodies in numbered notation (简谱), one string per lyric line, one note per Chinese character.
// 1–7 = scale degrees, ' = octave up, , = octave down, _ = half the length, - = add a beat, . = dotted, 0 = rest.
// Songs without a melody here are chanted to a steady beat (đồng dao).
const MELODY = {
  tigers: { key: 60, bpm: 112, lines: ['1 2 3 1 1 2 3 1', '3 4 5- 3 4 5-', '5_ 6_ 5_ 4_ 3 1', '5_ 6_ 5_ 4_ 3 1', '1 5, 1- 1 5, 1-'] },
  star: { key: 60, bpm: 100, lines: ['1 1 5 5 6 6 5-', '4 4 3 3 2 2 1-', '5 5 4 4 3 3 2-', '5 5 4 4 3 3 2-', '1 1 5 5 6 6 5-', '4 4 3 3 2 2 1-'] },
  newyear: { key: 60, bpm: 120, lines: ['1_ 1_ 1 5, 3_ 3_ 3 1', '1_ 3_ 5 5 4_ 3_ 2-', '2_ 3_ 4 4 3_ 2_ 3 1', '1_ 3_ 2 5, 7,_ 2_ 1-'] },
  birthday: { key: 60, bpm: 100, lines: ['5,_ 5,_ 6, 5, 1 7,-', '5,_ 5,_ 6, 5, 2 1-', '5,_ 5,_ 5 3 1_ 1_ 7, 6,', '4_ 4_ 3 1 2 1--'] }
};
const SCALE = [0, 2, 4, 5, 7, 9, 11];
function parseJianpu(str, key) {
  return str.trim().split(/\s+/).map(tok => {
    const m = tok.match(/^([0-7])([',]*)(_*)(-*)(\.?)$/); if (!m) return null;
    let beats = 1 / Math.pow(2, m[3].length) + m[4].length; if (m[5]) beats *= 1.5;
    if (m[1] === '0') return { rest: true, beats };
    const oct = [...m[2]].reduce((a, c) => a + (c === "'" ? 12 : -12), 0);
    return { midi: key + SCALE[+m[1] - 1] + oct, beats };
  }).filter(Boolean);
}
const isHan = c => /[\u3400-\u9fff]/.test(c);
// Build the timeline: [{line, k (global char index) | -1, midi?, t (beats from song start), beats}]
function songTimeline(so) {
  const mel = MELODY[so.id]; const out = []; let t = 0, k = 0;
  so.lines.forEach((it, li) => {
    const chars = [...itemText(it)];
    if (mel && mel.lines[li]) {
      const notes = parseJianpu(mel.lines[li], mel.key); let ci = 0;
      for (const n of notes) {
        if (n.rest) { out.push({ line: li, k: -1, t, beats: n.beats }); t += n.beats; continue; }
        while (ci < chars.length && !isHan(chars[ci])) ci++;
        out.push({ line: li, k: ci < chars.length ? k + chars.slice(0, ci).filter(isHan).length : -1, midi: n.midi, t, beats: n.beats });
        ci++; t += n.beats;
      }
      t += 0.5;
    } else {
      let idx = 0;
      chars.forEach(c => {
        if (isHan(c)) { out.push({ line: li, k: k + idx, t, beats: 1, beat: true }); idx++; t += 1; }
        else if (/[，。！？、,!?]/.test(c)) { out.push({ line: li, k: -1, t, beats: 1, beat: true }); t += 1; }
      });
    }
    k += chars.filter(isHan).length;
  });
  return { notes: out, beats: t, bpm: mel ? mel.bpm : 104, sung: !!mel };
}
let audioCtx = null;
function actx() {
  if (!audioCtx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; audioCtx = new A(); }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(ctx, dest, when, dur, midi, vol) {
  // soft music-box / piano-like voice: two partials with a fast attack and exponential decay
  const g = ctx.createGain(); g.connect(dest);
  g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + 0.015);
  g.gain.exponentialRampToValueAtTime(vol * 0.45, when + Math.min(0.25, dur * 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.25);
  [[1, 'triangle', 1], [2, 'sine', 0.25]].forEach(([mul, type, lv]) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi) * mul;
    const og = ctx.createGain(); og.gain.value = lv; o.connect(og); og.connect(g); o.start(when); o.stop(when + dur + 0.3);
  });
}
function click(ctx, dest, when, accent) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = accent ? 1400 : 1000;
  g.gain.setValueAtTime(accent ? 0.18 : 0.1, when); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  o.connect(g); g.connect(dest); o.start(when); o.stop(when + 0.06);
}
const songUI = {};
function renderSongPlayer(so) {
  const ui = songUI[so.id] || (songUI[so.id] = { speed: 0.8, guide: true, vi: true, loop: false });
  const tl = songTimeline(so);
  let player = null; // {stop()}
  const stop = () => { if (player) { player.stop(); player = null; } $$('.kc.on,.kc.past', view()).forEach(e => e.classList.remove('on', 'past')); $$('.sline.cur', view()).forEach(e => e.classList.remove('cur')); const b = $('#spPlay'); if (b) b.innerHTML = ICON.play.replace('<svg', '<svg width="22" height="22"') + ' Hát theo cả bài'; };
  cleanup.push(stop);
  const ytRaw = (S.lib || {})['yt-' + so.id];
  const ytSaved = ytRaw && typeof ytRaw === 'object' ? (ytRaw.u || undefined) : ytRaw;
  const ytHref = typeof ytSaved === 'string' && /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(ytSaved) ? ytSaved : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(so.q);
  let kk = 0;
  const lineHTML = (it, li) => {
    const chars = [...itemText(it)]; const syl = [];
    it.t.forEach((t, i) => { const sy = it.p[i] || []; const cs = [...t]; cs.forEach((c, j) => syl.push(sy.length === cs.length ? sy[j] : j === 0 ? sy.join('') : '')); });
    const body = chars.map((c, j) => isHan(c) ? `<ruby class="kc" data-k="${kk++}">${S.settings.toneColor && syl[j] ? `<span class="t${toneOf(syl[j])}">${esc(c)}</span>` : esc(c)}<rt>${syl[j] ? pyHTML([syl[j]]) : ''}</rt></ruby>` : `<span class="kp">${esc(c)}</span>`).join('');
    return `<div class="sline" data-line="${li}"><div class="sbtns">${sayBtn(itemText(it), '', 'Nghe đọc câu này')}<button class="iconbtn" data-sing="${li}" aria-label="Hát câu này">${ICON.music || '♪'}</button></div><div><div class="zhl kline" lang="zh">${body}</div><div class="vi mute">${esc(it.vi)}</div></div></div>`;
  };
  view().innerHTML = `<div class="reader"><a class="back" href="#library">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Thư viện</a>
    <div class="band" style="margin:8px 0 14px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h1 style="margin:0;font-size:44px" lang="zh">${esc(so.zh)}</h1><div style="font-size:19px">${esc(so.vi)}</div><p style="margin:8px 0 0">${esc(so.note)}</p></div></div>
      <div class="row" style="margin-top:14px"><button class="btn pri big" id="spPlay">${ICON.play.replace('<svg', '<svg width="22" height="22"')} Hát theo cả bài</button>
      <a class="btn big yt" href="${esc(ytHref)}" target="_blank" rel="noopener">${ICON.yt} ${typeof ytSaved === 'string' ? 'Mở video đã lưu' : 'Tìm trên YouTube'}</a></div>
      <p class="small" style="margin:10px 0 0">${tl.sung ? 'Giai điệu do trang tự chơi (bản tham khảo đơn giản). Chữ sáng lên đúng lúc bạn cần hát.' : 'Bài này là đồng dao: đọc theo tiếng gõ nhịp, mỗi tiếng gõ là một chữ. Muốn nghe giai điệu gốc, mở YouTube.'}</p></div>
    <div class="card ptools" style="margin:0 0 12px;flex-wrap:wrap">
      <div class="seg" role="group" aria-label="Tốc độ"><button data-sp="0.6" class="${ui.speed === 0.6 ? 'on' : ''}">Rất chậm</button><button data-sp="0.8" class="${ui.speed === 0.8 ? 'on' : ''}">Chậm</button><button data-sp="1" class="${ui.speed === 1 ? 'on' : ''}">Bình thường</button></div>
      <label class="row" style="gap:8px"><input type="checkbox" class="switch" id="spGuide" ${ui.guide ? 'checked' : ''}> Đọc mẫu trước mỗi câu</label>
      <label class="row" style="gap:8px"><input type="checkbox" class="switch" id="spLoop" ${ui.loop ? 'checked' : ''}> Lặp lại</label>
      <label class="row" style="gap:8px"><input type="checkbox" class="switch" id="rVi" ${ui.vi ? 'checked' : ''}> Tiếng Việt</label>
    </div>
    <div class="card ${ui.vi ? '' : 'hidevi'}" id="ptxt">${so.lines.map(lineHTML).join('')}</div>
    <div class="card" style="margin-top:14px"><h3>Học hát trong 3 bước</h3><ol class="steps3"><li><b>Nghe đọc</b> từng câu (nút loa) để nắm phát âm.</li><li><b>Hát từng câu</b> (nút nốt nhạc) ở tốc độ <i>Rất chậm</i>, nhìn chữ sáng để hát đúng nhịp.</li><li><b>Hát cả bài</b>, tắt “Đọc mẫu”, rồi tăng lên tốc độ <i>Bình thường</i>.</li></ol>
      <p class="small mute">Trên iPad: mở YouTube rồi kéo ứng dụng YouTube vào <b>Split View</b> hoặc <b>Slide Over</b> để vừa nghe video vừa nhìn lời có pinyin ở đây.</p>
      <details style="margin-top:8px"><summary>Lưu video YouTube bạn thích cho bài này</summary><div class="form" style="margin-top:8px"><input id="ytUrl" type="url" inputmode="url" placeholder="Dán link YouTube, ví dụ https://youtu.be/…" value="${esc(typeof ytSaved === 'string' ? ytSaved : '')}"><div class="row" style="margin-top:8px"><button class="btn pri" id="ytSave">Lưu link</button>${typeof ytSaved === 'string' ? '<button class="btn" id="ytDel">Xóa link</button>' : ''}</div></div></details></div>
    <div class="row" style="justify-content:center;margin-top:14px"><button class="btn pri big" id="pDone">Đã thuộc bài này</button></div></div>`;
  const kcs = $$('.kc', view());
  const play = (fromLine, toLine) => {
    stop();
    const ctx = actx(); if (!ctx) { toast('Thiết bị không phát được nhạc ở đây'); return; }
    const master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const spb = 60 / (tl.bpm * ui.speed);
    const notes = tl.notes.filter(n => n.line >= fromLine && n.line <= toLine);
    if (!notes.length) return;
    let cancelled = false, raf = 0, timer = 0;
    const lineStart = li => notes.find(n => n.line === li).t;
    const run = async () => {
      const lines = uniq(notes.map(n => n.line));
      // Optional spoken guide before each line, then the melody of that line; or the whole span in one go.
      const segs = ui.guide ? lines.map(li => [li, li]) : [[fromLine, toLine]];
      for (const [a, b] of segs) {
        if (cancelled) return;
        if (ui.guide) { say(itemText(so.lines[a]), Math.max(0.6, 0.75 * ui.speed)); await new Promise(r => { timer = setTimeout(r, 900 + [...itemText(so.lines[a])].length * 330 / ui.speed); }); if (cancelled) return; }
        const seg = notes.filter(n => n.line >= a && n.line <= b); const t0 = lineStart(a);
        const start = ctx.currentTime + 0.12;
        seg.forEach(n => { const when = start + (n.t - t0) * spb; if (n.beat) click(ctx, master, when, n.k >= 0); else if (n.midi) tone(ctx, master, when, n.beats * spb * 0.92, n.midi, 0.32); });
        const end = start + (seg[seg.length - 1].t + seg[seg.length - 1].beats - t0) * spb;
        await new Promise(res => {
          const tick = () => {
            if (cancelled) return res();
            const now = ctx.currentTime; let cur = null;
            for (const n of seg) { const s = start + (n.t - t0) * spb; if (now >= s) cur = n; else break; }
            kcs.forEach(e => { const k = +e.dataset.k; const n = cur; e.classList.toggle('on', !!n && n.k === k); });
            if (cur && cur.k >= 0) for (let k = 0; k < cur.k; k++) kcs[k] && kcs[k].classList.add('past');
            $$('.sline', view()).forEach(e => e.classList.toggle('cur', !!cur && +e.dataset.line === cur.line));
            if (now >= end) return res();
            raf = requestAnimationFrame(tick);
          };
          tick();
        });
      }
      if (!cancelled && ui.loop) { run(); return; }
      if (!cancelled) { stop(); bump('n'); }
    };
    player = { stop: () => { cancelled = true; cancelAnimationFrame(raf); clearTimeout(timer); try { master.disconnect(); } catch { } try { speechSynthesis.cancel(); } catch { } } };
    const cur = $(`.sline[data-line="${fromLine}"]`, view()); if (cur && fromLine === toLine) cur.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (fromLine !== toLine) { const b = $('#spPlay'); if (b) b.innerHTML = ICON.close.replace('<svg', '<svg width="22" height="22"') + ' Dừng'; }
    run();
  };
  $('#spPlay').onclick = () => { if (player) { stop(); return; } play(0, so.lines.length - 1); };
  $$('[data-sing]', view()).forEach(b => b.onclick = () => { const li = +b.dataset.sing; play(li, li); });
  $$('[data-sp]', view()).forEach(b => b.onclick = () => { ui.speed = +b.dataset.sp; $$('[data-sp]', view()).forEach(x => x.classList.toggle('on', x === b)); });
  $('#spGuide').onchange = e => { ui.guide = e.target.checked; };
  $('#spLoop').onchange = e => { ui.loop = e.target.checked; };
  $('#rVi').onchange = e => { ui.vi = e.target.checked; $('#ptxt').classList.toggle('hidevi', !ui.vi); };
  $('#ytSave').onclick = () => {
    const v = $('#ytUrl').value.trim();
    if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(v)) { toast('Link cần bắt đầu bằng https://youtube.com hoặc https://youtu.be'); return; }
    S.lib = S.lib || {}; S.lib['yt-' + so.id] = { u: v.slice(0, 300), t: Date.now() }; touch('profile'); toast('Đã lưu video cho bài này'); rerender();
  };
  if ($('#ytDel')) $('#ytDel').onclick = () => { S.lib['yt-' + so.id] = { u: '', t: Date.now() }; touch('profile'); rerender(); };
  $('#pDone').onclick = () => { stop(); markRead(so.id); toast('Giỏi lắm! 很棒！'); location.hash = '#library'; };
}

/* ---------- routing ---------- */
const curRoute = () => (location.hash || '#today').slice(1) || 'today';
let cleanup = [];
function rerender() { route(true); }
function busyRoute() { const r = curRoute(); return /^(lesson|drill|sounds|test|exam|write-|story-|song-|poem-)/.test(r) || (r === 'review' && reviewSession); }
function softRerender() { if (busyRoute()) renderTop(); else rerender(); }
function route(keepScroll) {
  cleanup.forEach(f => { try { f(); } catch { } }); cleanup = [];
  try { speechSynthesis && speechSynthesis.cancel(); } catch { }
  const r = curRoute();
  const tab = r === 'credits' ? 'settings' : r.startsWith('lesson') || r === 'sounds' || r.startsWith('test') || r.startsWith('exam') ? 'path' : r.startsWith('drill') ? 'today' : /^(story|song|poem)-/.test(r) ? 'library' : r === 'words' || r.startsWith('write-') ? 'notebook' : r;
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  const m = r.match(/^lesson-(\d+)$/);
  if (m && LB[+m[1]]) renderLesson(LB[+m[1]]);
  else if (r === 'path') renderPath();
  else if (r === 'review') renderReview();
  else if (r === 'words') renderWords();
  else if (r === 'library') renderLibrary();
  else if (r === 'notebook') renderNotebook();
  else if (/^story-/.test(r) && LIB.stories.find(x => x.id === r.slice(6))) renderStory(LIB.stories.find(x => x.id === r.slice(6)));
  else if (/^song-/.test(r) && LIB.songs.find(x => x.id === r.slice(5))) renderSongPlayer(LIB.songs.find(x => x.id === r.slice(5)));
  else if (/^poem-/.test(r) && LIB.poems.find(x => x.id === r.slice(5))) renderSong(LIB.poems.find(x => x.id === r.slice(5)));
  else if (/^write-[0-9a-f]+$/.test(r)) renderWritePage(r.slice(6));
  else if (r === 'settings') renderSettings();
  else if (r === 'credits') renderCredits();
  else if (r === 'sounds') renderSounds();
  else if (r === 'drill-listen') renderListenDrill();
  else if (r === 'drill-write') renderWriteDrill();
  else if (/^test-[123]$/.test(r)) renderLevelTest(+r.slice(5));
  else if (/^exam-[123]$/.test(r) && typeof renderExam === 'function') renderExam(+r.slice(5));
  else renderToday();
  renderTop();
  if (!keepScroll) window.scrollTo(0, 0);
}
addEventListener('hashchange', () => { try { if (toneRec) toneRec.stop(); } catch { } $$('.sheet').forEach(x => x.remove()); route(false); });
function renderTop() {
  renderTop.day = today();
  const n = streak();
  $('#streak').textContent = n + ' ngày';
  const due = dueList().length, b = $('#dueBadge');
  b.hidden = !due; b.textContent = due > 99 ? '99+' : due;
}

/* ---------- progress helpers ---------- */
const learnedCount = () => Object.keys(S.srs).filter(h => WB[h] && !WB[h].custom).length;
const lessonDone = id => !!S.done[id];
function nextLesson() { return L.find(l => !lessonDone(l.id)) || null; }
const STEP_KEYS = ['words', 'grammar', 'practice', 'write', 'speak'];
const STEP_NAMES = { words: 'Từ mới', grammar: 'Ngữ pháp', practice: 'Luyện tập', write: 'Viết chữ', speak: 'Nói' };
const stepsDone = id => STEP_KEYS.filter(k => (S.steps[id] || {})[k]).length;
function plan() {
  const pace = Math.max(1, +S.settings.pace || 3);
  const elapsed = Math.max(0, daysBetween(S.start, today()));
  const expected = Math.min(L.length, Math.floor(elapsed / pace) + 1);
  const done = L.filter(l => lessonDone(l.id)).length;
  const finish = addDays(S.start, L.length * pace);
  return { pace, elapsed, expected, done, finish, behind: expected - done };
}
function fmtDate(s) { const d = parseD(s); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
function greet() { const h = new Date().getHours(); return h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'; }

/* ---------- TODAY ---------- */
// Spread each lesson over the chosen pace: 3 days → (Từ mới + Ngữ pháp) · (Luyện tập + Viết) · (Nói)
const STEP_MIN = { words: 8, grammar: 7, practice: 8, write: 10, speak: 7 };
function lessonPlanToday(l) {
  const pace = Math.max(1, +S.settings.pace || 3);
  const G = pace >= 3 ? [['words', 'grammar'], ['practice', 'write'], ['speak']] : pace === 2 ? [['words', 'grammar', 'practice'], ['write', 'speak']] : [STEP_KEYS.slice()];
  const st = S.steps[l.id] || {}, t = today();
  const onDay = k => st[k] && dstr(new Date(st[k])) === t;
  const doneToday = G.some(g => g.every(k => st[k]) && g.some(onDay));
  const next = G.find(g => g.some(k => !st[k])) || null;
  return { G, doneToday, next, names: g => g ? g.map(k => STEP_NAMES[k]).join(' + ') : '', mins: g => g ? g.reduce((a, k) => a + STEP_MIN[k], 0) : 0 };
}
function renderToday() {
  const t = today(), rec = S.days[t] || {}, mins = Math.floor(rec.m || 0), goal = +S.settings.goal || 30;
  const due = dueList().length, nl = nextLesson(), p = plan();
  const learned = learnedCount();
  const pool = (nl ? nl.words : W.map(w => w.h));
  const wod = WB[pool[(new Date().getDate()) % pool.length]];
  const newbie = !Object.keys(S.done).length && !learned;
  const lp = nl ? lessonPlanToday(nl) : null;
  const tasks = [
    { done: due === 0 && (rec.rv || 0) > 0, title: due ? `Ôn ${due} từ đến hạn` : (rec.rv ? 'Đã ôn xong từ đến hạn hôm nay' : 'Chưa có từ nào cần ôn'), sub: 'Ôn lặp lại ngắt quãng, khoảng 5–10 phút', href: '#review', btn: due ? 'Ôn ngay' : 'Mở', off: !due && !learned },
    nl ? { done: lp.doneToday, title: lp.doneToday ? 'Đã xong phần học bài mới hôm nay' : `Bài ${nl.id} · hôm nay: ${lp.names(lp.next)}`, sub: lp.doneToday ? (lp.next ? `Còn sức thì làm tiếp: ${lp.names(lp.next)}` : 'Bài này đã xong, mai sang bài mới') : `Khoảng ${lp.mins(lp.next)} phút · ${nl.title}`, href: '#lesson-' + nl.id, btn: stepsDone(nl.id) ? 'Học tiếp' : 'Bắt đầu' }
      : { done: true, title: 'Bạn đã học hết 55 bài!', sub: 'Hãy tiếp tục ôn tập mỗi ngày', href: '#path', btn: 'Mở' },
    { done: (rec.li || 0) >= 8, title: 'Luyện nghe 8 câu', sub: realLessons() >= 2 ? 'Nghe câu và chọn nghĩa đúng' : 'Học xong 2 bài để mở phần này', href: '#drill-listen', btn: 'Nghe', off: realLessons() < 2 },
    { done: (rec.wr || 0) >= 5, title: 'Viết 5 chữ Hán', sub: learned ? 'Viết lại chữ đã học, không nhìn mẫu' : 'Học Bài 1 trước để mở phần này', href: '#drill-write', btn: 'Viết', off: !learned }
  ];
  if (newbie && !(S.steps[0] || {}).sounds) tasks[0] = { done: false, title: 'Bài 0: Phát âm (khoảng 15 phút)', sub: 'Làm quen pinyin và 4 thanh điệu trước khi vào Bài 1', href: '#sounds', btn: 'Bắt đầu' };
  const doneTasks = tasks.filter(x => x.done).length;
  // heatmap: last 35 days ending today, aligned to weeks starting Monday
  const cells = []; const start = addDays(t, -34);
  for (let k = 0; k < 35; k++) { const d = addDays(start, k), r = S.days[d] || {}; const m = r.m || 0; const lv = !studiedOn(d) ? 0 : m >= goal ? 3 : m >= goal / 2 ? 2 : 1; cells.push(`<i class="${lv ? 'l' + lv : ''} ${d === t ? 'today' : ''}" title="${fmtDate(d)}: ${Math.floor(m)} phút"></i>`); }

  view().innerHTML = `
  ${newbie ? `<div class="card" style="margin-bottom:16px;border:2px solid var(--gold)">
    <h2>Chào mừng bạn đến với lộ trình HSK3!</h2>
    <p>Bạn sẽ đi qua <b>55 bài</b> với <b>${TOTAL} từ</b>, mỗi ngày khoảng <b>${goal} phút</b>. Mỗi bài có 5 bước: <b>Từ mới → Ngữ pháp → Luyện tập → Viết chữ → Nói</b>. Từ đã học sẽ tự động quay lại trong mục <b>Ôn tập</b> đúng lúc bạn sắp quên.</p>
    <p>Người mới nên bắt đầu với <b>Bài 0: Phát âm</b> để làm quen pinyin và 4 thanh điệu.</p>
    <div class="row"><a class="btn pri big" href="#sounds">Bắt đầu Bài 0: Phát âm</a><a class="btn big" href="#lesson-1">Vào thẳng Bài 1</a></div>
    <p class="small mute" style="margin-top:12px">Mẹo trên iPad: mở trang này trong Safari, bấm nút Chia sẻ rồi chọn “Thêm vào MH chính” để mở nhanh như một ứng dụng.</p>
  </div>` : ''}
  <section class="hero">
    <div class="band">
      <div class="row" style="justify-content:space-between"><div><h1 style="margin:0">${greet()}!</h1><div class="mute">${fmtDate(t)} · ${doneTasks}/4 việc hôm nay</div></div></div>
      <div class="row" style="gap:20px;align-items:center;flex-wrap:nowrap">
        <div class="big-zh" lang="zh">${hzHTML(wod)}</div>
        <div>${pic(wod, 'sm')}<div class="mute small">Từ của hôm nay</div><div style="font-size:22px;font-weight:600">${pyHTML(wod.sy)}</div><div style="font-size:19px">${esc(wod.vi)}</div><div class="mute small">Hán Việt: ${esc(wod.hv)}</div></div>
        <button class="iconbtn" style="flex:none" data-say="${esc(wod.h)}" aria-label="Nghe từ của hôm nay">${ICON.play}</button>
      </div>
      ${nl && !newbie ? `<div class="row"><a class="btn pri big" href="#lesson-${nl.id}">${stepsDone(nl.id) ? 'Học tiếp' : 'Học'} Bài ${nl.id}: ${esc(nl.title)}</a>${due ? `<a class="btn big" href="#review" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.6)">Ôn ${due} từ</a>` : ''}</div>` : ''}
      <div><div class="row" style="justify-content:space-between"><span>Đã học ${learned}/${TOTAL} từ</span><span>${Math.round(learned / TOTAL * 100)}%</span></div><div class="bar"><i style="width:${learned / TOTAL * 100}%"></i></div></div>
    </div>
    <div class="card">
      <div class="goal"><div class="ring" style="--p:${Math.min(100, mins / goal * 100)}"><div>${mins}<small>/${goal} phút</small></div></div>
      <div><h3 style="margin:0">Mục tiêu hôm nay</h3><p class="mute small" style="margin:4px 0 0">${mins >= goal ? 'Tuyệt vời, bạn đã đạt mục tiêu!' : `Còn ${goal - mins} phút nữa. Thời gian tự tính khi bạn học bài hoặc ôn tập.`}</p></div></div>
      <ul class="tasks" style="margin-top:8px">${tasks.map(x => `<li class="${x.done ? 'done' : ''}"><span class="dot"></span><div class="grow"><b>${esc(x.title)}</b><div class="small mute">${esc(x.sub)}</div></div>${x.off ? '' : `<a class="btn ${x.done ? '' : 'pri'}" href="${x.href}">${x.btn}</a>`}</li>`).join('')}</ul>
    </div>
  </section>
  <section class="grid2" style="margin-top:16px">
    <div class="card">
      <h2>Tiến độ đến HSK3</h2>
      <div class="stats"><div><div class="stat">${p.done}</div><div class="small mute">/55 bài xong</div></div><div><div class="stat">${streak()}</div><div class="small mute">ngày liên tiếp</div></div><div><div class="stat">${Math.max(0, daysBetween(t, p.finish))}</div><div class="small mute">ngày còn lại</div></div></div>
      <p style="margin-top:14px">${p.behind > 1 ? `Theo kế hoạch hôm nay bạn nên ở <b>Bài ${p.expected}</b>, bạn đang chậm <b>${p.behind - 1} bài</b>. Đừng lo, học thêm một bài vào cuối tuần là kịp!` : `Bạn đang <b>đúng tiến độ</b>. Với nhịp 1 bài mỗi ${p.pace} ngày, bạn sẽ học xong HSK3 vào khoảng <b>${fmtDate(p.finish)}</b>.`}</p>
    </div>
    <div class="card">
      <h2>Sổ tay hôm nay</h2>
      ${(() => { const g = dayGroups().find(([d]) => d === t); const hs = g ? [...g[1]] : []; return hs.length ? `<p>Hôm nay bạn đã ghi <b>${hs.length} từ</b> vào sổ tay:</p><div class="zhs" lang="zh" style="font-size:24px;line-height:1.6">${hs.slice(0, 12).map(esc).join(' · ')}${hs.length > 12 ? ' …' : ''}</div><div class="row" style="margin-top:10px"><a class="btn pri" href="#notebook">Mở sổ tay</a></div>` : `<p class="mute">Chưa có từ mới hôm nay. Học một bài, hoặc chạm vào từ trong <a href="#library">Thư viện</a> để lưu vào sổ tay.</p><a class="btn" href="#notebook">Mở sổ tay</a>`; })()}
    </div>
    <div class="card">
      <h2>5 tuần gần đây</h2>
      <div class="heat" aria-label="Lịch học 5 tuần gần đây">${cells.join('')}</div>
      <p class="small mute" style="margin-top:10px">Ô càng đỏ là ngày học càng nhiều. Ô có viền là hôm nay.</p>
    </div>
  </section>`;
}

/* ---------- PATH ---------- */
function renderPath() {
  const nl = nextLesson();
  const lvls = [1, 2, 3].map(lv => {
    const ls = L.filter(l => l.level === lv), done = ls.filter(l => lessonDone(l.id)).length;
    const nw = ls.reduce((a, l) => a + l.words.length, 0);
    return `<div class="lvl"><h2 style="margin:0">HSK ${lv}</h2><span class="pill ${done === ls.length ? 'ok' : 'red'}">${done}/${ls.length} bài</span><span class="mute small">${nw} từ</span></div>
    <div class="lessons">${ls.map(l => {
      const sd = stepsDone(l.id), cls = lessonDone(l.id) ? 'done' : (nl && nl.id === l.id ? 'next' : '');
      return `<a class="lesson ${cls}" href="#lesson-${l.id}"><span class="num">${lessonDone(l.id) ? '✓' : l.id}</span><div><div class="lt">${esc(l.title)}</div><div class="zhs" lang="zh">${esc(l.words.slice(0, 5).join(' · '))}</div><div class="ls">${l.words.length} từ · ${sd}/5 bước</div></div></a>`;
    }).join('')}
    <a class="lesson ${S.done['t' + lv] ? 'done' : ''}" href="#test-${lv}" style="border-style:dashed"><span class="num">${S.done['t' + lv] ? '✓' : 'KT'}</span><div><div class="lt">Kiểm tra HSK ${lv}</div><div class="ls">${S.done['t' + lv] ? 'Điểm cao nhất: ' + S.done['t' + lv].score + '%' : '25 câu tổng hợp cả cấp độ'}</div></div></a>
    <a class="lesson ${(S.done['exam' + lv] || {}).score >= EXAM_PASS[lv] ? 'done' : ''}" href="#exam-${lv}" style="border-style:dashed"><span class="num">${(S.done['exam' + lv] || {}).score >= EXAM_PASS[lv] ? '✓' : 'Thi'}</span><div><div class="lt">Thi thử HSK ${lv}</div><div class="ls">${S.done['exam' + lv] ? 'Điểm cao nhất: ' + S.done['exam' + lv].score + '/' + S.done['exam' + lv].total : 'Đúng cấu trúc đề HSK ' + lv + ', có bấm giờ'}</div></div></a></div>`;
  }).join('');
  const s0 = (S.steps[0] || {}).sounds;
  view().innerHTML = `<h1>Lộ trình học</h1><p class="mute">Học lần lượt từ trên xuống. Bạn có thể mở bất kỳ bài nào, nhưng nên làm theo thứ tự vì bài sau dùng lại từ của bài trước.</p>
  <div class="lessons" style="margin-top:14px"><a class="lesson ${s0 ? 'done' : (!Object.keys(S.done).length ? 'next' : '')}" href="#sounds"><span class="num">${s0 ? '✓' : '0'}</span><div><div class="lt">Phát âm và pinyin</div><div class="zhs" lang="zh">妈 麻 马 骂</div><div class="ls">Thanh điệu, thanh mẫu, vận mẫu</div></div></a></div>
  ${lvls}`;
}

/* ---------- LESSON ---------- */
const lessonUI = {};
function renderLesson(l) {
  const ui = lessonUI[l.id] || (lessonUI[l.id] = { step: STEP_KEYS.find(k => !(S.steps[l.id] || {})[k]) || 'words', wi: 0 });
  const st = S.steps[l.id] || {};
  const prev = LB[l.id - 1], next = LB[l.id + 1];
  view().innerHTML = `<a class="back" href="#path">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Lộ trình</a>
  <div class="row" style="justify-content:space-between;margin:6px 0 10px"><div><span class="pill red">HSK ${l.level} · Bài ${l.id}</span><h1 style="margin:8px 0 0">${esc(l.title)}</h1></div>
  <div class="row">${prev ? `<a class="iconbtn" href="#lesson-${prev.id}" aria-label="Bài trước">${ICON.left}</a>` : ''}${next ? `<a class="iconbtn" href="#lesson-${next.id}" aria-label="Bài sau">${ICON.right}</a>` : ''}</div></div>
  <div class="steps" role="tablist">${STEP_KEYS.map((k, i) => `<button role="tab" data-step="${k}" class="${ui.step === k ? 'on' : ''} ${st[k] ? 'ok' : ''}" aria-selected="${ui.step === k}"><i>${st[k] ? '✓' : i + 1}</i>${STEP_NAMES[k]}</button>`).join('')}</div>
  <div id="stepBody"></div>`;
  $$('.steps button').forEach(b => b.onclick = () => { ui.step = b.dataset.step; renderLesson(l); });
  const on = $('.steps button.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  const body = $('#stepBody');
  ({ words: stepWords, grammar: stepGrammar, practice: stepPractice, write: stepWrite, speak: stepSpeak })[ui.step](l, body, ui);
}
function goStep(l, k) { lessonUI[l.id].step = k; renderLesson(l); window.scrollTo(0, 0); }
function finishStepBtn(l, k) {
  const i = STEP_KEYS.indexOf(k), nk = STEP_KEYS[i + 1];
  return nk ? `<button class="btn pri big" id="stepNext">Tiếp: ${STEP_NAMES[nk]} ${ICON.right.replace('<svg', '<svg width="20" height="20"')}</button>` : `<button class="btn pri big" id="stepNext">Hoàn thành bài</button>`;
}
function bindFinish(l, k) {
  const b = $('#stepNext'); if (!b) return;
  b.onclick = () => {
    markStep(l.id, k);
    const i = STEP_KEYS.indexOf(k), nk = STEP_KEYS[i + 1];
    if (nk) goStep(l, nk);
    else { toast('Chúc mừng, bạn đã hoàn thành Bài ' + l.id + '!'); location.hash = LB[l.id + 1] ? '#lesson-' + (l.id + 1) : '#path'; }
  };
}

/* step 1: words */
function stepWords(l, body, ui) {
  const n = l.words.length; ui.wi = Math.min(ui.wi, n - 1); ui.seen = ui.seen || new Set();
  const draw = () => {
    const w = WB[l.words[ui.wi]]; ui.seen.add(ui.wi);
    const size = Math.min(220, writerSize(220));
    body.innerHTML = `<div class="card">
      <div class="wcard">
        <div>
          ${pic(w)}
          <div class="hz" lang="zh">${hzHTML(w)}</div>
          <div class="py">${pyHTML(w.sy)}</div>
          <div class="row" style="justify-content:center;margin-top:10px">${sayBtn(w.h, 'lg')}${slowBtn(w.h)}${toneBtn(w.h)}</div>
        </div>
        <div class="stack">
          <dl class="meta"><dt>Nghĩa</dt><dd style="font-size:20px">${esc(w.vi)}</dd><dt>Hán Việt</dt><dd>${esc(w.hv)}</dd><dt>Số nét</dt><dd id="nStrokes">—</dd></dl>
          <div class="strokebox"><div id="anim" class="hzgrid"></div>
          <div class="row" style="justify-content:center">${[...w.h].length > 1 ? [...w.h].map((c, i) => `<button class="btn" data-ch="${i}" lang="zh" style="font-size:22px;min-width:52px">${esc(c)}</button>`).join('') : ''}<button class="btn" id="replay">${ICON.pen} Xem cách viết</button></div></div>
        </div>
      </div>
      <div class="dots" style="margin:16px 0 4px">${l.words.map((_, i) => `<i class="${i === ui.wi ? 'on' : ui.seen.has(i) ? 'seen' : ''}"></i>`).join('')}</div>
      <div class="row" style="justify-content:space-between;margin-top:10px">
        <button class="btn" id="wPrev" ${ui.wi ? '' : 'disabled'}>${ICON.left.replace('<svg', '<svg width="20" height="20"')} Trước</button>
        <span class="mute">${ui.wi + 1}/${n}</span>
        ${ui.wi < n - 1 ? `<button class="btn pri" id="wNext">Tiếp ${ICON.right.replace('<svg', '<svg width="20" height="20"')}</button>` : finishStepBtn(l, 'words')}
      </div></div>
      <p class="small mute" style="text-align:center">Mẹo: nghe và đọc to theo 3 lần, rồi nhìn cách viết từng nét. Vuốt trái/phải để chuyển từ.</p>`;
    const chars = [...w.h]; let ci = 0, wr = null;
    const showChar = i => {
      ci = i; const el = $('#anim');
      wr = makeWriter(el, chars[i], size, { showOutline: true });
      getStroke(chars[i]).then(d => { const ns = $('#nStrokes'); if (ns) ns.textContent = chars.length > 1 ? `${chars[i]}: ${d.strokes.length} nét` : d.strokes.length + ' nét'; }).catch(() => {});
      if (wr) setTimeout(() => wr.animateCharacter(), 300);
    };
    showChar(0);
    $('#replay').onclick = () => { if (wr) wr.animateCharacter(); else showChar(ci); };
    $$('[data-ch]', body).forEach(b => b.onclick = () => showChar(+b.dataset.ch));
    if ($('#wPrev')) $('#wPrev').onclick = () => { ui.wi--; draw(); };
    if ($('#wNext')) $('#wNext').onclick = () => { ui.wi++; draw(); };
    bindFinish(l, 'words');
    say(w.h);
  };
  draw();
  // swipe
  let sx = null;
  const down = e => { if (e.target.closest('.hzgrid')) return; sx = e.clientX; };
  const up = e => {
    if (sx === null) return; const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) < 70) return;
    if (dx < 0 && ui.wi < n - 1) { ui.wi++; draw(); } else if (dx > 0 && ui.wi > 0) { ui.wi--; draw(); }
  };
  const key = e => { if (e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight' && ui.wi < n - 1) { ui.wi++; draw(); } if (e.key === 'ArrowLeft' && ui.wi > 0) { ui.wi--; draw(); } };
  body.addEventListener('pointerdown', down); body.addEventListener('pointerup', up);
  addEventListener('keydown', key); cleanup.push(() => removeEventListener('keydown', key));
}

/* step 2: grammar */
function stepGrammar(l, body) {
  const g = l.g;
  let hideVi = false;
  const draw = () => {
    body.innerHTML = `<div class="card">
      <h2>${esc(g.title)}</h2>
      <div class="pattern">${segHTML(g.ps, g.pattern)}</div>
      <p style="font-size:18px;line-height:2">${segHTML(g.es, g.expl)}</p>
      <div class="row" style="margin:8px 0">
        <label class="row" style="gap:8px"><input type="checkbox" class="switch" id="gPy" ${S.settings.py ? 'checked' : ''}> Pinyin</label>
        <label class="row" style="gap:8px"><input type="checkbox" class="switch" id="gVi" ${hideVi ? 'checked' : ''}> Che nghĩa để tự dịch</label>
      </div>
      <div class="${S.settings.py ? '' : 'nopy'}">${g.ex.map((ex, i) => `<div class="sent">${sayBtn(sentText(ex))}<div><div class="zhl" lang="zh">${sentHTML(ex)}</div><div class="vi" data-i="${i}" style="${hideVi ? 'filter:blur(6px);cursor:pointer' : ''}">${esc(ex.vi)}</div></div></div>`).join('')}</div>
      </div>
      ${g.mx ? `<div class="card" style="margin-top:14px"><h3>Lỗi người Việt hay mắc</h3>${g.mx.map(m => `<div class="mx"><div class="mxrow"><span class="pill bad">Sai</span><s class="zhl" lang="zh">${sentHTML(m.bad)}</s></div><div class="mxrow"><span class="pill ok">Đúng</span>${sayBtn(sentText(m.good))}<span class="zhl" lang="zh">${sentHTML(m.good)}</span></div><p class="small" style="margin:4px 0 0;line-height:2">${segHTML(m.vi)}</p></div>`).join('')}</div>` : ''}
      <div class="row" style="justify-content:flex-end;margin-top:14px">${finishStepBtn(l, 'grammar')}</div>`;
    $('#gPy').onchange = e => { S.settings.py = e.target.checked; S.setT = Date.now(); touch('profile'); draw(); };
    $('#gVi').onchange = e => { hideVi = e.target.checked; draw(); };
    $$('.vi', body).forEach(v => v.onclick = () => { v.style.filter = 'none'; });
    bindFinish(l, 'grammar');
  };
  draw();
}

/* quiz engine shared by practice and drills */
function distractors(w, field, n) {
  const same = W.filter(x => x.h !== w.h && x.lv === w.lv && x[field] !== w[field]);
  // prefer words the learner has already met (this lesson or earlier), so day 1 has no unknown options
  const seen = same.filter(x => x.ls <= w.ls && x.ls >= w.ls - 3);
  const earlier = same.filter(x => x.ls <= w.ls);
  const near = seen.length >= n ? seen : earlier.length >= n ? earlier : same.filter(x => Math.abs(x.ls - w.ls) <= 2);
  const pool = uniq(shuffle(near).concat(shuffle(same)).map(x => x[field])).filter(v => v !== w[field]);
  return pool.slice(0, n);
}
function toneVariants(w) {
  const right = w.sy.join(''); const out = new Set([right]); let guard = 0;
  while (out.size < 4 && guard++ < 50) {
    const k = Math.floor(Math.random() * w.sy.length); const t = 1 + Math.floor(Math.random() * 4);
    const sy = w.sy.slice(); sy[k] = withTone(sy[k], t);
    if (w.sy.length > 1 && Math.random() < 0.4) { const k2 = (k + 1) % w.sy.length; sy[k2] = withTone(sy[k2], 1 + Math.floor(Math.random() * 4)); }
    out.add(sy.join(''));
  }
  return shuffle([...out]);
}
function makeQuestions(words, examples) {
  const types = ['h2v', 'v2h', 'a2h', 'tone'];
  const qs = shuffle(words).map((h, i) => {
    const w = WB[h]; let type = types[(i + Math.floor(Math.random() * 4)) % 4];
    if (type === 'tone' && w.sy.length > 3) type = 'h2v';
    if (type === 'h2v') return { type, w, prompt: 'Từ này nghĩa là gì?', opts: shuffle([w.vi, ...distractors(w, 'vi', 3)]), ans: w.vi };
    if (type === 'v2h') return { type, w, prompt: 'Chọn chữ Hán đúng', opts: shuffle([w.h, ...distractors(w, 'h', 3)]), ans: w.h };
    if (type === 'a2h') return { type, w, prompt: 'Nghe và chọn từ đúng', opts: shuffle([w.h, ...distractors(w, 'h', 3)]), ans: w.h };
    return { type, w, prompt: 'Chọn phiên âm đúng (chú ý thanh điệu)', opts: toneVariants(w), ans: w.sy.join('') };
  });
  (examples || []).forEach(ex => {
    const toks = ex.t.filter(t => /[\u3400-\u9fff]/.test(t));
    if (toks.length >= 3 && toks.length <= 9 && new Set(toks).size === toks.length) qs.push({ type: 'order', ex, toks });
  });
  return qs;
}
function runQuiz(host, qs, opt) {
  let i = 0, right = 0, firstTry = new Map(), queue = qs.slice();
  const total = qs.length;
  const draw = () => {
    if (i >= queue.length) return opt.onDone({ right, total, firstTry });
    const q = queue[i];
    const prog = Math.min(100, firstTry.size / total * 100);
    let promptHTML = '', optsHTML = '';
    if (q.type === 'order') {
      promptHTML = `<div class="prompt"><div class="mute">Sắp xếp thành câu đúng</div><div class="vi">${esc(q.ex.vi)}</div><div style="margin-top:8px">${sayBtn(sentText(q.ex))}</div></div>
      <div class="tiles answer" id="ans"></div><div class="tiles" id="bank">${shuffle(q.toks.map((t, k) => ({ t, k }))).map(x => `<button class="tile" data-k="${x.k}" lang="zh">${esc(x.t)}</button>`).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="oClear">Làm lại</button><button class="btn pri" id="oCheck" disabled>Kiểm tra</button></div>`;
    } else {
      const w = q.w;
      const top = q.type === 'h2v' ? `<div class="hz" lang="zh">${hzHTML(w)}</div>${S.settings.py ? `<div style="font-size:22px">${pyHTML(w.sy)}</div>` : ''}`
        : q.type === 'v2h' ? `${opt.test ? '' : pic(w, 'sm')}<div class="vi">${esc(w.vi)}</div>${opt.test ? '' : `<div class="mute">Hán Việt: ${esc(w.hv)}</div>`}`
          : q.type === 'a2h' ? `<button class="iconbtn lg" data-say="${esc(w.h)}" aria-label="Nghe lại">${ICON.play}</button><div class="mute small" style="margin-top:6px">Bấm để nghe lại</div>`
            : `<div class="hz" lang="zh">${esc(w.h)}</div><div class="mute">${esc(w.vi)}</div>`;
      promptHTML = `<div class="prompt"><div class="mute" style="margin-bottom:6px">${esc(q.prompt)}</div>${top}</div>`;
      const zh = q.type === 'v2h' || q.type === 'a2h';
      optsHTML = `<div class="opts">${q.opts.map(o => `<button class="opt ${zh ? 'zh' : ''}" ${zh ? 'lang="zh"' : ''} data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    }
    host.innerHTML = `<div class="quiz card"><div class="qhead"><button class="iconbtn" id="qQuit" aria-label="Thoát">${ICON.close}</button><div class="bar"><i style="width:${prog}%"></i></div><span class="mute small">${Math.min(firstTry.size + 1, total)}/${total}</span></div>${promptHTML}${optsHTML}<div id="fb"></div></div>`;
    $('#qQuit').onclick = () => opt.onQuit ? opt.onQuit() : history.back();
    if (q.type === 'a2h' || q.type === 'tone') setTimeout(() => say(q.w.h), 250);
    if (q.type === 'order') bindOrder(q); else $$('.opt', host).forEach(b => b.onclick = () => answer(q, b.dataset.v === q.ans, b));
  };
  const answer = (q, ok, btn) => {
    const key = q.type === 'order' ? 'o:' + sentText(q.ex) : q.type + ':' + q.w.h;
    if (!firstTry.has(key)) firstTry.set(key, ok);
    if (ok) right += firstTry.get(key) === true && !q.again ? 1 : 0;
    bump(opt.field || 'n');
    $$('.opt', host).forEach(b => { b.disabled = true; if (b.dataset.v === q.ans) b.classList.add('right'); });
    if (btn && !ok) btn.classList.add('wrong');
    const w = q.w;
    const info = q.type === 'order' ? `<span lang="zh">${esc(sentText(q.ex))}</span>` : `<span><span lang="zh" style="font-size:22px">${esc(w.h)}</span> ${pyHTML(w.sy)} — ${esc(w.vi)}</span>`;
    $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}"><div>${ok ? 'Chính xác!' : 'Chưa đúng.'} ${info}</div><button class="btn pri" id="qNext">Tiếp tục</button></div>`;
    if (!ok) { queue.push({ ...q, again: true }); }
    if (q.type !== 'order' && q.type !== 'a2h' && q.type !== 'tone') say(w.h);
    if (q.type === 'order') say(sentText(q.ex));
    opt.onAnswer && opt.onAnswer(q, ok);
    const nb = $('#qNext'); nb.focus({ preventScroll: true });
    nb.onclick = () => { i++; draw(); };
  };
  const bindOrder = q => {
    const ans = $('#ans'), bank = $('#bank'), chosen = [];
    const upd = () => { $('#oCheck').disabled = chosen.length !== q.toks.length; };
    bank.onclick = e => {
      const b = e.target.closest('.tile'); if (!b || b.classList.contains('used')) return;
      b.classList.add('used'); chosen.push(+b.dataset.k);
      const t = document.createElement('button'); t.className = 'tile'; t.lang = 'zh'; t.textContent = q.toks[+b.dataset.k]; t.dataset.k = b.dataset.k;
      t.onclick = () => { chosen.splice(chosen.indexOf(+t.dataset.k), 1); t.remove(); b.classList.remove('used'); upd(); };
      ans.appendChild(t); upd();
    };
    $('#oClear').onclick = () => { chosen.length = 0; ans.innerHTML = ''; $$('.tile', bank).forEach(b => b.classList.remove('used')); upd(); };
    $('#oCheck').onclick = () => {
      const ok = chosen.map(k => q.toks[k]).join('') === q.toks.join('');
      $('#oCheck').disabled = true; $('#oClear').disabled = true; $$('.tile', host).forEach(b => { b.disabled = true; });
      answer(q, ok, null);
    };
  };
  const key = e => {
    if (e.target.closest('input,textarea')) return;
    const nb = $('#qNext');
    if (nb && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); nb.click(); return; }
    const n = +e.key; if (n >= 1 && n <= 4) { const b = $$('.opt:not(:disabled)', host)[n - 1]; if (b) b.click(); }
  };
  addEventListener('keydown', key); cleanup.push(() => removeEventListener('keydown', key));
  draw();
}

/* step 3: practice */
function stepPractice(l, body, ui) {
  const intro = () => {
    const st = S.done[l.id];
    body.innerHTML = `<div class="card" style="text-align:center"><h2>Luyện tập Bài ${l.id}</h2>
    <p>Khoảng ${l.words.length + 2} câu hỏi: nhận mặt chữ, nghe chọn từ, chọn thanh điệu đúng và sắp xếp câu. Câu sai sẽ quay lại cuối bài.</p>
    ${st ? `<p class="pill ok">Lần trước: ${st.score}% đúng ngay lần đầu</p>` : ''}
    <div class="row" style="justify-content:center;margin-top:12px"><button class="btn pri big" id="qStart">Bắt đầu luyện tập</button></div>
    <p class="small mute" style="margin-top:12px">Bàn phím: phím 1–4 để chọn, Enter để tiếp tục.</p></div>`;
    $('#qStart').onclick = start;
  };
  const start = () => {
    const qs = makeQuestions(l.words, l.g.ex.slice(0, 3));
    runQuiz(body, qs, {
      field: 'n',
      onQuit: intro,
      onAnswer: (q, ok) => { if (q.w) learn(q.w.h, ok); },
      onDone: ({ firstTry }) => {
        const vals = [...firstTry.values()], score = Math.round(vals.filter(Boolean).length / Math.max(1, vals.length) * 100);
        l.words.forEach(h => learn(h, true));
        const prev = S.done[l.id];
        if (!prev || score > prev.score) S.done[l.id] = { t: Date.now(), score };
        markStep(l.id, 'practice');
        touch('profile');
        body.innerHTML = `<div class="card" style="text-align:center"><div class="confetti" lang="zh">${score >= 80 ? '太棒了！' : '加油！'}</div><p class="mute">${score >= 80 ? 'Tuyệt vời!' : 'Cố lên!'}</p>
        <h2>${score}% đúng ngay lần đầu</h2><p>${l.words.length} từ của bài này đã được thêm vào mục <b>Ôn tập</b>. Ngày mai chúng sẽ quay lại để bạn nhớ lâu hơn.</p>
        <div class="row" style="justify-content:center;margin-top:12px"><button class="btn big" id="qAgain">Luyện lại</button><button class="btn pri big" id="qOn">Tiếp: Viết chữ</button></div></div>`;
        $('#qAgain').onclick = start; $('#qOn').onclick = () => goStep(l, 'write');
      }
    });
  };
  intro();
}

/* step 4: writing */
function stepWrite(l, body, ui) {
  const chars = uniq(l.words.join('').split('').filter(c => /[\u3400-\u9fff]/.test(c)));
  ui.ci = Math.min(ui.ci || 0, chars.length - 1);
  ui.results = ui.results || {};
  ui.mode = ui.mode || 'quiz';
  const REQ = Math.min(6, chars.length);
  const draw = () => {
    const ch = chars[ui.ci], w = WB[l.words.find(h => h.includes(ch))];
    const size = writerSize(340);
    const modeBar = `<div class="seg" role="tablist" style="margin-bottom:12px"><button role="tab" data-wm="sheet" class="${ui.mode === 'sheet' ? 'on' : ''}">Trang ô li</button><button role="tab" data-wm="quiz" class="${ui.mode === 'quiz' ? 'on' : ''}">Máy chấm nét</button></div>`;
    const navRow = `<div class="dots" style="margin:16px 0 4px">${chars.map((c, i) => `<i class="${i === ui.ci ? 'on' : ui.results[c] !== undefined ? 'seen' : ''}"></i>`).join('')}</div>
      <div class="row" style="justify-content:space-between;margin-top:8px">
        <button class="btn" id="wPrev" ${ui.ci ? '' : 'disabled'}>${ICON.left.replace('<svg', '<svg width="20" height="20"')} Trước</button><span class="mute">Chữ ${ui.ci + 1}/${chars.length}${ui.ci >= REQ ? ' · viết thêm' : ''}</span>
        ${ui.ci < chars.length - 1 ? `<button class="btn ${ui.ci >= REQ - 1 ? '' : 'pri'}" id="wNext">${ui.ci >= REQ - 1 ? 'Viết thêm chữ' : 'Chữ tiếp'} ${ICON.right.replace('<svg', '<svg width="20" height="20"')}</button>` : ''}
        ${ui.ci >= REQ - 1 ? finishStepBtn(l, 'write') : ''}
      </div>
      ${ui.ci === REQ - 1 && chars.length > REQ ? `<p class="small mute" style="text-align:right;margin:8px 0 0">Bạn đã viết đủ ${REQ} chữ chính. ${chars.length - REQ} chữ còn lại là phần thêm, không bắt buộc.</p>` : ''}`;
    const bindNav = () => {
      $$('[data-wm]', body).forEach(b => b.onclick = () => { ui.mode = b.dataset.wm; draw(); });
      if ($('#wPrev')) $('#wPrev').onclick = () => { ui.ci--; draw(); };
      if ($('#wNext')) $('#wNext').onclick = () => { ui.ci++; draw(); };
      bindFinish(l, 'write');
    };
    if (ui.mode === 'sheet') {
      body.innerHTML = `${modeBar}<p class="mute" style="margin-top:0">Xem cấu tạo chữ và thứ tự nét, rồi viết trực tiếp lên trang ô li bằng ngón tay hoặc Apple Pencil. Muốn được chấm từng nét, chọn <b>Máy chấm nét</b>.</p><div id="sheetHost"></div><div class="card" style="margin-top:14px">${navRow}</div>`;
      renderSheet($('#sheetHost', body), ch, w);
      ui.results[ch] = ui.results[ch] ?? -1;
      bindNav();
      return;
    }
    body.innerHTML = `${modeBar}<div class="card"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">Viết chữ <span lang="zh">${esc(ch)}</span></h2><div class="mute">Trong từ <span lang="zh">${esc(w.h)}</span> ${pyHTML(w.sy)} — ${esc(w.vi)}</div></div>${sayBtn(w.h)}</div>
      <div class="strokebox" style="margin:16px 0"><div id="wbox" class="hzgrid"></div><div id="wmsg" class="mute" style="min-height:28px;text-align:center">Dùng ngón tay hoặc Apple Pencil viết từng nét theo đúng thứ tự.</div></div>
      <div class="row" style="justify-content:center">
        <button class="btn" id="wDemo">Xem mẫu</button><button class="btn" id="wRedo">Viết lại</button>
        <label class="row" style="gap:8px;margin-left:6px"><input type="checkbox" class="switch" id="wOut" ${S.settings.outline ? 'checked' : ''}> Hiện chữ mờ</label>
      </div>
      ${navRow}</div>`;
    const box = $('#wbox');
    const startQuiz = () => {
      const wr = makeWriter(box, ch, size, { showOutline: S.settings.outline, showCharacter: false });
      if (!wr) return;
      wr.quiz({
        onMistake: s => { $('#wmsg').textContent = s.mistakesOnStroke >= 2 ? 'Gợi ý: làm theo nét đang nhấp nháy.' : 'Chưa đúng nét, thử lại nhé.'; },
        onCorrectStroke: s => { $('#wmsg').textContent = `Đúng rồi! Còn ${s.strokesRemaining} nét.`; },
        onComplete: s => {
          ui.results[ch] = s.totalMistakes; bump('wr');
          $('#wmsg').innerHTML = (s.totalMistakes === 0 ? '<b style="color:var(--ok)">Hoàn hảo! Không sai nét nào.</b>' : `<b>Xong!</b> Sai ${s.totalMistakes} lần. Viết lại để nhớ hơn nhé.`) + ' <button class="btn" id="toSheet" style="margin-top:8px">Luyện tay trên trang ô li</button>';
          const ts = $('#toSheet'); if (ts) ts.onclick = () => { ui.mode = 'sheet'; draw(); };
          say(ch);
        }
      });
      ui.wr = wr;
    };
    startQuiz();
    $('#wDemo').onclick = () => { const wr = makeWriter(box, ch, size, { showOutline: true }); if (wr) { wr.animateCharacter({ onComplete: () => setTimeout(startQuiz, 700) }); $('#wmsg').textContent = 'Xem thứ tự nét…'; } };
    $('#wRedo').onclick = startQuiz;
    $('#wOut').onchange = e => { S.settings.outline = e.target.checked; S.setT = Date.now(); touch('profile'); startQuiz(); };
    bindNav();
  };
  draw();
}

/* step 5: speaking */
// toneless pinyin per character, so a homophone the dictation keyboard picks (你 → 尼) still counts as read correctly
let charPy = null;
function loadCharPy() { if (!charPy) { charPy = {}; fetch('charpy.json').then(r => r.ok ? r.json() : {}).then(d => { charPy = d; }).catch(() => {}); } }
function sameSound(x, y) {
  if (x === y) return true;
  const px = charPy && charPy[x], py = charPy && charPy[y];
  if (!px || !py) return false;
  const a = px.split(','); return py.split(',').some(v => a.includes(v));
}
function lcsMatch(target, got) {
  const a = [...target], b = [...got], m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = sameSound(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array(m).fill(false); let i = 0, j = 0;
  while (i < m && j < n) { if (sameSound(a[i], b[j])) { hit[i] = true; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  return hit;
}
function speakItems(l) {
  return l.words.slice(0, 6).map(h => ({ zh: h, html: `<span lang="zh" style="font-size:44px">${hzHTML(WB[h])}</span><div style="font-size:22px">${pyHTML(WB[h].sy)}</div><div class="mute">${esc(WB[h].vi)}</div>` }))
    .concat(l.g.ex.map(ex => ({ zh: sentText(ex), html: `<div class="sent" style="border:0;justify-content:center"><div class="zhl" lang="zh" style="font-size:30px">${sentHTML(ex)}</div></div><div class="mute">${esc(ex.vi)}</div>` })));
}
function stepSpeak(l, body, ui) {
  loadCharPy();
  const items = speakItems(l);
  ui.si = Math.min(ui.si || 0, items.length - 1);
  const draw = () => {
    const it = items[ui.si], target = hanOnly(it.zh);
    body.innerHTML = `<div class="card speak">
      <p class="mute" style="text-align:center;margin:0 0 6px">Nghe mẫu, đọc to theo 2–3 lần, rồi nói để kiểm tra</p>
      <div style="text-align:center">${it.html}</div>
      <div class="row" style="justify-content:center;margin:14px 0">${sayBtn(it.zh, 'lg', 'Nghe mẫu')}${slowBtn(it.zh)}<button class="iconbtn lg micbtn" id="mic" hidden aria-label="Nói vào micro">${ICON.mic}</button></div>
      <label for="said" class="small mute">Câu bạn vừa nói (chữ Hán):</label>
      <input id="said" lang="zh" autocomplete="off" autocapitalize="off" placeholder="Bấm vào đây rồi dùng micro trên bàn phím">
      <details style="margin-top:8px"><summary class="small" style="cursor:pointer;min-height:32px">Cách nói vào ô này trên iPad</summary>
      <ol class="small mute"><li>Cài bàn phím tiếng Trung một lần: Cài đặt → Cài đặt chung → Bàn phím → Thêm bàn phím mới → Tiếng Trung giản thể → Bính âm (Pinyin).</li><li>Bấm vào ô ở trên, đổi sang bàn phím 简体拼音 bằng nút quả địa cầu.</li><li>Bấm biểu tượng micro trên bàn phím, đọc to, rồi bấm “Chấm điểm”.</li></ol></details>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn pri" id="check">Chấm điểm</button><button class="btn" id="selfOk">Tôi đọc tốt rồi</button></div>
      <div id="res" style="margin-top:12px"></div>
      <div class="row" style="justify-content:space-between;margin-top:14px">
        <button class="btn" id="sPrev" ${ui.si ? '' : 'disabled'}>${ICON.left.replace('<svg', '<svg width="20" height="20"')} Trước</button><span class="mute">${ui.si + 1}/${items.length}</span>
        ${ui.si < items.length - 1 ? `<button class="btn pri" id="sNext">Tiếp ${ICON.right.replace('<svg', '<svg width="20" height="20"')}</button>` : finishStepBtn(l, 'speak')}
      </div></div>`;
    const inp = $('#said');
    const grade = () => {
      const got = hanOnly(inp.value);
      if (!got) { $('#res').innerHTML = '<p class="mute" style="text-align:center">Chưa có chữ nào. Hãy nói vào micro trên bàn phím hoặc gõ lại câu bạn đọc.</p>'; return; }
      const hit = lcsMatch(target, got), pct = Math.round(hit.filter(Boolean).length / target.length * 100);
      bump('sp');
      $('#res').innerHTML = `<div class="feedback ${pct >= 70 ? 'ok' : 'no'}"><div><div class="diff">${[...target].map((c, k) => `<span class="${hit[k] ? 'ok' : 'no'}" lang="zh">${esc(c)}</span>`).join('')}</div>${pct >= 70 ? `Tốt lắm! Máy nhận ra ${pct}% câu của bạn.` : `Máy nhận ra ${pct}%. Chữ gạch đỏ là chỗ cần đọc rõ hơn, chú ý thanh điệu.`}</div></div>`;
    };
    $('#check').onclick = grade;
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); grade(); } };
    $('#selfOk').onclick = () => { bump('sp'); toast('Tốt lắm! Sang câu tiếp nhé.'); if (ui.si < items.length - 1) { ui.si++; draw(); } };
    const mic = $('#mic');
    if (dictCap) {
      mic.hidden = false;
      mic.onclick = () => {
        if (dict.listening) { dictCap.stop().catch(() => {}); return; }
        inp.value = '';
        dictCap.start().catch(err => { mic.hidden = true; toast(err && err.code === 'not_granted' ? 'Micro chưa được cho phép. Bạn vẫn có thể dùng micro trên bàn phím.' : 'Không mở được micro ở đây.'); });
      };
      cleanup.push(() => { if (dict.listening) dictCap.stop().catch(() => {}); });
    }
    if ($('#sPrev')) $('#sPrev').onclick = () => { ui.si--; draw(); };
    if ($('#sNext')) $('#sNext').onclick = () => { ui.si++; draw(); };
    bindFinish(l, 'speak');
  };
  draw();
}

/* ---------- REVIEW (SRS flashcards) ---------- */
let reviewSession = null;
function renderReview() {
  const due = dueList();
  if (!reviewSession) {
    const learned = learnedCount();
    const tomorrow = Object.values(S.srs).filter(c => c.d === addDays(today(), 1)).length;
    const week = Object.values(S.srs).filter(c => c.d > today() && c.d <= addDays(today(), 7)).length;
    const st = [0, 1, 2].map(k => Object.keys(S.srs).filter(h => WB[h] && status(h) === k).length);
    view().innerHTML = `<h1>Ôn tập</h1>
    <div class="grid2">
      <div class="band"><div class="stat" style="font-size:56px">${due.length}</div><div>từ đến hạn ôn hôm nay</div>
        <div class="row" style="margin-top:16px">${due.length ? `<button class="btn pri big" id="rStart">Ôn ${Math.min(due.length, S.settings.maxReview)} từ</button>` : ''}${learned && !due.length ? `<button class="btn big" id="rExtra" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.6)">Ôn thêm từ yếu (không bắt buộc)</button>` : ''}</div>
        ${!learned ? '<p style="margin-top:14px">Bạn chưa học từ nào. Hãy học Bài 1, sau bước Luyện tập các từ sẽ xuất hiện ở đây.</p>' : ''}
      </div>
      <div class="card"><h3>Sắp tới</h3><div class="stats"><div><div class="stat">${tomorrow}</div><div class="small mute">ngày mai</div></div><div><div class="stat">${week}</div><div class="small mute">7 ngày tới</div></div><div><div class="stat">${st[2]}</div><div class="small mute">từ đã thuộc lâu</div></div></div>
      <p class="small mute" style="margin-top:12px">Mỗi lần ôn, bạn tự chấm mình nhớ thế nào. Từ khó sẽ quay lại sớm, từ dễ sẽ giãn ra vài ngày đến vài tháng.</p></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Kiểu thẻ</h3><div class="row">
      ${[['read', 'Nhìn chữ → nhớ nghĩa'], ['listen', 'Nghe → nhớ từ'], ['recall', 'Nghĩa → nhớ chữ']].map(([k, n]) => `<label class="row" style="gap:8px;margin-right:12px"><input type="checkbox" class="switch" data-mode="${k}" ${S.settings.modes[k] ? 'checked' : ''}> ${n}</label>`).join('')}
    </div></div>`;
    $$('[data-mode]').forEach(c => c.onchange = () => {
      S.settings.modes[c.dataset.mode] = c.checked;
      if (!Object.values(S.settings.modes).some(Boolean)) { S.settings.modes.read = true; toast('Cần bật ít nhất một kiểu thẻ'); }
      S.setT = Date.now(); touch('profile'); rerender();
    });
    if ($('#rStart')) $('#rStart').onclick = () => startReview(due.slice(0, S.settings.maxReview), false);
    if ($('#rExtra')) $('#rExtra').onclick = () => {
      const pool = Object.keys(S.srs).filter(h => WB[h] && !due.includes(h));
      const weak = pool.sort((a, b) => (S.srs[b].l - S.srs[a].l) || (S.srs[a].i - S.srs[b].i));
      startReview(shuffle(weak.slice(0, 40)).slice(0, 20), true);
    };
    return;
  }
  drawCard();
}
function startReview(list, extra) {
  if (!list.length) { toast('Không có từ nào để ôn'); return; }
  const modes = Object.entries(S.settings.modes).filter(([, v]) => v).map(([k]) => k);
  reviewSession = { queue: list.map(h => ({ h, mode: modes[Math.floor(Math.random() * modes.length)] })), pos: 0, extra, done: 0, again: 0, shown: false };
  drawCard();
}
function drawCard() {
  const rs = reviewSession;
  if (rs.pos >= rs.queue.length) {
    const left = dueList().length;
    view().innerHTML = `<div class="card" style="text-align:center;max-width:620px;margin:20px auto"><div class="confetti" lang="zh">做得好！</div><p class="mute">Làm tốt lắm!</p><h2>Bạn đã ôn ${rs.done} thẻ</h2><p>${left ? `Còn ${left} từ đến hạn.` : 'Hôm nay không còn từ nào cần ôn. Hẹn gặp lại ngày mai!'}</p><div class="row" style="justify-content:center"><a class="btn pri big" href="#today">Về trang Hôm nay</a></div></div>`;
    reviewSession = null; renderTop(); return;
  }
  const it = rs.queue[rs.pos], w = WB[it.h], c = S.srs[it.h];
  const hint = (w.ph || w.il) && !(noteFor(w.h) || {}).img ? `<button class="btn sm" id="picHint" type="button">Gợi ý bằng hình</button><div id="picBox" hidden>${pic(w)}</div>` : '';
  const front = it.mode === 'read' ? `<div class="hz" lang="zh">${esc(w.h)}</div><div class="mute">Từ này đọc và nghĩa là gì?</div>${hint}`
    : it.mode === 'listen' ? `<button class="iconbtn lg" data-say="${esc(w.h)}" aria-label="Nghe lại">${ICON.play}</button><div class="mute">Nghe và nhớ lại từ này</div>${hint}`
      : `${pic(w)}<div style="font-size:28px;font-weight:600">${esc(w.vi)}</div><div class="mute">Hán Việt: ${esc(w.hv)} · Viết ra giấy hoặc trong đầu chữ Hán này</div><button class="btn" id="tryWrite">${ICON.pen} Viết thử ở đây</button><div id="tw" class="hzgrid" hidden></div>`;
  const back = `<div class="ans">${pic(w, 'sm')}<div class="hz" lang="zh">${hzHTML(w)}</div><div style="font-size:26px;font-weight:600">${pyHTML(w.sy)}</div><div style="font-size:21px">${esc(w.vi)}</div><div class="mute">${w.hv ? 'Hán Việt: ' + esc(w.hv) + ' · ' : ''}${w.custom ? 'Từ của tôi' : 'Bài ' + w.ls}</div>${sayBtn(w.h)}${reviewExtras(it.h)}</div>`;
  const prev = [0, 1, 2, 3].map(g => ivlLabel(schedule(c, g).i));
  view().innerHTML = `<div class="quiz"><div class="qhead"><button class="iconbtn" id="rQuit" aria-label="Dừng ôn">${ICON.close}</button><div class="bar"><i style="width:${rs.pos / rs.queue.length * 100}%"></i></div><span class="mute small">${rs.pos + 1}/${rs.queue.length}</span></div>
    <div class="card flash">${rs.shown ? back : front}</div>
    ${rs.shown ? `<div class="grades"><button class="g0" data-g="0">Quên<small>${prev[0]}</small></button><button class="g1" data-g="1">Khó<small>${prev[1]}</small></button><button class="g2" data-g="2">Nhớ<small>${prev[2]}</small></button><button class="g3" data-g="3">Dễ<small>${prev[3]}</small></button></div>`
      : `<div class="row" style="justify-content:center;margin-top:18px"><button class="btn pri big" id="show" style="min-width:240px">Hiện đáp án</button></div>`}
    <p class="small mute kbhint" style="text-align:center;margin-top:12px">Bàn phím: Space để lật thẻ, phím 1–4 để chấm.</p></div>`;
  $('#rQuit').onclick = () => { reviewSession = null; rerender(); };
  if (!rs.shown && it.mode === 'listen') setTimeout(() => say(w.h), 200);
  if (rs.shown) say(w.h);
  if ($('#show')) $('#show').onclick = () => { rs.shown = true; drawCard(); };
  if ($('#picHint')) $('#picHint').onclick = e => { e.currentTarget.hidden = true; $('#picBox').hidden = false; };
  if ($('#tryWrite')) $('#tryWrite').onclick = () => {
    const tw = $('#tw'); tw.hidden = false; $('#tryWrite').hidden = true;
    const chars = [...w.h]; let k = 0;
    const next = () => {
      if (k >= chars.length) { setTimeout(() => { rs.shown = true; drawCard(); }, 600); return; }
      const wr = makeWriter(tw, chars[k], Math.min(240, writerSize(240)), { showOutline: false, showCharacter: false });
      if (wr) wr.quiz({ onComplete: () => { k++; setTimeout(next, 400); } });
    };
    next();
  };
  $$('[data-g]').forEach(b => b.onclick = () => gradeCard(+b.dataset.g));
  const key = e => {
    if (e.target.closest('input,textarea')) return;
    if (!rs.shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); rs.shown = true; drawCard(); }
    else if (rs.shown && /^[1-4]$/.test(e.key)) gradeCard(+e.key - 1);
  };
  addEventListener('keydown', key);
  cleanup.push(() => removeEventListener('keydown', key));
  const prevCleanup = drawCard.cl; if (prevCleanup) prevCleanup(); drawCard.cl = () => removeEventListener('keydown', key);
}
function gradeCard(g) {
  const rs = reviewSession, it = rs.queue[rs.pos];
  if (!rs.extra || g === 0) { S.srs[it.h] = schedule(S.srs[it.h], g); touchSrs(it.h); }
  else { S.srs[it.h] = { ...S.srs[it.h], t: Date.now() }; }
  if (g === 0) { rs.queue.splice(Math.min(rs.queue.length, rs.pos + 4), 0, { ...it, retry: true }); rs.again++; }
  rs.done++; bump('rv'); bump('n');
  rs.pos++; rs.shown = false; drawCard(); renderTop();
}

/* ---------- DRILLS ---------- */
function realLessons() { return uniq(Object.keys(S.srs).map(h => WB[h]?.ls).filter(i => i && LB[i])).length; }
function learnedLessons() { const ids = uniq(Object.keys(S.srs).map(h => WB[h]?.ls).filter(i => i && LB[i])); return ids.length ? ids.map(i => LB[i]) : [L[0], L[1]]; }
function renderListenDrill() {
  if (realLessons() < 2) { view().innerHTML = '<div class="card" style="text-align:center;max-width:620px;margin:20px auto"><h2>Luyện nghe chưa mở</h2><p class="mute">Học xong 2 bài để mở phần này, để câu nghe chỉ dùng từ bạn đã học.</p><a class="btn pri big" href="#path">Đến Lộ trình</a></div>'; return; }
  const ids = learnedLessons().map(l => l.id);
  let exs = L.filter(l => ids.includes(l.id)).flatMap(l => l.g.ex);
  
  const all = L.flatMap(l => l.g.ex);
  const qs = pick(exs, 8).map(ex => ({ type: 'listen', ex, opts: shuffle([ex.vi, ...pick(all.filter(x => x.vi !== ex.vi), 3).map(x => x.vi)]), ans: ex.vi }));
  view().innerHTML = '<div id="dr"></div>';
  let i = 0, ok = 0; const host = $('#dr');
  const draw = () => {
    if (i >= qs.length) {
      host.innerHTML = `<div class="card" style="text-align:center;max-width:620px;margin:20px auto"><div class="confetti" lang="zh">听得很好！</div><p class="mute">Nghe tốt lắm!</p><h2>${ok}/${qs.length} câu đúng</h2><div class="row" style="justify-content:center"><button class="btn big" id="again">Nghe 8 câu khác</button><a class="btn pri big" href="#today">Về Hôm nay</a></div></div>`;
      $('#again').onclick = () => renderListenDrill(); return;
    }
    const q = qs[i];
    host.innerHTML = `<div class="quiz card"><div class="qhead"><a class="iconbtn" href="#today" aria-label="Thoát">${ICON.close}</a><div class="bar"><i style="width:${i / qs.length * 100}%"></i></div><span class="mute small">${i + 1}/${qs.length}</span></div>
    <div class="prompt"><div class="mute" style="margin-bottom:8px">Nghe câu và chọn nghĩa đúng</div><div class="row" style="justify-content:center">${sayBtn(sentText(q.ex), 'lg')}${slowBtn(sentText(q.ex))}</div></div>
    <div class="opts">${q.opts.map(o => `<button class="opt" data-v="${esc(o)}" style="font-size:17px">${esc(o)}</button>`).join('')}</div><div id="fb"></div></div>`;
    setTimeout(() => say(sentText(q.ex)), 250);
    $$('.opt', host).forEach(b => b.onclick = () => {
      const r = b.dataset.v === q.ans; if (r) ok++;
      bump('li'); bump('n');
      $$('.opt', host).forEach(x => { x.disabled = true; if (x.dataset.v === q.ans) x.classList.add('right'); });
      if (!r) b.classList.add('wrong');
      $('#fb').innerHTML = `<div class="feedback ${r ? 'ok' : 'no'}"><div class="${S.settings.py ? '' : 'nopy'}"><div class="sent" style="border:0;padding:0"><div class="zhl" lang="zh">${sentHTML(q.ex)}</div></div></div><button class="btn pri" id="qNext">Tiếp tục</button></div>`;
      $('#qNext').onclick = () => { i++; draw(); };
    });
  };
  draw();
}
function renderWriteDrill() {
  const learned = Object.keys(S.srs).filter(h => WB[h] && !WB[h].custom);
  if (!learned.length) { view().innerHTML = `<div class="card"><h2>Chưa có chữ để luyện</h2><p>Hãy học Bài 1 trước, sau đó quay lại đây.</p><a class="btn pri" href="#lesson-1">Học Bài 1</a></div>`; return; }
  const chars = pick(uniq(learned.join('').split('').filter(c => /[\u3400-\u9fff]/.test(c))), 5);
  let k = 0, mistakes = 0;
  const draw = () => {
    if (k >= chars.length) {
      view().innerHTML = `<div class="card" style="text-align:center;max-width:620px;margin:20px auto"><div class="confetti" lang="zh">写得好！</div><p class="mute">Viết đẹp lắm!</p><h2>Đã viết ${chars.length} chữ</h2><p>Tổng số lần sai nét: ${mistakes}</p><div class="row" style="justify-content:center"><button class="btn big" id="again">Viết 5 chữ khác</button><a class="btn pri big" href="#today">Về Hôm nay</a></div></div>`;
      $('#again').onclick = () => renderWriteDrill(); return;
    }
    const ch = chars[k], w = WB[learned.find(h => h.includes(ch))], size = writerSize(340);
    view().innerHTML = `<div class="quiz card"><div class="qhead"><a class="iconbtn" href="#today" aria-label="Thoát">${ICON.close}</a><div class="bar"><i style="width:${k / chars.length * 100}%"></i></div><span class="mute small">${k + 1}/${chars.length}</span></div>
      <div class="prompt" style="padding:4px 0"><div style="font-size:22px;font-weight:600">${esc(w.vi)}</div><div class="mute">Viết chữ thứ ${[...w.h].indexOf(ch) + 1} của từ ${pyHTML(w.sy)} (${esc(w.hv)})</div></div>
      <div class="strokebox"><div id="wbox" class="hzgrid"></div><div id="wmsg" class="mute" style="min-height:28px">Không có chữ mờ, hãy nhớ lại cách viết. Sai 2 lần sẽ có gợi ý.</div>
      <div class="row"><button class="btn" id="hint">Xem mẫu</button><button class="btn" id="skip">Bỏ qua</button></div></div></div>`;
    const box = $('#wbox');
    const quiz = () => {
      const wr = makeWriter(box, ch, size, { showOutline: false, showCharacter: false });
      if (wr) wr.quiz({
        onMistake: () => { $('#wmsg').textContent = 'Chưa đúng, thử lại nét này.'; },
        onComplete: s => { mistakes += s.totalMistakes; bump('wr'); say(ch); $('#wmsg').innerHTML = `<b>${s.totalMistakes ? 'Xong, sai ' + s.totalMistakes + ' lần' : 'Hoàn hảo!'}</b>`; setTimeout(() => { k++; draw(); }, 1200); }
      });
    };
    quiz();
    $('#hint').onclick = () => { const wr = makeWriter(box, ch, size, { showOutline: true }); if (wr) wr.animateCharacter({ onComplete: () => setTimeout(quiz, 600) }); };
    $('#skip').onclick = () => { k++; draw(); };
  };
  draw();
}

const EXAM_PASS = { 1: 120, 2: 120, 3: 180 };
function renderLevelTest(lv) {
  const ls = L.filter(l => l.level === lv), words = ls.flatMap(l => l.words);
  const best = S.done['t' + lv];
  view().innerHTML = `<a class="back" href="#path">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Lộ trình</a><div id="lt"></div>`;
  const host = $('#lt');
  const intro = () => {
    host.innerHTML = `<div class="card" style="text-align:center;max-width:720px;margin:10px auto"><h1>Kiểm tra HSK ${lv}</h1>
    <p>20 câu từ vựng (đọc, nghe, thanh điệu) và 5 câu sắp xếp ngữ pháp, chọn ngẫu nhiên từ ${ls.length} bài của HSK ${lv}. Làm khi bạn đã học xong các bài của cấp này để biết mình đã sẵn sàng chưa.</p>
    ${best ? `<p class="pill ok">Điểm cao nhất: ${best.score}%</p>` : ''}
    <button class="btn pri big" id="ltStart">Bắt đầu kiểm tra</button></div>`;
    $('#ltStart').onclick = run;
  };
  const run = () => {
    const qs = makeQuestions(pick(words, 20), []);
    const ord = makeQuestions([], shuffle(ls.flatMap(l => l.g.ex))).slice(0, 5);
    runQuiz(host, qs.concat(ord), { test: true,
      field: 'n', onQuit: intro,
      onDone: ({ firstTry }) => {
        const vals = [...firstTry.values()], score = Math.round(vals.filter(Boolean).length / Math.max(1, vals.length) * 100);
        if (!best || score > best.score) { S.done['t' + lv] = { t: Date.now(), score }; touch('profile'); }
        const weak = [...firstTry.entries()].filter(([k, v]) => !v && !k.startsWith('o:')).map(([k]) => k.split(':')[1]);
        host.innerHTML = `<div class="card" style="text-align:center;max-width:720px;margin:10px auto"><div class="confetti" lang="zh">${score >= 80 ? '恭喜！' : '加油！'}</div><p class="mute">${score >= 80 ? 'Chúc mừng!' : 'Cố lên!'}</p><h2>${score}% đúng ngay lần đầu</h2>
        <p>${score >= 80 ? `Bạn đã nắm chắc HSK ${lv}.` : score >= 60 ? 'Khá tốt! Hãy ôn thêm các từ sai rồi làm lại.' : 'Hãy ôn lại các bài của cấp này rồi thử lại nhé.'}</p>
        ${weak.length ? `<p>Từ cần ôn: <span lang="zh" style="font-size:22px">${weak.map(esc).join('、')}</span></p><button class="btn" id="ltAdd">Đưa các từ này vào ôn tập hôm nay</button>` : ''}
        <div class="row" style="justify-content:center;margin-top:12px"><button class="btn big" id="ltAgain">Làm lại</button><a class="btn pri big" href="#path">Về Lộ trình</a></div></div>`;
        $('#ltAgain').onclick = run;
        if ($('#ltAdd')) $('#ltAdd').onclick = () => { weak.forEach(h => { if (WB[h]) { S.srs[h] = { ...(S.srs[h] || { i: 0, e: 2.5, r: 0, l: 0 }), d: today(), t: Date.now() }; touchSrs(h); } }); toast('Đã thêm ' + weak.length + ' từ vào ôn tập hôm nay'); renderTop(); };
      }
    });
  };
  intro();
}

/* ---------- PRONUNCIATION (lesson 0) ---------- */
const TONES = [
  { t: 1, py: 'mā', zh: '妈', vi: 'mẹ', name: 'Thanh 1 (ngang, cao)', tip: 'Giữ giọng cao và đều, giống thanh ngang tiếng Việt nhưng cao hơn.', path: 'M5 12 L95 12' },
  { t: 2, py: 'má', zh: '麻', vi: 'tê; cây gai', name: 'Thanh 2 (đi lên)', tip: 'Từ giữa đi lên cao, gần giống dấu sắc. Như khi hỏi lại “Hả?”', path: 'M5 34 L95 10' },
  { t: 3, py: 'mǎ', zh: '马', vi: 'con ngựa', name: 'Thanh 3 (xuống rồi lên)', tip: 'Hạ thấp giọng rồi hơi lên, gần giống dấu hỏi. Trong câu thường chỉ đọc phần thấp.', path: 'M5 26 Q40 56 60 50 T95 18' },
  { t: 4, py: 'mà', zh: '骂', vi: 'mắng', name: 'Thanh 4 (rơi mạnh)', tip: 'Bắt đầu rất cao rồi rơi thẳng xuống thấp, ngắn và dứt khoát như khi quát “Đi!”. Đừng đọc thành dấu huyền: dấu huyền bắt đầu thấp và đi ngang, còn thanh 4 bắt đầu từ đỉnh.', path: 'M5 10 L95 52' },
  { t: 5, py: 'ma', zh: '吗', vi: 'không? (hỏi)', name: 'Thanh nhẹ', tip: 'Đọc ngắn và nhẹ, không dấu. Thường ở âm tiết cuối như 吗、呢、的.', path: 'M40 36 L60 36' }
];
const INITIALS = [
  ['b', '爸', 'Như “p” không bật hơi (gần “b” tiếng Việt)'], ['p', '怕', '“p” bật hơi mạnh'], ['m', '妈', 'Như “m”'], ['f', '发', 'Như “ph”'],
  ['d', '大', 'Như “t” không bật hơi'], ['t', '他', 'Như “th” bật hơi'], ['n', '你', 'Như “n”'], ['l', '来', 'Như “l”'],
  ['g', '哥', 'Như “c/k” không bật hơi'], ['k', '可', 'Như “kh” nhưng bật hơi'], ['h', '好', 'Như “h”, hơi khàn gần “kh”'],
  ['j', '鸡', 'Gần “ch” (mặt lưỡi), môi dẹt'], ['q', '七', 'Gần “ch” nhưng bật hơi mạnh'], ['x', '西', 'Gần “x”, mặt lưỡi sát vòm'],
  ['zh', '知', 'Như “tr” uốn lưỡi, không bật hơi'], ['ch', '吃', 'Như “tr” uốn lưỡi, bật hơi'], ['sh', '是', 'Như “s” uốn lưỡi'], ['r', '日', 'Uốn lưỡi nhẹ, gần “r/gi”'],
  ['z', '字', 'Như “ch” đầu lưỡi, giống “ts”'], ['c', '次', 'Như “ts” bật hơi mạnh'], ['s', '四', 'Như “x” tiếng Việt'],
  ['y', '一', 'Như “i/d” nhẹ'], ['w', '我', 'Như “u/oa” nhẹ']
];
const FINALS = [
  ['a', '八', 'Như “a”'], ['o', '我', 'Như “ua/ô” tròn môi'], ['e', '喝', 'Giữa “ưa” và “ơ”'], ['i', '一', 'Như “i”; sau zh/ch/sh/r/z/c/s đọc gần “ư”'],
  ['u', '五', 'Như “u”'], ['ü', '女', 'Như “uy” tròn môi (viết u sau j/q/x/y)'], ['ai', '爱', 'Như “ai”'], ['ei', '北', 'Như “ây”'],
  ['ao', '好', 'Như “ao”'], ['ou', '狗', 'Như “âu”'], ['an', '饭', 'Như “an”'], ['en', '人', 'Như “ân”'],
  ['ang', '忙', 'Như “ang”'], ['eng', '冷', 'Như “âng”'], ['ong', '中', 'Như “ung”'], ['er', '二', '“ơ” rồi uốn lưỡi'],
  ['ia', '家', 'Như “ia” đọc nhanh “i-a”'], ['ie', '谢', 'Như “iê”'], ['iao', '小', 'Như “i-ao”'], ['iu', '六', 'Như “iêu” (đầy đủ: iou)'],
  ['ian', '钱', 'Như “iên”'], ['in', '您', 'Như “in”'], ['iang', '想', 'Như “i-ang”'], ['ing', '名', 'Như “inh”'],
  ['iong', '熊', 'Như “i-ung”'], ['ua', '花', 'Như “oa”'], ['uo', '多', 'Như “ua/uô”'], ['uai', '快', 'Như “oai”'],
  ['ui', '对', 'Như “uây” (đầy đủ: uei)'], ['uan', '玩', 'Như “oan”'], ['un', '春', 'Như “uân” (đầy đủ: uen)'], ['uang', '黄', 'Như “oang”'],
  ['üe', '学', 'Như “uy-ê”'], ['üan', '远', 'Như “uy-en”'], ['ün', '云', 'Như “uyn”']
];
function renderSounds() {
  const tw = W.filter(w => [...w.h].length === 1 && w.sy.length === 1 && toneOf(w.sy[0]) < 5);
  view().innerHTML = `<a class="back" href="#path">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Lộ trình</a>
  <h1>Bài 0: Phát âm và pinyin</h1>
  <p>Pinyin là cách ghi âm tiếng Trung bằng chữ cái Latin. Mỗi âm tiết gồm <b>thanh mẫu</b> (phụ âm đầu) + <b>vận mẫu</b> (phần vần) + <b>thanh điệu</b>. Bấm vào bất kỳ ô nào để nghe. Người Việt có lợi thế lớn vì tiếng Việt cũng có thanh điệu!</p>
  <h2 style="margin-top:22px">1. Bốn thanh điệu và thanh nhẹ</h2>
  <div class="tones">${TONES.map(t => `<button class="tone" data-say="${t.zh}"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="${t.path}" fill="none" stroke="var(--t${t.t})" stroke-width="5" stroke-linecap="round"/></svg><b class="t${t.t}">${t.py}</b> <span lang="zh" style="font-size:24px">${t.zh}</span> <span class="mute">${esc(t.vi)}</span><div style="font-weight:600;margin-top:6px">${esc(t.name)}</div><div class="small mute">${esc(t.tip)}</div></button>`).join('')}</div>
  <div class="card" style="margin-top:12px"><h3 style="margin-top:0">${ICON.mic.replace('<svg', '<svg width="20" height="20"')} Tự nói và chấm thanh điệu</h3><p class="small mute">Nghe mẫu, rồi bấm một ô để nói. Máy vẽ đường cao độ giọng bạn cạnh dáng thanh chuẩn và cho điểm.</p>
  <div class="row">${TONES.filter(t => t.t < 5).map(t => `<button class="btn" data-tone="${t.zh}" data-sy="${t.py}" data-vi="${esc(t.vi)}"><b class="t${t.t}">${t.py}</b> <span lang="zh">${t.zh}</span></button>`).join('')}<button class="btn" data-tone="你好" data-sy="nǐ hǎo" data-vi="xin chào (3+3 đọc thành 2+3)"><span lang="zh">你好</span></button></div></div>
  <p class="small mute">Trong ứng dụng này, pinyin được tô màu theo thanh: <span class="t1">thanh 1 đỏ</span>, <span class="t2">thanh 2 cam</span>, <span class="t3">thanh 3 xanh lá</span>, <span class="t4">thanh 4 xanh dương</span>, <span class="t5">thanh nhẹ xám</span>.</p>
  <p class="card" style="margin-top:16px"><b>Hôm nay chỉ cần:</b> nghe 4 thanh ở trên vài lần, rồi làm phần <b>5. Luyện nghe thanh điệu</b> ở cuối trang. Bảng âm ở mục 2–3 là để tra cứu, mở ra khi cần.</p>
  <details class="sdet"><summary><h2 style="display:inline">2. Thanh mẫu (phụ âm đầu)</h2> <span class="small mute">bảng tra cứu</span></summary>
  <div class="ptable">${INITIALS.map(([p, z, d]) => `<button class="pcell" data-say="${z}"><b>${p}</b><span class="zh" lang="zh">${z}</span><span>${esc(d)}</span></button>`).join('')}</div>
  </details>
  <details class="sdet"><summary><h2 style="display:inline">3. Vận mẫu (vần)</h2> <span class="small mute">bảng tra cứu</span></summary>
  <div class="ptable">${FINALS.map(([p, z, d]) => `<button class="pcell" data-say="${z}"><b>${p}</b><span class="zh" lang="zh">${z}</span><span>${esc(d)}</span></button>`).join('')}</div></details>
  <h2 style="margin-top:22px">4. Biến điệu cần nhớ</h2>
  <div class="grid2">
    <div class="card"><h3>Hai thanh 3 đi liền nhau</h3><p>Thanh 3 đầu tiên đọc thành thanh 2. Pinyin vẫn viết thanh 3.</p><div class="row">${sayBtn('你好')}<span lang="zh" style="font-size:26px">你好</span> <span>nǐ hǎo → đọc <b class="t2">ní</b> hǎo</span></div></div>
    <div class="card"><h3>不 bù</h3><p>Trước thanh 4, 不 đọc thành <b class="t2">bú</b>.</p><div class="row">${sayBtn('不是')}<span lang="zh" style="font-size:26px">不是</span> <span><b class="t2">bú</b> shì</span></div></div>
    <div class="card"><h3>一 yī</h3><p>Trước thanh 4 đọc <b class="t2">yí</b>; trước thanh 1, 2, 3 đọc <b class="t4">yì</b>; khi đếm số đọc yī.</p><div class="row">${sayBtn('一个')}<span lang="zh" style="font-size:26px">一个</span> <span><b class="t2">yí</b> ge</span></div></div>
  </div>
  <h2 style="margin-top:22px">5. Luyện nghe thanh điệu</h2>
  <div id="toneQuiz"></div>`;
  const host = $('#toneQuiz');
  const intro = () => {
    host.innerHTML = `<div class="card" style="text-align:center"><p>Nghe 10 từ một âm tiết và đoán thanh điệu. Đây là kỹ năng quan trọng nhất của người mới bắt đầu.</p><button class="btn pri big" id="tqStart">Bắt đầu luyện thanh điệu</button>${(S.steps[0] || {}).sounds ? '<p class="pill ok" style="margin-top:10px">Bạn đã hoàn thành Bài 0</p>' : ''}</div>`;
    $('#tqStart').onclick = run;
  };
  const run = () => {
    const qs = pick(tw, 10); let i = 0, ok = 0;
    const draw = () => {
      if (i >= qs.length) {
        markStep(0, 'sounds');
        host.innerHTML = `<div class="card" style="text-align:center"><h2>${ok}/10 đúng</h2><p>${ok >= 7 ? 'Tai bạn rất tốt! Sẵn sàng cho Bài 1.' : 'Thanh điệu cần thời gian. Hãy luyện thêm vài lần, mỗi ngày một chút.'}</p><div class="row" style="justify-content:center"><button class="btn big" id="tqAgain">Luyện lại</button><a class="btn pri big" href="#lesson-1">Sang Bài 1</a></div></div>`;
        $('#tqAgain').onclick = run; return;
      }
      const w = qs[i], t = toneOf(w.sy[0]);
      host.innerHTML = `<div class="card quiz"><div class="qhead"><div class="bar"><i style="width:${i * 10}%"></i></div><span class="mute small">${i + 1}/10</span></div>
      <div class="prompt"><div class="row" style="justify-content:center">${sayBtn(w.h, 'lg')}${slowBtn(w.h)}</div><div class="mute" style="margin-top:8px">Âm này mang thanh mấy?</div></div>
      <div class="opts">${[1, 2, 3, 4].map(k => `<button class="opt" data-t="${k}"><span class="t${k}">${withTone(w.sy[0], k)}</span> · thanh ${k}</button>`).join('')}</div><div id="tfb"></div></div>`;
      setTimeout(() => say(w.h), 250);
      $$('.opt', host).forEach(b => b.onclick = () => {
        const r = +b.dataset.t === t; if (r) ok++; bump('n');
        $$('.opt', host).forEach(x => { x.disabled = true; if (+x.dataset.t === t) x.classList.add('right'); });
        if (!r) b.classList.add('wrong');
        $('#tfb').innerHTML = `<div class="feedback ${r ? 'ok' : 'no'}"><div><span lang="zh" style="font-size:26px">${esc(w.h)}</span> ${pyHTML(w.sy)} — ${esc(w.vi)}</div><button class="btn pri" id="tNext">Tiếp</button></div>`;
        $('#tNext').onclick = () => { i++; draw(); };
      });
    };
    draw();
  };
  intro();
}

/* ---------- WORDS (dictionary) ---------- */
const wordsUI = { q: '', lv: 0, st: -1 };
function normVi(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
const SK = new Map();
function searchKey(w) {
  let k = SK.get(w);
  if (!k) { k = { p: normVi(w.p).replace(/[ ']/g, ''), v: normVi(w.vi) + '\n' + normVi(w.hv) }; SK.set(w, k); }
  return k;
}
function renderWords() {
  view().innerHTML = `<h1>Sổ từ</h1>
  <div class="search"><input id="q" type="search" placeholder="Tìm chữ Hán, pinyin, Hán Việt hoặc nghĩa…" value="${esc(wordsUI.q)}" aria-label="Tìm từ">
  <div class="seg" role="group" aria-label="Cấp độ">${[[0, 'Tất cả'], [1, 'HSK1'], [2, 'HSK2'], [3, 'HSK3']].map(([v, n]) => `<button data-lv="${v}" class="${wordsUI.lv === v ? 'on' : ''}">${n}</button>`).join('')}</div>
  <div class="seg" role="group" aria-label="Trạng thái">${[[-1, 'Mọi từ'], [1, 'Đã học'], [0, 'Chưa học']].map(([v, n]) => `<button data-st="${v}" class="${wordsUI.st === v ? 'on' : ''}">${n}</button>`).join('')}</div></div>
  <p class="small mute" id="cnt"></p><ul class="wlist" id="wl"></ul>`;
  const list = () => {
    const q = normVi(wordsUI.q.trim());
    const qh = wordsUI.q.trim(), qp = q.replace(/[ ']/g, '');
    const res = W.filter(w => (!wordsUI.lv || w.lv === wordsUI.lv) && (wordsUI.st < 0 || (wordsUI.st ? status(w.h) > 0 : status(w.h) === 0)) &&
      (!q || w.h.includes(qh) || searchKey(w).p.includes(qp) || searchKey(w).v.includes(q)));
    $('#cnt').textContent = `${res.length} từ · chấm vàng: đang học, chấm xanh: đã thuộc lâu`;
    const row = w => `<li data-h="${esc(w.h)}">${w.ph ? `<img class="wthumb" src="photo/${w.ph.f}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : w.il ? `<img class="wthumb" src="${illSrc(w.il)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="wthumb"></span>'}<span class="hz" lang="zh">${hzHTML(w)}</span><div class="info"><b>${pyHTML(w.sy)}</b> <span class="mute small">· ${esc(w.hv)}</span><div>${esc(w.vi)}</div></div><span class="sdot s${status(w.h)}" title="${['Chưa học', 'Đang học', 'Đã thuộc'][status(w.h)]}"></span></li>`;
    const wl = $('#wl'), tok = list.tok = (list.tok || 0) + 1, FIRST = 60;
    wl.innerHTML = res.slice(0, FIRST).map(row).join('') || '<li style="display:block">Không tìm thấy từ nào.</li>';
    // Render the rest in batches so the first rows appear at once and typing stays smooth.
    let k = FIRST;
    const more = () => { if (tok !== list.tok || !wl.isConnected || k >= res.length) return; wl.insertAdjacentHTML('beforeend', res.slice(k, k + 120).map(row).join('')); k += 120; requestAnimationFrame(more); };
    requestAnimationFrame(more);
  };
  list();
  let qT; $('#q').oninput = e => { wordsUI.q = e.target.value; clearTimeout(qT); qT = setTimeout(list, 180); };
  $$('[data-lv]').forEach(b => b.onclick = () => { wordsUI.lv = +b.dataset.lv; renderWords(); });
  $$('[data-st]').forEach(b => b.onclick = () => { wordsUI.st = +b.dataset.st; renderWords(); });
  $('#wl').onclick = e => { const li = e.target.closest('li[data-h]'); if (li) openWord(li.dataset.h); };
}
function openWord(h) {
  const w = WB[h], c = S.srs[h];
  const exs = L.flatMap(l => l.g.ex).filter(ex => ex.t.includes(h)).slice(0, 4);
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(w.h)}"><button class="iconbtn close" aria-label="Đóng">${ICON.close}</button>
    <div class="wcard"><div><div class="hz" lang="zh" style="font-family:var(--zh);font-size:96px;text-align:center">${hzHTML(w)}</div><div style="text-align:center;font-size:26px;font-weight:600">${pyHTML(w.sy)}</div><div class="row" style="justify-content:center;margin-top:8px">${sayBtn(w.h)}${slowBtn(w.h)}${toneBtn(w.h)}</div></div>
    <div class="strokebox"><div id="swr" class="hzgrid"></div><button class="btn" id="sAnim">${ICON.pen} Xem cách viết</button></div></div>
    <dl class="meta" style="margin-top:14px"><dt>Nghĩa</dt><dd>${esc(w.vi)}</dd><dt>Hán Việt</dt><dd>${esc(w.hv)}</dd>${LB[w.ls] ? `<dt>Bài học</dt><dd><a href="#lesson-${w.ls}">Bài ${w.ls}: ${esc(LB[w.ls].title)}</a> (HSK ${w.lv})</dd>` : '<dt>Nguồn</dt><dd>Từ của riêng tôi</dd>'}<dt>Ôn tập</dt><dd>${c ? `Lần ôn tới: ${fmtDate(c.d)} · khoảng cách ${c.i} ngày` : 'Chưa học'}</dd></dl>
    ${exs.length ? `<h3 style="margin-top:14px">Câu ví dụ</h3>${exs.map(ex => `<div class="sent">${sayBtn(sentText(ex))}<div><div class="zhl" lang="zh">${sentHTML(ex)}</div><div>${esc(ex.vi)}</div></div></div>`).join('')}` : ''}
    ${libExamples(h).length ? `<h3 style="margin-top:14px">Gặp trong Thư viện</h3>${libExamples(h).map(({ it, src }) => `<div class="sent">${sayBtn(itemText(it))}<div><div class="zhl" lang="zh">${tokHTML(it)}</div><div>${esc(it.vi)} <span class="small mute">· ${esc(src)}</span></div></div></div>`).join('')}` : ''}
    <h3 style="margin-top:14px">Tập viết trên trang ô li</h3><div class="row">${uniq([...w.h].filter(x => /[\u3400-\u9fff]/.test(x))).map(x => `<a class="btn" href="#write-${charCode(x)}" lang="zh" style="font-size:22px">${esc(x)}</a>`).join('')}</div>
    <div id="sNote"></div>
    <div class="row" style="margin-top:14px">${c ? '<button class="btn" id="sReset">Học lại từ đầu</button>' : '<button class="btn pri" id="sAdd">Thêm vào ôn tập</button>'}${w.custom ? '<button class="btn" id="sDel">Xóa từ này khỏi sổ tay</button>' : ''}</div></div>`;
  document.body.appendChild(sh);
  const close = () => { sh.remove(); removeEventListener('keydown', esck); };
  const esck = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', esck);
  sh.onclick = e => { if (e.target === sh || e.target.closest('.close') || e.target.closest('a[href^="#lesson"],a[href^="#write-"]')) close(); };
  noteSection(h, $('#sNote', sh));
  if ($('#sDel', sh)) { let armed = false; $('#sDel', sh).onclick = e => { if (!armed) { armed = true; e.target.textContent = 'Bấm lần nữa để xóa'; return; } const n = noteFor(h); if (n) saveNote({ ...n, del: 1 }); S.srs[h] = { del: 1, d: '9999-12-31', t: Date.now() }; touchSrs(h); close(); toast('Đã xóa'); rerender(); }; }
  cleanup.push(close);
  const chars = [...w.h]; let k = 0; const size = Math.min(200, writerSize(200));
  const wr0 = makeWriter($('#swr', sh), chars[0], size, { showOutline: true });
  $('#sAnim', sh).onclick = () => { const wr = makeWriter($('#swr', sh), chars[k % chars.length], size, { showOutline: true }); k++; if (wr) wr.animateCharacter(); };
  if (wr0) setTimeout(() => { wr0.animateCharacter(); k = 1; }, 300);
  if ($('#sAdd', sh)) $('#sAdd', sh).onclick = () => { learn(h, false); toast('Đã thêm vào ôn tập hôm nay'); close(); rerender(); };
  if ($('#sReset', sh)) $('#sReset', sh).onclick = () => { S.srs[h] = { i: 0, e: 2.5, r: 0, l: 0, d: today(), t: Date.now(), f: (c && c.f) || today() }; touchSrs(h); toast('Từ này sẽ xuất hiện trong ôn tập hôm nay'); close(); rerender(); };
  say(w.h);
}

/* ---------- SETTINGS ---------- */
function renderSettings() {
  const st = S.settings;
  const vs = voices;
  view().innerHTML = `<a class="back" href="#today">${ICON.left.replace("<svg", "<svg width=\"20\" height=\"20\"")} Hôm nay</a><h1>Cài đặt</h1>
  <div class="card">
    <h2>Học tập</h2>
    <div class="field"><label for="sGoal">Mục tiêu mỗi ngày</label><select id="sGoal">${[15, 20, 30, 45, 60].map(v => `<option value="${v}" ${+st.goal === v ? 'selected' : ''}>${v} phút</option>`).join('')}</select></div>
    <div class="field"><label for="sPace">Nhịp độ học bài mới</label><select id="sPace">${[[1, 'Mỗi ngày 1 bài (~2 tháng)'], [2, '2 ngày 1 bài (~4 tháng)'], [3, '3 ngày 1 bài (~6 tháng)'], [4, '4 ngày 1 bài (~7 tháng)']].map(([v, n]) => `<option value="${v}" ${+st.pace === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label for="sStart">Ngày bắt đầu lộ trình</label><input type="date" id="sStart" value="${esc(S.start)}"></div>
    <div class="field"><label for="sMax">Tối đa thẻ mỗi lượt ôn</label><select id="sMax">${[20, 40, 60, 100, 200].map(v => `<option ${+st.maxReview === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
  </div>
  <div class="card" style="margin-top:14px">
    <h2>Hiển thị và âm thanh</h2>
    <div class="field"><label for="sPy">Hiện pinyin trên câu ví dụ</label><input type="checkbox" class="switch" id="sPy" ${st.py ? 'checked' : ''}></div>
    <div class="field"><label for="sTone">Tô màu chữ theo thanh điệu</label><input type="checkbox" class="switch" id="sTone" ${st.toneColor ? 'checked' : ''}></div>
    <div class="field"><label for="sRate">Tốc độ đọc: <span id="rateV">${Math.round(st.rate * 100)}%</span></label><input type="range" id="sRate" min="0.5" max="1.2" step="0.05" value="${esc(st.rate)}"></div>
    <div class="field"><label for="sSrc">Nguồn giọng đọc</label><select id="sSrc"><option value="auto" ${st.voiceSrc === 'auto' ? 'selected' : ''}>Tự động</option><option value="device" ${st.voiceSrc === 'device' ? 'selected' : ''}>Giọng của thiết bị</option><option value="claude" ${st.voiceSrc === 'claude' ? 'selected' : ''} ${ttsCap ? '' : 'disabled'}>Giọng Claude${ttsCap ? '' : ' (không có ở đây)'}</option></select></div>
    <p class="small mute" style="margin:0">Nếu bấm loa mà không nghe thấy gì, hãy đổi nguồn giọng đọc ở đây, kiểm tra nút gạt im lặng và âm lượng của iPad.</p>
    <div class="field"><label for="sVoice">Giọng đọc tiếng Trung</label><div class="row"><select id="sVoice"><option value="">Tự động</option>${vs.map(v => `<option value="${esc(v.name)}" ${st.voice === v.name ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select>${sayBtn('你好，欢迎你学习汉语！')}</div></div>
    ${!vs.length ? `<p class="small mute">${('speechSynthesis' in window) ? 'Chưa thấy giọng tiếng Trung trên thiết bị. Trên iPad: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Trung (Trung Quốc đại lục), tải giọng Tingting hoặc Lili.' : 'Trình duyệt này không hỗ trợ đọc văn bản.'}</p>` : ''}
  </div>
  <div class="card" style="margin-top:14px">
    <h2>Đồng bộ và sao lưu</h2>
    <p>Trạng thái: <b>${esc($('#sync').textContent)}</b>. ${sync.ready ? 'Tiến độ được lưu vào tài khoản claude.ai của bạn, mở trên iPad hay máy tính đều thấy giống nhau.' : 'Tiến độ đang được lưu trên thiết bị này. Hãy đăng nhập claude.ai và mở trang bằng đúng tài khoản để đồng bộ.'}</p>
    <div class="row"><button class="btn" id="bCopy">Sao chép bản sao lưu</button><button class="btn" id="bShow">Khôi phục từ bản sao lưu</button><button class="btn" id="bFile">Tải file sao lưu</button><label class="btn" for="bOpen">Khôi phục từ file</label><input type="file" id="bOpen" accept=".json,application/json,text/plain" hidden>${sync.ready ? '<button class="btn" id="bSync">Đồng bộ ngay</button>' : ''}</div>
    <div id="bBox" hidden style="margin-top:12px"><textarea class="backup" id="bText" placeholder="Dán bản sao lưu vào đây"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="bImport">Khôi phục (gộp với tiến độ hiện tại)</button></div></div>
  </div>
  <div class="card" style="margin-top:14px">
    <h2>Cài lên màn hình chính iPad</h2>
    <ol><li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút <b>Chia sẻ</b> (hình vuông có mũi tên lên).</li><li>Chọn <b>Thêm vào MH chính</b>, đặt tên “Học HSK3”, bấm Thêm.</li></ol>
    <p class="small mute">Lần sau chỉ cần chạm vào biểu tượng trên màn hình chính để học tiếp.</p>
  </div>
  <div class="card" style="margin-top:14px">
    <h2>Xóa tiến độ</h2><p class="mute small">Xóa toàn bộ từ đã học, lịch sử và cài đặt trên mọi thiết bị đồng bộ.</p>
    <button class="btn" id="bReset" style="color:var(--bad)">Xóa toàn bộ tiến độ…</button>
  </div>
  <p class="small mute" style="margin-top:16px">Danh sách từ theo chuẩn HSK 2.0 (cấp 1–3, ${TOTAL} từ, có thêm vài từ thiết yếu như 说, 哪儿, 越南). Dữ liệu nét chữ: Make Me a Hanzi (thư viện Hanzi Writer). Hình minh họa: vẽ riêng cho ứng dụng (SVG). Ảnh thật: Wikimedia Commons, tác giả và giấy phép ghi dưới từng ảnh, xem <a href="#credits">danh sách nguồn ảnh</a>.</p>`;
  const set = (k, v) => { st[k] = v; S.setT = Date.now(); touch('profile'); };
  $('#sGoal').onchange = e => set('goal', +e.target.value);
  $('#sPace').onchange = e => set('pace', +e.target.value);
  $('#sMax').onchange = e => set('maxReview', +e.target.value);
  $('#sStart').onchange = e => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { S.start = e.target.value; S.setT = Date.now(); touch('profile'); } };
  $('#sPy').onchange = e => set('py', e.target.checked);
  $('#sTone').onchange = e => set('toneColor', e.target.checked);
  $('#sRate').oninput = e => { $('#rateV').textContent = Math.round(e.target.value * 100) + '%'; };
  $('#sRate').onchange = e => set('rate', +e.target.value);
  $('#sVoice').onchange = e => { set('voice', e.target.value); say('你好'); };
  $('#sSrc').onchange = e => { set('voiceSrc', e.target.value); say('你好'); };
  $('#bCopy').onclick = () => {
    const txt = JSON.stringify(S);
    const done = () => toast('Đã sao chép. Dán vào Ghi chú để cất giữ.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => { $('#bBox').hidden = false; $('#bText').value = txt; $('#bText').select(); toast('Hãy tự sao chép đoạn văn bản bên dưới'); });
    else { $('#bBox').hidden = false; $('#bText').value = txt; }
  };
  const restore = txt => {
    try { const d = normalize(JSON.parse(txt)); applyMerge(d); touch(...DOCS); toast('Đã khôi phục tiến độ'); rerender(); return true; }
    catch { toast('Bản sao lưu không hợp lệ'); return false; }
  };
  $('#bFile').onclick = () => {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hoc-hsk3-sao-luu-' + today() + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Đã tạo file sao lưu. Trên iPad hãy chọn “Lưu vào Tệp”.');
  };
  $('#bOpen').onchange = e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 5e6) { toast('File quá lớn, không phải bản sao lưu'); return; }
    const rd = new FileReader(); rd.onload = () => restore(String(rd.result)); rd.onerror = () => toast('Không đọc được file'); rd.readAsText(f);
    e.target.value = '';
  };
  $('#bShow').onclick = () => { $('#bBox').hidden = false; $('#bText').value = ''; $('#bText').focus(); };
  $('#bImport').onclick = () => {
    restore($('#bText').value);
  };
  if ($('#bSync')) $('#bSync').onclick = async () => { try { await pull(false); await push(); toast('Đã đồng bộ'); rerender(); } catch { toast('Chưa đồng bộ được, thử lại sau'); } };
  let armed = false;
  $('#bReset').onclick = e => {
    if (!armed) { armed = true; e.target.textContent = 'Bấm lần nữa để xác nhận xóa'; e.target.style.background = 'var(--bad-soft)'; setTimeout(() => { armed = false; if (document.body.contains(e.target)) { e.target.textContent = 'Xóa toàn bộ tiến độ…'; e.target.style.background = ''; } }, 5000); return; }
    S = fresh(); S.setT = Date.now(); S.resetT = Date.now(); Object.keys(lessonUI).forEach(k => delete lessonUI[k]);
    touch(...DOCS); toast('Đã xóa tiến độ'); location.hash = '#today'; rerender();
  };
}

function renderCredits() {
  const list = W.filter(w => w.ph).sort((a, b) => (a.lv - b.lv) || (a.ls - b.ls));
  view().innerHTML = `<a class="back" href="#settings">${ICON.left.replace("<svg", "<svg width=\"20\" height=\"20\"")} Cài đặt</a><h1>Nguồn ảnh</h1>
  <p class="mute">${list.length} ảnh thật lấy từ Wikimedia Commons, đã được cắt và thu nhỏ để dùng trong ứng dụng. Bấm tên tác giả để xem ảnh gốc, bấm giấy phép để đọc điều khoản. Các hình vẽ minh họa khác được vẽ riêng cho ứng dụng.</p>
  <div class="card"><ul class="credits">${list.map(w => `<li><img src="photo/${w.ph.f}.webp" alt="" loading="lazy"><span><b lang="zh">${esc(w.h)}</b> <span class="mute">${esc(w.vi)}</span><br><a href="${esc(w.ph.u)}" target="_blank" rel="noopener">${esc(w.ph.a)}</a> · ${w.ph.lu ? `<a href="${esc(w.ph.lu)}" target="_blank" rel="noopener">${esc(w.ph.l)}</a>` : esc(w.ph.l)}</span></li>`).join('')}</ul></div>`;
}

/* ---------- offline (outside Claude only) ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude\.ai|claudeusercontent|anthropic/.test(location.hostname) && window.top === window) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
}

/* ---------- boot ---------- */
function start() {
  setSync('local');
  route(false);
  initCaps();
  initSync().then(() => { softRerender(); });
  try { const h = window.claude && window.claude.hot; if (h) h.snapshot(() => ({ hash: location.hash })); } catch { }
}
/* ---------- TONE COACH: record, track pitch, score each syllable's tone ---------- */
// Pitch by YIN on 2:1-downsampled frames; contour in semitones relative to the speaker's own median,
// so it works for any voice. Each syllable is compared with the shape of its expected tone.
const TONE_SHAPE = {
  1: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  2: [-2.4, -2.2, -1.8, -1.2, -0.5, 0.3, 1.1, 1.8, 2.4, 2.8],
  3: [0, -1.4, -2.6, -3.5, -4, -3.8, -3, -1.9, -0.8, 0.3],
  '3h': [0, -0.8, -1.6, -2.3, -2.9, -3.3, -3.6, -3.8, -3.9, -4],
  4: [3.6, 3.3, 2.7, 1.9, 1, 0, -1, -2, -3, -3.8]
};
const TONE_TIP = {
  1: 'Thanh 1 cần cao và đều như kéo dài một nốt nhạc, không lên không xuống.',
  2: 'Thanh 2 cần đi lên rõ từ giữa lên cao, như khi hỏi lại “Hả?”.',
  3: 'Thanh 3 cần hạ thấp giọng xuống sâu (rồi hơi lên nếu đứng một mình).',
  4: 'Thanh 4 cần bắt đầu cao rồi rơi mạnh, nhanh xuống thấp.'
};
function yin(buf, sr) {
  // buf already downsampled; returns f0 in Hz or 0 (cumulative-mean-normalised difference, threshold 0.15)
  const half = buf.length >> 1, minT = Math.floor(sr / 500), maxT = Math.min(half - 1, Math.floor(sr / 70));
  const d = new Float32Array(maxT + 2); let run = 0;
  for (let t = 1; t <= maxT + 1 && t < half; t++) { let s = 0; for (let i = 0; i < half; i++) { const x = buf[i] - buf[i + t]; s += x * x; } run += s; d[t] = run ? s * t / run : 1; }
  let t = -1;
  for (let k = minT; k <= maxT; k++) if (d[k] < 0.15) { t = k; while (t + 1 <= maxT && d[t + 1] < d[t]) t++; break; }
  if (t < 0) return 0;
  const a = d[t - 1], b = d[t], c = d[t + 1], den = a + c - 2 * b;
  return sr / (den > 0 ? t + (a - c) / (2 * den) : t);
}
function median(a) { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }
function resample(a, n) { if (!a.length) return []; const out = []; for (let k = 0; k < n; k++) { const x = k * (a.length - 1) / (n - 1), i = Math.floor(x), f = x - i; out.push(a[i] * (1 - f) + (a[Math.min(a.length - 1, i + 1)]) * f); } return out; }
// frames: [{t, f, e}] (seconds, Hz or 0, rms). Returns syllable contours in semitones.
function analyseTones(frames, nSyl) {
  const voiced = frames.filter(x => x.f > 0);
  if (voiced.length < 6) return null;
  // median-smooth the pitch and drop octave jumps
  const fs = frames.map((x, i) => { if (!x.f) return 0; const w = frames.slice(Math.max(0, i - 2), i + 3).map(y => y.f).filter(Boolean); return median(w); });
  const ref = median(fs.filter(Boolean));
  const st = fs.map(f => f ? 12 * Math.log2(f / ref) : null).map(v => v !== null && Math.abs(v) > 9 ? null : v);
  // voiced runs (allow gaps of 2 frames)
  const runs = []; let cur = null, gap = 0;
  st.forEach((v, i) => { if (v !== null) { if (!cur) cur = { a: i, b: i }; cur.b = i; gap = 0; } else if (cur && ++gap > 2) { runs.push(cur); cur = null; gap = 0; } });
  if (cur) runs.push(cur);
  const long = runs.filter(r => r.b - r.a >= 3);
  if (!long.length) return null;
  let segs;
  if (long.length === nSyl) segs = long;
  else {
    // one span from the first to the last voiced frame, cut at the lowest-energy points
    const A = long[0].a, Bn = long[long.length - 1].b, span = Bn - A + 1;
    if (span < nSyl * 4) return null;
    const cuts = [];
    for (let k = 1; k < nSyl; k++) {
      const c = A + Math.round(span * k / nSyl), lo = Math.max(A + 2, c - Math.round(span / nSyl / 3)), hi = Math.min(Bn - 2, c + Math.round(span / nSyl / 3));
      let m = c; for (let i = lo; i <= hi; i++) if ((st[i] === null ? -1 : frames[i].e) < (st[m] === null ? -1 : frames[m].e)) m = i;
      cuts.push(m);
    }
    segs = []; let s0 = A; cuts.concat([Bn + 1]).forEach(c => { segs.push({ a: s0, b: c - 1 }); s0 = c + 1; });
  }
  return { ref, st, segs: segs.map(r => { const v = st.slice(r.a, r.b + 1).filter(x => x !== null); const trim = v.length > 8 ? v.slice(1, -1) : v; return { a: r.a, b: r.b, c: resample(trim, 10), mean: trim.reduce((p, q) => p + q, 0) / (trim.length || 1) }; }) };
}
function expectedTones(sy) {
  const t = sy.map(toneOf);
  for (let i = 0; i < t.length - 1; i++) if (t[i] === 3 && t[i + 1] === 3) t[i] = 2; // 3-3 sandhi
  return t.map((x, i) => x === 3 && i < t.length - 1 ? '3h' : x);
}
function fitErr(c, tpl) {
  const m = c.reduce((p, q) => p + q, 0) / c.length, tm = tpl.reduce((p, q) => p + q, 0) / tpl.length;
  const x = c.map(v => v - m), y = tpl.map(v => v - tm), yy = y.reduce((p, q) => p + q * q, 0);
  // let the speaker's pitch range be 0.6–1.6× the model's
  const k = yy ? Math.max(0.6, Math.min(1.6, x.reduce((p, q, i) => p + q * y[i], 0) / yy)) : 1;
  return Math.sqrt(x.reduce((p, q, i) => p + (q - k * y[i]) ** 2, 0) / x.length);
}
function scoreSyl(c, tone) {
  if (tone === 5) return { s: null };
  const err = fitErr(c, TONE_SHAPE[tone]);
  const range = Math.max(...c) - Math.min(...c), delta = c[c.length - 1] - c[0];
  let s = Math.round(Math.max(0, Math.min(100, 100 - err * 22)));
  // shape checks that matter most to the ear
  if (tone === 1 && range > 3) s = Math.min(s, 55);
  if (tone === 2 && delta < 1.2) s = Math.min(s, 45);
  if (tone === 4 && delta > -1.5) s = Math.min(s, 45);
  if ((tone === 3 || tone === '3h') && Math.min(...c) > c[0] - 1) s = Math.min(s, 45);
  if (tone !== 1 && range < 1) s = Math.min(s, 40);
  // which tone did it sound like? flat if it barely moves, otherwise the closest model shape
  const said = range < 1.8 ? 1 : [2, 3, 4].map(k => [k, Math.min(fitErr(c, TONE_SHAPE[k]), k === 3 ? fitErr(c, TONE_SHAPE['3h']) : 99)]).sort((a, b) => a[1] - b[1])[0][0];
  return { s, said };
}
let toneRec = null;
async function recordTone(maxMs, onFrame) {
  const md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) throw new Error('nomic');
  const stream = await md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
  if (ac.state === 'suspended') await ac.resume();
  const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(); an.fftSize = 2048; src.connect(an);
  const buf = new Float32Array(an.fftSize), half = new Float32Array(an.fftSize / 2), sr = ac.sampleRate / 2; // 2048 samples → 1024 at half rate
  const frames = []; const t0 = performance.now(); let voicedAt = 0, silentSince = 0, noise = 0.004;
  return await new Promise(res => {
    const stop = () => { clearInterval(iv); stream.getTracks().forEach(t => t.stop()); try { ac.close(); } catch { } toneRec = null; res(frames); };
    toneRec = { stop };
    const iv = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let e = 0; for (let i = 0; i < half.length; i++) { const v = (buf[2 * i] + buf[2 * i + 1]) / 2; half[i] = v; e += v * v; }
      e = Math.sqrt(e / half.length);
      const t = (performance.now() - t0) / 1000;
      if (t < 0.25) noise = Math.max(noise, e * 1.8);
      const f = e > Math.max(0.008, noise) ? yin(half, sr) : 0;
      frames.push({ t, f: f > 70 && f < 500 ? f : 0, e });
      onFrame && onFrame(frames);
      if (f) { voicedAt = voicedAt || t; silentSince = 0; } else if (voicedAt && !silentSince) silentSince = t;
      if ((voicedAt && silentSince && t - silentSince > 0.6) || t * 1000 > maxMs) stop();
    }, 20);
  });
}
function toneChart(res, exp) {
  // SVG: user's contour (solid) over each syllable's model shape (dashed)
  const W = 320, H = 130, n = exp.length, pad = 8, cw = (W - pad * 2) / n;
  const y = v => H / 2 - v * 9;
  let g = `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="var(--line)" stroke-dasharray="3 4"/>`;
  exp.forEach((tone, i) => {
    const x0 = pad + i * cw;
    if (i) g += `<line x1="${x0}" y1="6" x2="${x0}" y2="${H - 6}" stroke="var(--line)"/>`;
    if (tone !== 5) { const tpl = TONE_SHAPE[tone], base = tone === 1 && n > 1 ? 2 : 0; g += `<polyline fill="none" stroke="var(--mute)" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round" points="${tpl.map((v, k) => `${(x0 + 10 + k * (cw - 20) / 9).toFixed(1)},${y(v + base).toFixed(1)}`).join(' ')}"/>`; }
    const sg = res && res.segs[i];
    if (sg) g += `<polyline fill="none" stroke="var(--t${String(tone)[0]})" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points="${sg.c.map((v, k) => `${(x0 + 10 + k * (cw - 20) / 9).toFixed(1)},${y(Math.max(-6.5, Math.min(6.5, v))).toFixed(1)}`).join(' ')}"/>`;
  });
  return `<svg class="tchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Đường cao độ giọng bạn so với mẫu">${g}</svg>`;
}
function openToneCoach(text, sy, vi) {
  const exp = expectedTones(sy);
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Chấm thanh điệu"><button class="iconbtn close" aria-label="Đóng">${ICON.close}</button>
    <h2 style="margin-top:0">Chấm thanh điệu</h2>
    <div style="text-align:center"><div lang="zh" style="font-size:64px;font-family:var(--zh);line-height:1.2">${esc(text)}</div><div style="font-size:24px;font-weight:600">${pyHTML(sy)}</div>${vi ? `<div class="mute">${esc(vi)}</div>` : ''}
    <div class="row" style="justify-content:center;margin-top:8px">${sayBtn(text)}${slowBtn(text)}</div></div>
    <div id="tcOut" style="margin-top:12px">${toneChart(null, exp)}<p class="small mute" style="text-align:center">Đường đứt: dáng thanh chuẩn. Nghe mẫu trước, rồi bấm nút micro và nói to, rõ.</p></div>
    <div class="row" style="justify-content:center;margin-top:8px"><button class="btn pri big" id="tcRec">${ICON.mic} Nói để chấm</button></div>
    <p class="small mute" style="margin-top:12px">Máy đo cao độ giọng bạn và so với dáng của từng thanh. Nên ngồi nơi yên tĩnh. Kết quả mang tính tham khảo, hãy so thêm bằng tai với giọng mẫu.</p></div>`;
  document.body.appendChild(sh);
  const close = () => { if (toneRec) toneRec.stop(); sh.remove(); };
  sh.onclick = e => { if (e.target === sh || e.target.closest('.close')) close(); };
  const btn = $('#tcRec', sh), out = $('#tcOut', sh);
  btn.onclick = async () => {
    if (toneRec) { toneRec.stop(); return; }
    try { speechSynthesis.cancel(); } catch { }
    btn.innerHTML = `${ICON.mic} Đang nghe… (bấm để dừng)`; btn.classList.add('rec');
    let frames;
    try { frames = await recordTone(1800 + sy.length * 700, fr => { const v = fr.filter(x => x.f).length; btn.innerHTML = `${ICON.mic} ${v ? 'Đang nghe giọng bạn…' : 'Đang nghe… hãy nói'}`; }); }
    catch (e) {
      btn.innerHTML = `${ICON.mic} Nói để chấm`; btn.classList.remove('rec');
      out.innerHTML = `<p class="pill bad" style="display:block;text-align:center;padding:10px">${/nomic/.test(e && e.message) ? 'Trình duyệt này không có micro.' : 'Chưa dùng được micro. Hãy cho phép trang dùng micro (Safari: Cài đặt → Safari → Micro), hoặc mở bản công khai của app.'}</p>`;
      return;
    }
    btn.innerHTML = `${ICON.mic} Nói lại`; btn.classList.remove('rec');
    const res = analyseTones(frames, sy.length);
    if (!res) { out.innerHTML = toneChart(null, exp) + '<p style="text-align:center">Chưa nghe rõ giọng bạn. Hãy nói to hơn, gần micro hơn và nói đủ ' + sy.length + ' âm tiết.</p>'; return; }
    const sc = res.segs.map((sg, i) => scoreSyl(sg.c, exp[i]));
    // across syllables: tone 1 should sit high, tone 3 low
    if (sy.length > 1) sc.forEach((r, i) => { if (r.s === null) return; const m = res.segs[i].mean; if (exp[i] === 1 && m < -1.5) r.s = Math.min(r.s, 60); if ((exp[i] === 3 || exp[i] === '3h') && m > 1.5) r.s = Math.min(r.s, 60); });
    const vals = sc.filter(r => r.s !== null).map(r => r.s), total = vals.length ? Math.round(vals.reduce((p, q) => p + q, 0) / vals.length) : 100;
    const tips = sc.map((r, i) => r.s !== null && r.s < 70 ? `<li><b lang="zh">${esc([...text][i] || '')}</b> ${pyHTML([sy[i]])}: ${r.said && String(r.said) !== String(exp[i])[0] ? `nghe giống thanh ${r.said}. ` : ''}${TONE_TIP[String(exp[i])[0]]}</li>` : '').join('');
    const verdict = total >= 85 ? 'Rất chuẩn!' : total >= 70 ? 'Khá tốt!' : total >= 50 ? 'Gần đúng, thử lại nhé.' : 'Chưa đúng thanh, nghe mẫu rồi thử lại.';
    out.innerHTML = `${toneChart(res, exp)}
      <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap">${sc.map((r, i) => `<span class="pill ${r.s === null ? '' : r.s >= 70 ? 'ok' : r.s >= 50 ? 'gold' : 'bad'}" lang="zh">${esc([...text][i] || '')} ${r.s === null ? 'nhẹ' : r.s}</span>`).join('')}</div>
      <p style="text-align:center;font-size:22px;margin:10px 0 4px"><b>${total}</b>/100 · ${verdict}</p>${tips ? `<ul class="small">${tips}</ul>` : ''}`;
    const d = dayRec(); d.tn = (d.tn || 0) + 1; touch('profile');
    if (exp.length && total >= 70) bump('n');
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tone]'); if (!b) return;
  e.preventDefault();
  const w = WB[b.dataset.tone];
  if (b.dataset.sy) openToneCoach(b.dataset.tone, b.dataset.sy.split(' '), b.dataset.vi || '');
  else if (w) openToneCoach(w.h, w.sy, w.vi);
});
const toneBtn = (h, label = 'Nói và chấm thanh điệu') => `<button class="iconbtn micb" data-tone="${esc(h)}" aria-label="${label}" title="${label}">${ICON.mic}<small>Tự nói</small></button>`;

/* ---------- HSK mock exam (HSK 2.0 format) ---------- */
// Loaded after app.js and uses its helpers ($, esc, view, W, WB, L, pic, shuffle, say, toast, touch, S…).
const EXAM_SPEC = {
  1: { mins: 40, pass: 120, py: true, secs: [
    { name: 'Nghe', parts: [['picTF', 5, 'Nghe từ, xem ảnh: đúng (✓) hay sai (✗)?', 'audio'], ['sentPic', 5, 'Nghe câu, chọn ảnh đúng.', 'audio'], ['dlgPic', 5, 'Nghe đoạn hội thoại, chọn ảnh phù hợp.', 'audio'], ['dq', 5, 'Nghe câu và câu hỏi, chọn đáp án đúng.', 'audio', 'short']] },
    { name: 'Đọc', parts: [['picTF', 5, 'Đọc từ, xem ảnh: đúng (✓) hay sai (✗)?', 'text'], ['sentPic', 5, 'Đọc câu, chọn ảnh đúng.', 'text'], ['qa', 5, 'Chọn câu trả lời phù hợp với câu hỏi.'], ['fill', 5, 'Chọn từ điền vào chỗ trống.']] }] },
  2: { mins: 55, pass: 120, py: true, secs: [
    { name: 'Nghe', parts: [['picTF', 10, 'Nghe câu, xem ảnh: đúng (✓) hay sai (✗)?', 'audio', 'sent'], ['dlgPic', 10, 'Nghe hội thoại, chọn ảnh phù hợp.', 'audio'], ['dq', 10, 'Nghe hội thoại ngắn và câu hỏi, chọn đáp án.', 'audio', 'short'], ['dq', 5, 'Nghe hội thoại dài hơn và câu hỏi, chọn đáp án.', 'audio', 'long']] },
    { name: 'Đọc', parts: [['sentPic', 5, 'Đọc câu, chọn ảnh phù hợp.', 'text'], ['fill', 5, 'Chọn từ điền vào chỗ trống.'], ['tf', 5, 'Đọc đoạn văn, câu có dấu ★ đúng hay sai?', 'text'], ['qa', 10, 'Chọn câu phù hợp để nối với câu cho sẵn.']] }] },
  3: { mins: 90, pass: 180, py: false, secs: [
    { name: 'Nghe', parts: [['dlgPic', 10, 'Nghe hội thoại, chọn ảnh phù hợp.', 'audio'], ['tf', 10, 'Nghe đoạn văn, câu có dấu ★ đúng hay sai?', 'audio'], ['dq', 10, 'Nghe hội thoại ngắn và câu hỏi, chọn đáp án.', 'audio', 'short'], ['dq', 10, 'Nghe hội thoại dài hơn và câu hỏi, chọn đáp án.', 'audio', 'long']] },
    { name: 'Đọc', parts: [['qa', 10, 'Chọn câu phù hợp để nối với câu cho sẵn.'], ['fill', 10, 'Chọn từ điền vào chỗ trống.'], ['pq', 10, 'Đọc đoạn văn và trả lời câu hỏi.']] },
    { name: 'Viết', parts: [['order', 5, 'Sắp xếp các từ thành câu hoàn chỉnh.'], ['write', 5, 'Nhìn pinyin, viết chữ Hán vào chỗ trống.']] }] }
};
const hasPic = w => w && (w.ph || w.il);
// pinyin for any sentence: longest match on the word list, then per-character readings
function segPy(s) {
  const t = [], p = [];
  for (let i = 0; i < s.length;) {
    let k = Math.min(4, s.length - i);
    while (k > 1 && !WB[s.substr(i, k)]) k--;
    const tok = s.substr(i, k), w = WB[tok];
    t.push(tok);
    p.push(w ? w.sy.slice() : /[\u4e00-\u9fff]/.test(tok) ? [(charPy && charPy[tok] && String(charPy[tok]).split(/[ ,\/]/)[0]) || ''] : []);
    i += k;
  }
  return { t, p };
}
const zhHTML = (s, py) => py ? `<span class="zhl" lang="zh">${tokHTML(segPy(s))}</span>` : `<span lang="zh">${esc(s)}</span>`;
const stripSpk = l => l.replace(/^[男女]：/, '');
const SPK = { 男: 'nam', 女: 'nữ', 问: 'hỏi' };
const lineHTML = l => { const m = l.match(/^([男女问])：/); return m ? `<span class="pill" lang="zh">${m[1]} · ${SPK[m[1]]}</span> ${zhHTML(l.slice(2), true)}` : zhHTML(l, true); };
// speak dialogue lines one after another, men lower and women higher
function sayLines(lines, times = 1, done) {
  const native = 'speechSynthesis' in window && (S.settings.voiceSrc !== 'claude');
  const all = []; for (let k = 0; k < times; k++) all.push(...lines);
  if (!native) { say(all.map(stripSpk).join('。')); return; }
  try { speechSynthesis.cancel(); } catch { }
  const v = typeof zhVoice === 'function' ? zhVoice() : null;
  let i = 0;
  const next = () => {
    if (i >= all.length || !examState || examState.stopped) { done && done(); return; }
    const line = all[i++], u = new SpeechSynthesisUtterance(stripSpk(line));
    u.lang = v ? v.lang : 'zh-CN'; if (v) u.voice = v; u.rate = Math.min(1, S.settings.rate);
    u.pitch = /^男/.test(line) ? 0.7 : /^女/.test(line) ? 1.3 : 1;
    u.onend = () => setTimeout(next, i % lines.length === 0 ? 900 : 250); u.onerror = () => setTimeout(next, 250);
    speechSynthesis.speak(u);
  };
  setTimeout(next, 120);
}
function exampleSents(lv) {
  const out = [];
  L.filter(l => l.level <= lv && l.g && l.g.ex).forEach(l => l.g.ex.forEach(e => out.push({ s: e.t.join(''), t: e.t, vi: e.vi })));
  return out;
}
// Fixed papers: Đề 1..EXAM_SETS each get their own share of the item bank (no bank item appears in two papers) and a seed,
// so a paper is the same every time it is retaken. Set 0 is a fresh random mix of the whole bank.
const EXAM_SETS = 4;
const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function examBank(lv, set) {
  const B = window.HSK_EXAM[lv];
  if (!set) return B;
  const share = (arr, by = () => 0) => { const groups = {}; (arr || []).forEach(x => (groups[by(x)] = groups[by(x)] || []).push(x)); return Object.values(groups).flatMap(g => g.filter((x, i) => i % EXAM_SETS === set - 1)); };
  return { qa: share(B.qa, x => x[3] ? 'p' : 'n'), dq: share(B.dq, x => x[0].length >= 4 ? 'l' : 's'), tf: share(B.tf), pq: share(B.pq) };
}
function buildExam(lv, set = 0) {
  if (!set) return buildExamFrom(lv, 0);
  const rnd = Math.random;
  try { Math.random = seeded(lv * 1000 + set); return buildExamFrom(lv, set); } finally { Math.random = rnd; }
}
function buildExamFrom(lv, set) {
  const B = examBank(lv, set), all = window.HSK_EXAM[lv], spec = EXAM_SPEC[lv];
  // the generated parts walk one fixed order, each paper starting a quarter further on, so papers rarely share them either
  const rot = a => {
    if (!set) return shuffle(a);
    const rnd = Math.random; Math.random = seeded(lv * 77); const b = shuffle(a); Math.random = rnd;
    const k = Math.floor((set - 1) * b.length / EXAM_SETS); return b.slice(k).concat(b.slice(0, k));
  };
  const picW = rot(W.filter(w => w.lv && w.lv <= lv && hasPic(w)));
  const sents = rot(exampleSents(lv));
  const used = new Set(); const take = (arr, n, ok = () => true) => { const r = []; for (const x of arr) { if (r.length >= n) break; const k = JSON.stringify(x).slice(0, 80); if (!used.has(k) && ok(x)) { used.add(k); r.push(x); } } return r; };
  const otherPics = (h, n) => pick(picW.filter(w => w.h !== h), n);
  const qaAll = shuffle(B.qa.slice()), dqAll = shuffle(B.dq.slice());
  const mk = {
    picTF: (n, mode, kind) => {
      const ws = take(picW, n);
      return ws.map(w => {
        const ok = Math.random() < 0.5, shown = ok ? w : otherPics(w.h, 1)[0];
        const sent = kind === 'sent' ? sents.find(x => x.t.includes(shown.h)) : null;
        return { type: 'tf', mode, pic: w.h, text: sent ? sent.s : shown.h, vi: sent ? sent.vi : shown.vi, ans: ok };
      });
    },
    sentPic: (n, mode) => {
      const r = [];
      for (const x of sents) {
        if (r.length >= n) break;
        const tw = x.t.map(h => WB[h]).find(w => w && hasPic(w) && w.lv <= lv && !used.has('p' + w.h));
        if (!tw) continue; used.add('p' + tw.h);
        const opts = shuffle([tw].concat(otherPics(tw.h, 2).filter(w => !x.t.includes(w.h))));
        r.push({ type: 'choice', mode, text: x.s, vi: x.vi, opts: opts.map(w => ({ pic: w.h })), ans: opts.indexOf(tw) });
      }
      return r;
    },
    dlgPic: (n, mode) => take(qaAll, n, x => x[3] && hasPic(WB[x[3]])).map(x => {
      const opts = shuffle([WB[x[3]]].concat(pick(uniq(all.qa.filter(y => y[3] && y[3] !== x[3] && hasPic(WB[y[3]])).map(y => y[3])).map(h => WB[h]), 3)));
      return { type: 'choice', mode, lines: ['女：' + x[0], '男：' + x[1]], vi: x[2], opts: opts.map(w => ({ pic: w.h })), ans: opts.findIndex(w => w.h === x[3]) };
    }),
    dq: (n, mode, len) => take(dqAll, n, x => len === 'long' ? x[0].length >= 4 : len === 'short' ? x[0].length <= 3 : true).map(x => {
      const order = shuffle([0, 1, 2]);
      return { type: 'choice', mode, lines: x[0].concat(['问：' + x[1]]), q: x[1], vi: x[4], opts: order.map(k => ({ zh: x[2][k] })), ans: order.indexOf(x[3]) };
    }),
    qa: n => take(qaAll, n).map(x => {
      const wrong = pick(uniq(all.qa.filter(y => y !== x && y[1] !== x[1]).map(y => y[1])), 3), opts = shuffle([x[1]].concat(wrong));
      return { type: 'choice', mode: 'text', text: x[0], vi: x[2], opts: opts.map(z => ({ zh: z })), ans: opts.indexOf(x[1]) };
    }),
    tf: (n, mode) => take(shuffle(B.tf.slice()), n).map(x => ({ type: 'tf', mode, passage: x[0], text: '★ ' + x[1], vi: x[3], ans: x[2] })),
    pq: n => take(shuffle(B.pq.slice()), n).map(x => { const order = shuffle([0, 1, 2]); return { type: 'choice', mode: 'text', passage: x[0], text: x[1], vi: x[4], opts: order.map(k => ({ zh: x[2][k] })), ans: order.indexOf(x[3]) }; }),
    fill: n => {
      const r = [];
      for (const x of sents) {
        if (r.length >= n) break;
        const cands = x.t.filter(h => WB[h] && WB[h].lv === lv && h.length <= 3);
        const h = cands.length ? cands[Math.floor(Math.random() * cands.length)] : x.t.find(h => WB[h] && WB[h].lv && WB[h].lv <= lv && WB[h].lv >= lv - 1 && h.length > 0 && !/^[的了吗呢吧是不很也都]$/.test(h));
        if (!h || used.has('f' + h)) continue; used.add('f' + h);
        const same = W.filter(w => w.lv && w.lv <= lv && w.h !== h && !x.t.includes(w.h) && w.h.length === h.length);
        const opts = shuffle([h].concat(pick(same, 3).map(w => w.h)));
        const k = x.t.indexOf(h);
        r.push({ type: 'choice', mode: 'text', blank: { t: x.t, k }, text: x.s, vi: x.vi, opts: opts.map(z => ({ zh: z })), ans: opts.indexOf(h) });
      }
      return r;
    },
    order: n => {
      const r = [];
      for (const x of sents) {
        if (r.length >= n) break;
        const toks = x.t.filter(t => !/^[，。？！、]$/.test(t));
        if (toks.length < 4 || toks.length > 7) continue;
        r.push({ type: 'order', toks: shuffle(toks.slice()), ans: toks.join(''), end: x.t[x.t.length - 1], vi: x.vi, text: x.s });
      }
      return r;
    },
    write: n => {
      const r = [];
      for (const x of sents) {
        if (r.length >= n) break;
        const k = x.t.findIndex(h => h.length === 1 && WB[h] && WB[h].lv && WB[h].lv <= lv && !/^[的了吗呢吧是不一二三四五六七八九十]$/.test(h) && !used.has('w' + h));
        if (k < 0) continue; used.add('w' + x.t[k]);
        r.push({ type: 'write', ch: x.t[k], py: WB[x.t[k]].sy[0], blank: { t: x.t, k }, text: x.s, vi: x.vi });
      }
      return r;
    }
  };
  const secs = spec.secs.map(sec => ({ name: sec.name, parts: sec.parts.map(([kind, n, instr, mode, extra]) => ({ instr, items: mk[kind](n, mode, extra) })) }));
  const items = [];
  secs.forEach((sec, si) => sec.parts.forEach((p, pi) => p.items.forEach(it => { it.sec = si; it.part = pi; it.instr = p.instr; items.push(it); })));
  return { lv, set, spec, secs, items, ans: items.map(() => null) };
}

let examState = null;
const examUI = {};
Object.defineProperty(window, '__examState', { get: () => examState }); // read-only, for tests
// in-page confirm (window.confirm is blocked inside some sandboxes)
function askExam(msg, ok, cb) {
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = `<div role="dialog" aria-modal="true" style="max-width:460px"><p style="font-size:19px;margin-top:0">${esc(msg)}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">Quay lại</button><button class="btn pri" data-x="1">${esc(ok)}</button></div></div>`;
  document.body.appendChild(sh);
  const close = () => sh.remove();
  sh.onclick = e => { if (e.target === sh) close(); const b = e.target.closest('[data-x]'); if (!b) return; close(); if (b.dataset.x === '1') cb(); };
}
function renderExam(lv) {
  const spec = EXAM_SPEC[lv];
  if (!window.HSK_EXAM || !spec) { view().innerHTML = '<p>Không tải được đề thi.</p>'; return; }
  loadCharPy();
  cleanup.push(() => { if (examState) { examState.stopped = true; clearInterval(examState.timer); try { speechSynthesis.cancel(); } catch { } } });
  if (examState && examState.lv === lv && !examState.doneAt) { examState.stopped = false; drawExam(); startTimer(); return; }
  const best = S.done['exam' + lv];
  // suggest the first paper not done yet, else the random mix
  const pickSet = examUI[lv] !== undefined ? examUI[lv] : (Array.from({ length: EXAM_SETS }, (_, i) => i + 1).find(k => !S.done['exam' + lv + '-' + k]) || 0);
  const total = spec.secs.length * 100, nq = spec.secs.reduce((a, s) => a + s.parts.reduce((b, p) => b + p[1], 0), 0);
  view().innerHTML = `<a class="back" href="#path">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Lộ trình</a>
  <div class="card exam-intro" style="max-width:760px;margin:10px auto">
    <h1>Thi thử HSK ${lv}</h1>
    <p>Đề theo đúng cấu trúc bài thi HSK ${lv} (HSK 2.0): <b>${nq} câu</b>, ${spec.secs.map(s => `${s.name} ${s.parts.reduce((b, p) => b + p[1], 0)} câu`).join(', ')}. Mỗi phần 100 điểm, tổng ${total} điểm, <b>đỗ từ ${spec.pass} điểm</b>. Thời gian khoảng ${spec.mins} phút.</p>
    <ul class="small">${spec.secs.map(s => `<li><b>${s.name}:</b> ${s.parts.map(p => p[2].replace(/\.$/, '')).join(' · ')}</li>`).join('')}</ul>
    <p class="small mute">Có ${EXAM_SETS} đề cố định, không trùng câu hỏi với nhau. Làm lại đề nào thì gặp đúng đề đó, để so điểm qua từng lần. “Đề trộn” chọn ngẫu nhiên câu hỏi từ cả ${EXAM_SETS} đề. Mọi câu chỉ dùng từ đến HSK ${lv} trong lộ trình; ảnh trong đề là ảnh gợi nhớ của từ.${spec.py ? ' Đề HSK 1–2 thật có pinyin, bạn có thể tắt pinyin để luyện khó hơn.' : ''}</p>
    <h3 style="margin:14px 0 6px">Chọn đề</h3>
    <div class="exsets" role="radiogroup" aria-label="Chọn đề">${Array.from({ length: EXAM_SETS + 1 }, (_, i) => (i + 1) % (EXAM_SETS + 1)).map(k => { const r = S.done['exam' + lv + '-' + k]; return `<button type="button" role="radio" class="exset ${k === pickSet ? 'on' : ''}" aria-checked="${k === pickSet}" data-set="${k}"><b>${k ? 'Đề ' + k : 'Đề trộn'}</b><span class="small ${r ? (r.score >= spec.pass ? 'okc' : '') : 'mute'}">${r ? r.score + '/' + total + (r.score >= spec.pass ? ' · Đỗ' : '') : 'Chưa làm'}</span></button>`; }).join('')}</div>
    ${best ? `<p class="pill ok">Điểm cao nhất mọi đề: ${best.score}/${total}${best.score >= spec.pass ? ' · Đỗ' : ''}</p>` : ''}
    <div class="field"><label class="row" style="gap:8px"><input type="checkbox" class="switch" id="exReal" checked> Thi thật: bấm giờ, mỗi bài nghe phát 2 lần, không nghe lại</label></div>
    ${spec.py ? `<div class="field"><label class="row" style="gap:8px"><input type="checkbox" class="switch" id="exPy" checked> Hiện pinyin</label></div>` : ''}
    <button class="btn pri big" id="exStart">Bắt đầu ${pickSet ? 'Đề ' + pickSet : 'Đề trộn'}</button>
  </div>`;
  $$('[data-set]').forEach(b => b.onclick = () => { examUI[lv] = +b.dataset.set; renderExam(lv); });
  $('#exStart').onclick = () => {
    examState = buildExam(lv, pickSet);
    examState.real = $('#exReal').checked; examState.py = spec.py && (!$('#exPy') || $('#exPy').checked);
    examState.pos = 0; examState.start = Date.now(); examState.played = {};
    drawExam(); startTimer();
  };
}
function startTimer() {
  const st = examState; clearInterval(st.timer);
  if (!st.real) return;
  st.timer = setInterval(() => {
    const left = st.spec.mins * 60000 - (Date.now() - st.start);
    const el = $('#exClock'); if (el) el.textContent = fmtClock(Math.max(0, left));
    if (left <= 0) { clearInterval(st.timer); toast('Hết giờ! Bài thi đã được nộp.'); finishExam(); }
  }, 1000);
}
const fmtClock = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function drawExam() {
  const st = examState, it = st.items[st.pos], sec = st.secs[it.sec];
  const first = st.items.findIndex(x => x.sec === it.sec && x.part === it.part), num = st.pos - first + 1, partLen = sec.parts[it.part].items.length;
  const left = st.spec.mins * 60000 - (Date.now() - st.start);
  const answered = st.ans.filter(a => a !== null).length;
  const picOf = h => { const w = WB[h]; const x = w ? pic(w) : ''; return x.replace(/<figcaption>[\s\S]*?<\/figcaption>/, '').replace(/ loading="lazy"/g, ''); };
  const sent = (s, blank) => {
    if (blank) { const t = blank.t.map((x, k) => k === blank.k ? '<span class="exblank">（　　）</span>' : (st.py ? tokHTML(segPy(x)) : esc(x))); return `<span class="zhl" lang="zh">${t.join('')}</span>`; }
    return zhHTML(s, st.py);
  };
  let body = '';
  const audioBtn = it.mode === 'audio' ? `<div class="row" style="justify-content:center;margin:6px 0 12px"><button class="btn big" id="exPlay">${ICON.play} ${st.real ? (st.played[st.pos] ? 'Đã phát' : 'Phát bài nghe') : 'Nghe'}</button></div>` : '';
  if (it.passage && it.mode !== 'audio') body += `<div class="expass">${sent(it.passage)}</div>`;
  if (it.type === 'tf') {
    body += it.pic ? `<div class="expic">${picOf(it.pic)}</div>` : '';
    body += audioBtn;
    if (it.mode !== 'audio' || it.passage) body += `<div class="exq">${it.mode === 'audio' && !it.passage ? '' : sent(it.text)}</div>`;
    body += `<div class="exopts tf">${[true, false].map(v => `<button class="exopt ${st.ans[st.pos] === v ? 'on' : ''}" data-v="${v}">${v ? '✓ Đúng' : '✗ Sai'}</button>`).join('')}</div>`;
  } else if (it.type === 'choice') {
    body += audioBtn;
    if (it.mode !== 'audio' && it.text) body += `<div class="exq">${sent(it.text, it.blank)}</div>`;
    const isPic = it.opts[0].pic;
    body += `<div class="exopts ${isPic ? 'pics' : ''}">${it.opts.map((o, k) => `<button class="exopt ${st.ans[st.pos] === k ? 'on' : ''}" data-v="${k}"><b>${'ABCD'[k]}</b> ${o.pic ? picOf(o.pic) : sent(o.zh)}</button>`).join('')}</div>`;
  } else if (it.type === 'order') {
    const cur = st.ans[st.pos] || [];
    body += `<div class="exq exorder" lang="zh">${cur.map(k => `<button class="tokb on" data-k="${k}">${esc(it.toks[k])}</button>`).join('') || '<span class="mute small">Chạm vào các từ bên dưới theo đúng thứ tự</span>'}${cur.length === it.toks.length ? esc(it.end) : ''}</div>
      <div class="exopts words">${it.toks.map((t, k) => cur.includes(k) ? '' : `<button class="tokb" data-k="${k}" lang="zh">${esc(t)}</button>`).join('')}</div>`;
  } else if (it.type === 'write') {
    body += `<div class="exq">${sent(it.text, it.blank)}</div><p style="text-align:center">Chữ cần viết đọc là <b style="font-size:24px">${esc(it.py)}</b></p><div id="exW" class="hzgrid" style="margin:0 auto"></div>
      <div class="row" style="justify-content:center"><button class="btn" id="exWRe">Viết lại</button></div>`;
  }
  view().innerHTML = `<div class="quiz exam">
    <div class="qhead"><button class="iconbtn" id="exQuit" aria-label="Dừng thi">${ICON.close}</button><div class="bar"><i style="width:${answered / st.items.length * 100}%"></i></div><span class="mute small">${st.pos + 1}/${st.items.length}</span>${st.real ? `<span class="pill" id="exClock">${fmtClock(Math.max(0, left))}</span>` : ''}</div>
    <div class="exhead"><span class="pill">${sec.name} · Phần ${it.part + 1}</span> <span class="small mute">Câu ${num}/${partLen}</span><div class="exinstr">${esc(it.instr)}</div></div>
    <div class="card exbody">${body}</div>
    <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn" id="exPrev" ${st.pos ? '' : 'disabled'}>‹ Câu trước</button>
    ${st.pos < st.items.length - 1 ? '<button class="btn pri" id="exNext">Câu sau ›</button>' : '<button class="btn pri" id="exDone">Nộp bài</button>'}</div>
    <p class="small mute" style="text-align:center;margin-top:10px">Đã làm ${answered}/${st.items.length} câu · <button class="linkbtn" id="exSubmit">Nộp bài sớm</button></p></div>`;
  const go = d => { st.pos = Math.max(0, Math.min(st.items.length - 1, st.pos + d)); try { speechSynthesis.cancel(); } catch { } drawExam(); window.scrollTo(0, 0); };
  $('#exQuit').onclick = () => askExam('Dừng bài thi? Kết quả sẽ không được lưu.', 'Dừng thi', () => { st.stopped = true; clearInterval(st.timer); examState = null; rerender(); });
  $('#exPrev').onclick = () => go(-1);
  if ($('#exNext')) $('#exNext').onclick = () => go(1);
  const submit = () => { const miss = st.ans.filter(a => a === null || (Array.isArray(a) && !a.length)).length; if (!miss) finishExam(); else askExam(`Còn ${miss} câu chưa làm. Nộp bài?`, 'Nộp bài', finishExam); };
  if ($('#exDone')) $('#exDone').onclick = submit;
  $('#exSubmit').onclick = submit;
  $$('.exopt').forEach(b => b.onclick = () => { st.ans[st.pos] = it.type === 'tf' ? b.dataset.v === 'true' : +b.dataset.v; $$('.exopt').forEach(x => x.classList.toggle('on', x === b)); const bar = $('.qhead .bar i'); if (bar) bar.style.width = st.ans.filter(a => a !== null).length / st.items.length * 100 + '%'; });
  $$('.tokb').forEach(b => b.onclick = () => { const cur = (st.ans[st.pos] || []).slice(), k = +b.dataset.k; const i = cur.indexOf(k); if (i >= 0) cur.splice(i, 1); else cur.push(k); st.ans[st.pos] = cur.length ? cur : null; drawExam(); });
  const play = () => {
    if (st.real && st.played[st.pos]) return;
    const lines = it.lines || [it.passage ? it.passage : it.text];
    if (st.real) { st.played[st.pos] = true; const b = $('#exPlay'); if (b) { b.disabled = true; b.innerHTML = ICON.play + ' Đang phát…'; } }
    sayLines(it.passage && it.type === 'tf' ? [it.passage] : lines, st.real ? 2 : 1, () => { const b = $('#exPlay'); if (b && st.real) b.innerHTML = ICON.play + ' Đã phát'; });
  };
  if ($('#exPlay')) { $('#exPlay').onclick = play; if (st.real && st.played[st.pos]) $('#exPlay').disabled = true; if (st.real && !st.played[st.pos]) setTimeout(() => { if (examState === st && st.items[st.pos] === it) play(); }, 500); }
  if (it.type === 'write') {
    const el = $('#exW');
    const start = () => {
      const wr = makeWriter(el, it.ch, writerSize(260), { showOutline: false, showCharacter: false, showHintAfterMisses: st.real ? 0 : 3 });
      if (!wr) return;
      wr.quiz({ onComplete: s => { const strokes = s.totalMistakes; st.ans[st.pos] = strokes <= Math.max(2, Math.ceil(it.ch.length * 2)) ? 'ok' : 'bad'; toast('Đã ghi bài viết'); } });
    };
    start(); $('#exWRe').onclick = () => { st.ans[st.pos] = null; start(); };
  }
}
function isRight(it, a) {
  if (a === null || a === undefined) return false;
  if (it.type === 'order') return Array.isArray(a) && a.map(k => it.toks[k]).join('') === it.ans;
  if (it.type === 'write') return a === 'ok';
  return a === it.ans;
}
function finishExam() {
  const st = examState; if (!st || st.doneAt) return;
  st.doneAt = Date.now(); st.stopped = true; clearInterval(st.timer); try { speechSynthesis.cancel(); } catch { }
  const secScore = st.secs.map((sec, si) => { const its = st.items.map((it, k) => [it, k]).filter(([it]) => it.sec === si); const ok = its.filter(([it, k]) => isRight(it, st.ans[k])).length; return { name: sec.name, ok, n: its.length, pts: Math.round(ok / its.length * 100) }; });
  const score = secScore.reduce((a, s) => a + s.pts, 0), total = st.secs.length * 100, pass = score >= st.spec.pass;
  const save = key => { const b = S.done[key]; if (!b || score > b.score) { S.done[key] = { t: Date.now(), score, total }; return true; } return false; };
  if ([save('exam' + st.lv), save('exam' + st.lv + '-' + (st.set || 0))].some(Boolean)) touch('profile');
  const paper = st.set ? 'Đề ' + st.set : 'Đề trộn', next = st.set && st.set < EXAM_SETS ? st.set + 1 : 0;
  bump('n', st.items.length);
  const wrong = st.items.map((it, k) => [it, k]).filter(([it, k]) => !isRight(it, st.ans[k]));
  const words = [...new Set(wrong.flatMap(([it]) => (it.blank ? [it.blank.t[it.blank.k]] : []).concat(it.pic ? [it.pic] : [])).filter(h => WB[h] && !WB[h].custom))];
  const ansText = (it, a) => {
    if (it.type === 'tf') return a === null ? '—' : a ? '✓' : '✗';
    if (it.type === 'order') return Array.isArray(a) ? a.map(k => it.toks[k]).join('') : '—';
    if (it.type === 'write') return a === 'ok' ? 'viết đúng' : a === 'bad' ? 'viết sai nhiều nét' : '—';
    if (a === null) return '—'; const o = it.opts[a]; return o.pic ? 'ảnh ' + 'ABCD'[a] + ' (' + (WB[o.pic] || {}).vi + ')' : o.zh;
  };
  const rightText = it => it.type === 'tf' ? (it.ans ? '✓' : '✗') : it.type === 'order' ? it.ans + it.end : it.type === 'write' ? it.ch : (it.opts[it.ans].pic ? 'ảnh ' + 'ABCD'[it.ans] + ' (' + (WB[it.opts[it.ans].pic] || {}).vi + ')' : it.opts[it.ans].zh);
  view().innerHTML = `<div class="card" style="max-width:760px;margin:10px auto;text-align:center">
    <div class="confetti" lang="zh">${pass ? '恭喜！' : '加油！'}</div><p class="mute">${pass ? 'Chúc mừng, bạn đã đỗ!' : 'Chưa đỗ, cố lên!'}</p>
    <p class="small mute" style="margin:0">HSK ${st.lv} · ${paper}</p>
    <h1 style="margin:6px 0">${score}<span class="mute" style="font-size:22px">/${total}</span></h1><p>Điểm đỗ: ${st.spec.pass} · Thời gian làm: ${fmtClock(st.doneAt - st.start)}</p>
    <div class="stats" style="justify-content:center">${secScore.map(s => `<div><div class="stat">${s.pts}</div><div class="small mute">${s.name} · ${s.ok}/${s.n} câu</div></div>`).join('')}</div>
    ${words.length ? `<p style="margin-top:12px">Từ cần ôn: <span lang="zh" style="font-size:22px">${words.map(esc).join('、')}</span></p><button class="btn" id="exAdd">Đưa các từ này vào ôn tập hôm nay</button>` : ''}
    <div class="row" style="justify-content:center;margin-top:14px"><button class="btn big" id="exAgain">${next ? 'Làm Đề ' + next : 'Chọn đề khác'}</button><a class="btn pri big" href="#path">Về Lộ trình</a></div></div>
  ${wrong.length ? `<div class="card" style="max-width:760px;margin:14px auto"><h2>Xem lại ${wrong.length} câu sai</h2><ol class="exrev">${wrong.map(([it, k]) => `<li><div class="small mute">${st.secs[it.sec].name} · Phần ${it.part + 1}</div>
    ${it.lines ? `<div lang="zh">${it.lines.map(l => `<div>${lineHTML(l)}</div>`).join('')}</div>` : it.passage ? `<div>${zhHTML(it.passage, true)}</div>` : ''}${it.text && !it.lines ? `<div>${zhHTML(it.text.replace(/^★ /, '★ '), true)}</div>` : ''}
    <div>Bạn chọn: <b lang="zh">${esc(ansText(it, st.ans[k]))}</b> · Đáp án: <b lang="zh" style="color:var(--ok)">${esc(rightText(it))}</b></div>${it.vi ? `<div class="small mute">${esc(it.vi)}</div>` : ''}</li>`).join('')}</ol></div>` : ''}`;
  $('#exAgain').onclick = () => { examUI[st.lv] = next; examState = null; rerender(); };
  if ($('#exAdd')) $('#exAdd').onclick = () => { words.forEach(h => { S.srs[h] = { ...(S.srs[h] || { i: 0, e: 2.5, r: 0, l: 0 }), d: today(), t: Date.now() }; touchSrs(h); }); toast('Đã thêm ' + words.length + ' từ vào ôn tập hôm nay'); renderTop(); };
  examState = null;
  renderTop(); window.scrollTo(0, 0);
}

if (!W.length) view().innerHTML = '<p class="loading">Không tải được dữ liệu bài học. Hãy tải lại trang.</p>';
else start();
}
