"""Kiểm thử đầu cuối: mẫu có giọng, tạo kịch bản, đọc lại lời đã sửa, xuất MP4. Cần Google Chrome."""
import asyncio, os, socket, subprocess, sys, time, urllib.request
from pathlib import Path
from playwright.async_api import async_playwright

sys.stdout.reconfigure(encoding="utf-8")  # Windows mặc định cp1252, in tiếng Việt sẽ lỗi
GOC = Path(__file__).resolve().parent.parent
URL = "http://127.0.0.1:8765/"


def dung(dk, ten):
    if not dk:
        raise AssertionError(ten)
    print("ĐẠT:", ten, flush=True)


async def chay():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        t = await b.new_page(viewport={"width": 1280, "height": 860})
        loi = []
        t.on("pageerror", lambda e: loi.append(str(e)))
        await t.goto(URL)
        await t.wait_for_function("document.getElementById('vstate').textContent.startsWith('Đã có giọng')", timeout=15000)
        dung(True, "kịch bản mẫu có giọng sẵn")

        await t.fill("#name", "quần jean ống rộng")
        await t.fill("#price", "1.250.000đ")
        await t.click("#gen")
        dung("quần jean ống rộng" in await t.input_value("#line"), "tạo kịch bản theo sản phẩm mới")

        await t.select_option("#voice", "t:hai_dang")
        await t.fill("#line", "Lời đã sửa.")
        await t.select_option("#res", "720")
        await t.click("#export")
        await t.wait_for_function("!document.getElementById('export').disabled && /Xong|Chưa/.test(document.getElementById('xmsg').textContent)", timeout=240000)
        dung((await t.inner_text("#xmsg")).startswith("Xong"), "xuất được MP4")
        dung((await t.inner_text("#vstate")).startswith("Đã có giọng"), "lời đã sửa được đọc lại")
        await t.wait_for_function("document.getElementById('res-v').duration > 5", timeout=15000)
        dung(True, "video phát được")

        await t.wait_for_timeout(800)
        await t.reload()
        await t.wait_for_function("document.getElementById('line').value === 'Lời đã sửa.'", timeout=15000)
        dung(True, "tải lại trang vẫn giữ dữ liệu")

        await t.set_viewport_size({"width": 390, "height": 844})
        dung(await t.evaluate("document.documentElement.scrollWidth") <= 390, "không tràn ngang trên điện thoại")
        dung(not loi, f"không có lỗi JavaScript {loi or ''}")
        await b.close()


if __name__ == "__main__":
    env = {**os.environ, "PYTHONUTF8": "1", "PYTHONPATH": str(GOC / "tests" / "gia_lap"), "KHONG_MO_TRINH_DUYET": "1"}
    lenh = [sys.executable, str(GOC / "mo_cong_cu.py")]
    with socket.socket() as k:
        k.settimeout(.5)
        if k.connect_ex(("127.0.0.1", 8765)) == 0:
            sys.exit("Cổng 8765 đang bận. Hãy tắt công cụ đang chạy rồi thử lại.")
    sv = subprocess.Popen(lenh, env=env, stdout=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(URL, timeout=1); break
            except OSError:
                time.sleep(.2)
        if sv.poll() is not None:
            sys.exit("Không mở được công cụ ở cổng 8765.")
        ban2 = subprocess.run(lenh, env=env, capture_output=True, timeout=15)
        dung(ban2.returncode != 0 and "đang bận" in ban2.stderr.decode("utf-8"), "mở lần hai thì báo cổng bận")
        asyncio.run(chay())
        print("Tất cả đều đạt.")
    finally:
        sv.kill()
