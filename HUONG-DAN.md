# Xưởng video sản phẩm, bản chạy trên máy

1. Cài Python 3.10 đến 3.13 bản 64-bit, tick "Add Python to PATH". Không cần FFmpeg.
2. Giải nén, nháy đúp `mo-cong-cu.bat`. Lần đầu cần mạng để tải thư viện, có thể lâu.
3. Trang mở tại http://127.0.0.1:8765. Dùng Chrome hoặc Edge.
4. Bấm "Phát" là có giọng đọc. Giọng mặc định là Hải Đăng (VieNeu), lần đầu tải 272 MB rồi giữ lại trong trình duyệt. Muốn nhanh thì chọn một giọng nhẹ. Nhóm cuối là VieNeu bản gốc, chạy qua máy chủ cục bộ.
5. Bấm "Phát" để xem, "Xuất MP4" để lấy video. Đóng cửa sổ đen để tắt.

## Làm nhiều video một lượt

1. Kéo xuống phần "Làm nhiều video một lượt", bấm "Tải file mẫu" rồi mở bằng Excel hoặc Google Sheets.
2. Điền mỗi sản phẩm một dòng. Bắt buộc có tên và tên file ảnh. Nhiều điểm nổi bật hoặc nhiều ảnh thì cách nhau bằng dấu chấm phẩy. Giá nên ghi `320000` hoặc `320k`, vì Excel có thể đổi `320.000` thành `320`.
3. Lưu dạng .xlsx hoặc "CSV UTF-8", rồi kéo cả bảng và thư mục ảnh vào trang. Dòng nào thiếu ảnh hoặc sai dữ liệu sẽ có lý do ngay tại dòng đó. Thiếu ảnh thì thả thêm ảnh; sai dữ liệu thì sửa bảng rồi thả lại.
4. Chọn nhạc, kiểu chữ, độ phân giải ở phần trên, rồi bấm "Dựng". Có thể dừng và chạy tiếp, kể cả sau khi đóng trang.
5. Xem từng video, bấm "Đạt", rồi "Tải các video đạt" để lấy file zip gồm MP4 và caption kèm link.

Danh sách và video được giữ trong trình duyệt đến khi bấm "Xóa danh sách" hoặc mở bảng mới.

## Clip mở đầu và mẫu video

- "Mẫu video" đổi kiểu chữ, nhạc, chuyển động và câu mở đầu. Chọn mẫu xong bấm "Tạo kịch bản".
- "Chèn clip mở đầu" đặt clip tự quay vào cảnh 1, không lấy tiếng. Chỉnh "Lấy clip từ giây" và "Số giây" nếu cần. Clip nên là MP4 (H.264), dưới 100 MB. iPhone: chọn Cài đặt > Camera > Định dạng > Tương thích nhất.
- Trong bảng hàng loạt, ghi giọng là `Hải Đăng (VieNeu)` hoặc `Hải Đăng` (giọng nhẹ). Để trống thì lấy giọng đang chọn trên trang.
- Làm hàng loạt thì ghi vào cột "mẫu video" và "clip mở đầu".

## Theo dõi kết quả

1. Tải video về là video tự có trong bảng "Theo dõi kết quả".
2. Đăng xong, điền ngày, kênh, view, click, đơn, hoa hồng. Hoặc nhập từ CSV, XLSX: dòng trùng mã hoặc trùng tên sẽ được cập nhật.
3. Xem phần "So sánh". Mỗi nhóm nên có từ 5 video mới đáng tin.
4. Thỉnh thoảng bấm "Xuất CSV" để giữ, vì bảng chỉ nằm trong trình duyệt.

Giọng: VieNeu-TTS (Apache 2.0), https://github.com/pnnbao97/VieNeu-TTS
Ghi MP4: mp4-muxer (MIT), xem LICENSE-mp4-muxer.txt
Ý tưởng cách dựng cảnh, phụ đề và nhạc nền nhỏ đi khi có lời: ecommerce-video-skills, https://github.com/xianyu110/ecommerce-video-skills
Giọng nhẹ: VietTiny-TTS (Apache 2.0), https://github.com/quzanh1130/VietTiny-TTS, xem giong/NOTICE.txt
VieNeu trong trình duyệt: vieneu-tts-web (Apache 2.0), https://github.com/webdev-toanpham/vieneu-tts-web, xem vieneu/NOTICE.txt
Chạy model: onnxruntime-web (MIT)
