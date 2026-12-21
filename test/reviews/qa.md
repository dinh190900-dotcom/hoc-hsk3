# Adversarial QA review — Học HSK3 (iPad / iOS Safari focus)

Reviewer: QA agent · 2026-12-20 · build in /home/user/hsk/app (app.js 1878 lines)
Repro scripts: `/tmp/claude-0/s/708409828729/scratchpad/qa/t*.js` (run with `node <file>`; they use `h.js` in the same folder,
which does the same Hanzi Writer routing and speechSynthesis stub as test/e2e.js). The server must be up on :8765.
I re-ran every CONFIRMED item against the latest app.js before writing this report.

## Scores

| Area | Score | Why |
|---|---|---|
| Stability | 7/10 | No JS errors on the normal flows, double taps, back/forward or 2000-word load. One null entry in saved data blanks the whole app, and the Today page goes stale after midnight. |
| Data safety | 4/10 | Writes to localStorage fail silently once the quota is full. "Reset" and note edits get overwritten by the other device. Handwriting sheets are evicted just by viewing pages. Reviews drop the "learned on" date. |
| iPad/iOS compatibility | 3/10 | All theme colours use `light-dark()`, which needs Safari 17.5. On iPadOS 15–17.4 the header, primary buttons and tab bar have no background. Ink misaligns after rotation, a two-finger touch draws a zigzag line, and finger swipe does not turn story pages. |
| Performance | 8/10 | With 2000 words + 1405 custom notes and a 4× CPU throttle: #notebook takes 163–227 ms, search 125 ms per keystroke, #words 717 ms, 86 ms per graded card. Acceptable; #words and grading are the hot spots. |

## Findings (ranked)

### CRITICAL

**C1. Theme colours vanish on iPadOS/iOS < 17.5 because `light-dark()` has no fallback (CONFIRMED by simulation)**
- style.css:3–23 (all 21 colour tokens) and :117. Also app.js:408 (`fill: 'light-dark(#8a8a93,#9a9aa4)'` on the stroke-order SVG).
- Repro: `node t8_ld.js`. It serves style.css with `light-dark(` renamed to an unknown function. A Safari build without
  `light-dark()` treats it the same way: a custom property holding an unknown function is "invalid at computed-value time".
- Observed: `#top`, `.btn.pri`, `.band` and `#dueBadge` all get `backgroundColor=rgba(0,0,0,0)`, while their text stays
  `#fff`. So the header and logo text are white on white. The welcome screen's main button ("Bài 0: Phát âm") and the
  "Hôm nay" card text are invisible. The tab bar is transparent and overlaps the content.
  Screenshot: test/reviews/qa-light-dark-fallback.png. iPads stuck on iPadOS 15/16 (e.g. iPad 5th gen, iPad Pro 2015)
  and anyone who has not updated to 17.5 get this.
- Expected: a readable light theme on any Safari 15+.
- Fix: put plain light values in `:root{--red:#d62828;…}`. Then add
  `@supports (color: light-dark(#000,#fff)) { :root{ --red: light-dark(#d62828,#ff5a4e); … } }`, or use the classic
  `@media (prefers-color-scheme: dark){:root:not([data-theme=light]){…}}` override. In app.js:408 use
  `fill:'var(--mute)'` (or a fixed grey) instead of an inline `light-dark()`.

**C2. Progress is lost silently once localStorage is full; handwriting sheets share and fill that quota (CONFIRMED)**
- app.js:89 `saveLocal()` and app.js:367 `saveSheets()` both swallow `QuotaExceededError`. The sheet store keeps up to
  40 pages of raw pen points.
- Repro: `node t4_quota.js`. A realistic full practice page (42 cells × 6 strokes × 40 pen points) is 236 KB of JSON.
  Chromium's quota (Safari's is also about 5 MB) is full after 20 such pages. With the quota full, add a word to review:
  the badge shows 1 and the toast says "Đã thêm vào ôn tập hôm nay". After a reload, the badge is 0 and `hsk3-state-v1`
  is `null`.
- Expected: progress is never dropped silently; old ink is evicted first.
- Fix: (a) In `saveLocal`, catch the error, delete the oldest sheets, retry, and if it still fails show a persistent
  "Bộ nhớ đầy" warning. (b) Store sheets in IndexedDB, or cap them by bytes rather than count. Quantize points to
  3 decimals, store pressure only for pen strokes, and use a flat array. (c) Never let sheet storage share a failure path
  with the main state.

### MAJOR

**M1. Ink lands in a different cell (or is clipped) after rotating the iPad or changing cell size (CONFIRMED)**
- app.js:437 (`cols = floor(w/target)` is recomputed on every resize) together with app.js:470 (points stored as a
  fraction of the canvas width).
- Repro: `node t1_ink.js`. Draw in cell row 3, column 2 in portrait (7 columns), then rotate to 1080×810: the ink is now
  in row 4, column 3, 33 px off-centre (9 columns). Choosing "To" moves it to row 2, column 1; "Nhỏ" moves it to row 4,
  column 3. Ink in the bottom rows falls below the canvas in landscape, because H shrinks from 6/7·W to 6/9·W, and
  disappears.
- Expected: each stroke stays in the cell it was written in.
- Fix: save `cols` in `rec` the first time ink is drawn and keep that column count, scaling the cells to the new width.
  Alternatively, store points as (row, col, x, y inside the cell) and re-project them. Clear-or-keep could be asked when
  the size changes.

**M2. Every review drops the word's "learned on" date, so the notebook's day groups empty into "Trước đây" (CONFIRMED)**
- app.js:250–257: `schedule()` returns `{i,e,r,l,d,t}` without `f`. gradeCard (app.js:1565) replaces the card with it.
  "Học lại từ đầu" (app.js:1795) also writes a card without `f`.
- Repro: `node t2_f.js`. Five words learned on 18/12. After grading three of them "Nhớ", the notebook shows
  "Thứ sáu 18/12 · 2 từ" plus "Trước đây · 3 từ".
- Expected: the words stay under the day they were learned. This is the core of the "sổ tay theo ngày" feature.
- Fix: in `schedule`, `return { ...c, i, e, r, l, d, t }` (or carry `f: c.f`). Do the same in sReset. To recover cards
  already damaged, read `f` from `S.notes[...].d`, or from the first day's lesson, when it is missing.

**M3. "Xóa toàn bộ tiến độ" comes back from the other device (CONFIRMED)**
- app.js:1863 (`S = fresh(); touch(...DOCS)`) and the add-only merge in mergeSrs/mergeProfile (app.js:98–127).
- Repro: `node t3_sync.js`. Device A resets and the cloud drops to 0 words. Device B taps "Đồng bộ ngay" and the cloud
  is back to 10 words with lesson 1 done. A syncs and has its 10 words back. The settings text promises
  "trên mọi thiết bị đồng bộ".
- Expected: a reset wins over older data everywhere.
- Fix: store a `resetT` epoch in the profile. On merge, if `remote.resetT > local.resetT`, wipe local first and ignore
  any srs, notes or days entry with `t < resetT`. The same idea, a per-entry tombstone `{del:1,t}`, fixes word deletion:
  `delete S.srs[h]` at sDel is also resurrected by the other device's copy.

**M4. Concurrent edits: one device's notebook sentences are lost for good; pushes overwrite the cloud without merging (CONFIRMED)**
- app.js:206 `push()` writes whole docs (`notes`, `srsN`) without pulling first. mergeSrs (app.js:116) is
  last-writer-wins per whole note.
- Repro: `node t3_sync.js` (second part). A and B both have the app open. A adds the example sentence "你，A设备的句子。"
  and B adds "你，B设备的句子。" to the same word. The cloud and then A's local copy keep only B's sentence; A's sentence
  is gone everywhere. With different words, the cloud also loses A's note until A happens to sync again (pull only runs
  when the app is shown again after more than 60 s).
- Expected: both sentences kept.
- Fix: do pull → merge → push inside `push()`, at least for `notes`. Merge notes field by field: union `ex` by text,
  last-writer-wins per scalar field with a per-field `t`.

**M5. Just looking at 40 characters evicts real handwriting (CONFIRMED)**
- app.js:433 creates an empty `sheetStore[ch]` with a fresh `t` on every visit to a write page. saveSheets (app.js:367)
  keeps the 40 newest pages by `t`.
- Repro: `node t14_evict.js`. Write on 好, open 41 other #write-xxxx pages without writing, then draw one stroke: the
  store holds 40 entries, only 1 has ink, and 好 is gone.
- Fix: create `rec` lazily on the first stroke, or skip records with `strokes.length === 0` when saving and evicting.

**M6. A second finger or palm on the writing paper draws a zigzag across the page (CONFIRMED)**
- app.js:471–481: pointerdown/pointermove ignore `pointerId`. The second pointerdown replaces `cur`, and moves from both
  fingers are appended to the same stroke.
- Repro: `node t10_multi.js` (two CDP touches). The stroke's x values alternate 0.70/0.14 across the sheet.
- Expected: only the first pointer draws, and a second touch (pinch or palm) is ignored or cancels the stroke.
- Fix: store `cur.id = e.pointerId`. In pointerdown, `if (cur) return`. In pointermove/up, `if (e.pointerId !== cur.id) return`.

### MINOR

**m1. Swiping a story page with a finger does nothing on touch devices (CONFIRMED in Chromium touch emulation)**
- app.js:609. The swipe relies on pointerup, but a touch pan sends `pointercancel` (logged:
  `pointerdown:touch, pointercancel:touch`), so the page stays at "Trang 1/7". `node t9_swipe.js`.
- Fix: add `touch-action: pan-y` on `.page`, or use touchstart/touchend for the swipe.

**m2. "Hôm nay" goes stale across midnight and when the app is resumed (CONFIRMED)**
- With the app opened at 23:58 and 6 words due on 21/12, at 00:03 the page still shows 20/12, the due badge is 0 and the
  greeting is "Chào buổi tối"; #review shows 6 due. `node t11_midnight.js`. The visibilitychange handler (app.js:222)
  only pulls when sync is ready and never re-renders locally. An iPad Home-Screen app resumed in the morning therefore
  shows yesterday.
- Fix: on `visibilitychange` → visible, and once a minute, re-render (softRerender) if `today()` has changed.

**m3. One `null` entry in saved notes or srs blanks the app (CONFIRMED)**
- normalize (app.js:79) checks only the top-level types. Storing `notes:{a:null}` or `srs:{"你":null}` gives
  `TypeError … reading 'del'/'d'` and an empty Today, Review and Notebook (`node t12_corrupt.js`). A remote doc with a
  null makes `applyMerge` throw, and `initSync` then falls back to "Lưu trên máy" with no visible error. Also,
  unparsable JSON (loadLocal, app.js:87) is replaced by `fresh()` and overwritten on the next save, with no backup copy.
- Fix: filter out non-object entries in normalize/applyMerge. When parsing fails, copy the raw string to
  `hsk3-state-v1.corrupt` before starting fresh.

**m4. "Quay lại" on the write page uses `javascript:history.back()` and leaves the app on a deep link (CONFIRMED)**
- app.js:504. When #write-597d is opened directly, tapping Quay lại navigates to `about:blank`. Inside the claude.ai
  iframe this can navigate the parent page back.
- Fix: `if (history.length > 1 && cameFromApp) history.back(); else location.hash = '#notebook'`, or link to the word's
  lesson or notebook.

**m5. The backup textarea uses 13 px, so iOS zooms when it is focused (CONFIRMED computed style; zoom is Safari-only)**
- style.css:250 `textarea.backup{font:13px…}`. It is the only input under 16 px (17 inputs scanned, `t15_inputs.js`).
  Fix: use font-size 16 px.

**m6. The bottom sheet's `max-height:88vh` combined with the on-screen keyboard (SUSPECTED, Safari-only)**
- style.css:224–225. iOS `vh` is the large viewport, and a fixed sheet does not shrink when the keyboard opens, so
  "Lưu vào sổ tay" in the custom-word form can sit under the keyboard or the Safari toolbar.
  Fix: use `max-height:88dvh` with a vh fallback, and call `scrollIntoView({block:'center'})` on input focus.

**m7. Speech on iOS may stay silent (SUSPECTED, Safari-only)**
- app.js:285 calls `speechSynthesis.cancel()` and then `speak()` right away; WebKit is known to drop an utterance spoken
  straight after cancel. Auto-play from `setTimeout` (listen cards, a2h/tone questions) without a prior user gesture,
  e.g. a cold start on #review, is blocked.
  Fix: call `speak()` only if `speaking || pending`, otherwise skip the cancel; unlock with an empty utterance on the first tap.

**m8. Study minutes are under-counted when two devices are used on the same day (code review)**
- app.js:106 merges `days[d].m` with `Math.max`: 20 min on the iPad plus 15 min on the iPhone shows 20.
  Fix: keep per-device counters `m_<deviceId>` and sum them.

**m9. Performance hot spots with large data (measured, 4× CPU throttle, 2000 words + 1405 custom notes, 449 KB state)**
- Grading a card takes 86 ms. gradeCard calls touchSrs, bump('rv') and bump('n'), which means three
  `JSON.stringify(S)` + `setItem` per tap. #words takes 717 ms for 6107 nodes. Notebook search is 125 ms per keystroke
  with no debounce.
  Fix: coalesce saveLocal with a microtask or rAF flag, debounce the search by 150 ms, and virtualize or paginate #words.

## Checked and OK (no bug found)
- Rapid double taps on "Tiếp tục" (quiz) and on the grade buttons: no double answers and no skipped cards (t6, t7).
  The Space key on a focused "Tiếp tục" advances exactly one question.
- Back/forward during a lesson quiz: no errors, the lesson re-renders. Popovers and sheets close on navigation.
- No JS errors in any test above apart from m3. `getCoalescedEvents` (missing in Safari) is feature-checked.
  `ResizeObserver` and `aspect-ratio` are fine on iPadOS 15+. `:has()` is cosmetic only.
