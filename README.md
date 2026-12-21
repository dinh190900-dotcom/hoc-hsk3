# Học tiếng Trung HSK3

Giáo trình tự học tiếng Trung từ con số 0 đến HSK3, viết cho người Việt và dùng tốt trên iPad.

Nội dung chính:
- 55 bài học, 609 từ, có pinyin, âm Hán Việt, ngữ pháp và câu ví dụ.
- Ôn tập bằng thẻ nhớ (SRS) mỗi ngày.
- Luyện viết trên trang ô li bằng Apple Pencil.
- Chấm điểm thanh điệu khi bạn tự nói.
- Đề thi thử HSK1–3 đúng định dạng.
- Thư viện truyện, đồng dao và thơ.

Ứng dụng chạy hoàn toàn trên trình duyệt. Tiến độ lưu trên thiết bị, có thể sao lưu ra file. Sau lần mở đầu tiên, ứng dụng dùng được cả khi mất mạng.

## Dùng trên iPad

1. Mở trang bằng Safari.
2. Bấm nút Chia sẻ, chọn **Thêm vào MH chính**.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `app/` | Trang web hoàn chỉnh. GitHub Pages phục vụ thư mục này. |
| `src/` | Dữ liệu nguồn: từ vựng, ngữ pháp, thư viện, hình minh họa SVG, nguồn ảnh. |
| `build.py` | Sinh `app/data.js`, `app/ill.js` và các file nét chữ từ `src/`. |
| `gen_sw.py` | Sinh `app/sw.js`, danh sách file lưu cho chế độ offline. Chạy sau `build.py`. |
| `test/` | Kiểm thử bằng Playwright: `e2e.js`, `sync.js`, `bench.js`, `exam-vocab.js`. |
| `report/` | Báo cáo kiểm thử. |

## Dựng lại dữ liệu

`build.py` cần hai nguồn dữ liệu bên ngoài, không có trong repo:
- gói npm `hanzi-writer-data` 2.0.1: truyền đường dẫn tới thư mục `package` của gói;
- `dictionary.txt` của Make Me a Hanzi: đặt đường dẫn vào biến `MMAH`.

```bash
MMAH=/đường/dẫn/dictionary.txt python3 build.py /đường/dẫn/hanzi-writer-data/package
python3 gen_sw.py
```

## Chạy thử trên máy

```bash
python3 -m http.server 8765 --directory app
```

Các bài kiểm thử cần Playwright. Biến `HW_JS` trỏ tới file `hanzi-writer.min.js`:

```bash
HW_JS=app/hanzi-writer.min.js node test/e2e.js http://localhost:8765/
```

## Nguồn dữ liệu và giấy phép

- Dữ liệu nét chữ: Make Me a Hanzi, dùng qua thư viện Hanzi Writer.
- Ảnh thật: Wikimedia Commons. Mỗi ảnh giữ giấy phép riêng, ghi dưới ảnh và trong trang "Nguồn ảnh" của ứng dụng (dữ liệu tại `src/photo_credits.json`).
- Hình minh họa SVG: vẽ riêng cho dự án.
