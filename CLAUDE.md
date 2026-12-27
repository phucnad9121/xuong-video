# Xưởng video sản phẩm

Công cụ web tĩnh tạo video sản phẩm dọc 9:16 có giọng đọc tiếng Việt, chạy hoàn toàn trong trình duyệt.
Chủ dự án: Dân, lập trình viên full-stack. Mục đích: tự làm video affiliate (TikTok, Shopee Video), và làm portfolio.

Đọc `docs/KE-HOACH.md` trước khi làm. Làm từng giai đoạn, xong một giai đoạn thì dừng để Dân thử.

## Nguyên tắc
- Trả lời, viết giao diện, tài liệu và commit bằng tiếng Việt. Góp ý thẳng, nêu rõ điều chưa kiểm tra được.
- Chi phí 0 đồng: không thêm dịch vụ trả phí hay API key. Nếu buộc phải có thì hỏi trước.
- Web tĩnh, không máy chủ, không bước build. JavaScript thuần, đọc được, không minify mã của mình. Thêm thư viện thì hỏi trước, đặt file trong repo, ghi giấy phép.
- Ảnh và lời của người dùng không rời khỏi trình duyệt.
- Không làm: tự đăng hàng loạt nhiều tài khoản, dùng cookie đăng nhập, lách kiểm duyệt, cào dữ liệu vượt chống bot, ghép video của người khác, quảng cáo hàng nhái.
- Không tự bịa thông tin sản phẩm. Kịch bản chỉ dùng dữ liệu người dùng nhập.
- Hỏi trước khi push, tạo repo, đổi cài đặt GitHub hoặc xóa file. Không commit ảnh sản phẩm, video, file dự án của người dùng.

## Cấu trúc
| File | Vai trò |
|---|---|
| `index.html` | Giao diện và CSS |
| `app.js` | Toàn bộ logic: trạng thái, vẽ khung hình, âm thanh, giọng, xuất MP4 |
| `bang.js` | Đọc CSV/XLSX, ghi CSV và zip. Dùng chung cho hai file dưới |
| `hang-loat.js` | Làm hàng loạt: hiểu bảng, ghép ảnh và clip, hàng chờ, duyệt, tải zip |
| `theo-doi.js` | Theo dõi view, click, đơn, hoa hồng và so sánh theo nhóm |
| `mp4-muxer.js` | Thư viện ghi MP4 5.2.2 (MIT), không sửa |
| `giong/` | VietTiny-TTS (Apache 2.0) và onnxruntime-web 1.31.1 (MIT). Xem `NOTICE.txt` |
| `vieneu/` | vieneu-tts-web 0.5.0 đã build (Apache 2.0), không sửa. Model không nằm trong repo. Xem `NOTICE.txt` |
| `chu/` | Phông Be Vietnam Pro (SIL OFL), đặt trong repo để trang không phụ thuộc Google Fonts |
| `mau/v0..v4.mp3`, `mau/0..4.mp3` | Giọng thu sẵn cho kịch bản mẫu, đúng thứ tự cảnh: Hải Đăng (VieNeu) và Ngọc Huyền (giọng nhẹ) |
| `mo_cong_cu.py`, `mo-cong-cu.bat` | Máy chủ cục bộ 127.0.0.1:8765, thêm giọng VieNeu bản gốc |
| `tests/kiem_thu.py` | Kiểm thử đầu cuối bằng Playwright, cổng 8765 |
| `tests/kiem_thu_hang_loat.py` | Kiểm thử hàng loạt, cổng 8766, chạy song song được với bộ trên |
| `tests/kiem_thu_mo_rong.py` | Kiểm thử mẫu video, clip, theo dõi, cổng 8767. Thêm chữ `vieneu` để thử giọng VieNeu trong trình duyệt |
| `tests/chung.py` | Phần dùng chung: mở máy chủ, báo kết quả |

## Cách `app.js` hoạt động
- `S` là trạng thái dạng JSON (sản phẩm, cảnh, nhạc, giọng). Dữ liệu nặng nằm ở `blobs`, `imgs`, `auds` theo khóa; `S` chỉ giữ khóa. Khóa `mau-*` là dữ liệu mẫu.
- Trước khi sửa `S` gọi `mark()` (gộp các lần gõ liền nhau) hoặc `mark(1)` (bắt buộc tạo mốc hoàn tác), sửa xong gọi `all()`.
- `script()` sinh cảnh từ thông tin sản phẩm. `plan()` tính mốc thời gian. `dur()` lấy giá trị lớn nhất giữa số giây đặt tay và độ dài giọng.
- `frame(g, W, t)` vẽ một khung tại giây `t` theo hệ 1080×1920. Xem trước và xuất dùng chung hàm này, nên hai bên luôn giống nhau.
- `mix()` trộn giọng và nhạc bằng OfflineAudioContext, có nhớ kết quả theo `mixKey`.
- Giọng: `S.voice` là `t:<mã>` (VietTiny, trong trình duyệt), `w:<tên>` (VieNeu trong trình duyệt, tải 272 MB lần đầu) hoặc `v:<tên>` (VieNeu, qua `api/doc` của máy chủ cục bộ). `speakAll()` chỉ đọc các cảnh thiếu hoặc đã đổi lời.
- `render()` xuất bằng WebCodecs, ưu tiên H.264 và AAC.
- `GMD` là giọng mặc định: Hải Đăng (VieNeu) trên máy tính, Ngọc Huyền giọng nhẹ trên điện thoại và máy ít bộ nhớ. Kiểm thử phải tự chọn giọng nhẹ hoặc giả lập VieNeu để không tải 272 MB.
- Mẫu video nằm trong `MAUV`: chữ, nhạc, chuyển động và câu mở đầu theo ngành. Câu phải trung tính, không thêm thông tin sản phẩm.
- Clip mở đầu là thẻ `<video>` nằm trong `imgs`, vẽ như ảnh. Xem trước dùng `dongBo()`, xuất dùng `tuaClip()` tua đúng khung trước khi vẽ. Tạo cảnh thì gọi `kichBan()` thay cho `script()` để giữ clip.
- Hàng loạt: `app.js` gọi `HangLoat({...})` cuối phần khởi động. `dungMot()` tạm thay `S` bằng dữ liệu của một sản phẩm rồi trả lại, nên trong lúc dựng phần sửa bị khóa (`inert`) và không được gọi `all()`. Ảnh, giọng của mỗi video được giải phóng ngay sau khi dựng.
- Khóa IndexedDB của hàng loạt: `lo` (danh sách), `lo-a-<đường dẫn>` (ảnh), `lo-v-<id>` (video). Mở lại trang thì chạy tiếp được. Bảng theo dõi nằm ở khóa `kq`.
- Tự lưu vào IndexedDB `xuong-video`. Giữ tên khóa, dữ liệu cũ phải mở được sau khi nâng cấp (`good()` điền trường còn thiếu).

## Dễ vấp
- Excel để kiểu Mỹ tự đổi giá `320.000` thành số `320`. `docGia()` báo lỗi các giá dưới 1000 không có đơn vị, đừng bỏ.
- Sự kiện `seeked` của thẻ video có thể đến trước khi hình đổi. `tuaClip()` phải đối chiếu mốc thời gian của `VideoFrame`, đừng bỏ.
- Vòng lặp dài dùng `nghi()`, không dùng `setTimeout`: Chrome làm chậm hẹn giờ khi trang ở tab nền.
- `mo_cong_cu.py` chỉ phục vụ file có trong `FILES`, `giong/`, `vieneu/`, `chu/` và `mau/`. Thêm file ở nơi khác phải khai báo vào `FILES`.
- Khởi động không được chờ thứ gì từ mạng ngoài. `chuP` (phông chữ) chỉ được chờ khi xuất.
- Đổi câu trong kịch bản mẫu thì giọng thu sẵn không khớp nữa, trang sẽ tự đọc lại bằng model.
- Không dùng `new Function`, `eval`, hay `innerHTML` với dữ liệu người dùng.
- Chrome trên Linux không có bộ nén AAC nên video ra tiếng Opus. Bản đăng phải xuất trên Chrome Windows hoặc macOS.
- `window.claude` trong `give2()` chỉ để chạy khi trang nằm trên claude.ai, để nguyên.

## Lệnh
```
python mo_cong_cu.py              # chạy thử, mở http://127.0.0.1:8765
pip install playwright soundfile numpy
python tests/kiem_thu.py             # cần Google Chrome
python tests/kiem_thu_mo_rong.py
python tests/kiem_thu_hang_loat.py    # thêm số 20 ở cuối để thử tải 20 video
```
Chạy kiểm thử trước mỗi commit. Thêm tính năng thì thêm kiểm thử cho nó.
