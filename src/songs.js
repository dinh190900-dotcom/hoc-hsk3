/* ---------- sing-along player (bài hát) ---------- */
// Melodies in numbered notation (简谱), one string per lyric line, one note per Chinese character.
// 1–7 = scale degrees, ' = octave up, , = octave down, _ = half the length, - = add a beat, . = dotted, 0 = rest.
// Songs without a melody here are chanted to a steady beat (đồng dao).
const MELODY = {
  tigers: { key: 60, bpm: 112, lines: ['1 2 3 1 0 1 2 3 1 0', '3 4 5- 3 4 5-', '5_ 6_ 5_ 4_ 3 1', '5_ 6_ 5_ 4_ 3 1', '2 5, 1- 2 5, 1-'] },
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
  const ytSaved = (S.lib || {})['yt-' + so.id];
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
      <p class="small" style="margin:10px 0 0;opacity:.92">${tl.sung ? 'Giai điệu do trang tự chơi (bản tham khảo đơn giản). Chữ sáng lên đúng lúc bạn cần hát.' : 'Bài này là đồng dao: đọc theo tiếng gõ nhịp, mỗi tiếng gõ là một chữ. Muốn nghe giai điệu gốc, mở YouTube.'}</p></div>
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
    S.lib = S.lib || {}; S.lib['yt-' + so.id] = v.slice(0, 300); touch('profile'); toast('Đã lưu video cho bài này'); rerender();
  };
  if ($('#ytDel')) $('#ytDel').onclick = () => { S.lib['yt-' + so.id] = 0; touch('profile'); rerender(); };
  $('#pDone').onclick = () => { stop(); markRead(so.id); bump('n'); toast('Giỏi lắm! 很棒！'); location.hash = '#library'; };
}
