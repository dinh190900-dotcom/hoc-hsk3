// End-to-end check of the HSK app in an iPad-sized Chromium.
// Usage: node test/e2e.js [baseUrl] [outDir]
const { chromium, devices } = require('playwright');
const path = require('path');
const BASE = process.argv[2] || 'http://localhost:8765/';
const OUT = process.argv[3] || '/tmp/shots';
const HW = process.env.HW_JS;
require('fs').mkdirSync(OUT, { recursive: true });

const errors = [];
let step = '';
const log = (...a) => console.log('[' + step + ']', ...a);
function check(cond, msg) { if (!cond) { errors.push(step + ': ' + msg); console.log('  FAIL', msg); } else console.log('  ok', msg); }

async function setup(ctx) {
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/hanzi-writer[^/]*\.js/, r => r.fulfill({ path: HW, contentType: 'application/javascript' }));
  await ctx.addInitScript(() => {
    window.__said = [];
    const fake = { speak: u => { window.__said.push(u.text); }, cancel() {}, getVoices: () => [{ name: 'Tingting', lang: 'zh-CN', localService: true }], onvoiceschanged: null };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  });
}
async function newPage(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(step + ': pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED|net::/.test(m.text())) errors.push(step + ': console ' + m.text()); });
  return page;
}
const lastSaid = page => page.evaluate(() => window.__said[window.__said.length - 1]);

// Answer whatever quiz question is on screen correctly.
async function answerQuiz(page, wrongFirst = false) {
  return page.evaluate(async (wrongFirst) => {
    const W = window.HSK_WORDS, L = window.HSK_LESSONS;
    const q = document.querySelector('.quiz');
    if (!q) return 'noquiz';
    const tiles = q.querySelector('#bank');
    if (tiles) {
      const vi = q.querySelector('.prompt .vi').textContent;
      const ex = L.flatMap(l => l.g.ex).find(e => e.vi === vi);
      const toks = ex.t.filter(t => /[\u3400-\u9fff]/.test(t));
      for (const t of toks) { const b = [...tiles.querySelectorAll('.tile:not(.used)')].find(x => x.textContent === t); b.click(); }
      q.querySelector('#oCheck').click();
      return 'order';
    }
    const opts = [...q.querySelectorAll('.opt:not(:disabled)')];
    if (!opts.length) return 'noopts';
    const prompt = q.querySelector('.prompt');
    const said = window.__said[window.__said.length - 1];
    const hz = prompt.querySelector('.hz');
    const vi = prompt.querySelector('.vi');
    let ans;
    const label = prompt.textContent;
    if (/phiên âm/.test(label)) { const w = W.find(x => x.h === hz.textContent); ans = w.sy.join(''); }
    else if (hz) { const w = W.find(x => x.h === hz.textContent); ans = w.vi; }
    else if (vi) { const w = W.find(x => x.vi === vi.textContent); ans = w.h; }
    else { const w = W.find(x => x.h === said); ans = w ? w.h : null; }
    let btn = opts.find(o => o.dataset.v === ans);
    if (wrongFirst) btn = opts.find(o => o.dataset.v !== ans);
    if (!btn) return 'noanswer:' + label + ':' + said;
    btn.click();
    return 'opt';
  }, wrongFirst);
}

async function drawChar(page, boxSel) {
  // Trace each stroke median of the current character with the mouse.
  const ch = await page.evaluate(() => window.__curChar);
  return ch;
}

(async () => {
  const browser = await chromium.launch();
  const ipad = devices['iPad (gen 7)'] || { viewport: { width: 810, height: 1080 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
  const ctx = await browser.newContext({ ...ipad, deviceScaleFactor: 1, locale: 'vi-VN' });
  await setup(ctx);
  const page = await newPage(ctx);

  step = 'today';
  await page.goto(BASE + '#today');
  await page.waitForSelector('.hero');
  check(await page.isVisible('text=Chào mừng bạn'), 'welcome card on first run');
  check((await page.textContent('#sync')).length > 0, 'sync chip shows: ' + await page.textContent('#sync'));
  await page.screenshot({ path: OUT + '/01-today-new.png', fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, 'no horizontal overflow (' + overflow + ')');

  step = 'sounds';
  await page.click('text=Bắt đầu Bài 0: Phát âm');
  await page.waitForSelector('.tones');
  await page.click('.tone >> nth=0');
  check(await lastSaid(page) === '妈', 'tone card speaks 妈');
  await page.screenshot({ path: OUT + '/02-sounds.png', fullPage: true });
  await page.click('#tqStart');
  for (let i = 0; i < 10; i++) {
    await page.waitForSelector('#toneQuiz .opt:not(:disabled)'); await page.waitForTimeout(400);
    const ok = await page.evaluate(() => {
      const W = window.HSK_WORDS; const said = window.__said[window.__said.length - 1];
      const w = W.find(x => x.h === said); const tones = { 'āēīōūǖ': 1, 'áéíóúǘ': 2, 'ǎěǐǒǔǚ': 3, 'àèìòùǜ': 4 };
      let t = 5; for (const [k, v] of Object.entries(tones)) if ([...w.sy[0]].some(c => k.includes(c))) t = v;
      document.querySelector(`#toneQuiz .opt[data-t="${t}"]`).click(); return !!w;
    });
    await page.click('#tNext');
  }
  check(await page.isVisible('text=10/10 đúng'), 'tone quiz 10/10');

  step = 'lesson1-words';
  await page.goto(BASE + '#lesson-1');
  await page.waitForSelector('.wcard');
  await page.waitForTimeout(600);
  check(await page.$('#anim svg path') !== null, 'stroke animation drawn');
  await page.screenshot({ path: OUT + '/03-lesson-words.png', fullPage: true });
  for (let i = 0; i < 10; i++) { await page.click('#wNext'); }
  check(await page.isVisible('#stepNext'), 'reached last word');
  await page.click('#stepNext');

  step = 'lesson1-grammar';
  await page.waitForSelector('.pattern');
  await page.screenshot({ path: OUT + '/04-lesson-grammar.png', fullPage: true });
  await page.click('.sent .iconbtn >> nth=0');
  check(await lastSaid(page) === '你好！', 'sentence audio: ' + await lastSaid(page));
  await page.click('#stepNext');

  step = 'lesson1-practice';
  await page.click('#qStart');
  let n = 0, kinds = {};
  for (; n < 40; n++) {
    await page.waitForTimeout(350);
    if (await page.$('#qOn')) break;
    const k = await answerQuiz(page, n === 1);
    kinds[k.split(':')[0]] = (kinds[k.split(':')[0]] || 0) + 1;
    if (k.startsWith('no')) { log('answer problem', k); break; }
    if (n === 0) await page.screenshot({ path: OUT + '/05-practice.png', fullPage: true });
    await page.click('#qNext');
  }
  log('question kinds', JSON.stringify(kinds));
  check(!!(await page.$('#qOn')), 'practice finished in ' + n + ' answers');
  await page.screenshot({ path: OUT + '/06-practice-done.png', fullPage: true });
  const srsCount = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('hsk3-state-v1')).srs).length);
  check(srsCount === 11, 'srs has 11 words: ' + srsCount);
  await page.click('#qOn');

  step = 'lesson1-write';
  await page.waitForSelector('[data-wm="sheet"]'); await page.click('[data-wm="sheet"]');
  await page.waitForSelector('#paper canvas');
  check(await page.isVisible('.ords'), 'sheet shows stroke order strip');
  {
    await page.$eval('#ink', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
    const bb = await (await page.$('#ink')).boundingBox();
    await page.mouse.move(bb.x + 30, bb.y + 50); await page.mouse.down(); await page.mouse.move(bb.x + 90, bb.y + 60, { steps: 6 }); await page.mouse.up();
    const n = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hsk3-sheets-v2') || '{}')).reduce((a, r) => a + r.strokes.length, 0));
    check(n === 1, 'freehand stroke saved on ô li sheet: ' + n);
    await page.click('#pUndo');
    await page.screenshot({ path: OUT + '/07a-sheet.png', fullPage: true });
  }
  await page.click('[data-wm="quiz"]');
  await page.waitForSelector('#wbox svg');
  await page.waitForTimeout(800);
  // trace strokes of first character using medians
  const traced = await page.evaluate(async () => {
    const box = document.querySelector('#wbox');
    const ch = document.querySelector('h2 [lang=zh]').textContent;
    const r = await fetch('strokes-1.json').then(r => r.json());
    const d = r[ch]; const rect = box.getBoundingClientRect();
    return { ch, medians: d.medians, rect: { x: rect.x, y: rect.y, w: rect.width } };
  });
  const pad = 8, sc = (traced.rect.w - 2 * pad) / 1024;
  for (const med of traced.medians) {
    const pts = med.map(([x, y]) => [traced.rect.x + pad + x * sc, traced.rect.y + pad + (900 - y) * sc]);
    await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 });
    await page.mouse.up(); await page.waitForTimeout(250);
  }
  await page.waitForTimeout(600);
  const wmsg = await page.textContent('#wmsg');
  check(/Hoàn hảo|Xong/.test(wmsg), 'traced ' + traced.ch + ' → ' + wmsg);
  await page.screenshot({ path: OUT + '/07-write.png', fullPage: true });
  while (await page.$('#wNext')) await page.click('#wNext');
  await page.click('#stepNext');

  step = 'lesson1-speak';
  await page.waitForSelector('#said');
  await page.fill('#said', '你好');
  await page.click('#check');
  check(/100%/.test(await page.textContent('#res')), 'speech compare 100%');
  await page.screenshot({ path: OUT + '/08-speak.png', fullPage: true });
  await page.click('#sNext');
  await page.fill('#said', '他');
  await page.click('#check');
  check(/0%/.test(await page.textContent('#res')), 'mismatch scored low: ' + (await page.textContent('#res')).slice(0, 60));
  while (await page.$('#sNext')) await page.click('#sNext');
  await page.click('#stepNext');
  await page.waitForTimeout(300);
  check(page.url().endsWith('#lesson-2'), 'moved to lesson 2 after finishing: ' + page.url());

  step = 'path';
  await page.goto(BASE + '#path');
  await page.waitForSelector('.lesson');
  check(await page.$$eval('.lesson.done', a => a.length) === 2, 'bài 0 and bài 1 done');
  await page.screenshot({ path: OUT + '/09-path.png', fullPage: true });

  step = 'review';
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('hsk3-state-v1')); for (const c of Object.values(s.srs)) c.d = '2020-01-01'; localStorage.setItem('hsk3-state-v1', JSON.stringify(s)); });
  await page.goto(BASE + '#review'); await page.reload();
  await page.waitForSelector('#rStart');
  check(await page.textContent('#dueBadge') === '11', 'due badge 11');
  await page.screenshot({ path: OUT + '/10-review-home.png', fullPage: true });
  await page.click('#rStart');
  let cards = 0;
  for (; cards < 30; cards++) {
    if (!(await page.$('#show'))) break;
    if (cards === 0) await page.screenshot({ path: OUT + '/11-card-front.png', fullPage: true });
    await page.click('#show');
    if (cards === 0) await page.screenshot({ path: OUT + '/12-card-back.png', fullPage: true });
    await page.click(cards === 1 ? '[data-g="0"]' : '[data-g="2"]');
  }
  check(cards === 12, 'reviewed 11 cards + 1 relearn: ' + cards);
  check(await page.isVisible('text=Bạn đã ôn 12 thẻ'), 'review summary');
  const due = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('hsk3-state-v1')); return Object.values(s.srs).filter(c => c.d <= new Date().toISOString().slice(0, 10)).length; });
  check(due === 0, 'nothing due after review: ' + due);

  step = 'drills';
  await page.goto(BASE + '#drill-listen');
  const locked = await page.isVisible('text=Luyện nghe chưa mở');
  const nQ = locked ? 0 : await page.evaluate(() => 8);
  if (locked) check(await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('hsk3-state-v1')); return new Set(Object.keys(s.srs).map(h => (window.HSK_WORDS.find(w => w.h === h) || {}).ls).filter(Boolean)).size < 2; }), 'listen drill locked only before 2 lessons');
  for (let i = 0; i < nQ; i++) {
    await page.waitForSelector('.opt:not(:disabled), .confetti'); if (await page.isVisible('.confetti')) break; await page.waitForTimeout(400);
    await page.evaluate(() => { const L = window.HSK_LESSONS; const s = window.__said[window.__said.length - 1]; const ex = L.flatMap(l => l.g.ex).find(e => e.t.join('') === s); [...document.querySelectorAll('.opt')].find(o => o.dataset.v === ex.vi).click(); });
    await page.click('#qNext');
  }
  if (!locked) check(await page.isVisible('text=/\\d+\\/\\d+ câu đúng/'), 'listening drill finished');
  await page.goto(BASE + '#drill-write');
  await page.waitForSelector('#wbox svg');
  for (let i = 0; i < 5; i++) await page.click('#skip');
  check(await page.isVisible('text=Đã viết 5 chữ'), 'write drill finishes');

  step = 'words';
  await page.goto(BASE + '#words');
  await page.waitForSelector('.wlist li');
  check(await page.$$eval('.wlist li', a => a.length) === 609, 'all 609 words listed');
  await page.fill('#q', 'cam on');
  check((await page.textContent('#wl')).includes('谢谢'), 'search “cam on” finds 谢谢');
  await page.fill('#q', 'xiexie');
  check((await page.textContent('#wl')).includes('谢谢'), 'search pinyin finds 谢谢');
  await page.fill('#q', '');
  await page.click('[data-lv="3"]');
  await page.waitForFunction(() => document.querySelectorAll('.wlist li').length === 298, null, { timeout: 3000 }).catch(() => {});
  check(await page.$$eval('.wlist li', a => a.length) === 298, 'HSK3 filter count: ' + await page.$$eval('.wlist li', a => a.length));
  await page.click('.wlist li >> nth=0');
  await page.waitForSelector('.sheet');
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/13-word-sheet.png' });
  await page.click('.sheet .close');

  step = 'today-after';
  await page.goto(BASE + '#today');
  await page.waitForSelector('.hero');
  check(!(await page.isVisible('text=Chào mừng bạn')), 'welcome card hidden after progress');
  check((await page.textContent('#streak')) === '1 ngày', 'streak 1 day');
  await page.screenshot({ path: OUT + '/14-today-progress.png', fullPage: true });

  step = 'settings';
  await page.goto(BASE + '#settings');
  await page.waitForSelector('#sGoal');
  await page.selectOption('#sGoal', '45');
  await page.reload(); await page.waitForSelector('#sGoal');
  check(await page.inputValue('#sGoal') === '45', 'goal setting persists');
  await page.screenshot({ path: OUT + '/15-settings.png', fullPage: true });

  step = 'level-test';
  await page.goto(BASE + '#test-1');
  await page.click('#ltStart');
  let lt = 0;
  for (; lt < 60; lt++) {
    await page.waitForTimeout(350);
    if (await page.$('#ltAgain')) break;
    const k = await answerQuiz(page, lt === 2);
    if (k.startsWith('no')) { console.log('answer problem', k); break; }
    await page.click('#qNext');
  }
  check(!!(await page.$('#ltAgain')), 'HSK1 test finished after ' + lt + ' answers');
  check(/9\d%|8\d%/.test(await page.textContent('#lt')), 'score shown: ' + (await page.textContent('#lt h2')));
  await page.screenshot({ path: OUT + '/16-level-test.png', fullPage: true });
  if (await page.$('#ltAdd')) await page.click('#ltAdd');

  step = 'all-lessons';
  // open every lesson, every step, to catch render errors
  for (let id = 1; id <= 55; id++) {
    await page.goto(BASE + '#lesson-' + id);
    await page.waitForSelector('#stepBody > *');
    for (const s of ['grammar', 'practice', 'write', 'speak']) {
      await page.click(`.steps [data-step="${s}"]`);
      await page.waitForSelector('#stepBody > *');
    }
  }
  check(true, 'opened all 55 lessons × 5 steps');

  step = 'library';
  const lib = await page.evaluate(() => window.HSK_LIBRARY);
  for (const st of lib.stories) {
    await page.goto(BASE + '#story-' + st.id); await page.waitForSelector('.page');
    for (let i = 1; i < st.pages.length; i++) await page.click('#pNext');
    await page.click('#pDone'); await page.waitForTimeout(150);
  }
  for (const so of lib.songs) { await page.goto(BASE + '#song-' + so.id); await page.waitForSelector('.sline .kc'); await page.click('#spPlay'); await page.waitForTimeout(400); await page.click('#spPlay'); }
  for (const so of lib.poems) { await page.goto(BASE + '#poem-' + so.id); await page.waitForSelector('.lyric .hv'); }
  check(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('hsk3-state-v1')).lib).length) === lib.stories.length, 'all stories marked read');
  await page.goto(BASE + '#story-rabbit'); await page.waitForSelector('.tok');
  const unglossed = await page.evaluate(async () => {
    const out = [];
    for (const t of document.querySelectorAll('.tok')) { t.click(); const p = document.querySelector('.pop'); if (p && /Chưa có nghĩa/.test(p.textContent)) out.push(t.dataset.t); }
    return out;
  });
  check(!unglossed.length, 'every word in story has a gloss ' + unglossed.join(','));
  await page.click('.tok'); await page.waitForSelector('.pop');
  if (await page.$('.pop [data-add]')) await page.click('.pop [data-add]');

  step = 'notebook';
  await page.goto(BASE + '#notebook'); await page.waitForSelector('.day');
  await page.click('#nbAdd'); await page.fill('#cH', '西红柿'); await page.fill('#cP', 'xī hóng shì'); await page.fill('#cVi', 'cà chua'); await page.fill('#cZh', '我喜欢吃西红柿。');
  await page.click('#cSave'); await page.waitForTimeout(300);
  check(await page.isVisible('.ncard[data-h="西红柿"]'), 'custom word in notebook');
  await page.click('.ncard[data-h="西红柿"]'); await page.waitForSelector('#nNote');
  await page.fill('#nNote', 'tây hồng thị = quả hồng phương tây'); await page.dispatchEvent('#nNote', 'change');
  await page.fill('#nExZh', '西红柿很好吃。'); await page.fill('#nExVi', 'Cà chua rất ngon.'); await page.click('#nExAdd');
  const note = await page.evaluate(() => JSON.parse(localStorage.getItem('hsk3-state-v1')).notes['c-897f-7ea2-67ff']);
  check(note && note.ex.length === 2 && /phương tây/.test(note.note), 'note + 2 sentences saved');
  await page.keyboard.press('Escape');
  await page.goto(BASE + '#notebook'); await page.waitForSelector('[data-rev]');
  await page.click('[data-rev]'); await page.waitForSelector('.flash');
  check(true, 'day review starts');
  await page.goto(BASE + '#today'); await page.waitForTimeout(300);
  check(await page.isVisible('text=Sổ tay hôm nay'), 'today shows notebook card');
  const lc = await page.evaluate(() => document.querySelector('.hero .band').textContent.match(/Đã học (\d+)\/(\d+)/).slice(1));
  check(lc[1] === '609', 'custom word not counted in 609 total');
  await page.goto(BASE + '#write-' + '好'.codePointAt(0).toString(16)); await page.waitForSelector('.legend');
  check(true, 'write page with component legend');

  step = 'phone-dark';
  const ctx2 = await browser.newContext({ ...devices['iPhone 13'], colorScheme: 'dark' });
  await setup(ctx2);
  const p2 = await newPage(ctx2);
  for (const r of ['today', 'lesson-12', 'path', 'words', 'sounds', 'library', 'story-panda', 'poem-moon', 'notebook', 'write-597d']) {
    await p2.goto(BASE + '#' + r); await p2.waitForTimeout(700);
    const of = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(of <= 0, r + ' phone no overflow (' + of + ')');
    await p2.screenshot({ path: OUT + '/p-' + r + '.png', fullPage: false });
  }

  await browser.close();
  console.log('\nERRORS:', errors.length ? '\n' + errors.join('\n') : 'none');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('CRASH', step, e); process.exit(2); });
