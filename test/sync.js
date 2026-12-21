// Two "devices" share one fake claude db; checks that progress syncs both ways and merges.
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765/';
const HW = process.env.HW_JS;
const store = {}; let writes = 0;
const errors = [];
const check = (c, m) => { console.log(c ? '  ok' : '  FAIL', m); if (!c) errors.push(m); };

async function device(browser, name, readOnly) {
  const ctx = await browser.newContext({ ...devices['iPad (gen 7)'], deviceScaleFactor: 1 });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/hanzi-writer[^/]*\.js/, r => r.fulfill({ path: HW, contentType: 'application/javascript' }));
  await ctx.exposeFunction('__dbGet', p => store[p] ? JSON.stringify(store[p]) : null);
  await ctx.exposeFunction('__dbSet', (p, v) => { store[p] = JSON.parse(v); writes++; });
  await ctx.addInitScript(() => {
    const fake = { speak() {}, cancel() {}, getVoices: () => [] };
    Object.defineProperty(window, 'speechSynthesis', { value: fake });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const db = { doc: p => ({
      get: async () => { const v = await window.__dbGet(p); return { exists: !!v, data: () => Object.freeze(JSON.parse(v)), metadata: { fromCache: false } }; },
      set: async o => { if (window.__ro) throw new Error('PERMISSION_DENIED: viewers cannot write'); await window.__dbSet(p, JSON.stringify(o)); }
    }) };
    const user = { id: async () => 'user-123' };
    window.claude = { use: async n => n === 'db' ? db : n === 'user' ? user : null };
  });
  if (readOnly) await ctx.addInitScript(() => { window.__ro = true; });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(name + ' pageerror ' + e.message));
  return page;
}
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('hsk3-state-v1') || 'null'));

(async () => {
  const browser = await chromium.launch();
  const A = await device(browser, 'A');
  await A.goto(BASE + '#today');
  await A.waitForFunction(() => document.querySelector('#sync').textContent === 'Đã đồng bộ', null, { timeout: 15000 });
  check(true, 'A shows “Đã đồng bộ” with an empty cloud');
  check(writes === 0, 'A wrote nothing on first load (no starter data): ' + writes);

  // A learns lesson 1 via data and a settings change
  await A.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('hsk3-state-v1'));
    const d = new Date(); const t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    for (const h of window.HSK_LESSONS[0].words) s.srs[h] = { i: 1, e: 2.5, r: 1, l: 0, d: t, t: Date.now() };
    s.done[1] = { t: Date.now(), score: 90 }; s.days[t] = { m: 12, n: 30 };
    localStorage.setItem('hsk3-state-v1', JSON.stringify(s));
  });
  await A.reload();
  await A.waitForFunction(() => document.querySelector('#sync').textContent === 'Đã đồng bộ', null, { timeout: 15000 });
  await A.waitForTimeout(500);
  check(!!store['data/users/user-123/profile'] && !!store['data/users/user-123/srs1'], 'A pushed profile and srs1');
  check(Object.keys(store['data/users/user-123/srs1'].srs).length === 11, 'cloud srs1 has 11 words');

  // B: fresh device, same account
  const B = await device(browser, 'B');
  await B.goto(BASE + '#today');
  await B.waitForFunction(() => document.querySelector('#sync').textContent === 'Đã đồng bộ', null, { timeout: 15000 });
  await B.waitForTimeout(300);
  check((await B.textContent('.hero')).includes('Đã học 11/609'), 'B shows 11 learned words from the cloud');
  check((await B.textContent('#dueBadge')) === '11', 'B due badge 11');

  // B reviews 3 cards
  await B.goto(BASE + '#review');
  await B.click('#rStart');
  for (let i = 0; i < 3; i++) { await B.click('#show'); await B.click('[data-g="3"]'); }
  await B.waitForTimeout(2600); // debounce push
  const cloud = store['data/users/user-123/srs1'].srs;
  const moved = Object.values(cloud).filter(c => c.i >= 3).length;
  check(moved === 3, 'B pushed 3 graded cards: ' + moved);

  // A changes a setting meanwhile (offline edit), then comes back → merge both
  await A.evaluate(() => { const s = JSON.parse(localStorage.getItem('hsk3-state-v1')); s.settings.goal = 60; s.setT = Date.now(); localStorage.setItem('hsk3-state-v1', JSON.stringify(s)); });
  await A.reload();
  await A.waitForFunction(() => document.querySelector('#sync').textContent === 'Đã đồng bộ', null, { timeout: 15000 });
  await A.waitForTimeout(500);
  const sa = await state(A);
  check(Object.values(sa.srs).filter(c => c.i >= 3).length === 3, 'A received B’s 3 reviews');
  check(sa.settings.goal === 60, 'A kept its newer setting');
  check(store['data/users/user-123/profile'].settings.goal === 60, 'cloud has newer setting');
  check((await A.textContent('#dueBadge')) === '8', 'A due badge now 8');

  // B gets the setting after reload
  await B.goto(BASE + '#settings'); await B.reload();
  await B.waitForFunction(() => document.querySelector('#sync').textContent === 'Đã đồng bộ', null, { timeout: 15000 });
  await B.waitForTimeout(300); await B.goto(BASE + '#settings');
  check(await B.inputValue('#sGoal') === '60', 'B got goal=60');

  // Both devices edit the same note → both sentences survive (read-merge-write)
  const addEx = async (P, zh) => P.evaluate(zh => { const s = JSON.parse(localStorage.getItem('hsk3-state-v1')); s.notes = s.notes || {}; const n = s.notes['w-4f60'] || { id: 'w-4f60', h: '你', d: '2026-01-01', ex: [] }; n.ex = (n.ex || []).concat([{ zh, vi: '' }]); n.t = Date.now(); s.notes['w-4f60'] = n; localStorage.setItem('hsk3-state-v1', JSON.stringify(s)); }, zh);
  await addEx(A, '你好吗？'); await A.reload(); await A.waitForTimeout(3500);
  await B.evaluate(() => { const s = JSON.parse(localStorage.getItem('hsk3-state-v1')); s.notes = {}; localStorage.setItem('hsk3-state-v1', JSON.stringify(s)); });
  await addEx(B, '你是谁？'); await B.reload(); await B.waitForTimeout(3500);
  const cn = store['data/users/user-123/notes'];
  check(cn && cn.notes['w-4f60'] && cn.notes['w-4f60'].ex.length === 2, 'both devices sentences kept: ' + JSON.stringify(cn && cn.notes['w-4f60'] && cn.notes['w-4f60'].ex));

  // Reset on A must not be undone by B's next sync
  await A.goto(BASE + '#settings'); await A.waitForSelector('#bReset');
  await A.click('#bReset'); await A.click('#bReset'); await A.waitForTimeout(3500);
  await B.goto(BASE + '#today'); await B.reload();
  await B.waitForFunction(() => document.querySelector('#sync').textContent === 'Đã đồng bộ', null, { timeout: 15000 }); await B.waitForTimeout(3500);
  const sb = await state(B);
  check(Object.values(sb.srs).filter(c => !c.del).length === 0, 'B wiped after A reset: ' + Object.keys(sb.srs).length);
  await A.reload(); await A.waitForTimeout(3000);
  const sa2 = await state(A);
  check(Object.keys(sa2.srs).length === 0, 'A stays reset after B synced: ' + Object.keys(sa2.srs).length);

  // No cloud at all → local mode
  const ctx = await browser.newContext();
  await ctx.route(/fonts|jsdelivr|hanzi-writer[^/]*\.js/, r => r.abort());
  const C = await ctx.newPage();
  await C.goto(BASE + '#today');
  await C.waitForTimeout(11000);
  check((await C.textContent('#sync')) === 'Lưu trên thiết bị này', 'without claude: local mode');

  // A viewer who may read but not write (opened through a shared link): no endless "Lỗi đồng bộ".
  const R = await device(browser, 'R', true);
  await R.goto(BASE + '#today');
  await R.waitForTimeout(1500);
  await R.evaluate(() => { location.hash = '#settings'; });
  await R.waitForTimeout(300);
  await R.evaluate(() => { const g = document.querySelector('#sGoal'); g.value = '45'; g.dispatchEvent(new Event('change', { bubbles: true })); });
  await R.waitForFunction(() => document.querySelector('#sync').textContent === 'Lưu trên thiết bị này', null, { timeout: 8000 }).catch(() => {});
  const rs = await R.evaluate(() => document.querySelector('#sync').textContent);
  check(rs === 'Lưu trên thiết bị này', 'read-only viewer falls back to local mode: ' + rs);
  check((await state(R)).settings.goal === 45, 'read-only viewer keeps the change on the device');
  await browser.close();
console.log('\nERRORS:', errors.length ? errors.join('\n') : 'none');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
