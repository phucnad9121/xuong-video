# Xưởng video sản phẩm

[![Kiểm thử](https://github.com/phucnad9121/xuong-video/actions/workflows/kiem-thu.yml/badge.svg)](https://github.com/phucnad9121/xuong-video/actions/workflows/kiem-thu.yml)

Tạo video sản phẩm dọc 9:16 có giọng đọc tiếng Việt ngay trong trình duyệt. Miễn phí, không cần tài khoản, ảnh và lời không rời khỏi máy.

**Dùng thử: https://phucnad9121.github.io/xuong-video/** (mở bằng Chrome hoặc Edge trên Windows hoặc macOS)

![Màn hình chính: xem trước video bên trái, thông tin sản phẩm và các cảnh bên phải](docs/anh-chup.png)

## Làm được gì

- Thả ảnh, nhập thông tin sản phẩm, tạo kịch bản theo 3 kiểu, rồi sửa từng cảnh.
- 24 giọng đọc tiếng Việt chạy ngay trong trang, hoặc tự thu âm.
- Phụ đề, nhạc nền tự tạo và nhỏ đi khi có lời.
- Xuất MP4 720p hoặc 1080p.
- Làm hàng loạt từ bảng CSV hoặc XLSX: ghép ảnh theo tên file, dựng lần lượt, duyệt từng video, tải một file zip kèm caption và link.
- Tự lưu trong trình duyệt, lưu và mở lại file dự án.

## Cách hoạt động

Web tĩnh viết bằng JavaScript thuần, không máy chủ, không bước build. Khung hình vẽ bằng Canvas, âm thanh trộn bằng Web Audio, giọng đọc chạy model ONNX trên WebAssembly, video nén bằng WebCodecs. Trang chỉ tải thêm phông chữ từ Google Fonts.

## Chạy trên máy

Trên Windows, xem [HUONG-DAN.md](HUONG-DAN.md). Bản này có thêm giọng VieNeu-TTS gốc, đọc hay hơn nhưng chậm hơn. Hoặc chạy bằng lệnh:

```
python mo_cong_cu.py
```

Kiểm thử (cần Google Chrome):

```
pip install playwright soundfile numpy
python tests/kiem_thu.py
python tests/kiem_thu_hang_loat.py
```

Việc sắp làm: xem [docs/KE-HOACH.md](docs/KE-HOACH.md).

## Ghi công

| Dự án | Dùng để | Giấy phép |
|---|---|---|
| [VietTiny-TTS](https://github.com/quzanh1130/VietTiny-TTS) | Giọng đọc trong trình duyệt | Apache 2.0 |
| [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) | Giọng đọc khi chạy trên máy | Apache 2.0 |
| [onnxruntime-web](https://github.com/microsoft/onnxruntime) | Chạy model giọng | MIT |
| [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) | Ghi file MP4 | MIT |
| [ecommerce-video-skills](https://github.com/xianyu110/ecommerce-video-skills) | Ý tưởng dựng cảnh, phụ đề và nhạc nền | |

## Giấy phép

Phần mã tự viết dùng giấy phép [MIT](LICENSE). Các thành phần bên thứ ba giữ giấy phép riêng: `giong/` (xem [NOTICE](giong/NOTICE.txt) và [LICENSE](giong/LICENSE.txt)) và `mp4-muxer.js` (xem [LICENSE-mp4-muxer.txt](LICENSE-mp4-muxer.txt)).
