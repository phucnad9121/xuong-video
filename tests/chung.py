"""Phần dùng chung của các bộ kiểm thử: mở máy chủ cục bộ và báo kết quả."""
import contextlib, os, socket, subprocess, sys, time, urllib.request
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding="utf-8")  # Windows mặc định cp1252, in tiếng Việt sẽ lỗi


def dung(dk, ten):
    if not dk:
        raise AssertionError(ten)
    print("ĐẠT:", ten, flush=True)


@contextlib.contextmanager
def may_chu(cong, thu_mo_lai=False):
    env = {**os.environ, "PYTHONUTF8": "1", "PYTHONPATH": str(GOC / "tests" / "gia_lap"), "KHONG_MO_TRINH_DUYET": "1", "CONG": str(cong)}
    lenh = [sys.executable, str(GOC / "mo_cong_cu.py")]
    with socket.socket() as k:
        k.settimeout(.5)
        if k.connect_ex(("127.0.0.1", cong)) == 0:
            sys.exit(f"Cổng {cong} đang bận. Hãy tắt công cụ đang chạy rồi thử lại.")
    sv = subprocess.Popen(lenh, env=env, stdout=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{cong}/", timeout=1); break
            except OSError:
                time.sleep(.2)
        if sv.poll() is not None:
            sys.exit(f"Không mở được công cụ ở cổng {cong}.")
        if thu_mo_lai:
            ban2 = subprocess.run(lenh, env=env, capture_output=True, timeout=15)
            dung(ban2.returncode != 0 and "đang bận" in ban2.stderr.decode("utf-8"), "mở lần hai thì báo cổng bận")
        yield
    finally:
        sv.kill()
