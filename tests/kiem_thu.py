"""Kiểm thử đầu cuối: mẫu có giọng, tạo kịch bản, đọc lại lời đã sửa, xuất MP4. Cần Google Chrome."""
import asyncio
from playwright.async_api import async_playwright
from chung import dung, may_chu

URL = "http://127.0.0.1:8765/"


async def chay():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        t = await b.new_page(viewport={"width": 1280, "height": 860})
        loi = []
        ngoai = []
        t.on("request", lambda r: ngoai.append(r.url) if r.url.startswith("http") and not r.url.startswith(URL) else None)
        t.on("pageerror", lambda e: loi.append(str(e)))
        await t.goto(URL)
        await t.wait_for_function("document.getElementById('vstate').textContent.startsWith('Đã có giọng')", timeout=15000)
        dung(await t.input_value("#voice") == "w:Hải Đăng", "giọng mặc định là VieNeu, kịch bản mẫu có giọng sẵn")
        await t.click("#play")
        await t.wait_for_function("document.getElementById('play').textContent=='Dừng'", timeout=15000)
        await t.click("#play")
        dung(not ngoai, "phát kịch bản mẫu không phải tải model")
        dt = await (await b.new_context(**p.devices["Pixel 7"])).new_page()
        await dt.goto(URL)
        await dt.wait_for_function("document.getElementById('vstate').textContent.startsWith('Đã có giọng')", timeout=15000)
        dung(await dt.input_value("#voice") == "t:ngoc_huyen", "trên điện thoại mặc định là giọng nhẹ")
        await dt.context.close()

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
        dung(not ngoai, f"trang không gọi ra ngoài {ngoai or ''}")
        dung(await t.evaluate("document.fonts.check('800 60px \"Be Vietnam Pro\"', 'ưởng ệ')"), "có phông chữ tiếng Việt")
        dung(not loi, f"không có lỗi JavaScript {loi or ''}")
        await b.close()


if __name__ == "__main__":
    with may_chu(8765, thu_mo_lai=True):
        asyncio.run(chay())
    print("Tất cả đều đạt.")
