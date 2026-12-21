# Content review: HSK1–3 course for Vietnamese speakers (linguistic audit)

Reviewer role: Mandarin teacher for Vietnamese learners (Hán Việt-aware).
Scope: `src/vocab.txt` (595 words, 55 lessons), `src/grammar.txt`, `src/library.txt`, `src/extra.txt`,
`src/hints.txt`, `src/radicals.txt`, and the pinyin actually shown in `app/data.js` / `app/library.js`.
Method: I read every vocab line, every grammar point and every library line. I also ran node scripts
(`/tmp/claude-0/s/708409828729/scratchpad/lingo/*.js`) that dump the displayed per-token pinyin, list
tokens used before the lesson that teaches them, and list library words above the story's level.

## Scores (0–10)

| Area | Score | Comment |
|---|---|---|
| Vocabulary accuracy | **9.0** | All 595 pinyin forms and meanings are correct. Hán Việt is almost entirely correct (2 slips). No duplicates. Every word's pinyin matches its syllable count. |
| Pinyin / tones (displayed) | **7.0** | Citation forms are fine. Displayed sentences have one systematic bug (一个 shown as *yì ge*) and several polyphone and neutral-tone errors in the library. |
| Vietnamese translation quality | **8.5** | Natural and accurate. One mistranslation in 悯农 and a few stiff lines. |
| Grammar explanations | **8.0** | Short, correct and beginner-friendly, with good word-order contrasts. One comparison with Vietnamese is wrong (也), one Chinese term is left in a pattern, and some points have no matching example. |
| Library quality | **8.5** | Poems match the standard texts and the Hán Việt is correct. Songs are traditional (no copyright issue). Stories are natural. Some level labels are too low. |
| Level progression | **6.0** | Some very frequent words are taught late or never (很 at L13; 这 at L10; **说, 哪儿, 这儿, 一点儿, 一下, 等** never taught). 把 grammar (L34) comes before the word 把 (L51). |

Overall content score: **7.8 / 10**

## A. Confirmed errors (apply mechanically)

Notes on fixes:
- In `library.txt`, the `X{py}` override already works.
- `grammar.txt` example lines do **not** go through `parse_tok`, so an override there needs either (a) a
  `{}` override added to the grammar parser in `build.py`, or (b) an entry in the `ERHUA` dict in
  `build.py` (line 9). Both options are given below.

| # | File:line | Current | Corrected | Reason |
|---|---|---|---|---|
| 1 | vocab.txt:378 | `面包\|miànbāo\|diện bao\|bánh mì` | `面包\|miànbāo\|miến bao\|bánh mì` | Here 面 is the simplified form of 麵 (flour, noodles), whose Hán Việt reading is **miến**. *Diện* is the reading of 面 meaning "face". |
| 2 | vocab.txt:379 | `面条\|miàntiáo\|diện điều\|mì sợi` | `面条\|miàntiáo\|miến điều\|mì sợi` | Same reason (麵條). |
| 3 | grammar.txt:132 | `… "也" = cũng, luôn đặt TRƯỚC động từ/tính từ, không đặt cuối câu như tiếng Việt.` | `… "也" = cũng, đặt TRƯỚC động từ/tính từ giống "cũng" trong tiếng Việt (我也很忙 = Tôi cũng rất bận). Không đặt 也 trước chủ ngữ hay cuối câu: "Tôi cũng vậy" = 我也是.` | The contrast is false. Vietnamese *cũng* also goes before the verb ("Tôi cũng bận"), so the current text confuses learners. The real error Vietnamese speakers make is *也我* or putting 也 at the end of the sentence. |
| 4 | grammar.txt:193 | `…\|主语 + 把 + tân ngữ + động từ + kết quả` | `…\|Chủ ngữ + 把 + tân ngữ + động từ + kết quả` | Untranslated Chinese term in a Vietnamese pattern. Every other pattern uses "Chủ ngữ". |
| 5 | grammar.txt:215, 216 (displayed) | 去过 → `qù guò` | `qù guo` | The experiential particle 过 is neutral tone. Fix: add `'去过': 'qùguo'` to `ERHUA` in build.py:9, or tokenise as `去 过{guo}` once grammar supports `{}`. |
| 6 | grammar.txt:236 (displayed) | 做 不 完 → `zuò bù wán` | `zuò bu wán` | 不 inside a potential complement is neutral (compare 对不起 duìbuqǐ, which the course already uses). |
| 7 | 一个 shown as `yì ge` (18 places): grammar.txt:99, 142, 154, 252; library.txt:37, 53, 65, 75, 81, 83 (×2), 110, 115, 128, 132, 135, 147, 174 | `yì ge` | `yí ge` | 个 is underlyingly 4th tone (gè). Standard pinyin and every textbook write **yí ge**. Cause: build.py writes 个 as `ge` (tone 5), and `fix_yi_bu` then picks yì. Fix in `fix_yi_bu`: `if tokens[i+1] == '个': out[i] = 'yí'`. This is the most visible error, because 一个 appears in lesson 4. |
| 8 | library.txt:10 | `找 不 到` (shows bú) | `找 不{bu} 到` | Potential complement: neutral *bu* (zhǎo bu dào). |
| 9 | library.txt:78 | `喝 不 到` (shows bú) | `喝 不{bu} 到` | Same. |
| 10 | library.txt:204 | `下 不 来` (shows bù) | `下 不{bu} 来` | Same. |
| 11 | library.txt:110 | `他 种 了 很 多 小 苗` (shows zhǒng) | `他 种{zhòng} 了 很 多 小 苗` | 种 meaning "to plant" is **zhòng**. The vocab reading zhǒng ("kind") overrides it through `wmap`. |
| 12 | library.txt:113 | `小 苗 怎么 长 得 这么 慢` (shows cháng) | `小 苗 怎么 长{zhǎng} 得 这么 慢` | 长 meaning "to grow" is **zhǎng**. The vocab entry 长 cháng overrides it. |
| 13 | library.txt:118 | `我 帮 小 苗 长 高 了` (shows cháng) | `我 帮 小 苗 长{zhǎng} 高 了` | Same. |
| 14 | library.txt:130 | `开始 在 地 上 画` (shows de) | `开始 在 地{dì} 上 画` | 地上 "on the ground" is **dì**. The vocab entry 地 de (structural particle) overrides it. |
| 15 | library.txt:195 | `上 山 打 老虎` (shows dá láohǔ) | `上 山 打{dǎ} 老虎{lǎohǔ}` | Third-tone sandhi must not be written. This is the only place where pypinyin's sandhi leaked into the display. |
| 16 | library.txt:199 | `让 我 数 一 数` (shows shù yí shù) | `让 我 数{shǔ} 一{yi} 数{shǔ}` | 数 the verb "to count" is **shǔ**. 一 in the V一V pattern is neutral. |
| 17 | library.txt:200 | `数 来 又 数 去` (shows shù) | `数{shǔ} 来 又 数{shǔ} 去` | Verb "to count" = shǔ. |
| 18 | library.txt:189 | `把 门儿 开开` (shows mén ér) | `把 门儿{ménr} 开开` | Erhua is written as one syllable. Elsewhere the course writes 哪儿 as nǎr. |
| 19 | library.txt:190 | `快 点儿 开开` (shows diǎn ér) | `快 点儿{diǎnr} 开开` | Same. |
| 20 | library.txt:167, 171 | `小 星星` (shows xīng xīng) | `小 星星{xīngxing}` | Dictionary form is xīngxing (second syllable neutral). |
| 21 | library.txt:68 | `好 运气` (shows yùn qì) | `好 运气{yùnqi}` | 运气 "luck" is yùnqi. *yùnqì* is the qigong term. |
| 22 | library.txt:206 | `叽里咕噜 滚 下来` (shows jī lǐ gū lū) | `叽里咕噜{jīligūlū} 滚 下来` | 现代汉语词典: jīligūlū (middle syllables neutral). |
| 23 | library.txt:224 | `…\|Cày lúa giữa trưa nắng,\|…` | `…\|Làm cỏ lúa giữa trưa nắng,\|…` | 锄禾 means hoeing or weeding the crop, not ploughing. extra.txt itself glosses 锄 as "cuốc (đất)". |
| 24 | library.txt:5 | `… Dùng từ HSK1, rất hợp để bắt đầu.` | `… Dùng từ HSK1–2, rất hợp để bắt đầu.` | The story uses 它, 非常, 一起, 找, 到, 累 (HSK2) and 只, 鸟, 哭 (HSK3), so "HSK1" is untrue. |
| 25 | vocab.txt:590 (把, lesson 51) vs grammar.txt:193 (把 grammar, lesson 34) | 把 taught as a word in L51 | Move line 590 `把\|bǎ\|bả\|…` into lesson 34 (e.g. after line 397) | Grammar lesson 34 and its examples (grammar.txt:195, 196, 202) depend on 把, but flashcards and quizzes only reach 把 17 lessons later. |

**Count: 25 confirmed error items, covering 44 individual occurrences** (item 7 alone accounts for 18).

## B. Suggestions (stylistic or pedagogical, not wrong as such)

| File:line | Current | Suggested | Why |
|---|---|---|---|
| grammar.txt:31 | `你 多少 岁 ？` | `你 今年 多 大 ？` | Asking an adult 多大 is the norm; 多少岁 is acceptable but less common. The explanation on line 27 already teaches 多大. |
| grammar.txt:99 | `我 每 天 跑步 一 个 小时 。` | `我 每 天 跑 一 个 小时 。` | 跑步 is a verb-object word. "V + duration" (the rule on line 98) is cleaner with 跑. |
| grammar.txt:154 | `我 送 你 一 个 手表 。` | `我 送 你 一 块 手表 。` | 块 is the standard measure word for 手表 (and 块 is already taught in L10). |
| grammar.txt:201 | `我 家 在 五 层 。` | `我 家 在 五 楼 。` | 五楼 is the everyday way to say "5th floor". 层 is better for counting ("这个楼有五层"). |
| grammar.txt:147 | `…\|Tôi giới thiệu cho bạn một chút.` | `…\|Để tôi giới thiệu với bạn nhé.` | More natural Vietnamese. |
| grammar.txt:283 | `(xe đạp của tôi bị người ta lấy đi)` | `(xe đạp của tôi bị người ta đạp đi mất)` | 骑走 literally means "ride away". |
| grammar.txt:249–253 | L45 pattern `让 + người + cảm xúc` has no example using it | Add `- 这 件 事 让 我 很 生气 。\|Chuyện này khiến tôi rất tức giận.` | Each pattern should have at least one example. |
| grammar.txt:117 | `往 左边 走` | Keep, but add 往 to vocab L20 (`往\|wǎng\|vãng\|về phía, hướng tới`) | 往 is an HSK2 word and is used without being taught. |
| library.txt:84 | `水 慢慢 地 高 了 。` | `水 慢慢 地 升 高 了 。` (or `水面 慢慢 升高 了`) | "水高了" sounds childish or incomplete. The standard story text has 升高. |
| library.txt:105 | `兔子 起来 的 时候` | `兔子 醒 来 的 时候` | The rabbit wakes up (醒) rather than gets up. The vi line already says "tỉnh dậy". |
| library.txt:198 | `松鼠 有 几 个 ？` | `松鼠 有 几 只{zhī} ？` | The most common version of the rhyme uses 只. It also reinforces the measure word used for animals. |
| library.txt:175, 189–192, 106, 206 | 握握 wò wò, 开开 kāi kāi, 进来/回来/下来 lái | wò wo, kāikai, jìnlai / huílai / xiàlai | Reduplicated verbs and directional complements are normally neutral in songs. |
| library.txt:70 (crow, lv2) | Uses 把, 终于, 聪明, 办法, 渴 (HSK3) | Relabel as level 3, or replace 把-sentence with `乌鸦 一 个 一 个 地 放 石头` | Story level is lower than the vocabulary it uses. |
| vocab.txt:104 | `饭馆` | Official HSK1 word is `饭店\|fàndiàn\|phạn điếm\|nhà hàng (cũng là khách sạn)`. Keep 饭馆 as an extra. | Matches HSK exam vocabulary. |
| vocab.txt:193 | `打篮球` | Also add 足球 / 踢足球 (HSK2 lists 踢足球) | 踢 alone is taught without its usual object. |

## C. Level progression findings (from script `lv.js`)

Words used in grammar examples **before** the lesson that teaches them:
- **很** is taught in L13 but used in L8, L9 and L10 examples. It is in the top-20 most frequent words; teach it in L1 with 好.
- **这** is taught in L10 but used in L2 (`这是我的书`) and L7. **有** is taught in L4 but used in L3. **书, 本** are taught in L7 but used in L2–L3. **在** is taught in L11 but used in L4 and L7.
- 把 (L51 → L34, item 25), 祝 (L47 → L22), 可以 (L27 → L24), 难 (L43 → L27), 银行 (L36 → L20), 位 (L54 → L29), 种 (L54 → L33), 地铁 (L36 → L33): each word is taught later than the grammar example that uses it.

Frequent HSK1–2 words that are **never taught** as vocab, although grammar examples use them:
**说** (only 说话 is in vocab; 说 appears in L8, L28, L50, L51 and in 4 stories), **哪儿 / 这儿 / 那儿**,
**一点儿 / 有点儿** (有点儿 is the grammar point of L31!), **一下**, **等**, **对**, **过** (aspect, grammar L38),
**往**, 今年 / 明年, 天 (每天), 饭 (吃饭), 杯, 打, 头, 帮, 下面, 外面. Many of these are in the official HSK1–2
lists (哪儿, 那儿, 这儿, 一点儿 are HSK1; 等, 对, 过, 往, 一下 are HSK2). That explains why the count is 595, not 600.

For a Vietnamese learner, also add **越南 / 越南语** (used in L2 example 1 but absent from vocab), **你们 / 他们** and **中文**.

Overall ordering by topic (greetings → self-introduction → numbers → family → dates → time → …) is sensible
and follows the standard HSK Standard Course order. The level-3 lessons are coherent thematic sets.

## D. What I checked and found correct

- **Vocab pinyin**: all 595 entries checked by eye and against the per-syllable arrays (no breve tone marks, no
  mismatches, no duplicates). Neutral tones are right (xièxie, duìbuqǐ, péngyou, piàoliang, dōngxi, shūfu, …).
  Sandhi in citation forms is consistent (bú kèqi, yìqǐ, yídìng, yíyàng).
- **Hán Việt**: correct apart from #1 and #2, including the tricky ones: 没 một, 这 giá, 些 ta, 哪 na,
  很 ngận, 借 tá, 着急 trước cấp, 差 sai, 刷 loát, 咖啡 già phê, 宾馆 tân quán, 铅笔 duyên bút, 干净 can tịnh (乾).
- **Displayed 一/不 sandhi** (apart from 个): yí cì, yí jiàn, yí xià, yì bēi, yì shuāng, yì zhī, yī in 一日 and
  一二三; bú shì, bú qù, bú huì, bù néng. Polyphones in grammar are correct (觉得 jué, 睡觉 jiào, 还 hái,
  银行 háng, 着急 zháo, 为了 wèi, 以为 wéi, 便宜 pián, 重要 zhòng, 快乐 lè, 音乐 yuè, 头发 fa).
- **Tang poems**: 静夜思 (popular Ming version 床前明月光/举头望明月), 春晓, 咏鹅 and 悯农(其二) match the
  standard texts character for character. The Hán Việt lines are all correct (Sàng tiền minh nguyệt quang …;
  Xuân miên bất giác hiểu …; Khúc hạng hướng thiên ca …; Sừ hòa nhật đương ngọ …). Readings 曲 qū, 处 chù,
  觉 jué, 当 dāng, 落 luò are correct. Author dates are correct.
- **Songs**: 两只老虎, 小星星, 找朋友, 新年好, 小兔子乖乖, 一二三四五上山打老虎 and 小老鼠上灯台 are
  traditional children's rhymes; the lyrics match common versions. 生日快乐 uses the public-domain "Happy
  Birthday" melody. No modern copyrighted songs.
- **Stories**: grammatical, natural, morals translated well. The sources given (韩非子, 孟子, 战国策, Aesop) are correct.
- **hints.txt / radicals.txt**: radical names are correct (Sước, Nạch, Phộc, Quynh, Miên, Mịch, …). The mnemonics
  are acceptable folk etymologies, presented as hints.

## E. Top 5 content improvements for a total beginner

1. **Fix the 一个 = yí ge display and the polyphone/neutral-tone bugs** (items 5–22). A beginner copies the
   pinyin exactly, and 一个 occurs in almost every lesson. Add 个 handling to `fix_yi_bu`, and give
   `sent_pinyin` a rule so that vocab readings of polyphones (长, 种, 地, 得, 只, 还) do not override context.
   At minimum, add `{}` support to grammar examples.
2. **Re-order the core words**: teach 很 and 这/那 in L1–L2, 有/在 before they appear, 把 in L34, and add the
   missing high-frequency words (说, 哪儿/这儿/那儿, 一点儿/有点儿, 一下, 等, 对, 过, 往, 你们/他们, 越南).
   Rule of thumb: every token in a lesson's examples should come from that lesson or an earlier one.
3. **Use Vietnamese contrasts more often, and correctly**. The best explanations already do this (the order of
   的 phrases, time before the verb, localisers after the noun). Fix the 也 note. Add the most common Vietnamese
   learner errors as "❌ / ✅" pairs: \*我很是学生, \*我去学校在, \*我不有, \*很漂亮的 vs 漂亮, the order in
   \*Tôi cao hơn → 我比他高, and 两 vs 二.
4. **Add a short "Hán Việt bridge" per lesson**. The course already stores Hán Việt for every word; show 3–5
   words per lesson whose Hán Việt equals an everyday Vietnamese word (học sinh, bệnh viện, chuẩn bị, giới
   thiệu, kết hôn…). For Vietnamese speakers this is the biggest speed-up. Also point out false friends: 小心 =
   cẩn thận, not "tiểu tâm"; 爱人 = vợ/chồng; 告诉 = cho biết, not "cáo tố".
5. **Grade the library more strictly and give each story a level-matched glossary**. Re-label 乌鸦喝水 as HSK3
   (or simplify it). Make sure each story's summary states its real level. Show per-page new words (extra.txt
   already has the glosses) before the page, so a beginner is not surprised by 农民, 田, 棵 or 撞.
