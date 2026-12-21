# Giám khảo vòng 3: chấm lại app HSK1–3 cho người Việt mới bắt đầu (iPad)

Người chấm: giám khảo độc lập, 2026-12-21. Bản build hiện tại có app.js 2035 dòng, 609 từ, 55 bài và 387 ảnh Fluent 3D trong `app/img`.

**Cách làm**
- Chạy lại toàn bộ script tái hiện lỗi của QA và của giám khảo vòng 2. Bản sao nằm ở `/tmp/claude-0/s/708409828729/scratchpad/judge3/qa/` và `.../judge3/j*.js`.
- Viết thêm các probe mới `p1.js`–`p6.js`, `es2.js`, `im.js` và `sheet.js`, cũng trong `.../judge3/`.
- Ảnh chụp lưu ở `.../judge3/shots/`.

**Kết quả các bộ test có sẵn**
- `test/e2e.js`: không có lỗi.
- `test/sync.js`: không có lỗi.
- `test/bench.js`: **100/100**. Log ở `.../judge3/bench.log`.
  - Đã có thêm C10 (kiểm tra biến điệu 一/不) và C11 (giai điệu kết thúc về nốt chủ). Đây là điểm tốt.
  - B9 vẫn đang dùng ngưỡng đã nới (≤ 12 từ).
  - Bench vẫn chạm trần 100 điểm trong khi còn lỗi thật, nên không còn phân biệt được bản build tốt hay xấu.

Ký hiệu: **F** = đã sửa, đã kiểm chứng · **P** = sửa một phần · **N** = vẫn còn.

## 1. Kiểm lại từng lỗi cũ

### QA (qa.md): 12 F · 2 P · 3 N

| # | KQ | Bằng chứng |
|---|---|---|
| C1 light-dark() | F | t8_ld: #top, .btn.pri, .band và #dueBadge đều có nền `rgb(214,40,40)`. Trong style.css không còn `light-dark(`. Ảnh iPhone tối (`iph-dark-*.png`) hiển thị đúng. |
| C2 đầy quota | F | t4_quota: badge vẫn là 1 sau khi tải lại, state vẫn còn (app.js:99–104). Lưu ý: khi đầy bộ nhớ, app vẫn xóa *toàn bộ* trang ô li. |
| M1 mực lệch ô khi xoay | F | t1b_ink: mực lệch ≤ 1 px ở mọi cỡ ô và mọi chiều xoay, khi tải lại trở về đúng ô [3,2]. |
| M2 mất `f` | F | t2_f: vẫn hiện "18/12 · 5 từ" sau 3 lần ôn, card vẫn giữ `f`. |
| M3 reset bị máy kia hồi lại | F | t3_sync: cloud còn srs 0 và done {}, máy A vẫn ở 0. sync.js báo "B wiped after A reset: 0". |
| M4 sửa đồng thời | F | t3b_notes: giữ được cả câu của A và câu của B. |
| M5 xem trang làm mất mực | F | t14_evict: `{n:2, hasHao:true, withInk:2}`. |
| M6 ngón thứ 2 vẽ zigzag | F | t10_multi: chỉ có 1 nét, x không đổi. |
| m1 vuốt trang truyện | F | t9_swipe: Trang 1 → 2. |
| m2 qua nửa đêm | **P** | t11_midnight: nếu app vẫn mở qua nửa đêm, lúc 00:03 vẫn hiện "Chào buổi tối! 20/12" và badge 0, trong khi #review có 6 từ. Vòng setInterval 15 s (app.js:283) không vẽ lại trang Hôm nay khi `today()` đổi ngày. Trường hợp mở lại app thì đã đúng. |
| m3 dữ liệu hỏng | **P** | t12: cả 10 kiểu hỏng đều không gây lỗi. Nhưng JSON hỏng vẫn không được sao lưu: `loadLocal` (app.js:96) trả `null`, lần lưu sau ghi đè. Probe p3 xác nhận chỉ còn các khóa `hsk3-dev` và `hsk3-state-v1`, không có `.corrupt`. |
| m4 "Quay lại" khi mở link sâu | F | t13: về #notebook. |
| m5 textarea 13px | F | t15: không có ô nhập nào dưới 16 px. |
| m6 88vh + bàn phím | **N** | style.css:232 vẫn là `max-height:88vh`, không có dvh, không có scrollIntoView khi focus. |
| m7 giọng đọc iOS sau cancel() | **N** | app.js:342–345 vẫn gọi `cancel()` rồi `speak()` ngay, chưa có bước "mở khóa" giọng đọc. |
| m8 số phút trên 2 máy | F | Probe p3 gọi `mergeProfile` với iPad 20′ và iPhone 15′: kết quả `m:35, dm:{ipad:20, ipho:15}`, gộp lại lần nữa vẫn là 35 (app.js:121–129, 282–291). Còn một trường hợp biên, xem mục mới N6. |
| m9 hiệu năng khi dữ liệu lớn | **N** | t5_perf (CPU chậm 4×): #words 585 ms, tìm kiếm 125 ms mỗi phím, chấm một thẻ 71.7 ms. Gần như không đổi. |

### UX (ux.md): 11 F · 7 P · 4 N

| # | KQ | Bằng chứng |
|---|---|---|
| N1 mất chữ trong sổ tay | F | j1: ô nhập vẫn giữ "我爱西红柿。" và vẫn đang focus, cả hai trường đều được lưu. |
| N2 ngữ pháp mỏng | **P** | Đã có pinyin ruby cho mọi chữ Hán. Khối "Lỗi người Việt hay mắc" có ở **49/55 bài**, còn thiếu **Bài 19, 21, 23, 26, 29, 37** (`src/mistakes.txt`, data.js `g.mx`). |
| N3 ngày 1 quá tải | F | Trang Hôm nay giờ chia bài theo ngày: "Bài 1 · hôm nay: Từ mới + Ngữ pháp · Khoảng 15 phút". Học xong phần đó thì hiện "Đã xong phần học bài mới hôm nay… Còn sức thì làm tiếp: Luyện tập + Viết chữ" (p5). Bước viết chỉ bắt buộc 6 chữ. |
| V1 đáp án nhiễu chưa học | **P** | j4: không có đáp án nhiễu nào ngoài Bài 1. Câu a2h ("Nghe và chọn") vẫn không có pinyin ở HSK1 (app.js:1414). |
| V2 luyện nghe ngày 1 | **P** | Today khóa mục này, nhưng mở thẳng `#drill-listen` vẫn vào được. renderListenDrill (app.js:1734) vẫn bù câu từ bài chưa học: chỉ mới học 3 từ của Bài 1 mà đã gặp "Em trai tôi gầy hơn tôi", "Ngày mai bạn làm việc được không?". |
| V3 nhãn ô li | F | Như vòng 2, kiểm qua e2e. |
| V4 ô li không phản hồi | F | Bước viết mở thẳng vào "Máy chấm nét". |
| V5 Nói & đồng âm | F | So pinyin bỏ dấu (app.js). |
| V6 thêm từ riêng | F | Tự điền khi trùng từ HSK. `xi1hong2shi4` → xī hóng shì, `hua1r` → huār, `ni3hao3` → nǐ hǎo (numToMarks, app.js:860). |
| V7 thông báo kỹ thuật | F | Nhãn là "Lưu trên thiết bị này". |
| V8 的 giải thích muộn | **P** | 的 được dạy như một từ ở Bài 2, nhưng phần ngữ pháp 的 vẫn ở Bài 40 (grammar.txt:223). |
| M1 4 nút "bắt đầu" | **P** | `pic-today.png` vẫn có "Bắt đầu Bài 0", "Vào thẳng Bài 1" và 2 nút "Bắt đầu". |
| M2 khoảng trống ở thẻ đỏ | **N** | `pic-today.png`: thẻ đỏ cao khoảng 1100 px ở @2x, nửa dưới trống. |
| M3 pinyin 13px | **P** | Pinyin của câu là 16 px ở màn ≥ 700 px. `.zseg rt, .pattern rt` vẫn 13 px (style.css:354). Chưa có cài đặt cỡ pinyin. |
| M4 nút "½" | F | Đã có nhãn "Chậm". |
| M5 gợi ý bàn phím trên iPad | F | Đã ẩn khi `hover:none`. |
| M6 "Ôn thêm 20 từ" | **N** | Vẫn hiện cạnh "Ôn 609 từ" (app.js:1645). |
| M7 bài kiểm tra lộ Hán Việt | F | `opt.test` ẩn cả Hán Việt lẫn ảnh (app.js:1410). |
| M8 popover che nút | F | j6: không che nút nào. |
| M9 dấu phẩy trong bài hát | **N** | `song-tigers.png`: "，两" và "，跑" vẫn dính vào chữ sau, khoảng cách lệch. |
| M10 你/他 "hội ý" | **P** | Đã là chữ hình thanh. 尔 vẫn có `m:""` (chars.json). |
| M11 thanh 4 "gần dấu huyền" | **N** | app.js:1828 vẫn viết "Gần dấu huyền nhưng mạnh và nhanh hơn". |

### Nội dung (content.md): 25 F · 1 P

- **A1–A25: tất cả F.** content.js đã chạy lại trên data.js hiện tại:
  - miến bao/miến điều; câu ghi chú về 也 đã viết lại; không còn 主语.
  - 去过 = guo; 做不完 = bu; 一个 = **yí** ở cả 19 chỗ; 找/喝/下不到 = bu.
  - 种 zhòng; 长 zhǎng; 地上 dì; 打老虎 dǎ lǎo hǔ; 数 shǔ, 一 yi.
  - ménr/diǎnr; xīng xing; yùn qi; jī li gū lū.
  - "Làm cỏ lúa"; nhãn "HSK1–2"; 把 ở Bài 34.
- **§C thứ tự từ:** **P**, tốt hơn nhiều. Vòng 2 còn 22 chỗ, nay prog.js còn **9 chỗ, mỗi chỗ chỉ sớm 1 bài**: L1 吗, L7 会, L17 吧, L19 票, L20 机场, L26 次, L34 放/干净, L40 周末. Bench C8 = 0 với ngưỡng 2 bài.

### 9 lỗi mới của giám khảo vòng 2 (judge.md §2): 8 F · 1 P

| # | KQ | Bằng chứng |
|---|---|---|
| 1 pinyin trong phần giải thích | F | Lint `es2.js` chạy trên **1009 đoạn** es/ps/mx/ex: 0 lỗi thật (2 cảnh báo về 儿子 là báo nhầm). Ví dụ: 一本书 yì běn, 两个人 liǎng ge, 头发 tóufa, 有点儿 yǒudiǎnr, 去过 qù guo, 一下 yíxià. |
| 2 Today báo xong bài sau Bài 0 | F | p5/j4: sau khi xong Bài 0, mục 2 vẫn là "Bài 1 · hôm nay … Bắt đầu" (markStep với lid 0 gọi `bump('n')`, app.js:108). |
| 3 thêm lại từ riêng đã xóa | F | j5: tombstone được thay bằng card mới `d:2026-12-22` (app.js:723). |
| 4 giai điệu 两只老虎 | F | app.js:939: dòng cuối là `1 5, 1- 1 5, 1-`, mỗi ô nhịp 4/4. |
| 5 đồng bộ link YouTube | F | `lib` lưu `{u,t}`, bản mới hơn thắng (app.js:134–137). |
| 6 pinyin số gõ liền | F | Xem V6. |
| 7 overflow-x:clip trên iPadOS 15 | F (theo code) | style.css:39 có `overflow-x:hidden;overflow-x:clip`. Chưa chạy trên WebKit. |
| 8 ví dụ ❌ nói quá | F | 谁是他 / 北京坐飞机 / 这个是多少钱 / 很漂亮的 đã bị bỏ. Vẫn còn vài câu ở ranh giới, xem N9. |
| 9 bài hát: đếm 2 lần, công tắc im lặng | **P** | Hát xong cả bài (app.js:1071) và bấm "Đã thuộc" (app.js:704) đều gọi `bump('n')`. Gợi ý về nút gạt im lặng chỉ có trong Cài đặt (app.js:1974), không có trên trang bài hát. |

**Tổng 74 mục (65 + 9): đã sửa 56 · sửa một phần 11 · vẫn còn 7.**

## 2. Tính năng mới: ảnh cho mỗi từ

**Phạm vi phủ ảnh (im.js)**
- 609/609 từ có `im`. Có 387 file webp, không thiếu file nào và không có file thừa. Tổng dung lượng 2.5 MB.
- **Trường `ph` (ảnh thật) hiện có 0 từ trong data.js.** Thư mục `app/photo/` đã có 148 file và `src/photos.json` có 153 mục, nhưng build.py:130–134 chưa được chạy lại, nên ảnh thật chưa hiện ở đâu cả.

**Ảnh hiện ở đâu (p1/p2, iPad Pro 11)**
- **Từ của hôm nay:** có ảnh (`pic-today.png`).
- **Bước Từ mới:** có ảnh trên thẻ từ (`pic-lesson1.png`).
- **Luyện tập:** câu "nghĩa → chữ Hán" (v2h) có ảnh, 3/10 câu ở Bài 3 (`pic-quiz.png`). Bài kiểm tra thì ẩn ảnh, đúng.
- **Ôn tập:**
  - Mặt trước Đọc/Nghe có nút "🖼️ Gợi ý bằng hình". Bấm vào thì hiện ảnh (`pic-rev-hint.png`).
  - Mặt trước Nhớ/Viết hiện ảnh ngay.
  - 30/30 mặt sau có ảnh.
- **Danh sách từ:** 609/609 dòng có ảnh nhỏ, cuộn hết danh sách không có ảnh nào bị vỡ.
- **Lỗi:** không có ảnh vỡ, không có lỗi 404, không có lỗi JS.
- **Chế độ tối:** ảnh trên iPhone tối nhìn tốt (`iph-dark-revback.png`, `iph-dark-lesson5.png`).
- **Mất mạng:** ảnh chưa tải thì tự biến mất nhờ `onerror`.

**Ảnh có khớp nghĩa không?** Tôi xem 3 bảng tổng hợp ảnh (`shots/sheet0-2.png`, 126 từ, lấy mỗi 5 từ một từ). Với từ cụ thể (chó, cơm, ghế, vali, ô, bia, bánh sinh nhật cho 岁…), ảnh tốt. Vấn đề nằm ở **hư từ và từ trừu tượng**: **349/609 từ dùng chung ảnh với từ khác**, nên "Gợi ý bằng hình" mất tác dụng hoặc gây hiểu sai:
- 👉🧑 dùng cho 6 từ: **你 = 那 = 让 = 就 = 应该 = 使**.
- 💯 dùng cho **很 = 百 = 真 = 成绩**. Từ của hôm nay 很 "rất" hiện ảnh "100", dễ khiến người mới hiểu 很 = trăm.
- 🎯 dùng cho **会 = 为 = 中间 = 被 = 为了**. Đặc biệt 被 "bị" không liên quan gì.
- 🔗 dùng cho **的 = 得 = 地 = 关系**.
- 🔁 dùng cho 7 từ: 每, 再, 次, 复习, 习惯, 经常, 又.
- 💡 dùng cho 懂, 意思, 知道, 灯, 明白, 其实.
- 🔢 "1234" dùng cho **几, 多少, 些, 千, 万**. Người học dễ hiểu 千 là "1234".
- 📏 dùng cho 离, 长, 段, 米. Ảnh này hợp nghĩa "mét" nhưng sai với nghĩa "gạo".
- Một số cặp sai hoặc gây hiểu lầm:
  - 但是 🔄 (mũi tên quay vòng)
  - 过 "đã từng" 🗺️
  - 影响 🌊
  - 跟 "với" 👣
  - 外 "ngoài" 🚪
  - 矮 "thấp": chỉ là một khuôn mặt người, không gợi ý "thấp"
  - 饿 "đói" 😫 (giống mặt "mệt")
  - 越 và 提高 dùng chung 📈
  - 热情 và 欢迎 dùng chung 🤗
  - 这儿 và 在 dùng chung 📍

Đề xuất: ở build.py, bỏ `im` cho hư từ (的/得/地/了/吗/呢/吧/就/被/为…) và cho ảnh dùng chung ≥ 3 từ trừu tượng. Không có ảnh còn hơn có ảnh gây nhầm.

**Phút học theo từng thiết bị:** F (xem m8). **"Lỗi hay mắc": 49/55 bài**, còn thiếu 19, 21, 23, 26, 29, 37.

## 3. Lỗi mới

| # | Mức | Vị trí | Mô tả và cách tái hiện |
|---|---|---|---|
| N1 | **Lớn** | index.html:34 | Script Hanzi Writer tải **đồng bộ** từ cdn.jsdelivr.net và đứng trước data.js/app.js. Nếu CDN treo (mạng chậm, wifi khách sạn chưa đăng nhập), app đứng mãi ở "Đang mở giáo trình…". Probe p6.js cho CDN treo không trả lời: sau 1 s, 3 s và 8 s vẫn chỉ thấy chữ đó. Bench S7 chỉ thử CDN *từ chối* (lỗi ngay) nên không bắt được. Cách sửa: dùng bản cục bộ và thêm `defer`, nạp writer theo kiểu lazy. |
| N2 | **Lớn** (iPad) | index.html (toàn file) | Không có service worker, manifest hay apple-touch-icon. Mở app từ Màn hình chính khi mất mạng thì gặp trang lỗi của Safari. p3: `page.reload` khi offline báo `ERR_INTERNET_DISCONNECTED`. Nếu đang mở mà mất mạng, chuyển trang bằng hash vẫn chạy, nhưng có 3 pageerror chưa bắt "Failed to load character data". Nên có SW cache toàn bộ app/ (khoảng 6 MB) cộng font. |
| N3 | Vừa | data.js `im`, build.py:150–160 | Ảnh dùng chung hoặc gây nhầm cho 349 từ (xem §2). Tái hiện: mở #today lần đầu thì thấy 很 với ảnh 💯. Ôn 你 rồi bấm "Gợi ý bằng hình" thì ảnh giống hệt 那/让/就/应该/使. |
| N4 | Vừa | src/mistakes.txt | Thiếu "Lỗi hay mắc" ở Bài 19 (số lớn/lượng từ), 21 (来/去), 23 (觉得/也), 26 (第/快…了), 29, 37. Đây đúng là những chỗ người Việt hay sai. |
| N5 | Nhỏ | build.py:130, app.js:1918 | Ảnh thật chưa được đưa vào (0 `ph` dù có 148 file). Ảnh nhỏ `photo/` trong #words không có `onerror`, nên file thiếu sẽ hiện thành ảnh vỡ. |
| N6 | Nhỏ | app.js:128 | Gộp phút cho bản ghi kiểu cũ: một ngày có `{m:20}` (chưa có `dm`) gộp với iPhone `dm:{ipho:15}` cho ra m = 20 thay vì 35. Chỉ xảy ra vào ngày nâng cấp. |
| N7 | Nhỏ | app.js:110 | Toast "Xong phần học hôm nay theo nhịp của bạn" được hẹn bằng setTimeout, nên vẫn hiện sau khi đã chuyển sang trang khác (thấy trên trang bài hát, `song-tigers.png`). |
| N8 | Nhỏ | app.js:1734, route `#drill-listen` | Mở thẳng route là vào được dù đang khóa, và dùng câu của bài chưa học (V2 còn lại). |
| N9 | Nhỏ | mistakes.txt | Vài ví dụ ❌ còn ở ranh giới: 在桌子上有书 (khẩu ngữ vẫn dùng), 我想是老师 (đúng ngữ pháp với nghĩa "tôi nghĩ là thầy"), 请你喝茶吗. Nên ghi là "không tự nhiên". |

**Đã thử, không thấy lỗi**
- Xoay iPad giữa lúc ôn tập.
- Bấm "Gợi ý bằng hình" hai lần.
- Tải chữ nét khi mất mạng rồi có mạng lại: hiện thông báo "Kiểm tra kết nối mạng rồi thử lại" và tự thử lại được (p4).
- Phiên dài: chấm 400 thẻ liên tiếp trong 1.7 s, heap 4 → 6 MB, state 48 KB, không có lỗi.
- iPhone tối: không tràn ngang.
- 10 kiểu localStorage hỏng: không gây lỗi.

## 4. Bảng điểm (so với vòng 2)

| Hạng mục | V2 | **V3** | Lý do |
|---|---|---|---|
| Ổn định | 8.5 | **8** | Không có lỗi JS trong mọi luồng và test. Trừ điểm vì CDN treo thì app đứng ở màn hình tải (N1), và có pageerror chưa bắt khi offline. |
| Luyện viết | 8.5 | **8.5** | Không đổi: máy chấm nét đến trước, mực vững khi xoay hay dùng hai ngón, tải lại dữ liệu nét có thể thử lại. |
| Hiệu năng | 8 | **8** | p95 chuyển trang 73 ms. Với dữ liệu lớn vẫn chậm như cũ (#words 585 ms, chấm thẻ 72 ms). |
| Nội dung | 8 | **8.5** | Pinyin trong giải thích đã sạch (0/1009), lỗi hay mắc có ở 49/55 bài, chỉ còn 9 chỗ dùng từ sớm 1 bài. Trừ điểm vì nhiều ảnh gây nhầm. |
| Sổ tay | 8 | **8.5** | Thêm lại từ đã xóa và gõ pinyin số liền đều đã sửa. Có ảnh nhỏ. |
| An toàn dữ liệu | 7.5 | **8** | Phút theo từng máy, link YouTube bản mới thắng. Vẫn chưa sao lưu JSON hỏng, đầy bộ nhớ thì xóa hết ô li. |
| Thư viện bài hát | 7.5 | **8** | Giai điệu 两只老虎 đã đúng. Vẫn mới có 4/8 bài có nhạc, dấu phẩy còn dính, bump bị đếm 2 lần. |
| iPad/iOS | 7 | **6.5** | Đã có overflow fallback. Vẫn thiếu dvh và bước mở khóa giọng đọc. Không chạy được offline khi mở từ Màn hình chính, không có icon. Chưa thử trên WebKit thật. |
| Hợp người mới | 7 | **8** | Bài được chia theo ngày có ước lượng phút, Today không còn báo xong sớm, ảnh giúp nhớ từ cụ thể. Ảnh của hư từ thì gây nhầm. |

**Kết luận:** bản này tốt hơn vòng 2 rõ rệt, vì gần như mọi lỗi nội dung và dữ liệu đã được sửa thật. Việc nên làm trước tiên:
1. Dùng Hanzi Writer cục bộ với `defer` và thêm service worker, để app dùng được trên iPad khi mạng chập chờn.
2. Bỏ ảnh cho hư từ và từ trừu tượng.
3. Bổ sung "Lỗi hay mắc" cho 6 bài còn thiếu.
4. Chạy lại build.py để đưa ảnh thật vào.
