# Xưởng video sản phẩm, bản chạy trên máy

1. Cài Python 3.10 đến 3.13 bản 64-bit, tick "Add Python to PATH". Không cần FFmpeg.
2. Giải nén, nháy đúp `mo-cong-cu.bat`. Lần đầu cần mạng để tải thư viện, có thể lâu.
3. Trang mở tại http://127.0.0.1:8765. Dùng Chrome hoặc Edge.
4. Bấm "Phát" là có giọng đọc. Danh sách giọng có 24 giọng nhẹ chạy ngay, nhóm cuối là VieNeu bản gốc (lần đầu phải tải model).
5. Bấm "Phát" để xem, "Xuất MP4" để lấy video. Đóng cửa sổ đen để tắt.

Giọng: VieNeu-TTS (Apache 2.0), https://github.com/pnnbao97/VieNeu-TTS
Ghi MP4: mp4-muxer (MIT), xem LICENSE-mp4-muxer.txt
Ý tưởng cách dựng cảnh, phụ đề và nhạc nền nhỏ đi khi có lời: ecommerce-video-skills, https://github.com/xianyu110/ecommerce-video-skills
Giọng nhẹ: VietTiny-TTS (Apache 2.0), https://github.com/quzanh1130/VietTiny-TTS, xem giong/NOTICE.txt
Chạy model: onnxruntime-web (MIT)
