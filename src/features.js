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
    return `<path d="${p}" fill="${col}" ${opt.op ? `fill-opacity="${opt.op}"` : ''}/>`;
  }).join('');
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true">${opt.grid !== false ? GRID_SVG(opt.mi) : ''}<g transform="translate(0,900) scale(1,-1)">${paths}</g></svg>`;
}

/* ---------- writing sheet (trang ô li) ---------- */
const SHEET_KEY = 'hsk3-sheets-v1';
let sheetStore = (() => { try { return JSON.parse(localStorage.getItem(SHEET_KEY) || '{}'); } catch { return {}; } })();
function saveSheets() {
  const keys = Object.keys(sheetStore);
  if (keys.length > 40) keys.sort((a, b) => sheetStore[a].t - sheetStore[b].t).slice(0, keys.length - 40).forEach(k => delete sheetStore[k]);
  try { localStorage.setItem(SHEET_KEY, JSON.stringify(sheetStore)); } catch { /* full or unavailable */ }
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
      <div class="ords">${sd.strokes.map((_, i) => `<div class="ord"><div>${charSVG(sd, { upto: i + 1, cur: i, fill: 'light-dark(#8a8a93,#9a9aa4)', mi: false })}</div>${i + 1}</div>`).join('')}</div>
      <p class="small mute" style="margin-top:8px">Nét đỏ là nét viết tiếp theo. Quy tắc chung: trên trước dưới sau, trái trước phải sau, ngang trước sổ sau, ngoài trước trong sau.</p>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="row" style="justify-content:space-between"><h3 style="margin:0">Trang ô li luyện viết</h3><span class="small mute">Hàng 1 tô đậm theo mẫu · hàng 2–3 tô theo nét mờ · các hàng sau tự viết</span></div>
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
  const rec = sheetStore[ch] || (sheetStore[ch] = { strokes: [], rows: paperPrefs.rows, t: Date.now() });
  const drawCells = () => {
    const w = paper.clientWidth || 600;
    const target = { s: 70, m: 96, l: 130 }[paperPrefs.size];
    const cols = Math.max(3, Math.floor(w / target));
    cellsEl.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
    const cells = [];
    for (let r = 0; r < rec.rows; r++) for (let c = 0; c < cols; c++) {
      let fig = '';
      if (r === 0) fig = charSVG(sd, { grid: false, fill: c === 0 ? '#1b1b1f' : '#1b1b1f', op: c === 0 ? 1 : 0.18 });
      else if (r === 1) fig = c % 2 === 0 ? charSVG(sd, { grid: false, fill: '#1b1b1f', op: 0.14 }) : '';
      else if (r === 2) fig = c === 0 ? charSVG(sd, { grid: false, fill: '#1b1b1f', op: 0.12 }) : '';
      cells.push(`<div class="cell"><svg viewBox="0 0 1024 1024" aria-hidden="true">${GRID_SVG(paperPrefs.mi)}</svg>${fig ? `<div style="position:relative;margin-top:-100%;aspect-ratio:1">${fig}</div>` : ''}</div>`);
    }
    cellsEl.innerHTML = cells.join('');
    $('#pInfo', host).textContent = `${rec.rows} hàng × ${cols} ô`;
    sizeCanvas();
  };
  let ctx, W = 0, H = 0;
  const sizeCanvas = () => {
    const r = cellsEl.getBoundingClientRect(); W = r.width; H = r.height;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    redraw();
  };
  const base = () => Math.max(3, W / 150) * ({ s: 0.75, m: 1, l: 1.25 }[paperPrefs.size]);
  const seg = (s, a, b) => {
    ctx.strokeStyle = s.c; ctx.lineWidth = base() * (s.pen ? 0.55 + (b[2] || 0.5) : 1);
    ctx.beginPath(); ctx.moveTo(a[0] * W, a[1] * W); ctx.lineTo(b[0] * W, b[1] * W); ctx.stroke();
  };
  const redraw = () => {
    if (!ctx) return; ctx.clearRect(0, 0, W, H);
    for (const s of rec.strokes) { if (s.p.length === 1) seg(s, s.p[0], s.p[0]); for (let i = 1; i < s.p.length; i++) seg(s, s.p[i - 1], s.p[i]); }
  };
  let cur = null, scrollY0 = null;
  const pt = e => { const r = cv.getBoundingClientRect(); return [+((e.clientX - r.left) / W).toFixed(4), +((e.clientY - r.top) / W).toFixed(4), e.pressure || 0.5]; };
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen' && !paperPrefs.penOnly) { paperPrefs.penOnly = true; const t = $('#penOnly', host); if (t) t.checked = true; toast('Đã nhận Apple Pencil: ngón tay giờ dùng để cuộn trang'); }
    if (paperPrefs.penOnly && e.pointerType === 'touch') { scrollY0 = [e.clientY, window.scrollY]; return; }
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    cur = { c: paperPrefs.ink, pen: e.pointerType === 'pen', p: [pt(e)] };
    rec.strokes.push(cur); seg(cur, cur.p[0], cur.p[0]);
  });
  cv.addEventListener('pointermove', e => {
    if (scrollY0 && e.pointerType === 'touch') { window.scrollTo(0, scrollY0[1] - (e.clientY - scrollY0[0])); return; }
    if (!cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) { const p = pt(ev); seg(cur, cur.p[cur.p.length - 1], p); cur.p.push(p); }
  });
  const end = () => { if (cur) { rec.t = Date.now(); saveSheets(); bump('wr', 0); } cur = null; scrollY0 = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);
  $('#pUndo', host).onclick = () => { rec.strokes.pop(); redraw(); saveSheets(); };
  $('#pClear', host).onclick = () => { rec.strokes = []; redraw(); saveSheets(); bump('wr'); toast('Đã xóa trang, viết lại nào!'); };
  $('#pMore', host).onclick = () => { rec.rows += 2; saveSheets(); drawCells(); };
  $$('[data-grid]', host).forEach(b => b.onclick = () => { paperPrefs.mi = b.dataset.grid === '1'; $$('[data-grid]', host).forEach(x => x.classList.toggle('on', x === b)); drawCells(); });
  $$('[data-size]', host).forEach(b => b.onclick = () => { paperPrefs.size = b.dataset.size; $$('[data-size]', host).forEach(x => x.classList.toggle('on', x === b)); drawCells(); });
  $$('[data-ink]', host).forEach(b => b.onclick = () => { paperPrefs.ink = b.dataset.ink; $$('[data-ink]', host).forEach(x => x.classList.toggle('on', x === b)); });
  $('#penOnly', host).onchange = e => { paperPrefs.penOnly = e.target.checked; };
  drawCells();
  const ro = new ResizeObserver(() => { if (Math.abs((cellsEl.getBoundingClientRect().width) - W) > 2) drawCells(); });
  ro.observe(paper); cleanup.push(() => ro.disconnect());
}
const charCode = ch => [...ch].map(c => c.codePointAt(0).toString(16)).join('-');
const fromCode = s => s.split('-').map(x => String.fromCodePoint(parseInt(x, 16))).join('');
function renderWritePage(code) {
  let ch = ''; try { ch = fromCode(code); } catch { }
  if (!/^[\u3400-\u9fff]$/.test(ch)) { view().innerHTML = '<p>Không tìm thấy chữ này.</p>'; return; }
  const w = W.find(x => x.h.includes(ch));
  view().innerHTML = `<a class="back" href="javascript:history.back()">${ICON.left.replace('<svg', '<svg width="20" height="20"')} Quay lại</a><h1>Tập viết chữ <span lang="zh">${esc(ch)}</span></h1><div id="sheetHost"></div>`;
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
  if (isNew && n.c && !S.srs[n.h]) learn(n.h, true);
  sync.dirtyNotes.add(n.id);
  touch();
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
  const tags = [n && n.img ? 'có ảnh' : '', n && n.ex && n.ex.length ? n.ex.length + ' câu' : '', n && n.note ? 'ghi chú' : '', w.custom ? 'từ riêng' : ''].filter(Boolean).join(' · ');
  return `<button class="ncard" data-h="${esc(h)}"><div class="thumb" lang="zh">${img}</div><div class="nb"><b lang="zh">${esc(h)}</b> ${pyHTML(w.sy)}<div>${esc(w.vi)}</div>${tags ? `<div class="tags">${esc(tags)}</div>` : ''}</div></button>`;
}
function renderNotebook() {
  const groups = dayGroups();
  const total = groups.reduce((a, [, s]) => a + s.size, 0);
  const notes = Object.values(S.notes).filter(n => !n.del);
  const q = normVi(nbUI.q.trim());
  const match = h => { if (!q) return true; const w = WB[h], n = noteFor(h); return h.includes(nbUI.q.trim()) || normVi(w.p).replace(/\s/g, '').includes(q.replace(/\s/g, '')) || normVi(w.vi).includes(q) || normVi(w.hv).includes(q) || (n && normVi(n.note || '').includes(q)); };
  view().innerHTML = `<div class="row" style="justify-content:space-between"><h1 style="margin:0">Sổ tay của tôi</h1><div class="row"><button class="btn pri" id="nbAdd">+ Thêm từ của riêng tôi</button><a class="btn" href="#words">Tra 595 từ HSK</a></div></div>
  <p class="mute">Mọi từ bạn học được tự động ghi vào đây theo từng ngày. Bấm vào một từ để thêm ảnh minh họa, ghi chú ý nghĩa và câu ví dụ của riêng bạn.</p>
  <div class="stats" style="max-width:560px"><div><div class="stat">${total}</div><div class="small mute">từ trong sổ</div></div><div><div class="stat">${notes.filter(n => n.img).length}</div><div class="small mute">ảnh minh họa</div></div><div><div class="stat">${notes.reduce((a, n) => a + (n.ex ? n.ex.length : 0), 0)}</div><div class="small mute">câu của bạn</div></div></div>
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
      ${assetsCap ? `<div class="row"><label class="btn" style="cursor:pointer">${n.img ? 'Đổi ảnh' : 'Thêm ảnh minh họa'}<input type="file" accept="image/*" id="nImg" hidden></label>${n.img ? '<button class="btn" id="nImgDel">Bỏ ảnh</button>' : ''}<span class="small mute" id="nImgMsg"></span></div>` : '<p class="small mute">Thêm ảnh chỉ dùng được khi mở trang bằng tài khoản chủ sở hữu trên claude.ai.</p>'}
      <label for="nNote">Ý nghĩa, cách nhớ của riêng bạn</label>
      <textarea id="nNote" placeholder="Ví dụ: 好 = 女 (phụ nữ) + 子 (con) → có mẹ có con là tốt">${esc(n.note || '')}</textarea>
      <label>Câu ví dụ của bạn</label>
      <div id="nEx">${(n.ex || []).map((x, i) => `<div class="myex">${sayBtn(x.zh)}<div style="flex:1"><div lang="zh" style="font-size:22px">${esc(x.zh)}</div><div class="mute">${esc(x.vi || '')}</div></div><button class="iconbtn" data-del="${i}" aria-label="Xóa câu">${ICON.close}</button></div>`).join('') || '<p class="small mute">Chưa có câu nào. Hãy tự đặt một câu có từ này nhé!</p>'}</div>
      <input id="nExZh" lang="zh" placeholder="Câu tiếng Trung có chứa ${esc(h)}" style="margin-top:8px">
      <input id="nExVi" placeholder="Nghĩa tiếng Việt" style="margin-top:8px">
      <div class="row" style="margin-top:8px"><button class="btn pri" id="nExAdd">Thêm câu</button>${sampleCap ? '<button class="btn" id="nAi">Nhờ Claude gợi ý câu</button>' : ''}<span class="small mute" id="nAiMsg"></span></div>
    </div>`;
    const save = mut => { const cur = JSON.parse(JSON.stringify(ensureNote(h))); mut(cur); saveNote(cur); draw(); };
    $('#nNote', host).onchange = e => save(x => { x.note = e.target.value.trim(); });
    $('#nExAdd', host).onclick = () => {
      const zh = $('#nExZh', host).value.trim(), vi = $('#nExVi', host).value.trim();
      if (!zh) { toast('Hãy viết một câu tiếng Trung'); return; }
      save(x => { x.ex = (x.ex || []).concat([{ zh, vi }]); }); toast('Đã lưu câu ví dụ');
    };
    $$('[data-del]', host).forEach(b => b.onclick = () => save(x => { x.ex.splice(+b.dataset.del, 1); }));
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
        save(x => { x.ex = (x.ex || []).concat(ex); }); toast('Đã thêm ' + ex.length + ' câu gợi ý');
      } catch (e) { $('#nAiMsg', host).textContent = e && e.code === 'not_granted' ? 'Bạn chưa cho phép dùng Claude ở đây.' : 'Chưa gợi ý được, thử lại sau.'; ai.disabled = false; }
    };
  };
  draw();
}
function openCustomForm(prefill = {}) {
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Thêm từ mới"><button class="iconbtn close" aria-label="Đóng">${ICON.close}</button>
    <h2>Thêm từ của riêng tôi</h2><p class="mute small">Từ này sẽ vào sổ tay hôm nay và xuất hiện trong mục Ôn tập từ ngày mai.</p>
    <div class="form">
      <label for="cH">Chữ Hán *</label><input id="cH" lang="zh" value="${esc(prefill.h || '')}" placeholder="Ví dụ: 西红柿">
      ${sampleCap ? '<div class="row" style="margin-top:8px"><button class="btn" id="cAi">Nhờ Claude điền pinyin, nghĩa, Hán Việt</button><span class="small mute" id="cAiMsg"></span></div>' : ''}
      <label for="cP">Pinyin</label><input id="cP" value="${esc(prefill.p || '')}" placeholder="xī hóng shì (cách nhau bằng dấu cách)">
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
  $('#cSave', sh).onclick = () => {
    const h = hanOnly($('#cH', sh).value), vi = $('#cVi', sh).value.trim();
    if (!h) { toast('Cần nhập chữ Hán'); return; }
    if (!vi) { toast('Cần nhập nghĩa tiếng Việt'); return; }
    if (WB[h] && !WB[h].custom) { learn(h, true); ensureNote(h); close(); toast('“' + h + '” là từ HSK, đã thêm vào sổ tay'); openWord(h); return; }
    const zh = $('#cZh', sh).value.trim();
    saveNote({ id: 'c-' + charCode(h), h, p: $('#cP', sh).value.trim(), hv: $('#cHv', sh).value.trim(), vi, c: 1, d: today(), ex: zh ? [{ zh, vi: $('#cZv', sh).value.trim() }] : [] }, true);
    close(); toast('Đã lưu “' + h + '” vào sổ tay'); rerender();
  };
}
