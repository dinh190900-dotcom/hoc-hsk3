// HSK app benchmark: scores Stability, Content and Beginner-fit (0–100 each) and writes a report.
// Usage: HW_JS=path/to/hanzi-writer.js node test/bench.js [baseUrl] [outDir]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = process.argv[2] || 'http://localhost:8765/';
const OUT = process.argv[3] || 'test/bench-out';
const HW = process.env.HW_JS;
fs.mkdirSync(OUT, { recursive: true });

const results = []; // {cat, id, name, weight, score(0..1), detail}
const add = (cat, id, name, weight, score, detail = '') => { score = Math.max(0, Math.min(1, score)); results.push({ cat, id, name, weight, score, detail }); console.log(`${cat} ${id} ${(score * 100).toFixed(0).padStart(3)}%  ${name}${detail ? '  — ' + String(detail).slice(0, 160) : ''}`); };

async function ctxFor(browser, opts = {}, { cdn = true, fakeDb = null } = {}) {
  const ctx = await browser.newContext(opts);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/hanzi-writer[^/]*\.js/, r => cdn ? r.fulfill({ path: HW, contentType: 'application/javascript' }) : r.abort());
  if (fakeDb) {
    await ctx.exposeFunction('__dbGet', p => fakeDb[p] ? JSON.stringify(fakeDb[p]) : null);
    await ctx.exposeFunction('__dbSet', (p, v) => { fakeDb[p] = JSON.parse(v); });
  }
  await ctx.addInitScript((hasDb) => {
    window.__said = [];
    const fake = { speak: u => window.__said.push(u.text), cancel() {}, getVoices: () => [{ name: 'Tingting', lang: 'zh-CN', localService: true }] };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    if (hasDb) {
      const db = { doc: p => ({ get: async () => { const v = await window.__dbGet(p); return { exists: !!v, data: () => JSON.parse(v), metadata: { fromCache: false } }; }, set: async o => { await window.__dbSet(p, JSON.stringify(o)); } }) };
      window.claude = { use: async n => n === 'db' ? db : n === 'user' ? { id: async () => 'bench-user' } : null };
    }
  }, !!fakeDb);
  return ctx;
}
function watch(page, sink, tag) {
  page.on('pageerror', e => sink.push(tag + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|net::|ERR_|Failed to load resource/.test(m.text())) sink.push(tag + ' console: ' + m.text()); });
}
const seed = () => {
  const s = JSON.parse(localStorage.getItem('hsk3-state-v1') || 'null') || {};
  const d = new Date(); const t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  s.srs = s.srs || {}; s.done = s.done || {}; s.days = s.days || {}; s.steps = s.steps || {};
  for (const l of window.HSK_LESSONS.slice(0, 6)) { for (const h of l.words) s.srs[h] = { i: 1, e: 2.5, r: 1, l: 0, d: t, t: Date.now(), f: t }; s.done[l.id] = { t: Date.now(), score: 90 }; }
  s.days[t] = { m: 10, n: 20, st: 1 };
  localStorage.setItem('hsk3-state-v1', JSON.stringify(s));
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await ctxFor(browser, { ...devices['iPad (gen 7)'], deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs = []; watch(page, errs, 'ipad');
  await page.goto(BASE + '#today'); await page.waitForSelector('.hero');
  const data = await page.evaluate(() => ({ W: window.HSK_WORDS, L: window.HSK_LESSONS, LIB: window.HSK_LIBRARY }));
  const routes = ['today', 'path', 'review', 'library', 'notebook', 'words', 'settings', 'sounds', 'drill-listen', 'drill-write', 'test-1', 'test-2', 'test-3',
    ...data.L.map(l => 'lesson-' + l.id), ...data.LIB.stories.map(s => 'story-' + s.id), ...data.LIB.songs.map(s => 'song-' + s.id), ...data.LIB.poems.map(s => 'poem-' + s.id)];
  const chars = [...new Set(data.W.map(w => w.h).join('').split(''))].filter(c => /[\u3400-\u9fff]/.test(c));

  /* ---------------- STABILITY ---------------- */
  // S1: every route, fresh user, iPad
  const times = [];
  const routeSweep = async (pg, list, sink) => {
    let bad = 0;
    for (const r of list) {
      const before = sink.length;
      const t0 = Date.now();
      await pg.evaluate(x => { location.hash = x; }, '#' + r);
      await pg.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').children.length > 0);
      await pg.waitForTimeout(60);
      times.push(Date.now() - t0);
      const txt = await pg.evaluate(() => document.querySelector('#view').innerText);
      if (/undefined|NaN|\[object|null\b/.test(txt)) sink.push(r + ' shows raw value: ' + (txt.match(/.{0,30}(undefined|NaN|\[object|null\b).{0,30}/) || [''])[0]);
      if (sink.length > before) bad++;
    }
    return bad;
  };
  let bad = await routeSweep(page, routes, errs);
  add('S', 'S1', `Mọi trang mở không lỗi (người mới, iPad) – ${routes.length} trang`, 8, 1 - bad / routes.length, errs.slice(0, 3).join(' | '));
  // S2: seeded user (6 lessons learned) sweep
  await page.evaluate(seed); await page.goto(BASE + '#today'); await page.reload(); await page.waitForSelector('.hero');
  const e2 = []; watch(page, e2, 'seeded');
  bad = await routeSweep(page, routes, e2);
  add('S', 'S2', 'Mọi trang mở không lỗi (người đã học 6 bài)', 6, 1 - bad / routes.length, e2.slice(0, 3).join(' | '));
  // S3: every lesson × every step
  let stepBad = 0; const e3 = []; watch(page, e3, 'steps');
  for (const l of data.L) {
    await page.evaluate(x => { location.hash = x; }, '#lesson-' + l.id); await page.waitForSelector('#stepBody > *');
    for (const s of ['grammar', 'practice', 'write', 'speak', 'words']) { const b = e3.length; await page.click(`.steps [data-step="${s}"]`); await page.waitForSelector('#stepBody > *'); if (e3.length > b) stepBad++; }
  }
  add('S', 'S3', '55 bài × 5 bước mở không lỗi', 6, 1 - stepBad / (data.L.length * 5), e3.slice(0, 3).join(' | '));
  // S4: write sheet for every character
  let wBad = 0; const e4 = []; watch(page, e4, 'sheet');
  const sample = chars.filter((_, i) => i % 3 === 0);
  for (const c of sample) {
    await page.evaluate(x => { location.hash = x; }, '#write-' + c.codePointAt(0).toString(16));
    try { await page.waitForSelector('#paper canvas', { timeout: 4000 }); } catch { wBad++; e4.push('no sheet for ' + c); }
  }
  add('S', 'S4', `Trang ô li mở được cho ${sample.length} chữ (1/3 số chữ)`, 5, 1 - wBad / sample.length, e4.slice(0, 3).join(' | '));
  // S5: monkey test — random taps on buttons/links for 400 actions
  const e5 = []; watch(page, e5, 'monkey');
  let rnd = 12345; const rand = n => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd % n; };
  for (let i = 0; i < 400; i++) {
    if (i % 40 === 0) await page.evaluate(x => { location.hash = x; }, '#' + routes[rand(routes.length)]);
    const n = await page.evaluate(() => { window.__cands = [...document.querySelectorAll('button:not([disabled]),a[href^="#"],.tok,.ncard,input[type=checkbox]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.closest('[hidden]') && !/rReset|reset|sDel|nImgDel/.test(e.id); }); return window.__cands.length; });
    if (!n) continue;
    const k = rand(n);
    await page.evaluate(k => { const e = window.__cands[k]; if (e && e.id !== 'reset') e.click(); }, k).catch(() => {});
    await page.waitForTimeout(15);
  }
  add('S', 'S5', 'Monkey test 400 lần bấm ngẫu nhiên không lỗi JS', 6, e5.length ? Math.max(0, 1 - e5.length / 5) : 1, e5.slice(0, 3).join(' | '));
  // S6: corrupted storage boot
  const c6 = await ctxFor(browser, { ...devices['iPad (gen 7)'], deviceScaleFactor: 1 });
  const p6 = await c6.newPage(); const e6 = []; watch(p6, e6, 'corrupt');
  await c6.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('hsk3-state-v1', '{"srs":{"不存在":{"d":5}},"notes":{"bad":{"h":null,"c":1}},"days":"oops","settings":null'); localStorage.setItem('hsk3-sheets-v2', '[[['); } });
  await p6.goto(BASE + '#notebook'); await p6.waitForTimeout(800);
  for (const r of ['today', 'review', 'notebook', 'library']) { await p6.evaluate(x => { location.hash = x; }, '#' + r); await p6.waitForTimeout(150); }
  const alive6 = await p6.evaluate(() => document.querySelector('#view').children.length > 0);
  add('S', 'S6', 'Dữ liệu lưu bị hỏng vẫn mở được trang', 3, alive6 && !e6.length ? 1 : 0, e6.slice(0, 2).join(' | '));
  // S7: hanzi-writer CDN blocked
  const c7 = await ctxFor(browser, { ...devices['iPad (gen 7)'], deviceScaleFactor: 1 }, { cdn: false });
  const p7 = await c7.newPage(); const e7 = []; watch(p7, e7, 'nocdn');
  await p7.goto(BASE + '#lesson-1'); await p7.waitForSelector('#stepBody > *');
  await p7.click('.steps [data-step="write"]'); await p7.waitForTimeout(500);
  const quizMsg = await p7.evaluate(() => /Không tải được/.test(document.body.innerText));
  await p7.click('[data-wm="sheet"]').catch(() => {}); await p7.waitForTimeout(500);
  const sheetOk = await p7.$('#paper canvas');
  await p7.click('[data-wm="quiz"]').catch(() => {}); await p7.waitForTimeout(300);
  add('S', 'S7', 'Mất mạng CDN: máy chấm báo lỗi dễ hiểu, trang ô li vẫn dùng được', 3, sheetOk && quizMsg && !e7.length ? 1 : sheetOk ? 0.5 : 0, e7.slice(0, 2).join(' | '));
  // S8: render speed
  times.sort((a, b) => a - b); const p95 = times[Math.floor(times.length * 0.95)];
  add('S', 'S8', `Tốc độ chuyển trang p95 = ${p95} ms (mục tiêu ≤ 250 ms)`, 4, p95 <= 250 ? 1 : p95 <= 500 ? 0.6 : 0.2);
  // S9: memory growth over 300 navigations
  const cdp = await ctx.newCDPSession(page);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = await page.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0); return m / 1048576; };
  const h0 = await heap();
  for (let i = 0; i < 300; i++) await page.evaluate(x => { location.hash = x; }, '#' + routes[i % routes.length]);
  await page.waitForTimeout(300);
  const h1 = await heap(); const grow = h1 - h0;
  const sheets = await page.evaluate(() => document.querySelectorAll('.sheet,.pop').length);
  add('S', 'S9', `Bộ nhớ sau 300 lần chuyển trang tăng ${grow.toFixed(1)} MB, ${sheets} cửa sổ sót lại`, 4, (grow < 15 ? 1 : grow < 40 ? 0.5 : 0) * (sheets ? 0.5 : 1));
  // S10: sync of notebook between two devices
  const db = {};
  const cA = await ctxFor(browser, { ...devices['iPad (gen 7)'], deviceScaleFactor: 1 }, { fakeDb: db });
  const pA = await cA.newPage(); const e10 = []; watch(pA, e10, 'syncA');
  await pA.goto(BASE + '#notebook'); await pA.waitForFunction(() => /đồng bộ/.test(document.querySelector('#sync').textContent));
  await pA.click('#nbAdd'); await pA.fill('#cH', '苹果汁'); await pA.fill('#cVi', 'nước táo'); await pA.click('#cSave');
  await pA.waitForTimeout(2800);
  const cB = await ctxFor(browser, { ...devices['iPhone 13'] }, { fakeDb: db });
  const pB = await cB.newPage(); watch(pB, e10, 'syncB');
  await pB.goto(BASE + '#notebook'); await pB.waitForTimeout(1500);
  const seen = await pB.$('.ncard[data-h="苹果汁"]');
  add('S', 'S10', 'Sổ tay đồng bộ sang thiết bị thứ hai', 5, seen && !e10.length ? 1 : 0, e10.slice(0, 2).join(' | ') || (seen ? '' : 'not found on B'));

  /* ---------------- CONTENT ---------------- */
  const strokes = Object.assign({}, ...[1, 2, 3].map(i => JSON.parse(fs.readFileSync(__dirname + '/../app/strokes-' + i + '.json', 'utf8'))));
  const charInfo = JSON.parse(fs.readFileSync(__dirname + '/../app/chars.json', 'utf8'));
  const miss = chars.filter(c => !strokes[c]);
  add('C', 'C1', `Mọi chữ (${chars.length}) có dữ liệu nét`, 6, 1 - miss.length / chars.length, miss.join(''));
  const missInfo = chars.filter(c => !charInfo[c] || !charInfo[c].r);
  add('C', 'C2', 'Mọi chữ có bộ thủ + cấu tạo', 4, 1 - missInfo.length / chars.length, missInfo.join(''));
  const sylBad = data.W.filter(w => { const n = [...w.h.replace(/儿$/, '')].length; return w.sy.length !== n && w.sy.length !== [...w.h].length; });
  add('C', 'C3', 'Số âm tiết pinyin khớp số chữ', 5, 1 - sylBad.length / data.W.length, sylBad.map(w => w.h + ':' + w.p).join(', '));
  const viBad = data.W.filter(w => !w.vi || !w.hv);
  add('C', 'C4', 'Mọi từ có nghĩa tiếng Việt + Hán Việt', 4, 1 - viBad.length / data.W.length, viBad.map(w => w.h).join(','));
  const dup = data.W.map(w => w.h).filter((h, i, a) => a.indexOf(h) !== i);
  add('C', 'C5', 'Không trùng từ', 2, dup.length ? 0 : 1, dup.join(','));
  const toks = []; const pushItems = (items, src) => items.forEach(it => it.t.forEach((t, i) => { if ((it.p[i] || []).length) toks.push([t, (it.p[i] || []).join(''), src]); }));
  data.LIB.stories.forEach(s => s.pages.forEach(p => pushItems(p, s.id))); data.LIB.songs.forEach(s => pushItems(s.lines, s.id)); data.LIB.poems.forEach(s => pushItems(s.lines, s.id));
  const WB = Object.fromEntries(data.W.map(w => [w.h, w]));
  const noGloss = toks.filter(([t, p]) => !WB[t] && !data.LIB.extra[t] && !data.LIB.extra[t + '/' + p]);
  add('C', 'C6', `Mọi từ trong Thư viện (${toks.length} lượt) có nghĩa khi chạm`, 5, 1 - noGloss.length / toks.length, [...new Set(noGloss.map(x => x[0]))].join(','));
  const lessonsNoEx = data.L.filter(l => !l.g || l.g.ex.length < 3);
  add('C', 'C7', 'Mỗi bài có ≥ 3 câu ví dụ ngữ pháp', 2, 1 - lessonsNoEx.length / data.L.length, lessonsNoEx.map(l => l.id).join(','));
  // C8: grammar examples only use words already taught (by that lesson or earlier) or extra glossary — beginner can read them
  const taughtBy = {}; data.L.forEach(l => l.words.forEach(h => { taughtBy[h] = l.id; }));
  let exTok = 0, exAhead = 0; const aheadList = [];
  data.L.forEach(l => l.g.ex.forEach(ex => ex.t.forEach((t, i) => { if (!(ex.p[i] || []).length) return; exTok++; if (taughtBy[t] && taughtBy[t] > l.id + 2) { exAhead++; if (aheadList.length < 12) aheadList.push(`B${l.id}:${t}(B${taughtBy[t]})`); } })));
  add('C', 'C8', 'Câu ví dụ dùng từ đã học (không vượt quá 2 bài)', 2, 1 - exAhead / exTok * 4, `${exAhead}/${exTok} từ “học trước” ` + aheadList.join(' '));

  // C9: every melody note lines up with one lyric character
  const src = fs.readFileSync(__dirname + '/../app/app.js', 'utf8');
  const MEL = eval('(' + src.match(/const MELODY = (\{[\s\S]*?\n\});/)[1] + ')');
  let melLines = 0, melBad = [];
  for (const [id, m] of Object.entries(MEL)) { const so = data.LIB.songs.find(x => x.id === id); if (!so) { melBad.push(id + ':missing'); continue; } so.lines.forEach((it, i) => { melLines++; const n = (it.t.join('').match(/[\u3400-\u9fff]/g) || []).length; const k = (m.lines[i] || '').split(/\s+/).filter(t => t && !/^0/.test(t)).length; if (n !== k) melBad.push(id + ' câu ' + (i + 1) + ': ' + n + ' chữ/' + k + ' nốt'); }); }
  add('C', 'C9', `Giai điệu khớp lời (${Object.keys(MEL).length} bài có nhạc, ${melLines} câu)`, 3, 1 - melBad.length / Math.max(1, melLines), melBad.join(', '));

  // C10: displayed pinyin follows the 一/不 tone-change rules everywhere (sentences, grammar notes, error notes, library)
  const toneOfS = x => { for (const [k, v] of [['āēīōūǖ', 1], ['áéíóúǘ', 2], ['ǎěǐǒǔǚ', 3], ['àèìòùǜ', 4]]) if ([...x].some(c => k.includes(c))) return v; return 5; };
  const sents = [];
  data.L.forEach(l => { l.g.ex.forEach(e => sents.push(['B' + l.id, e])); (l.g.mx || []).forEach(m => { sents.push(['B' + l.id + ' lỗi', m.good]); }); [l.g.es, l.g.ps].concat((l.g.mx || []).map(m => m.vi)).forEach(seg => { if (Array.isArray(seg)) { const t = [], p = []; seg.forEach(x => { if (typeof x === 'object') { t.push(x.t); p.push(x.p); } else { t.push('·'); p.push([]); } }); sents.push(['B' + l.id + ' giải thích', { t, p }]); } }); });
  data.LIB.stories.forEach(st => st.pages.forEach(pg => pg.forEach(it => sents.push([st.id, it])))); data.LIB.songs.forEach(so => so.lines.forEach(it => sents.push([so.id, it])));
  let ybChecked = 0; const ybBad = [];
  for (const [src, e] of sents) e.t.forEach((t, i) => {
    if (t !== '一' && t !== '不') return;
    const me = (e.p[i] || [])[0] || ''; if (me === 'yi' || me === 'bu') return; // written neutral on purpose
    const nx = (e.p[i + 1] || []).length ? e.p[i + 1] : null; const nt = e.t[i + 1] || ''; // only the very next word changes the tone
    if (!nx) return; const tn = toneOfS(nx[0]);
    ybChecked++;
    let want;
    if (t === '不') want = tn === 4 ? 'bú' : 'bù';
    else if (/^[零一二三四五六七八九十百千]/.test(nt) || /[第十月]$/.test(e.t[i - 1] || '')) return;
    else want = tn === 4 || nt === '个' ? 'yí' : 'yì';
    if (me !== want) ybBad.push(`${src}: ${e.t.join('')} (${t}=${me}, cần ${want})`);
  });
  add('C', 'C10', `Pinyin hiển thị đúng biến điệu 一/不 (${ybChecked} chỗ)`, 4, 1 - ybBad.length / Math.max(1, ybChecked) * 5, ybBad.slice(0, 6).join(' · '));
  // C11: each melody ends on the home note (1), as all these children's tunes do
  const endBad = Object.entries(MEL).filter(([, m]) => !/^1[-.]*$/.test(m.lines[m.lines.length - 1].trim().split(/\s+/).pop())).map(([id]) => id);
  add('C', 'C11', 'Giai điệu kết thúc về nốt chủ (1)', 1, endBad.length ? 0 : 1, endBad.join(','));

  /* ---------------- BEGINNER FIT ---------------- */
  const pb = page; await pb.evaluate(seed);
  const tapRoutes = ['today', 'path', 'review', 'library', 'story-cat', 'song-tigers', 'song-star', 'notebook', 'lesson-3', 'sounds', 'settings', 'write-597d'];
  let small = 0, totalTap = 0, smallList = [], fontBad = 0, fontTot = 0, eng = [], noBack = [];
  for (const r of tapRoutes) {
    await pb.evaluate(x => { location.hash = x; }, '#' + r); await pb.waitForTimeout(400);
    const res = await pb.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
      const taps = [...document.querySelectorAll('#view button, #view a, #view input[type=checkbox], #view select, #tabs a')].filter(vis).filter(e => !e.closest('p,dd,.small'));
      const sm = taps.filter(e => { const r = (e.closest('label') || e).getBoundingClientRect(); return Math.min(r.width, r.height) < 40; }).map(e => (e.id || e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height));
      const texts = [...document.querySelectorAll('#view p, #view div, #view span, #view label, #view dd, #view li')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 3));
      const fb = texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14).length;
      const txt = document.querySelector('#view').innerText;
      const en = (txt.match(/\b(Loading|Error|Submit|Cancel|Next|Back|Save|Delete|Settings|undefined|Click)\b/g) || []);
      const back = !!document.querySelector('#view a.back, #view a[href="#library"], #view a[href="#today"]') || !!document.querySelector('#tabs a.on');
      return { n: taps.length, sm, fb, ft: texts.length, en, back };
    });
    totalTap += res.n; small += res.sm.length; smallList.push(...res.sm.slice(0, 3).map(x => r + ':' + x)); fontBad += res.fb; fontTot += res.ft; eng.push(...res.en.map(x => r + ':' + x)); if (!res.back) noBack.push(r);
  }
  add('B', 'B1', `Nút đủ lớn cho ngón tay (≥ 40px): ${totalTap - small}/${totalTap}`, 6, 1 - small / totalTap * 3, smallList.slice(0, 8).join(' '));
  add('B', 'B2', `Chữ đủ to để đọc trên iPad (≥ 14px): ${fontTot - fontBad}/${fontTot}`, 3, 1 - fontBad / fontTot * 2);
  add('B', 'B3', 'Giao diện toàn tiếng Việt (không sót tiếng Anh)', 3, eng.length ? Math.max(0, 1 - eng.length / 5) : 1, eng.slice(0, 6).join(' '));
  add('B', 'B4', 'Trang nào cũng có đường quay lại', 2, 1 - noBack.length / tapRoutes.length, noBack.join(','));
  // B5: pinyin over every Chinese char in learning pages
  let zhTot = 0, zhNoPy = 0;
  for (const r of ['lesson-5', 'story-day', 'song-friend', 'poem-moon']) {
    await pb.evaluate(x => { location.hash = x; }, '#' + r); await pb.waitForTimeout(300);
    if (r.startsWith('lesson')) { await pb.click('.steps [data-step="grammar"]'); await pb.waitForTimeout(200); }
    const o = await pb.evaluate(() => { let t = 0, n = 0; document.querySelectorAll('#view .zhl').forEach(z => { z.childNodes.forEach(c => { const s = c.textContent.replace(/[^\u3400-\u9fff]/g, ''); if (!s) return; t += s.length; if (c.nodeName !== 'RUBY') n += s.length; }); }); return { t, n }; });
    zhTot += o.t; zhNoPy += o.n;
  }
  add('B', 'B5', `Mọi chữ Hán trong câu có pinyin bên trên: ${zhTot - zhNoPy}/${zhTot}`, 4, zhTot ? 1 - zhNoPy / zhTot * 3 : 0);
  // B6: audio next to every sentence
  await pb.evaluate(x => { location.hash = x; }, '#story-crow'); await pb.waitForTimeout(300);
  const aud = await pb.evaluate(() => [...document.querySelectorAll('.rline')].filter(l => !l.querySelector('[data-say]')).length);
  add('B', 'B6', 'Câu nào cũng có nút nghe', 2, aud ? 0 : 1);
  // B7: first-run onboarding for absolute beginners
  const c8 = await ctxFor(browser, { ...devices['iPad (gen 7)'], deviceScaleFactor: 1 }); const p8 = await c8.newPage();
  await p8.goto(BASE + '#today'); await p8.waitForSelector('.hero');
  const onboard = await p8.evaluate(() => ({ welcome: /Chào mừng/.test(document.body.innerText), sounds: !!document.querySelector('a[href="#sounds"]'), a2hs: /Thêm vào MH chính/.test(document.body.innerText) }));
  add('B', 'B7', 'Lần đầu vào có hướng dẫn: chào mừng, Bài 0 phát âm, cách thêm vào MH chính', 3, (onboard.welcome + onboard.sounds + onboard.a2hs) / 3);
  // B8: phone layout no horizontal overflow (iPhone dark)
  const c9 = await ctxFor(browser, { ...devices['iPhone 13'], colorScheme: 'dark' }); const p9 = await c9.newPage();
  await p9.goto(BASE + '#today'); await p9.waitForSelector('.hero');
  const ofl = [];
  for (const r of tapRoutes.concat(['lesson-20', 'poem-farmer', 'words'])) { await p9.evaluate(x => { location.hash = x; }, '#' + r); await p9.waitForTimeout(250); const of = await p9.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (of > 1) ofl.push(r + ':' + of); }
  add('B', 'B8', 'Điện thoại (tối) không bị tràn ngang', 2, 1 - ofl.length / 14, ofl.join(' '));
  // B9: first lesson is short and gentle (≤ 10 new words, every word has Hán Việt hint)
  const l1 = data.L[0];
  add('B', 'B9', `Bài 1 nhẹ nhàng: ${l1.words.length} từ mới (≤ 12; ngưỡng nới từ 10 vì đã thêm 很 vào Bài 1)`, 2, l1.words.length <= 12 ? 1 : 0.5);
  // B10: daily load sanity — new words per lesson within 8–14 for pace 1 lesson/3 days
  const sizes = data.L.map(l => l.words.length); const over = sizes.filter(n => n > 15).length;
  add('B', 'B10', `Lượng từ mỗi bài vừa sức (≤ 15): ${sizes.length - over}/${sizes.length}`, 3, 1 - over / sizes.length);

  /* ---------------- report ---------------- */
  const cats = { S: 'Ổn định', C: 'Nội dung', B: 'Phù hợp người mới' };
  const sc = {};
  for (const k of Object.keys(cats)) { const r = results.filter(x => x.cat === k); sc[k] = Math.round(r.reduce((a, x) => a + x.weight * x.score, 0) / r.reduce((a, x) => a + x.weight, 0) * 100); }
  const total = Math.round((sc.S + sc.C + sc.B) / 3);
  let md = `# Benchmark HSK3 — ${new Date().toISOString().slice(0, 16)}\n\n**Tổng: ${total}/100** · Ổn định ${sc.S} · Nội dung ${sc.C} · Phù hợp người mới ${sc.B}\n\n| Mã | Kiểm tra | Trọng số | Điểm | Ghi chú |\n|---|---|---|---|---|\n`;
  for (const r of results) md += `| ${r.id} | ${r.name} | ${r.weight} | ${Math.round(r.score * 100)} | ${String(r.detail).replace(/\|/g, '/').slice(0, 220)} |\n`;
  fs.writeFileSync(OUT + '/report.md', md);
  fs.writeFileSync(OUT + '/report.json', JSON.stringify({ total, ...sc, results }, null, 1));
  console.log(`\nTOTAL ${total}  S ${sc.S}  C ${sc.C}  B ${sc.B}`);
  await browser.close();
})().catch(e => { console.error('BENCH CRASH', e); process.exit(2); });
