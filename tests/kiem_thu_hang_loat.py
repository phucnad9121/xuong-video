"""Kiểm thử làm hàng loạt: đọc CSV và XLSX, ghép ảnh, báo lỗi từng dòng, dừng và chạy tiếp, duyệt, tải zip.
Chạy kèm một con số để thử tải, ví dụ: python tests/kiem_thu_hang_loat.py 20"""
import asyncio, io, struct, sys, tempfile, time, zipfile, zlib
from pathlib import Path
from playwright.async_api import async_playwright
from chung import dung, may_chu

CONG = 8766
URL = f"http://127.0.0.1:{CONG}/"
DAU = "Tên,Giá,Size,Điểm nổi bật,Tên file ảnh,Link,Kiểu kịch bản,Giọng\r\n"


def png(w, h, mau):
    dong = b"\0" + bytes(mau) * w
    khoi = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + khoi(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + khoi(b"IDAT", zlib.compress(dong * h)) + khoi(b"IEND", b"")


def xlsx(hang):
    """File .xlsx tối thiểu: chữ nằm trong sharedStrings, có số, có ô bỏ trống, có dòng trống."""
    chu, dong = [], []
    for r, o in hang:
        c = ""
        for i, x in enumerate(o):
            if x is None: continue
            if isinstance(x, str): chu.append(x); c += f'<c r="{chr(65 + i)}{r}" t="s"><v>{len(chu) - 1}</v></c>'
            else: c += f'<c r="{chr(65 + i)}{r}"><v>{x}</v></c>'
        dong.append(f'<row r="{r}">{c}</row>')
    ns, rel = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    f = io.BytesIO()
    with zipfile.ZipFile(f, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("xl/workbook.xml", f'<workbook xmlns="{ns}" xmlns:r="{rel}"><sheets><sheet name="A" sheetId="1" r:id="rId7"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Target="worksheets/sheet1.xml"/></Relationships>')
        z.writestr("xl/sharedStrings.xml", f'<sst xmlns="{ns}">' + "".join(f"<si><r><t>{x[:2]}</t></r><r><t>{x[2:]}</t></r></si>" for x in chu) + "</sst>")
        z.writestr("xl/worksheets/sheet1.xml", f'<worksheet xmlns="{ns}"><sheetData>{"".join(dong)}</sheetData></worksheet>')
    return f.getvalue()


async def mo(b, res="720"):
    t = await b.new_page()
    t.loi = []
    t.on("pageerror", lambda e: t.loi.append(str(e)))
    t.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
    await t.goto(URL)
    await t.wait_for_function("document.getElementById('lodem').textContent", timeout=20000)
    await t.select_option("#res", res)
    await t.select_option("#voice", "t:ngoc_huyen")  # giọng nhẹ, để không phải tải model VieNeu
    return t


async def dong(t):
    """Trạng thái và ghi chú của từng dòng."""
    return await t.evaluate("[...document.querySelectorAll('#lods>li')].map(l=>({ten:l.children[0].textContent,tt:l.children[1].dataset.tt,ghi:l.children[4].textContent}))")


async def cho_xong(t, giay=120):
    await t.wait_for_function("document.getElementById('lodung').hidden && !document.getElementById('export').disabled", timeout=giay * 1000)


async def thu_doc_bang(b, tam):
    """Dữ liệu sai phải được báo đúng dòng, không dựng."""
    t = await mo(b)
    (tam / "xau").mkdir(); (tam / "xau" / "a.png").write_bytes(png(60, 80, (200, 80, 60)))
    await t.set_input_files("#lofanh", str(tam / "xau"))
    csv = DAU + 'Áo "đẹp",320000,M,"Vải mềm; Tay dài",a.png,https://e.com/1,Nhìn kỹ,hải đăng\r\n'.replace('Áo "đẹp"', '"Áo ""đẹp"", mới"') + \
        "\r\nQuần,320,,x,a,,,\r\n,100k,,x,a.png,,,\r\nMũ,99k,,x,mu.png,,kiểu lạ,Giọng Lạ\r\nVí,1.250.000,,\"Rẻ nhất\nDa bò\",A.PNG,e.com,Những điều cần xem,\r\n"
    await t.set_input_files("#lofbang", {"name": "san-pham.csv", "mimeType": "text/csv", "buffer": ("\ufeff" + csv).encode()})
    await t.wait_for_function("document.querySelectorAll('#lods>li').length==5", timeout=10000)
    d = await dong(t)
    dung(d[0] == {"ten": 'Dòng 2: Áo "đẹp", mới', "tt": "cho", "ghi": ""}, "CSV: đọc đúng dấu ngoặc kép và dấu phẩy")
    dung(d[1]["ten"].startswith("Dòng 4:") and d[1]["tt"] == "loi" and "thiếu số 0" in d[1]["ghi"], "CSV: giá bị Excel đổi thành 320 thì báo lỗi đúng dòng")
    dung(d[2]["tt"] == "loi" and "chưa có tên" in d[2]["ghi"], "CSV: báo dòng chưa có tên")
    dung(all(x in d[3]["ghi"] for x in ("mu.png", "kiểu lạ", "Giọng Lạ")), "CSV: báo thiếu ảnh, sai kiểu kịch bản và sai giọng")
    dung(d[4]["tt"] == "cho" and "Rẻ nhất" in d[4]["ghi"] and "link" in d[4]["ghi"], "CSV: ô nhiều dòng, nhắc từ dễ vi phạm và link sai")
    dung(await t.inner_text("#lochay") == "Dựng 2 video", "chỉ dựng các dòng hợp lệ")

    x = xlsx([(1, ["Tên", "Giá", "Tên file ảnh", "Size"]), (3, ["Áo Excel", 320000, "a.png"]), (4, ["Quần Excel", None, "b.png", "S & M".replace("&", "&amp;")])])
    await t.set_input_files("#lofbang", {"name": "bang.xlsx", "mimeType": "application/octet-stream", "buffer": x})
    await t.wait_for_function("document.querySelectorAll('#lods>li').length==2", timeout=10000)
    d = await dong(t)
    dung(d[0]["ten"] == "Dòng 3: Áo Excel" and d[0]["tt"] == "cho", "XLSX: đọc đúng dòng")
    dung(d[1]["tt"] == "loi" and "b.png" in d[1]["ghi"] and "chưa có giá" in d[1]["ghi"], "XLSX: báo thiếu ảnh và ô trống")

    for ten, nd, y in (("sai.csv", "a,b\r\n1,2".encode(), "thiếu cột"), ("sai.xlsx", b"khong phai zip", "bị hỏng"), ("cu.csv", "Tên".encode("utf-16-be") + b"\xff", "UTF-8")):
        await t.set_input_files("#lofbang", {"name": ten, "mimeType": "", "buffer": nd})
        await t.wait_for_function("y=>document.getElementById('lomsg').textContent.includes(y)", arg=y, timeout=5000)
    dung(len(await dong(t)) == 2, "file hỏng hoặc thiếu cột thì báo lý do, giữ danh sách cũ")
    await t.set_viewport_size({"width": 390, "height": 844})
    dung(await t.evaluate("document.documentElement.scrollWidth") <= 390, "danh sách không tràn ngang trên điện thoại")
    dung(not t.loi, f"đọc bảng: không có lỗi JavaScript {t.loi or ''}")


async def thu_dung(b, tam):
    """Dựng, một video lỗi, dừng, tải lại trang, chạy tiếp, duyệt, tải zip."""
    t = await mo(b)
    await t.fill("#name", "dự án đang mở")
    (tam / "anh" / "con").mkdir(parents=True)
    for i, m in enumerate([(200, 80, 60), (60, 120, 200), (70, 160, 90)]):
        (tam / "anh" / "con" / f"Áo {i}.png").write_bytes(png(600, 800, m))
    (tam / "anh" / "hong.jpg").write_bytes(b"khong phai anh")
    await t.set_input_files("#lofanh", str(tam / "anh"))
    csv = DAU + "Áo một,150000,,Vải mềm,Áo 0.png; Áo 1.png,https://e.com/1,,\r\nÁo hỏng,99k,,,hong.jpg,,,\r\nÁo ba,99k,,,Áo 2.png,https://e.com/3,Nhìn kỹ,Hải Đăng\r\n"
    await t.set_input_files("#lofbang", {"name": "sp.csv", "mimeType": "text/csv", "buffer": csv.encode()})
    await t.wait_for_function("document.getElementById('lochay').textContent=='Dựng 3 video'", timeout=10000)
    await t.click("#lochay")
    await t.wait_for_function("document.querySelectorAll('#lods .tt')[2].dataset.tt=='dang'", timeout=90000)
    d = await dong(t)
    dung(d[0]["tt"] == "duyet" and d[1]["tt"] == "loi" and "hong.jpg" in d[1]["ghi"], "một video lỗi không làm hỏng cả lô")
    await t.click("#lodung"); await cho_xong(t)
    dung((await dong(t))[2]["tt"] == "cho", "dừng được, video dở quay về chờ")
    dung(await t.input_value("#name") == "dự án đang mở", "dự án đang mở vẫn giữ nguyên")
    await t.wait_for_timeout(600)
    await t.reload()
    await t.wait_for_function("document.querySelectorAll('#lods>li').length==3", timeout=20000)
    dung([x["tt"] for x in await dong(t)] == ["duyet", "loi", "cho"] and await t.input_value("#name") == "dự án đang mở", "tải lại trang vẫn còn danh sách, video và dự án")
    await t.click("#lochay"); await cho_xong(t)
    dung((await dong(t))[2]["tt"] == "duyet", "chạy tiếp được sau khi tải lại trang")

    dung(await t.is_disabled("#lotai"), "chưa duyệt thì chưa tải được")
    await t.click("#lods>li:nth-child(1) button:text-is('Xem')")
    await t.wait_for_function("document.getElementById('lov').duration > 3", timeout=10000)
    dung("https://e.com/1" in await t.input_value("#locap") and "150.000đ" in await t.input_value("#locap"), "xem được video, caption có giá và link")
    await t.click("#lodat")
    dung("Áo ba" in await t.input_value("#locap"), "duyệt xong tự mở video kế tiếp")
    async with t.expect_download() as tv:
        await t.click("#lotai")
    with zipfile.ZipFile(await (await tv.value).path()) as z:
        dung(z.testzip() is None and z.namelist() == ["02-ao-mot.mp4", "02-ao-mot.txt", "02-ao-mot.srt"], "file zip đúng, chỉ có video đã duyệt")
        srt = z.read("02-ao-mot.srt").decode("utf-8-sig")
        dung(srt.startswith("1\r\n00:00:00,") and " --> " in srt, f"zip có phụ đề .srt ({srt[:40]!r})")
        dung(z.read("02-ao-mot.mp4")[4:8] == b"ftyp" and "https://e.com/1" in z.read("02-ao-mot.txt").decode("utf-8-sig"), "zip có MP4 và caption kèm link")
    await t.click("#losua")
    await t.wait_for_function("document.getElementById('name').value=='Áo ba'", timeout=5000)
    dung(True, "mở được một sản phẩm để sửa tay")
    await t.click("#undo")
    dung(await t.input_value("#name") == "dự án đang mở", "hoàn tác về dự án cũ")
    await t.click("#loxoa")
    await t.wait_for_function("!document.querySelector('#lods>li')", timeout=5000)
    await t.wait_for_timeout(300)
    con = await t.evaluate("new Promise(r=>{const q=indexedDB.open('xuong-video');q.onsuccess=()=>{const k=q.result.transaction('k').objectStore('k').getAllKeys();k.onsuccess=()=>r(k.result.filter(x=>x.startsWith('lo')))}})")
    dung(con == [], "xóa danh sách thì dọn sạch bộ nhớ trình duyệt")
    dung(not t.loi, f"dựng lô: không có lỗi JavaScript {t.loi or ''}")


async def thu_tai(b, tam, n):
    """Dựng n video, đo bộ nhớ và khoảng thời gian trang đứng lâu nhất."""
    t = await mo(b, "1080")
    (tam / "tai").mkdir()
    for i in range(n):
        (tam / "tai" / f"{i}.png").write_bytes(png(1500, 2000, (i * 11 % 255, 120, 180)))
    await t.set_input_files("#lofanh", str(tam / "tai"))
    csv = DAU + "".join(f"Sản phẩm số {i},{100 + i}k,S đến XL,Vải mềm; Tay dài; Có hai màu,{i}.png,https://e.com/{i},,\r\n" for i in range(n))
    await t.set_input_files("#lofbang", {"name": "sp.csv", "mimeType": "text/csv", "buffer": csv.encode()})
    await t.wait_for_function("n=>document.querySelectorAll('#lods>li').length==n", arg=n, timeout=20000)
    await t.evaluate("window.lau=0;let a=performance.now();setInterval(()=>{const b=performance.now();lau=Math.max(lau,b-a);a=b},50)")
    dau = time.time(); xong = 0
    await t.click("#lochay")
    while time.time() - dau < 60 * n:
        await t.wait_for_timeout(1000)
        k = await t.evaluate("[document.querySelectorAll('.tt[data-tt=duyet]').length,document.getElementById('lodung').hidden,performance.memory.usedJSHeapSize/1048576]")
        if k[0] != xong:
            xong = k[0]; print(f"  {xong}/{n} sau {time.time() - dau:.0f} giây, bộ nhớ JS {k[2]:.0f} MB", flush=True)
        if k[1]: break
    dung(xong == n, f"dựng xong {n} video trong {time.time() - dau:.0f} giây, trang đứng lâu nhất {await t.evaluate('lau') / 1000:.1f} giây")
    dung(not t.loi, f"thử tải: không có lỗi JavaScript {t.loi or ''}")


async def chay(n):
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
            if n:
                await thu_tai(await b.new_context(viewport={"width": 1280, "height": 860}), Path(d), n)
            else:  # hai phần độc lập, mỗi phần có bộ nhớ trình duyệt riêng nên chạy cùng lúc
                await asyncio.gather(thu_doc_bang(await b.new_context(viewport={"width": 1280, "height": 860}), Path(d)), thu_dung(await b.new_context(viewport={"width": 1280, "height": 860}), Path(d)))
        await b.close()


if __name__ == "__main__":
    with may_chu(CONG):
        asyncio.run(chay(int(sys.argv[1]) if len(sys.argv) > 1 else 0))
    print("Tất cả đều đạt.")
