"""Kiểm thử mẫu video, clip mở đầu và bảng theo dõi kết quả.
Chạy kèm chữ vieneu để thử giọng VieNeu trong trình duyệt (tải 272 MB lần đầu): python tests/kiem_thu_mo_rong.py vieneu"""
import asyncio, base64, csv, io, sys, tempfile, time
from pathlib import Path
from playwright.async_api import async_playwright
from chung import dung, may_chu

CONG = 8767
URL = f"http://127.0.0.1:{CONG}/"
KHUNG = {"width": 1280, "height": 860}

# Clip 3 giây, 30 khung/giây, kênh đỏ tăng 6 đơn vị mỗi khung và lặp lại sau 30 khung: nhìn màu là biết khung thứ mấy
TAO_CLIP = """async () => {
  const M = Mp4Muxer, W = 360, H = 640, mx = new M.Muxer({target: new M.ArrayBufferTarget(), fastStart: 'in-memory', video: {codec: 'avc', width: W, height: H, frameRate: 30}});
  const e = new VideoEncoder({output: (c, m) => mx.addVideoChunk(c, m), error: x => { throw x }});
  e.configure({codec: 'avc1.42e01f', width: W, height: H, bitrate: 3e6, framerate: 30});
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgb(${40 + i % 30 * 6},120,90)`; g.fillRect(0, 0, W, H); const f = new VideoFrame(c, {timestamp: i * 1e6 / 30, duration: 1e6 / 30}); e.encode(f, {keyFrame: i % 30 == 0}); f.close(); }
  await e.flush(); mx.finalize(); let s = ''; for (const b of new Uint8Array(mx.target.buffer)) s += String.fromCharCode(b); return btoa(s);
}"""
# Đọc số khung của clip từ video đã xuất tại các giây cho trước
DOC_KHUNG = """async ds => {
  const v = document.getElementById('res-v'), c = document.createElement('canvas'); c.width = 72; c.height = 128; const g = c.getContext('2d'), kq = [];
  for (const t of ds) { await new Promise(r => { v.onseeked = r; v.currentTime = t; }); g.drawImage(v, 0, 0, 72, 128); kq.push((g.getImageData(4, 70, 1, 1).data[0] - 40) / 6); }
  return kq; }"""
XONG = "!document.getElementById('export').disabled && /Xong|Chưa/.test(document.getElementById('xmsg').textContent)"


async def mo(c, giong="t:ngoc_huyen"):  # giọng nhẹ, để không phải tải model VieNeu
    t = await c.new_page()
    t.loi = []
    t.on("pageerror", lambda e: t.loi.append(str(e)))
    t.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
    await t.goto(URL)
    await t.wait_for_function("document.getElementById('lodem').textContent && document.getElementById('vstate').textContent.startsWith('Đã có giọng')", timeout=20000)
    await t.select_option("#voice", giong)
    return t


async def thu_clip(c, tam):
    t = await mo(c)
    clip = base64.b64decode(await t.evaluate(TAO_CLIP))
    (tam / "clip.mp4").write_bytes(clip)
    await t.set_input_files("#fclip", str(tam / "clip.mp4"))
    await t.wait_for_function("document.getElementById('vstate').textContent.startsWith('Đã đặt clip')", timeout=20000)
    dung(await t.input_value("#dur") == "3" and await t.is_visible("#ofrom"), "chèn clip vào cảnh 1, tự lấy độ dài")
    await t.fill("#from", "1")
    await t.select_option("#res", "720")
    await t.click("#export")
    await t.wait_for_function(XONG, timeout=100000)
    dung((await t.inner_text("#xmsg")).startswith("Xong"), "xuất được video có clip")
    giay = [.5 + .1 * i + 1 / 60 for i in range(14)]  # giữa khung, tránh ranh giới; bỏ nửa giây đầu vì bộ nén chưa ổn định
    k = await t.evaluate(DOC_KHUNG, giay)
    lech = [(x - int((s + 1) * 30) + 15) % 30 - 15 for x, s in zip(k, giay)]
    dung(max(map(abs, lech)) < .7, f"clip chạy đúng từng khung, bắt đầu từ giây 1 (lệch {[round(x, 1) for x in lech]})")
    await t.click("#gen")
    dung(await t.is_visible("#ofrom"), "tạo kịch bản mới vẫn giữ clip mở đầu")
    await t.wait_for_timeout(700); await t.reload()
    await t.wait_for_function("document.getElementById('lodem').textContent", timeout=20000)
    dung(await t.is_visible("#boclip"), "tải lại trang vẫn còn clip")
    await t.click("#boclip")
    dung(not await t.is_visible("#ofrom") and not await t.is_visible("#boclip"), "bỏ được clip")
    await t.set_input_files("#fclip", {"name": "hong.mp4", "mimeType": "video/mp4", "buffer": b"khong phai clip"})
    await t.wait_for_function("document.getElementById('vstate').textContent.startsWith('Chưa dùng được clip')", timeout=25000)
    dung(True, "clip hỏng thì báo lỗi")

    # Hàng loạt: cột mẫu video và clip mở đầu
    from kiem_thu_hang_loat import png
    (tam / "sp").mkdir(); (tam / "sp" / "a.png").write_bytes(png(600, 800, (200, 80, 60))); (tam / "sp" / "quay.mp4").write_bytes(clip)
    await t.set_input_files("#lofanh", str(tam / "sp"))
    b = "Tên,Tên file ảnh,Mẫu video,Clip mở đầu\r\nGăng tay,a.png,Đồ tập gym,quay.mp4\r\nTai nghe,a.png,Mẫu lạ,mat.mp4\r\n"
    await t.set_input_files("#lofbang", {"name": "sp.csv", "mimeType": "text/csv", "buffer": b.encode()})
    await t.wait_for_function("document.querySelectorAll('#lods>li').length==2", timeout=10000)
    ghi = await t.inner_text("#lods>li:nth-child(2)")
    dung("Mẫu lạ" in ghi and "mat.mp4" in ghi, "hàng loạt: báo sai mẫu video và thiếu clip")
    await t.click("#lochay")
    await t.wait_for_function("document.querySelector('#lods .tt').dataset.tt=='duyet'", timeout=90000)
    await t.click("#lods>li:nth-child(1) button:text-is('Xem')"); await t.click("#lodat")
    async with t.expect_download():
        await t.click("#lotai1")
    await t.wait_for_function("document.querySelectorAll('#tdhang tr:not(.ct)').length==1", timeout=5000)
    ghi = await t.inner_text("#tdhang")
    dung("Đồ tập gym" in ghi and "Ngọc Huyền" in ghi, "tải video hàng loạt thì tự ghi vào bảng theo dõi")
    dung(not t.loi, f"clip: không có lỗi JavaScript {t.loi or ''}")


async def thu_mau(c):
    t = await mo(c)
    cau = set()
    for m, dau, chu in (("nam", "Anh em", "navy"), ("congnghe", "Đang cần", "neon"), ("gym", "Đi tập cần", "power")):
        await t.select_option("#mauv", m); await t.click("#gen")
        l = await t.input_value("#line"); cau.add(l)
        dung(l.startswith(dau) and "áo sơ mi trắng đi làm" in l and await t.input_value("#look") == chu, f"mẫu {m}: đổi câu mở đầu và kiểu chữ")
        # Cảnh 2 là áo trắng: quanh phụ đề phải có đủ điểm tối để đọc được chữ trắng
        await t.click("#strip button:nth-child(2)"); await t.wait_for_timeout(200)
        toi = await t.evaluate("(()=>{const d=document.getElementById('cv').getContext('2d').getImageData(150,655,240,60).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]<330)n++;return n/(d.length/4)})()")
        dung(toi > .12, f"mẫu {m}: phụ đề đọc được trên áo trắng (điểm tối {toi:.0%})")
        await t.click("#strip button:nth-child(1)")
    for k in ("look", "list"):
        await t.select_option("#tpl", k); await t.click("#gen"); cau.add(await t.input_value("#line"))
    dung(len(cau) == 5, "mỗi kiểu kịch bản có câu mở đầu riêng")
    dung(not t.loi, f"mẫu: không có lỗi JavaScript {t.loi or ''}")


# Giọng VieNeu giả lập: tải có tiến độ, đọc ra một tiếng bíp, để không phải tải model 272 MB
VIENEU_GIA = """
const cho = ms => new Promise(r => setTimeout(r, ms));
export const supportIssue = () => null;
export class VieneuTTS {
  constructor(o) { this.o = o; }
  async load() { for (const loaded of [50, 100]) { this.o.onProgress({ loaded, total: 100 }); await cho(150); } }
  async synthesize(t) { (window.daDoc ||= []).push(t); await cho(150); return { audio: Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i * .03) * .3), sampleRate: 48000 }; }
  dispose() {}
}
export function toWav(a, sr) {
  const v = new DataView(new ArrayBuffer(44 + a.length * 2)), chu = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  chu(0, 'RIFF'); v.setUint32(4, 36 + a.length * 2, true); chu(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); chu(36, 'data'); v.setUint32(40, a.length * 2, true);
  a.forEach((x, i) => v.setInt16(44 + i * 2, x * 32767, true)); return new Blob([v], { type: 'audio/wav' });
}"""


async def thu_trang_thai(c):
    """Dòng trạng thái khi tải model VieNeu không bị kẹt lại sau khi tải xong."""
    t = await mo(c)
    await t.route("**/vieneu/index.js", lambda r: r.fulfill(content_type="text/javascript", body=VIENEU_GIA))
    lo, xuat = await t.inner_text("#lomsg"), await t.inner_text("#xmsg")
    await t.select_option("#voice", "w:Mai Anh"); await t.select_option("#res", "720")
    await t.evaluate("window.nk=[];new MutationObserver(()=>nk.push(document.getElementById('xmsg').textContent)).observe(document.getElementById('xmsg'),{childList:true})")
    await t.click("#try")
    await t.wait_for_function("document.getElementById('vmsg').textContent=='Đang phát thử.'", timeout=15000)
    dung(await t.inner_text("#xmsg") == xuat and await t.inner_text("#lomsg") == lo, "nghe thử VieNeu: tải xong thì trả lại dòng trạng thái cũ")
    await t.evaluate("nk.length=0"); await t.reload(); await t.wait_for_function("document.getElementById('lodem').textContent", timeout=20000)
    await t.evaluate("window.nk=[];new MutationObserver(()=>nk.push(document.getElementById('xmsg').textContent)).observe(document.getElementById('xmsg'),{childList:true})")
    await t.click("#export")
    await t.wait_for_function(XONG, timeout=60000)
    nk = await t.evaluate("nk")
    tai, doc = next(i for i, x in enumerate(nk) if "VieNeu 100%" in x), next((i for i, x in enumerate(nk) if x == "Đang tạo giọng đọc, cảnh 2/5."), -1)
    dung(doc > tai and not any("Đang tải" in x for x in nk[doc:]) and nk[-1].startswith("Xong"), "xuất bằng VieNeu: dòng trạng thái chuyển từ tải sang đọc từng cảnh")
    dung(not t.loi, f"trạng thái: không có lỗi JavaScript {t.loi or ''}")


async def thu_tu_dien(c):
    """Từ điển sửa cách đọc: đổi lời gửi cho giọng, giữ phụ đề, tự đọc lại, còn sau khi tải lại trang."""
    t = await mo(c)
    await t.route("**/vieneu/index.js", lambda r: r.fulfill(content_type="text/javascript", body=VIENEU_GIA))
    await t.select_option("#voice", "w:Mai Anh")
    await t.fill("#line", "Áo cao 170cm, bắt sóng 5G rất nhanh")
    await t.click("#speak"); await t.wait_for_function("document.getElementById('vmsg').textContent.startsWith('Đã có giọng')", timeout=30000)
    await t.evaluate("daDoc.length=0")
    await t.click("details summary"); await t.fill("#tudien", "5g = năm gờ\ncm=xen ti mét\nkhông có dấu bằng")
    xem = await t.inner_text("#tdxem")
    dung(xem == "Cảnh này sẽ đọc là: Áo cao 170xen ti mét, bắt sóng năm gờ rất nhanh", f"từ điển: xem trước câu đọc ({xem})")
    dung("đã đổi" in await t.inner_text("#vstate"), "từ điển: đổi từ điển thì cảnh cần đọc lại")
    dung(await t.input_value("#line") == "Áo cao 170cm, bắt sóng 5G rất nhanh", "từ điển: lời và phụ đề giữ nguyên")
    await t.click("#play"); await t.wait_for_function("window.daDoc.length && document.getElementById('vstate').textContent.startsWith('Đã có giọng')", timeout=30000)
    dung("Áo cao 170xen ti mét, bắt sóng năm gờ rất nhanh" in await t.evaluate("daDoc"), "từ điển: giọng nhận câu đã sửa")
    await cho_luu(t, "tudien", lambda x: isinstance(x, str) and "5g" in x); await cho_luu(t, "state", lambda x: x and any("năm gờ" in (c.get("vdoc") or "") for c in x["scenes"])); await t.reload()
    await t.wait_for_function("document.getElementById('lodem').textContent", timeout=20000)
    dung("5g = năm gờ" in await t.input_value("#tudien"), "từ điển: còn sau khi tải lại trang")
    dung(await t.inner_text("#vstate") != "" and "đã đổi" not in await t.inner_text("#vstate"), "từ điển: tải lại không bắt đọc lại")
    dung(not t.loi, f"từ điển: không có lỗi JavaScript {t.loi or ''}")


# Quét cảnh 1 theo thanh tua, ghi lại cụm phụ đề và từ đang được tô (màu hl của kiểu chữ "Trắng đổ bóng")
QUET = """async () => {
  const P = CanvasRenderingContext2D.prototype, goc = P.fillText, kq = []; let ve = [];
  P.fillText = function (t, ...r) { ve.push([t, this.fillStyle]); return goc.call(this, t, ...r); };
  const sk = document.getElementById('seek');
  for (let v = 0; v <= 1000; v += 4) {
    ve = []; sk.value = v; sk.dispatchEvent(new Event('input'));
    if (!document.getElementById('which').textContent.startsWith('Cảnh 1/')) break;
    const cu = ve.filter(([t]) => t != 'VIDEO MẪU');
    kq.push([cu.map(x => x[0]).join(' '), cu.filter(x => x[1] == '#ffc2b3').map(x => x[0]).join(' ')]);
  }
  P.fillText = goc; return kq; }"""


DA_LUU = """k => new Promise(r => { const q = indexedDB.open('xuong-video'); q.onsuccess = () => { const g = q.result.transaction('k').objectStore('k').get(k); g.onsuccess = () => r(g.result ?? null); g.onerror = () => r(null); }; q.onerror = () => r(null); })"""


async def cho_luu(t, khoa, dk):  # chờ trang ghi xong vào IndexedDB rồi mới tải lại, thay cho chờ cố định
    for _ in range(100):
        if dk(await t.evaluate(DA_LUU, khoa)): return
        await t.wait_for_timeout(100)
    raise AssertionError(f"chưa lưu {khoa} sau 10 giây")


async def thu_phu_de(c):
    """Phụ đề tô từng từ: chạy đúng thứ tự, chờ hết phần lời không có trong phụ đề, tắt được."""
    t = await mo(c)
    await t.uncheck("#auto"); await t.select_option("#look", "clean")
    await t.fill("#line", "Điều thứ nhất: vải mát mịn, thấm hút mồ hôi tốt.")
    await t.fill("#sub", "vải mát mịn, thấm hút mồ hôi tốt"); await t.fill("#title", ""); await t.fill("#cta", "")
    if await t.is_enabled("#vdel"): await t.click("#vdel")
    await t.fill("#dur", "8")
    kq = await t.evaluate(QUET)
    to = [x[1] for x in kq]
    thu_tu = [w for i, w in enumerate(to) if w and (i == 0 or w != to[i - 1])]
    dung(thu_tu == "vải mát mịn, thấm hút mồ hôi tốt".split(), f"phụ đề: tô lần lượt từng từ ({thu_tu})")
    dau = next(i for i, w in enumerate(to) if w)
    dung(dau > 3 and all(not w for w in to[:dau]), f"phụ đề: chưa tô khi còn đọc 'Điều thứ nhất' (từ đầu ở bước {dau})")
    dung(all(len(w.split()) <= 1 for w in to), "phụ đề: mỗi lúc chỉ tô một từ")
    await t.select_option("#res", "720"); await t.click("#export"); await t.wait_for_function(XONG, timeout=60000)
    async with t.expect_download() as tv:
        await t.click("#dlsrt")
    srt = Path(await (await tv.value).path()).read_bytes().decode("utf-8-sig").replace("\r\n", "\n")
    khoi = [k.split("\n") for k in srt.strip().split("\n\n")]
    import re
    giay = lambda x: int(x[:2]) * 3600 + int(x[3:5]) * 60 + int(x[6:8]) + int(x[9:]) / 1000
    moc = [tuple(map(giay, k[1].split(" --> "))) for k in khoi]
    dung(all(k[0] == str(i + 1) and re.fullmatch(r"\d\d:\d\d:\d\d,\d{3} --> \d\d:\d\d:\d\d,\d{3}", k[1]) for i, k in enumerate(khoi)), "srt: đúng định dạng, đánh số liên tục")
    dung(all(a < b for a, b in moc) and all(moc[i][1] <= moc[i + 1][0] + 1e-3 for i in range(len(moc) - 1)), "srt: mốc tăng dần, không chồng nhau")
    dung(khoi[0][2] == "vải mát mịn," and moc[0][0] > 0.1, f"srt: dòng đầu là cụm đầu của cảnh 1 ({khoi[0][2:]})")
    dung(not any("**" in x or "|" in x for k in khoi for x in k[2:]), "srt: bỏ dấu tô màu và ngắt dòng")
    await t.select_option("#chay", "cum")
    kq2 = await t.evaluate(QUET)
    dung(kq2 and not any(x[1] for x in kq2) and any(x[0] for x in kq2), "phụ đề: chọn hiện từng cụm thì không tô từ")
    await cho_luu(t, "state", lambda x: x and x.get("chay") == "cum"); await t.reload(); await t.wait_for_function("document.getElementById('lodem').textContent", timeout=20000)
    dung(await t.input_value("#chay") == "cum", "phụ đề: nhớ lựa chọn sau khi tải lại")
    dung(not t.loi, f"phụ đề: không có lỗi JavaScript {t.loi or ''}")


async def thu_theo_doi(c):
    t = await mo(c)
    dong = ["Tên,Ngày đăng,Kiểu mở đầu,Giọng,Độ dài,View,Click,Đơn,Hoa hồng"]
    for i in range(6):
        dong.append(f'Áo {i},{i + 1}/12/2026,Nhìn kỹ chi tiết,Mai Anh,12,"{(i + 1) * 1000:,}",{(i + 1) * 20},{i},"{i * 12}.500đ"' if i else f"Áo {i},2026-12-01,Đặt câu hỏi mở đầu,Hải Đăng,22,1.2K,30,3,45000")
    dong.append("Áo sai,1/12/2026,,,,nhiều,,,")
    await t.set_input_files("#tdfile", {"name": "kq.csv", "mimeType": "text/csv", "buffer": "\r\n".join(dong).encode()})
    await t.wait_for_function("document.querySelectorAll('#tdhang tr:not(.ct)').length==6", timeout=5000)
    m = await t.inner_text("#tdmsg")
    dung("thêm 6" in m and "dòng 8" in m and "nhiều" in m, "nhập CSV, báo dòng có số sai")
    o = lambda nhom: t.evaluate("n=>[...document.querySelectorAll('#tdnhom table')[n].querySelectorAll('tbody tr')].map(r=>[...r.children].map(c=>c.textContent))", nhom)
    k = await o(0)
    # nhóm "Nhìn kỹ": view 2000..6000 (TB 4000, tổng 20000), click 40..120 (tổng 400), đơn 1..5 (tổng 15)
    dung(k[0][:5] == ["Nhìn kỹ chi tiết", "5", "4.000", "2%", "3,8%"], "so sánh theo kiểu mở đầu tính đúng")
    dung(k[1][:4] == ["Đặt câu hỏi mở đầu", "1", "1.200", "2,5%"] and k[1][5] == "45.000đ", "hiểu 1.2K và hoa hồng")
    dung([x[0] for x in await o(2)] == ["10 đến 15 giây", "Từ 20 giây"], "so sánh theo độ dài")
    async with t.expect_download() as tv:
        await t.click("#tdxuat")
    x = Path(await (await tv.value).path()).read_bytes().decode("utf-8-sig")
    h = list(csv.reader(io.StringIO(x)))
    dung(len(h) == 7 and h[1][1] == "2026-12-01", "xuất CSV đủ dòng, ngày đúng")
    # Nhập lại chính file đó, sửa view của một video: phải cập nhật, không nhân đôi
    h[1][8] = "9999"; f = io.StringIO(); csv.writer(f).writerows(h)
    await t.set_input_files("#tdfile", {"name": "lai.csv", "mimeType": "text/csv", "buffer": f.getvalue().encode()})
    await t.wait_for_function("document.getElementById('tdmsg').textContent.includes('cập nhật 6')", timeout=5000)
    dung(await t.locator("#tdhang tr:not(.ct)").count() == 6 and (await o(0))[0][2] == "9.999", "nhập lại thì cập nhật, không nhân đôi")
    v = t.get_by_label("View của Áo 1")
    await v.fill("abc"); await v.press("Tab")
    dung(await v.get_attribute("aria-invalid") == "true", "gõ sai số thì báo ngay")
    await v.fill("5K"); await v.press("Tab")
    dung(await v.input_value() == "5000", "gõ 5K thành 5000")
    await t.wait_for_timeout(300); await t.reload()
    await t.wait_for_function("document.querySelectorAll('#tdhang tr:not(.ct)').length==6", timeout=20000)
    dung(await t.get_by_label("View của Áo 1").input_value() == "5000", "tải lại trang vẫn còn bảng theo dõi")
    await t.set_viewport_size({"width": 390, "height": 844})
    dung(await t.evaluate("document.documentElement.scrollWidth") <= 390, "bảng theo dõi không tràn ngang trên điện thoại")
    dung(not t.loi, f"theo dõi: không có lỗi JavaScript {t.loi or ''}")


async def thu_vieneu(p, ho_so):
    c = await p.chromium.launch_persistent_context(ho_so, channel="chrome", viewport=KHUNG)
    t = await mo(c)
    await t.select_option("#voice", "w:Mai Anh"); await t.select_option("#res", "720")
    dau = time.time(); await t.click("#export")
    await t.wait_for_function(XONG, timeout=400000)
    dung((await t.inner_text("#xmsg")).startswith("Xong") and "Đã có giọng" in await t.inner_text("#vstate"), f"VieNeu trong trình duyệt: xuất được video sau {time.time() - dau:.0f} giây")
    dung(not t.loi, f"VieNeu: không có lỗi JavaScript {t.loi or ''}")
    await c.close()


async def chay():
    async with async_playwright() as p:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
            if "vieneu" in sys.argv:
                return await thu_vieneu(p, sys.argv[2] if len(sys.argv) > 2 else d)
            b = await p.chromium.launch(channel="chrome")
            await asyncio.gather(thu_clip(await b.new_context(viewport=KHUNG), Path(d)), thu_mau(await b.new_context(viewport=KHUNG)), thu_theo_doi(await b.new_context(viewport=KHUNG)), thu_trang_thai(await b.new_context(viewport=KHUNG)), thu_tu_dien(await b.new_context(viewport=KHUNG)), thu_phu_de(await b.new_context(viewport=KHUNG)))
            await b.close()


if __name__ == "__main__":
    with may_chu(CONG):
        asyncio.run(chay())
    print("Tất cả đều đạt.")
