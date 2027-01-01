# Kế hoạch

## Đã có
Thả ảnh, 3 kiểu kịch bản, sửa từng cảnh, hoàn tác, 24 giọng Việt trong trình duyệt, thu âm, nhạc tự tạo, 3 kiểu chữ, xuất MP4, lưu và mở dự án. Làm hàng loạt từ CSV/XLSX. Giọng VieNeu trong trình duyệt. Mẫu video theo ngành, clip mở đầu. Theo dõi kết quả. Từ điển sửa cách đọc. Phụ đề tô từng từ đang đọc. Xuất phụ đề .srt.

Cả 5 giai đoạn đã làm xong phần mã (27/12/2026). Việc còn lại là dùng thật, xem mục dưới.

## Chưa kiểm tra
- Nút thu âm.
- Làm hàng loạt với ảnh sản phẩm thật và khi trang nằm ở tab nền.
- Clip quay bằng điện thoại thật (mới thử bằng clip tự tạo).
- Giọng VieNeu trên máy yếu. Trên máy Dân (i7-12700H) mất 1,6 đến 1,9 giây cho mỗi giây tiếng.
- Chất lượng giọng khi nghe bằng tai: Dân cần nghe và ghi lại từ đọc sai.

## Giai đoạn 1: lên GitHub
1. Chạy công cụ và kiểm thử trên máy Dân, sửa lỗi Windows nếu có.
2. Hỏi Dân: repo công khai hay riêng tư, và giấy phép cho phần mã tự viết.
3. Tạo repo, GitHub Actions chạy kiểm thử, bật GitHub Pages. (Pages miễn phí cần repo công khai.)
4. README có ảnh chụp, link dùng thử, phần ghi công các dự án bên thứ ba.

Xong khi: mở link Pages trên máy khác, xuất được video có tiếng.

## Giai đoạn 2: làm hàng loạt
1. Nhập CSV trước, rồi XLSX. Cột: tên, giá, size, điểm nổi bật, tên file ảnh, link, kiểu kịch bản, giọng. Có file mẫu tải về.
2. Thả cả thư mục ảnh, ghép theo tên file. Báo rõ dòng nào thiếu ảnh hoặc sai dữ liệu.
3. Danh sách video với trạng thái: chờ, đang dựng, chờ duyệt, đạt, lỗi. Dựng lần lượt, dừng và chạy tiếp được, một video lỗi không làm hỏng cả lô.
4. Duyệt từng video trước khi tải. Tải kèm caption và link.
5. Giải phóng bộ nhớ sau mỗi video (`ImageBitmap`, blob URL).

Xong khi: 20 sản phẩm chạy một lượt không treo trang.

**Dừng ở đây.** Dân đăng khoảng 10 video và xem kết quả rồi mới quyết định làm tiếp.

## Giai đoạn 3: giọng VieNeu trong trình duyệt
Thử https://github.com/webdev-toanpham/vieneu-tts-web (thử nghiệm, model khoảng 272 MB, cần 350–500 MB bộ nhớ). Ban đầu là tùy chọn; từ 27/12/2026 Dân chọn VieNeu làm mặc định trên máy tính. Làm thử nghiệm nhỏ trước, đo tốc độ trên máy Dân rồi mới ghép.

## Giai đoạn 4: mẫu video
Mẫu cho đồ nam, đồ công nghệ, đồ tập gym. Cho phép chèn clip tự quay làm cảnh mở đầu.

## Giai đoạn 5: theo dõi kết quả
Ghi tay hoặc nhập CSV: view, click, đơn, hoa hồng theo từng video. So theo kiểu mở đầu, giọng, độ dài. Lưu trong trình duyệt, xuất CSV.
