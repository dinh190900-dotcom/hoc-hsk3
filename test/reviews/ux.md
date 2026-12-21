# Đánh giá UX — góc nhìn người Việt chưa biết gì tiếng Trung (iPad, 30 phút/ngày, mục tiêu HSK3 trong 6 tháng)

Người đánh giá đóng vai: người lớn, chưa từng học tiếng Trung, không đọc được pinyin, không biết thanh điệu.
Cách kiểm thử: Playwright, `iPad (gen 7)` dọc 810×1080 và ngang 1080×810, deviceScaleFactor 1, Hanzi Writer chạy từ bản cục bộ, speechSynthesis giả lập giống `test/e2e.js`.
Ảnh chụp: `/tmp/claude-0/s/708409828729/scratchpad/ux/*.png` (bên dưới chỉ ghi tên file). Script: `j1.js` … `j14.js` trong cùng thư mục.

Hành trình đã đi: #today lần đầu → #sounds (đã làm hết bài luyện thanh 10 câu) → Bài 1 đủ 5 bước (từ mới, ngữ pháp, luyện tập 11 câu, Trang ô li + Máy chấm nét có vẽ nét sai/đúng, nói) → Hôm nay sau khi học xong Bài 1 → seed trạng thái ngày 5 (2 bài, 22 từ đến hạn) → #review ôn hết 22 thẻ (cả 3 kiểu thẻ) → #notebook (xem theo ngày, mở chi tiết từ, thêm từ riêng, ghi chú, câu ví dụ) → #library (truyện, bài hát, thơ, chạm từ) → #lesson-20, #lesson-40 (ngữ pháp + câu sắp xếp) → #test-1 → #drill-listen, #drill-write, #settings, #words → màn hình ngang.

## Điểm (0–10)

| Tiêu chí | Điểm | Nhận xét ngắn |
|---|---|---|
| Dễ bắt đầu | 8 | Thẻ chào mừng rõ ràng, có nút lớn "Bắt đầu Bài 0". Có tới 4 nút "bắt đầu" cùng lúc nên hơi rối. |
| Rõ ràng điều hướng | 8 | Thanh dưới 5 mục dễ hiểu, các bước 1–5 có dấu ✓, nút "Tiếp: …" luôn ở cuối trang. |
| Phù hợp người mới hoàn toàn | 6 | Bài 0 tốt. Nhưng phần ngữ pháp quá mỏng, chữ Hán trong lời giải thích không có pinyin, và có câu/từ chưa học xuất hiện quá sớm. |
| Động lực học | 7 | Có streak, vòng 30 phút, "太棒了！", dự báo ngày xong. Ngày 1 thì quá nặng (16 chữ phải viết). |
| Luyện viết | 8 | Rất tốt cho mặt chữ: có bộ thủ, cấu tạo, thứ tự nét, trang ô li có chữ mờ, máy chấm nét, viết lại từ trí nhớ. Nhãn hàng trên ô li chưa khớp với thực tế. |
| Thư viện / Sổ tay | 7 | Thư viện đẹp, chạm từ ra nghĩa ngay. Sổ tay có lỗi mất chữ khi nhập, kèm thông báo kỹ thuật khó hiểu. |
| Giao diện iPad | 8 | Không bị tràn ngang, nút đủ lớn, ô li ngang 9×6 rất hợp Apple Pencil. Pinyin trên chữ chỉ 13px, khó đọc. |

## Vấn đề, xếp theo mức độ

### Nghiêm trọng

**N1. Sổ tay: gõ xong ghi chú rồi chạm sang ô "Câu tiếng Trung" thì mất chữ (lỗi thật, tái hiện được).**
- Route: #notebook → bấm một từ → "Ghi chép của tôi". Ảnh: `15c-note.png` (hiện thông báo "Hãy viết một câu tiếng Trung" dù người dùng vừa gõ câu).
- Nguyên nhân: `#nNote.onchange` gọi `save()` → `draw()` và vẽ lại cả khung. Ô vừa được chạm bị thay bằng ô mới mất focus, nên những gì gõ tiếp không vào ô nào. Kiểm tra bằng script `j9b.js`: ghi chú được lưu, câu thứ hai bị mất.
- Sửa: không vẽ lại cả khung khi lưu ghi chú (chỉ cập nhật dữ liệu, hoặc chỉ vẽ lại danh sách câu). Hoặc lưu ghi chú bằng `input` có debounce mà không gọi `draw()`.

**N2. Ngữ pháp quá ngắn với người chưa biết gì; chữ Hán trong lời giải thích không có pinyin.**
- Route: #lesson-1 bước 2 (`05-l1-grammar.png`), #lesson-20 (`21-l20-grammar.png`), #lesson-40 (`21-l40-grammar.png`).
- Mỗi bài chỉ có 1 điểm ngữ pháp, lời giải thích dài trung bình 89 ký tự, có bài chỉ 64. Ô mẫu câu ("A 离 B 远/近") và ví dụ ngay trong lời giải thích ("漂亮的花", "我在学校学习", "你多大？") không có pinyin, không có loa. Người mới không đọc được.
- Câu ví dụ có khi lạc chủ đề. Bài 20 dạy 离/从…到 nhưng đưa thêm 往左边走 và 在…旁边 mà không giải thích. Bài 6 nói về 了 chỉ trong một câu.
- Sửa:
  - (a) Cho mọi chữ Hán trong `expl`/`pattern` đi qua `hzHTML` để có pinyin và nghe được khi chạm.
  - (b) Mỗi bài thêm khối "So sánh với tiếng Việt" và "Lỗi hay gặp". Ví dụ cho Bài 1: «Tiếng Việt nói "Tôi khỏe", tiếng Trung nói 我很好 (wǒ hěn hǎo). 很 ở đây gần như không có nghĩa "rất", chỉ để câu nghe tự nhiên. Đừng nói 我是好 ❌.»
  - (c) Ví dụ nào dùng mẫu câu khác thì gắn nhãn "Mở rộng" và thêm một dòng giải thích.

**N3. Ngày 1 quá tải so với 30 phút.**
- Bài 1 có 10 từ, nhưng bước Viết chữ là "Chữ 1/16" (`07b-write-sheet-full.png`). Mỗi chữ có trang ô li 6×7 = 42 ô và máy chấm nét. Cộng thêm Bài 0 (trang dài khoảng 3.600px với 23 thanh mẫu và 36 vận mẫu, `02-sounds.png`), luyện tập 11 câu, nói 10 câu. Thực tế người mới mất 60–90 phút.
- Học xong Bài 1, trang Hôm nay mời ngay "Muốn học thêm? Bài 2" (`44-today-after-l1.png`), trong khi lộ trình ghi nhịp 3 ngày 1 bài.
- Sửa:
  - Chia mỗi bài theo đúng nhịp đã chọn: ngày 1 làm Từ mới + Ngữ pháp, ngày 2 làm Luyện tập + Viết, ngày 3 làm Nói + ôn.
  - Bước Viết: bắt buộc 5–6 chữ chính, phần còn lại để "Viết thêm (không bắt buộc)".
  - Bài 0 tách thành 0a "Thanh điệu" (bắt buộc) và 0b "Bảng âm" (tham khảo, mặc định thu gọn).
  - Thêm ước lượng thời gian trên từng bước, ví dụ "≈ 8 phút".

### Vừa

**V1. Luyện tập Bài 1 dùng đáp án nhiễu là từ chưa học.**
- Ví dụ: 什么, 九 (`06q-1.png`), "Trung Quốc", "tám", "mười" (`06q-2.png`). Câu "Nghe và chọn từ đúng" chỉ hiện chữ Hán, không có pinyin, nên ngày đầu người học chỉ đoán mò.
- Sửa: chỉ lấy đáp án nhiễu từ các bài đã học, hoặc từ chính bài đó. Ở HSK1, hiện pinyin nhỏ dưới mỗi phương án trong câu nghe.

**V2. "Luyện nghe 8 câu" hiện ngay ngày 1, khi chưa học từ nào.**
- Câu hỏi lấy từ bài HSK2/3, ví dụ "Anh ấy đã dậy rồi.", "Mỗi ngày tôi chạy bộ một tiếng." (`40-dlisten.png`, `01-today.png`).
- Sửa: ẩn mục này cho tới khi học xong 2 bài, hoặc ghi "Học Bài 2 trước để mở phần này" giống mục Viết. Không bù thêm câu từ bài chưa học.

**V3. Nhãn trang ô li không khớp với hình.**
- Nhãn ghi "Hàng 1 tô đậm theo mẫu · hàng 2–3 tô theo nét mờ". Thực tế hàng 1 có 1 chữ đậm và 6 chữ mờ, hàng 2 có chữ mờ cách ô, hàng 3 chỉ có 1 chữ mờ (`07b-write-sheet-full.png`, `34-land-sheet.png`).
- Sửa câu chữ: «Hàng 1: tô theo chữ mờ · Hàng 2: tô cách ô · Hàng 3 trở đi: tự viết, nhìn mẫu ở ô đầu».

**V4. Trang ô li không phản hồi gì.**
- Viết tay tự do, không biết mình viết đúng hay sai. Người mới dễ tập sai thứ tự nét ngay từ đầu.
- Sửa: lần đầu học một chữ thì mở Máy chấm nét trước (chữ mờ → không chữ mờ), xong mới sang Trang ô li. Thêm dòng gợi ý: «Viết đúng 2 lần ở Máy chấm nét trước, rồi mới luyện tay trên ô li».

**V5. Bước Nói phụ thuộc bàn phím đọc chính tả tiếng Trung.**
- Hướng dẫn cài bàn phím bị thu gọn (`09-speak.png`).
- Từ một âm tiết như 你 dễ bị nhận nhầm thành chữ đồng âm (尼, 泥) và bị chấm 0%.
- Sửa: mở sẵn hướng dẫn lần đầu; so sánh theo pinyin không dấu thay vì so chữ Hán; nhấn mạnh nút "Tôi đọc tốt rồi" là cách tự chấm hợp lệ.

**V6. Thêm từ riêng: người mới không gõ được chữ Hán và pinyin có dấu.**
- Gõ 苹果 (từ HSK có sẵn) cũng không tự điền nghĩa hay pinyin (`15-addword.png`). Pinyin không dấu "xihongshi" vẫn được lưu và tô màu như thanh nhẹ.
- Sửa: khi chữ trùng từ HSK thì tự điền và báo «Từ này có trong Bài X». Cho phép gõ pinyin kiểu số (xi1 hong2 shi4) rồi tự đổi sang dấu. Thêm gợi ý: «Dùng bàn phím Viết tay (手写) để vẽ chữ khi chưa biết gõ».

**V7. Thông báo kỹ thuật làm người dùng hoang mang.**
- Sổ tay hiện: «Thêm ảnh chỉ dùng được khi mở trang bằng tài khoản chủ sở hữu trên claude.ai.» (`14b-word-detail-full.png`).
- Nhãn "Lưu trên máy" ở thanh trên cùng, cùng lựa chọn "Giọng Claude (không có ở đây)" trong Cài đặt.
- Sửa: ẩn hẳn tính năng khi không dùng được, hoặc viết «Chưa thêm được ảnh trên thiết bị này». Đổi nhãn thành «Đã lưu trên iPad này».

**V8. Thứ tự ngữ pháp: 的 có từ Bài 2 nhưng tới Bài 40 (HSK3) mới giải thích.**
- Tương tự, 很 trước tính từ tới Bài 13 mới giải thích, trong khi 你好/他好吗 xuất hiện từ Bài 1.
- Sửa: thêm một dòng "ghi chú nhanh" ở bài đầu tiên có từ đó, kèm liên kết "Học kỹ ở Bài 40".

### Nhỏ

- **M1.** Trang Hôm nay lần đầu có 4 nút cùng dẫn vào học ("Bắt đầu Bài 0", "Vào thẳng Bài 1", "Học Bài 1: Chào hỏi", "Bắt đầu"), trong khi danh sách việc lại không có Bài 0 (`01-today.png`). Nên: khi Bài 0 chưa xong, việc số 1 trong danh sách là «Bài 0: Phát âm (≈15 phút)» và ẩn nút "Học Bài 1" ở thẻ đỏ.
- **M2.** Thẻ đỏ "Chào buổi chiều" có khoảng trống lớn ở khổ dọc (`01-today.png`, `10-today-day5.png`). Chữ 一 trong "Từ của hôm nay" trông như một vạch trắng, khó hiểu. Có thể đặt khối Tiến độ vào chỗ trống, hoặc giảm chiều cao thẻ.
- **M3.** Pinyin trên chữ Hán (ruby) chỉ 13px. Từ nhiều âm tiết bị dồn (xuéxiào, jīchǎng, èrlíngèrliù) (`21-l20-grammar.png`, `14b-word-detail-full.png`). Nên tăng lên 15–16px trên iPad và thêm cài đặt "Cỡ pinyin".
- **M4.** Nút "½" (nghe chậm) không có chữ đi kèm. Người mới không hiểu nên cần nhãn «Chậm» hoặc biểu tượng con rùa.
- **M5.** Dòng "Bàn phím: Space để lật thẻ, phím 1–4…" vô nghĩa trên iPad không có bàn phím (`12-rev-read-back.png`). Chỉ nên hiện khi phát hiện có bàn phím vật lý.
- **M6.** Trang Ôn tập có nút "Ôn thêm 20 từ" ngay cạnh "Ôn 22 từ" khi tất cả đều đến hạn (`11-review.png`). Nên đổi thành «Ôn thêm từ yếu (không bắt buộc)» và chỉ hiện khi hết từ đến hạn.
- **M7.** Bài kiểm tra HSK1 hiện "Hán Việt: cá" ở câu "Chọn chữ Hán đúng" (`22b-test1-q.png`), làm lộ đáp án. Trong bài kiểm tra nên ẩn Hán Việt.
- **M8.** Chạm từ trong truyện thì khung nghĩa bật lên che nút "Đọc cả trang" và "Trang sau" (`17-story-tap.png`). Nên đặt khung phía trên dòng chữ, hoặc thu nhỏ lại.
- **M9.** Bài hát: dấu "，" bị tách rời, khoảng cách chữ không đều (`18-song.png`). Thơ: chữ dịch chuyển theo độ dài pinyin, ví dụ 霜 (`19-poem.png`).
- **M10.** Chữ 你 và 他 bị ghi "Chữ hội ý". Phổ biến hơn là xem chúng là chữ hình thanh (尔 / 也 gợi âm). Phần "尔 ěr" không có nghĩa nên thêm nghĩa ("ngươi"). Nên rà lại `chars.json` ở trường `ty` cho các chữ HSK1.
- **M11.** Bài 0 mô tả thanh 4 là "gần dấu huyền". Nhiều giáo trình cho người Việt so thanh 4 với "dấu sắc dứt khoát hoặc dấu nặng". Nên thêm ví dụ âm thanh so sánh "mà (骂) ~ giọng quát «Má!»".

## Điểm mạnh (nên giữ)

- Bài 0 có thẻ thanh điệu vẽ đường cao độ và màu theo thanh, kèm bài nghe đoán thanh 10 câu. Khi sai thì hiện đáp án và nghĩa (`03b-tonequiz-wrong.png`).
- Thẻ từ có Hán Việt, số nét và hoạt hình nét viết. Người Việt nhớ mặt chữ rất nhanh nhờ Hán Việt ("tạ tạ", "đối bất khởi").
- Luyện viết đủ cả 3 tầng: hiểu cấu tạo (bộ thủ, ghép bộ) → tô theo nét mờ → viết lại từ trí nhớ (#drill-write, thẻ "Nghĩa → nhớ chữ" có "Viết thử ở đây"). Phần này thật sự giúp nhớ mặt chữ.
- Ôn tập SRS dễ hiểu: 4 nút có ghi số ngày ("Nhớ · 3 ngày"). Sổ tay tự xếp từ theo ngày.
- Thư viện có tranh, chạm từ là ra pinyin, nghĩa và Hán Việt, lưu vào sổ tay được. Thơ Đường có cả âm Hán Việt, rất hợp người Việt.
- Tiếng Việt nhìn chung tự nhiên, không thấy lỗi chính tả. Một vài câu còn cứng, ví dụ «Câu chào và câu khẳng định đơn giản» trong khi bài có cả câu hỏi.

## 5 cải tiến có giá trị nhất nên làm tiếp

1. **Chia bài theo ngày, khớp nhịp đã chọn.** Trang Hôm nay chỉ giao phần việc của ngày (≈ 30 phút, có ước lượng phút cho từng bước). Bước Viết tối đa 6 chữ bắt buộc. Đây là thay đổi quan trọng nhất để người mới không bỏ cuộc trong tuần đầu.
2. **Viết lại phần ngữ pháp cho người chưa biết gì.** Mọi chữ Hán đều có pinyin và loa; thêm "So sánh với tiếng Việt", "Lỗi hay gặp ❌/✅" và một câu tự kiểm tra cuối phần. Giải thích sớm các từ chức năng như 很, 的, 了 ngay ở bài đầu tiên chúng xuất hiện.
3. **Sửa lỗi mất chữ trong Sổ tay (N1)** và làm "Thêm từ riêng" thân thiện hơn: tự điền khi trùng từ HSK, pinyin gõ kiểu số, hướng dẫn bàn phím viết tay.
4. **Giữ nội dung trong phạm vi đã học.** Đáp án nhiễu và câu luyện nghe chỉ lấy từ các bài đã học; câu nghe ở HSK1 hiện pinyin dưới phương án; khóa "Luyện nghe" cho tới khi học xong 2 bài.
5. **Luyện viết có lộ trình rõ.** Lần đầu: Máy chấm nét có chữ mờ → không chữ mờ → Trang ô li (sửa nhãn hàng). Lúc ôn: một chữ cũ "viết từ trí nhớ" xen vào lượt ôn hằng ngày. Tăng cỡ pinyin lên 15–16px trên iPad.
