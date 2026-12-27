"""Mở Xưởng video trên máy, có giọng VieNeu-TTS. Chỉ máy này truy cập được."""
import io, json, os, sys, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(os.environ.get("CONG", 8765))  # kiểm thử dùng cổng riêng
HERE = Path(__file__).resolve().parent
FILES = {"/": ("index.html", "text/html; charset=utf-8"), "/app.js": ("app.js", "text/javascript; charset=utf-8"),
         **{f"/{t}.js": (f"{t}.js", "text/javascript; charset=utf-8") for t in ("bang", "hang-loat", "theo-doi")},
         "/mp4-muxer.js": ("mp4-muxer.js", "text/javascript; charset=utf-8")}
MIME = {".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".mp3": "audio/mpeg", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2"}
for f in [*HERE.glob("giong/**/*"), *HERE.glob("vieneu/**/*"), *HERE.glob("chu/*"), *HERE.glob("mau/*")]:
    if f.is_file():
        r = f.relative_to(HERE).as_posix()
        FILES["/" + r] = (r, MIME.get(f.suffix, "application/octet-stream"))
VOICES = ["Ngọc Huyền", "Mai Anh", "Trúc Ly", "Thùy Dung", "Ngọc Trân", "Hải Đăng", "Thiện Minh", "Quang Sơn", "Ngọc Linh",
          "Đoan Trang", "Quỳnh Anh", "Phạm Tuyên", "Minh Đức", "Thanh Bình", "Mỹ Duyên", "Kim Thanh", "Thái Sơn", "Đức Trí"]
HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
lock, tts = threading.Lock(), None


def speak(text, voice):
    global tts
    with lock:
        if tts is None:
            from vieneu import Vieneu
            print("Đang nạp VieNeu-TTS, lần đầu phải tải model...", flush=True)
            tts = Vieneu()
        audio = tts.infer(text, voice=voice)
    import soundfile as sf
    f = io.BytesIO(); sf.write(f, audio, 48000, format="WAV", subtype="PCM_16")
    return f.getvalue()


class H(BaseHTTPRequestHandler):
    def out(self, code, body, kind="application/json; charset=utf-8"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        for k, v in (("Content-Type", kind), ("Content-Length", str(len(body))), ("Cache-Control", "no-store")):
            self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)

    def ok(self):  # chặn trang web khác gọi vào máy bạn
        o = self.headers.get("Origin")
        return self.headers.get("Host") in HOSTS and (not o or o.removeprefix("http://") in HOSTS)

    def do_GET(self):
        p = self.path.split("?")[0]
        if not self.ok(): return self.out(403, {"loi": "không được phép"})
        if p == "/api/giong": return self.out(200, {"giong": VOICES})
        if p in FILES: return self.out(200, (HERE / FILES[p][0]).read_bytes(), FILES[p][1])
        self.out(404, {"loi": "không có trang này"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not self.ok() or self.path != "/api/doc" or not 0 < n < 20000: return self.out(403, {"loi": "không được phép"})
        try:
            d = json.loads(self.rfile.read(n)); text = str(d["text"]).strip()[:1000]
            if not text or d.get("voice") not in VOICES: return self.out(400, {"loi": "thiếu lời đọc hoặc sai tên giọng"})
            self.out(200, speak(text, d["voice"]), "audio/wav")
        except Exception as e:
            print("LỖI:", repr(e), flush=True); self.out(500, {"loi": str(e)[:200] or "không rõ"})

    def log_message(self, *a): pass


class MayChu(ThreadingHTTPServer):
    request_queue_size = 128  # mặc định 5, trình duyệt mở 6 kết nối một lúc nên có file bị từ chối khi máy bận
    allow_reuse_address = os.name != "nt"  # trên Windows, bật cờ này thì hai bản cùng chiếm được một cổng


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # Windows mặc định cp1252, in tiếng Việt sẽ lỗi
    try:
        s = MayChu(("127.0.0.1", PORT), H)
    except OSError:
        sys.exit(f"Cổng {PORT} đang bận. Có thể công cụ đã mở sẵn, hãy thử http://127.0.0.1:{PORT}")
    print(f"Đang chạy tại http://127.0.0.1:{PORT}\nĐóng cửa sổ này để tắt.", flush=True)
    if not os.environ.get("KHONG_MO_TRINH_DUYET"):
        threading.Timer(1, webbrowser.open, [f"http://127.0.0.1:{PORT}"]).start()
    s.serve_forever()
