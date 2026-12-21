# Cross-review judge — HSK1–3 app for a Vietnamese beginner on iPad

Judge: independent second opinion, 2026-12-20, current build (app.js 1994 lines).
Method: re-ran the QA repro scripts against the current build (copies with the store key changed to `hsk3-sheets-v2`, in
`/tmp/claude-0/s/708409828729/scratchpad/judge/qa/`; new t1b_ink.js and t3b_notes.js). Wrote my own probes j1–j7.js
plus content.js / prog.js in `/tmp/claude-0/s/708409828729/scratchpad/judge/`. Inspected the generated `app/data.js` and
`app/library.js`. Re-ran `test/bench.js` and wrote its output to `.../judge/bench-out/`.
Note: `test/bench-out/report.md` is stale. It says 97/100, with S7=0 and B9=50. A fresh run scores **100/100**.

## 1. Status of every finding

Legend: **F** = fixed and verified, **P** = partial, **N** = not fixed, **R** = rejected.

### QA (qa.md)
| # | Status | Evidence in the current build |
|---|---|---|
| C1 light-dark() | F | No `light-dark(` in style.css or app.js. Plain `:root` light values, a `prefers-color-scheme` override and `[data-theme]` overrides. Dark screenshots of the grammar, write and today pages look correct, and a contrast probe over 8 routes finds no text below 3:1. Nothing in the app ever sets `data-theme`, so those rules are dead code (harmless). |
| C2 quota loses progress | F | t4_quota: the badge is 1 before the reload and still 1 after it, and the state is stored. saveLocal deletes the sheets and retries, and sheets have a 1.5 MB budget. Caveat: it deletes *all* handwriting at once, only shows a toast, and still uses localStorage rather than IndexedDB. |
| M1 ink moves cell on rotate | F | t1b_ink (pixel centroid): the ink stays centred in a cell (offset ≤1 px) at every size and orientation, and returns to [3,2] in portrait. Design choice: ink *reflows* by cell index (it shows at [2,5] in landscape). It can land on the faded model row, and a stroke that starts across a cell border can split from its glyph. |
| M2 `f` dropped by reviews | F | t2_f: still "18/12 · 5 từ" after 3 reviews, and `f` is kept. sReset keeps `f` too. |
| M3 reset resurrected | F | t3_sync: after B syncs, the cloud has srs 0 and done {}, and A stays at 0. Uses resetT plus dropBefore. Custom-word delete now writes a tombstone. |
| M4 concurrent notes lost | F | t3b_notes: both sentences survive on the cloud and on A. push() is read-merge-write, and ex entries merge by key `k`. |
| M5 viewing evicts ink | F | t14_evict: 2 entries are stored, both with ink, and 好 is kept. Empty records are never stored. |
| M6 2nd finger zigzag | F | t10_multi: 1 stroke with constant x. The `cur`/`curId` guard works. |
| m1 story swipe | F | t9_swipe: Trang 1→2 (pointerup now arrives, because `.page{touch-action:pan-y}`). |
| m2 stale after midnight | P | Re-renders when the app becomes visible again and the day has changed (the iPad resume case). If the app stays open across midnight, t11 still shows 20/12 and badge 0 at 00:03. |
| m3 null entry blanks app | P | t12: all 10 corruptions render without errors (objOf filter). Unparsable JSON is still replaced by fresh() with no `.corrupt` backup. |
| m4 history.back deep link | F | t13: "Quay lại" on a deep link goes to #notebook. |
| m5 13px textarea | F | t15: no input is under 16 px. |
| m6 88vh sheet vs keyboard | N | Still `max-height:88vh` (no dvh, no scrollIntoView). |
| m7 iOS speech after cancel | N | say() still calls cancel() and then speak() straight away, with no unlock utterance. Still unverifiable without WebKit. |
| m8 minutes max-merged | N | mergeProfile still takes `Math.max` for days.m. |
| m9 perf hot spots | N | t5_perf at 4× CPU: 74 ms per graded card (3 saves per tap), #words 523 ms, search 137 ms per keystroke with no debounce. Acceptable, unchanged. |

### UX (ux.md)
| # | Status | Evidence |
|---|---|---|
| N1 note loses typing | F | j1: the note is saved, the second field keeps "我爱西红柿。" and keeps focus, and both are stored. |
| N2 thin grammar, no pinyin | P | Every Chinese run in expl and pattern now has ruby pinyin (`es`/`ps`: 342 segments, 0 bare). A "Lỗi người Việt hay mắc" block exists, but only for **L1–14** (19 items). There are none for HSK2–3 (了/过/比/把/补语). There are no "Mở rộng" labels. The inline pinyin has 18 errors (see §2). |
| N3 day 1 overloaded | P | Bài 0 is task 1 ("khoảng 15 phút"). The write step requires 6 characters and the rest are optional. Lessons are still not split across days, and steps show no minute estimates. New bug: finishing only Bài 0 marks the lesson as done for the day (§2). |
| V1 unknown distractors | P | j4: none of the 12 L1 quiz questions has a Chinese option outside L1 (`distractors` prefers seen lessons). The "Nghe và chọn" options still have no pinyin at HSK1. |
| V2 listening drill day 1 | P | Locked until 2 lessons are done. renderListenDrill still pads up to 12 sentences from *unlearned* lessons (app.js:1693). |
| V3 sheet row labels | F | The new label matches the grid. |
| V4 no feedback on sheet | F | The write step opens on "Máy chấm nét", and "Trang ô li" is the second tab. |
| V5 speak homophones | F | Toneless pinyin comparison per character (app.js:1525). |
| V6 custom word form | F | Autofill plus "Từ này đã có trong Bài 9". `xi1 hong2 shi4` → `xī hóng shì`, and `lv4 nv3` → `lǜ nǚ`. There is a handwriting-keyboard hint. Unspaced `xi1hong2shi4` is saved raw. |
| V7 technical messages | F | The image owner message is gone. The label reads "Lưu trên thiết bị này". |
| V8 的/很 explained late | P | 很 is taught in L1 with a ❌/✅ note. 的 is still used from L2 and explained only in L40. |
| M1 4 start buttons | P | The red card no longer has a lesson button, but 4 "start" buttons remain (Bắt đầu Bài 0 / Vào thẳng Bài 1 / Bắt đầu ×2). |
| M2 hero whitespace | N | today-fresh.png: the red card is about 560 px tall with a large empty area. |
| M3 pinyin 13px | P | Sentence rt is 16 px at ≥700 px. Inline rt in explanations and patterns is still 13 px. No size setting. |
| M4 "½" unlabeled | F | Labelled "Chậm". |
| M5 keyboard hint on iPad | F | `@media (hover:none){.kbhint{display:none}}`. |
| M6 "Ôn thêm 20 từ" | N | Still shown next to "Ôn N từ" (app.js:1606). |
| M7 test leaks Hán Việt | F | v2h hides Hán Việt when `opt.test`. |
| M8 popover covers buttons | F | j6: the popover sits at y 76–226 and covers no button. |
| M9 song comma spacing | N | song-tigers.png: "，两" still sticks to the next character with uneven gaps. |
| M10 你/他 "hội ý" | P | Both are now pictophonetic. 尔 still has an empty meaning. |
| M11 tone 4 "gần dấu huyền" | N | Same text (app.js:1787). |

### Content (content.md)
A1–A25: **all 25 F**, checked in the generated data (content.js). Examples: 面包/面条 = miến bao/miến điều. The 也 note is
rewritten. No 主语 in patterns. 去过 = qù guo. 做不完 = bu. 一个 = **yí** in all 18 places, with 0 left over. 找/喝/下不到 = bu.
种 zhòng. 长 zhǎng ×2. 地上 dì. 打老虎 = dǎ lǎo hǔ. 数 shǔ, 一 yi. 门儿 ménr, 点儿 diǎnr. 星星 xīng xing. 运气 yùn qi.
叽里咕噜 jī li gū lū. "Làm cỏ lúa". cat = "HSK1–2". 把 in L34.
Level progression (§C): **P**. 很→L1, 这→L2, 有/在→L4. 说 L8, 哪儿/这儿 L11, 一点儿 L10, 往 L20, 一下/等 L28 have been
added, and 祝/可以/难/银行/位/种/地铁 no longer appear early. Still 22 example tokens appear before the lesson that teaches
them, 13 of them more than 2 lessons early: L4 孩子(L15), L4 都(L13), L6 分(L54), L23 有点儿(L31), L10 漂亮(L13), …
§B suggestions were mostly not applied. The crow story is still lv2, and L26 still says 一个手表. That is fine, because
they were suggestions.

**Totals (65 items): FIXED 46 · PARTIAL 11 · NOT FIXED 8 · REJECTED 0.**
QA: 11/2/4. UX: 10/8/4. Content: 25 F + 1 P.

## 2. Judging the reviewers

**False positives.** None outright. Every CONFIRMED QA repro reproduced on the old build, as its numbers show, and the
content errors check out against standard dictionaries (yí ge, xīngxing, yùnqi, jīligūlū, 麵 → miến).

**Severity too high:**
- QA C2 "critical": it needs about 20 full pages of pen ink before the quota fills. For a beginner this is **major**.
- UX N2 "nghiêm trọng": thin grammar is a quality problem, not a blocker. It belongs under **vừa**.
- Content A24 (the "HSK1" label) and A4 (a stray 主语) are style issues, not errors.
- QA m6 and m7 are SUSPECTED and Safari-only. They were reported fairly, but nobody can confirm them in Chromium.

**Issues that all reviewers missed or that the fixes introduced (verified unless marked):**
1. **Inline pinyin in grammar explanations has 18 tone errors** (new with the fix). `build.py:zh_segments` calls
   `sent_pinyin([part])` on a whole Chinese run as one token. Because of that, `fix_yi_bu`, `ERHUA`, the neutral-tone
   overrides and the per-word lookup in `wmap` never apply. Examples:
   - 一 shown as yī: 一千 yī qiān, 一本书 yī běn, 一件 yī jiàn, 一双 yī shuāng, 一顶, 三点一刻 yī kè, 拿一下 yī xià, 一万 yī wàn.
   - 个 shown as gè: 一个小时, 两个人, 有一个超市, 帮个忙.
   - Other errors: **他说得很好 shuō dé**, **我去过中国 qù guò** (the A5 error comes back here), 做不完 zuò **bù** wán and
     看不见 **bú** jiàn (A6 comes back), 好一点儿 yì diǎn **ér**, 有点儿疼 …ér, 头发很长 tóu **fà**.
   A beginner copies these exactly.
2. **Today marks the lesson as done after Bài 0 only.** j4: after `markStep(0,'sounds')`, task 2 shows "Đã học bài mới hôm
   nay · Đủ cho hôm nay rồi!" before Bài 1 was even opened. Cause: markStep → bump('st'), and renderToday uses
   `rec.st > 0` (app.js:1137). Finishing step 1 of any lesson also counts as "learned".
3. **A deleted custom word that is added again never enters review.** j5: the srs entry stays as the tombstone
   `{del:1,d:'9999-12-31'}` and the badge stays 0. Cause: `saveNote` (app.js:706) checks `!S.srs[n.h]`, and the tombstone
   is truthy.
4. **两只老虎 melody is wrong.** In MELODY.tigers the last line is `2 5, 1-`. Frère Jacques ("ding dang dong") is
   **1 5, 1**. Line 1 also adds a rest beat after each 4-note bar (5/4 instead of 4/4). Benchmark C9 only counts notes, so it
   cannot catch this.
5. **YouTube link changes don't sync.** `mergeProfile` builds `lib = {...remote, ...local}`, so local always wins. A link
   edited or deleted (set to 0) on one device never replaces the old link on another device. Found by code review.
6. **numToMarks** ignores unspaced input (`xi1hong2shi4`, `hua1r`) and saves the digits as they are (j1).
7. **iPadOS 15:** `body{overflow-x:clip}` needs Safari 16, so iPadOS 15 has no horizontal clipping. QA targeted iOS 15
   but missed this. Not verified in WebKit.
8. **Some "Lỗi hay mắc" examples are overstated.** These are grammatical, with another meaning or a colloquial sense:
   - 谁是他？ ("which one is him")
   - 我去北京坐飞机 ("go to Beijing to catch a plane")
   - 这个是多少钱 (colloquial)
   - 很漂亮的 (fine as an emphatic predicate)
   Better framing: "khác nghĩa" or "không tự nhiên" rather than ❌.
9. **Song player, minor:**
   - Finishing the song *and* tapping "Đã thuộc" both call bump('n'), which inflates the daily count.
   - The spoken guide waits for a time estimate rather than `onend`, so a slow voice can overlap the melody (suspected).
   - Web Audio is muted by the hardware silent switch on iPhones and older iPads, while TTS is not (suspected; a hint is
     worth adding).
   Verified working (j2):
   - Karaoke highlight is in step with the notes: 0两 1只 2老 3虎, a rest, then 4两…
   - The button switches to "Dừng". Navigating away stops playback and clears the highlight.
   - The chant mode highlights.
   - `javascript:` URLs are rejected. youtu.be links are saved and then deleted correctly.

## 3. Judging the benchmark (test/bench.js)

**Meaningful:**
- The route, step and sheet sweeps with error capture (S1–S4)
- The seeded monkey test (S5)
- Booting from corrupted storage (S6)
- CDN-down handling (S7)
- Heap growth (S9)
- Data completeness (C1–C7)

**Gamed or too lenient:**
- **B9:** the comment says "≤ 10 new words", but the check is `≤ 12`. The stale report shows 50 for the same 11 words, so
  the threshold was loosened to pass. B10 says "8–14" in the comment and checks ≤ 15.
- **C8** ignores words used 1–2 lessons early, and its ×4 penalty still gives 95 with 13 violations. A strict version
  (prog.js) finds 22.
- **C3** only checks syllable counts, and **C9** only checks note counts. Neither checks correctness, which is why the
  wrong 两只老虎 notes and 18 wrong inline tones pass at 100.
- **B1** uses 40 px (Apple's guideline is 44 pt), skips any control inside p, dd or .small, and only covers 12 routes.
- **B2** counts elements rather than characters and never measures `rt`, so pinyin size (UX M3) is not covered.
- **B5** only checks `.zhl` on 4 pages. Explanation and pattern ruby are not covered.
- **S10** only tests adding a word. Reset, delete, concurrent edits and the YouTube link are not covered, even though they
  are exactly the QA M3/M4 bugs.
- Ceiling effect: the build scores 100/100 while real bugs remain, so the benchmark no longer tells builds apart.

**Missing dimensions, with concrete checks to add:**
1. **Pinyin lint (C10):** over *every* displayed ruby, including `es`, `ps`, `mx`, ex and library:
   - 一 before a tone-4 syllable or 个 → yí; 一 before tone 1/2/3 → yì, except after 第/十/月 or before a numeral.
   - 不 before tone 4 → bú.
   - 个 after a numeral or demonstrative → ge.
   - No `ér` after a character (erhua).
   - 得 after a verb → de; 过 as the experiential particle → guo.
   - A golden list of the 25 content fixes as regression assertions.
2. **Melody golden test (C11):** check MELODY pitches against reference jianpu, and check that bar lengths are integers.
3. **Sync scenarios (S11):**
   - Reset on A, then sync B, then the cloud is empty (t3_sync).
   - Concurrent example sentences on the same word: both are kept (t3b_notes).
   - Delete, re-add and review a custom word.
   - Change a YouTube link on A: B sees it.
   - Minutes from two devices are summed.
4. **Storage stress (S12):** fill the quota (t4_quota), then progress survives a reload.
5. **Time (S13):** use `page.clock` to cross midnight while the app is open, and resume 2 days later.
6. **Touch (S14):** two-finger draw (t10), touch swipe (t9) and rotation ink (t1b) as pass/fail checks.
7. **Beginner journey (B11):** simulate day 1 (Bài 0, then Bài 1). Assert that Today never says "Đủ cho hôm nay" before
   step 5 of Bài 1, and estimate the minutes for day 1 (target ≤ 35).
8. **Perf at scale (S8b):** 2000 words with a 4× CPU throttle. Thresholds: #words ≤ 400 ms, grade ≤ 50 ms, search
   ≤ 50 ms.
9. **WebKit run:** run bench under Playwright WebKit (not installed here), so the iOS findings become measurable.
10. **Dark contrast (B12):** WCAG check of text contrast in dark mode on 10 routes (probe in j3.js).
11. Report per-category raw failures, and lower the 100 ceiling, for example with a geometric mean or by capping any
    category at 90 while a P1 check fails.

## 4. Scorecard (current build)

| Area | Score | Why |
|---|---|---|
| Stability | **8.5** | No JS errors anywhere (bench S1–S7, QA scripts, my probes). Survives corrupt state. Remaining bugs are logic bugs (Today after Bài 0, tombstone). |
| Data safety | **7.5** | Quota, reset, concurrent notes and eviction are fixed. Minutes are under-counted, library links are local-wins, a corrupt file gets no backup, a full quota wipes all ink. |
| iOS/iPad compatibility | **7** | The light-dark breakage, multi-touch, swipe, rotation and 16 px inputs are fixed. dvh, speech unlock, overflow-x:clip and the silent switch remain, and nothing has been tested on real WebKit. |
| Performance | **8** | p95 navigation 73 ms. Large data is acceptable but not optimised (74 ms per grade, 523 ms for #words). |
| Content accuracy | **8** | All 25 audited errors are fixed. 18 new inline pinyin errors and 4 overstated ❌ examples were introduced. 22 tokens still appear before they are taught. |
| Beginner-friendliness | **7** | Bài 0 first, gentle distractors, pinyin everywhere, ❌/✅ notes for HSK1. Day 1 is still long, the Today bug can end day 1 after Bài 0, and HSK2–3 have no error notes. |
| Writing practice | **8.5** | Stroke checker first, then the sheet, 6 required characters, robust ink. One caveat: reflow can put ink on the model row. |
| Library/Songs | **7.5** | Real sing-along with karaoke, speeds, per-line singing and saved YouTube links. One wrong melody, only 4 of 8 songs have a melody, no embedded video, comma spacing. |
| Notebook | **8** | N1 fixed, autofill, numeric pinyin, merge by key. The re-add bug and unspaced pinyin remain. |

**Verdict:** **stable enough for daily use.** No crashes, and the data-loss paths found by QA are closed. It is
**suitable for a total beginner with two caveats**: fix the inline-pinyin errors (beginners copy them) and the
"Đủ cho hôm nay" after Bài 0 (it can make day 1 end before Bài 1). Both are small fixes.

## 5. Top 8 remaining improvements (priority order)

1. **`build.py:zh_segments`.** Segment each Chinese run into words first, using max-match against `wmap`/`ERHUA`/`PROPER`,
   for example `toks = maxmatch(part)`. Then call `sent_pinyin(toks)`, which applies `fix_yi_bu`, and split the result
   back per character. Also add `{}` overrides for inline runs. This fixes the 18 errors in §2.1. Add the pinyin lint
   (C10) to bench.
2. **`app.js:renderToday` (task 2, line 1137).** Base "done" on lesson progress rather than `rec.st`. One option is to
   record `rec.ls` (lesson steps today, excluding lesson 0) in markStep when `lid>0`, and mark the task done only when
   `stepsDone(nl.id)` went up today. Never say "Đủ cho hôm nay" while `stepsDone(nl.id) < 5`.
3. **`app.js:saveNote` (line 706).** Use `if (isNew && n.c && (!S.srs[n.h] || S.srs[n.h].del)) learn(n.h, true);`.
   `learn()` already handles tombstones.
4. **`app.js:MELODY.tigers`.** Change it to `['1 2 3 1 1 2 3 1','3 4 5- 3 4 5-','5_ 6_ 5_ 4_ 3 1','5_ 6_ 5_ 4_ 3 1','1 5, 1- 1 5, 1-']`.
   Add melodies for 找朋友 and 小兔子乖乖, which have well-known tunes. Add a note "Tắt chế độ im lặng nếu không nghe nhạc".
5. **Day plan in `renderToday` / `stepWrite`.** With pace ≥ 2, split a lesson over its days: day A = Từ mới + Ngữ pháp,
   day B = Luyện tập + Viết, day C = Nói + ôn. Show minute estimates on each step pill (≈8′, ≈6′, …).
6. **`src/mistakes.txt`.** Extend it to HSK2–3, about 1 per lesson. Examples:
   - 我昨天去了学校了 (double 了)
   - 我比他很高 → 我比他高
   - 我吃完饭了 vs 我没吃完饭了
   - 把 without a complement
   - 我去过中国了
   Reword the 4 overstated items as "khác nghĩa/không tự nhiên".
7. **`app.js:mergeProfile` and the days and lib merge.**
   - Store minutes per device (`m_<devId>`) and sum them.
   - Make `lib['yt-*']` last-writer-wins with a timestamp (`{v,t}`).
   - In `loadLocal`, copy unparsable JSON to `hsk3-state-v1.corrupt` before falling back to fresh().
8. **iOS polish (style.css / app.js:say).**
   - `.sheet>div{max-height:88vh;max-height:88dvh}` and `scrollIntoView` on focus.
   - In `say()`, only call `cancel()` if `speechSynthesis.speaking || pending`, and speak an empty utterance on the first
     tap.
   - Add `overflow-x:hidden` before `clip` as an iPadOS 15 fallback.
   - Re-render Today from the 15 s interval when `today()` changes (m2).
   - Inline `rt` at 15–16 px on iPad (M3).
