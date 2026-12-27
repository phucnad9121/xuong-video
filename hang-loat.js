/* Làm hàng loạt: đọc bảng CSV/XLSX, ghép ảnh theo tên file, dựng lần lượt, duyệt rồi tải.
   app.js gọi HangLoat(x) khi khởi động xong. Mọi việc diễn ra trong trình duyệt. */
{
/* ---------- đọc bảng: trả về [{dong, o: [chữ, ...]}], dong là số dòng như trong Excel ---------- */
function docCSV(chu) {
  // Dấu phân cách là dấu xuất hiện nhiều nhất ở dòng đầu, không tính phần trong ngoặc kép
  const dau = chu.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '');
  const tach = [',', ';', '\t'].map(d => [dau.split(d).length, d]).sort((a, b) => b[0] - a[0])[0][1];
  const bang = [];
  let hang = [], o = '', trongNgoac = false;
  const hetO = () => { hang.push(o); o = ''; };
  const hetHang = () => { hetO(); bang.push({ dong: bang.length + 1, o: hang }); hang = []; };
  for (let i = 0; i < chu.length; i++) {
    const c = chu[i];
    if (trongNgoac) {
      if (c != '"') o += c;
      else if (chu[i + 1] == '"') { o += '"'; i++; }
      else trongNgoac = false;
    } else if (c == '"' && !o) trongNgoac = true;
    else if (c == tach) hetO();
    else if (c == '\n') hetHang();
    else if (c != '\r') o += c;
  }
  if (trongNgoac) throw Error('có dấu ngoặc kép mở mà không đóng');
  if (o || hang.length) hetHang();
  return bang;
}

function giaiMaChu(byte) {
  const b = new Uint8Array(byte);
  if (b[0] == 0xff && b[1] == 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  catch { throw Error('chữ trong file không phải UTF-8. Trong Excel, hãy lưu dạng "CSV UTF-8" hoặc .xlsx'); }
}

// XLSX là file zip chứa XML. Đọc mục lục ở cuối file rồi giải nén những phần cần.
async function moZip(byte) {
  const v = new DataView(byte), hong = () => Error('file .xlsx bị hỏng hoặc có mật khẩu');
  let p = v.byteLength - 22;
  while (p >= 0 && v.getUint32(p, true) != 0x06054b50) p--;
  if (p < 0) throw hong();
  const muc = new Map();
  let q = v.getUint32(p + 16, true);
  for (let n = v.getUint16(p + 10, true); n > 0; n--) {
    if (v.getUint32(q, true) != 0x02014b50) throw hong();
    const dai = v.getUint16(q + 28, true);
    muc.set(new TextDecoder().decode(new Uint8Array(byte, q + 46, dai)), { kieu: v.getUint16(q + 10, true), co: v.getUint32(q + 20, true), tai: v.getUint32(q + 42, true) });
    q += 46 + dai + v.getUint16(q + 30, true) + v.getUint16(q + 32, true);
  }
  return async ten => {
    const m = muc.get(ten);
    if (!m) return null;
    const dau = m.tai + 30 + v.getUint16(m.tai + 26, true) + v.getUint16(m.tai + 28, true), nen = new Blob([new Uint8Array(byte, dau, m.co)]);
    const chu = await (m.kieu ? new Response(nen.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : nen).text();
    return new DOMParser().parseFromString(chu, 'application/xml');
  };
}

async function docXLSX(byte) {
  const doc = await moZip(byte), the = (x, ten) => [...x.getElementsByTagNameNS('*', ten)];
  const so = await doc('xl/workbook.xml'), noi = await doc('xl/_rels/workbook.xml.rels');
  if (!so || !noi) throw Error('đây không phải file Excel .xlsx');
  const rid = the(so, 'sheet')[0].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const dich = the(noi, 'Relationship').find(r => r.getAttribute('Id') == rid).getAttribute('Target');
  const trang = await doc(dich.startsWith('/') ? dich.slice(1) : 'xl/' + dich), chung = await doc('xl/sharedStrings.xml');
  // Bỏ phần phiên âm (rPh) mà Excel lưu kèm chữ
  const gom = x => the(x, 't').filter(t => t.parentNode.localName != 'rPh').map(t => t.textContent).join('');
  const kho = chung ? the(chung, 'si').map(gom) : [];
  let dong = 0;
  return the(trang, 'row').map(r => {
    dong = +r.getAttribute('r') || dong + 1;
    const o = [];
    for (const c of the(r, 'c')) {
      const cot = (c.getAttribute('r') || '').match(/^[A-Z]+/)?.[0], kieu = c.getAttribute('t'), v = the(c, 'v')[0]?.textContent ?? '';
      const i = cot ? [...cot].reduce((a, k) => a * 26 + k.charCodeAt(0) - 64, 0) - 1 : o.length;
      o[i] = kieu == 's' ? kho[+v] ?? '' : kieu == 'inlineStr' ? gom(c) : v;
    }
    return { dong, o: Array.from(o, x => x ?? '') };
  });
}

/* ---------- hiểu bảng ---------- */
const bo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const COT = {
  name: ['ten', 'ten san pham', 'san pham'], price: ['gia', 'gia ban'], sizes: ['size', 'kich co', 'kich thuoc'],
  points: ['diem noi bat', 'noi bat'], anh: ['ten file anh', 'file anh', 'anh'], link: ['link', 'lien ket'],
  tpl: ['kieu kich ban', 'kich ban', 'kieu'], voice: ['giong', 'giong doc'],
};
const KIEU = [['ask', /^(ask|hoi|cau hoi|dat cau hoi)/], ['look', /^(look|nhin ky)/], ['list', /^(list|danh sach|nhung dieu)/]];

function docGia(chu) { // trả về [giá đã viết gọn, lỗi]
  const la = /^\d+$/.test(chu) || /^\d{1,3}([.,]\d{3})+$/.test(chu);
  if (!la && !/^\d+[.,]\d+$/.test(chu)) return [chu, ''];
  const n = la ? +chu.replace(/[.,]/g, '') : 0;
  if (n < 1000) return [chu, `giá "${chu}" có vẻ thiếu số 0 (Excel hay tự đổi 320.000 thành 320), hãy ghi 320000 hoặc 320k`];
  return [String(n).replace(/\B(?=(\d{3})+$)/g, '.') + 'đ', ''];
}

function docHang(bang, giong, BAD) {
  const dau = bang.findIndex(h => h.o.some(x => x.trim()));
  if (dau < 0) throw Error('bảng trống');
  const ten = bang[dau].o.map(bo), cot = {};
  for (const [k, ds] of Object.entries(COT)) cot[k] = ten.findIndex(t => ds.includes(t));
  const thieu = [['name', 'tên'], ['anh', 'tên file ảnh']].filter(([k]) => cot[k] < 0).map(x => `"${x[1]}"`);
  if (thieu.length) throw Error(`thiếu cột ${thieu.join(' và ')}. Hãy tải file mẫu để xem tên cột`);
  return bang.slice(dau + 1).filter(h => h.o.some(x => x.trim())).map(({ dong, o }) => {
    const lay = k => (o[cot[k]] ?? '').trim(), loi = [], nhac = [];
    const it = { dong, name: lay('name'), sizes: lay('sizes'), link: lay('link'), points: lay('points').split(/[\n;]/).map(x => x.trim()).filter(Boolean).join('\n'), anh: lay('anh').split(/[\n;,|]/).map(x => x.trim()).filter(Boolean), tpl: '', voice: '' };
    if (!it.name) loi.push('chưa có tên');
    if (!it.anh.length) loi.push('chưa ghi tên file ảnh');
    const [gia, loiGia] = docGia(lay('price'));
    it.price = gia; if (loiGia) loi.push(loiGia);
    if (lay('tpl')) {
      it.tpl = KIEU.find(([, r]) => r.test(bo(lay('tpl'))))?.[0] || '';
      if (!it.tpl) loi.push(`không có kiểu kịch bản "${lay('tpl')}"`);
    }
    if (lay('voice')) {
      const muon = bo(lay('voice')), goc = muon.includes('vieneu'), tim = muon.replace('vieneu', '').trim();
      it.voice = giong.find(g => g.ma.startsWith(goc ? 'v:' : 't:') && bo(g.ten.replace(/\(.*/, '')) == tim)?.ma || '';
      if (!it.voice) loi.push(`không có giọng "${lay('voice')}"` + (goc ? ' (giọng VieNeu chỉ có khi chạy trên máy)' : ''));
    }
    const so = it.points.split('\n').filter(Boolean).length, tu = [it.name, it.points].join('\n').match(BAD);
    if (!it.price) nhac.push('chưa có giá');
    if (!so) nhac.push('chưa có điểm nổi bật');
    if (so > 6) nhac.push(`có ${so} điểm nổi bật, video chỉ dùng 6 điểm đầu`);
    if (it.name.length > 80) nhac.push('tên quá dài, chữ có thể tràn khung');
    if (it.link && !/^https?:\/\/\S+$/i.test(it.link)) nhac.push('link không bắt đầu bằng http');
    if (tu) nhac.push(`có từ "${tu[2]}", chỉ dùng khi shop chứng minh được`);
    return { ...it, loi, nhac };
  });
}

const chuan = s => s.normalize('NFC').toLowerCase().replace(/\\/g, '/').replace(/^\.?\/+/, '');
function timAnh(ten, kho) { // kho: Map đường dẫn đã chuẩn hóa -> File. Trả về [đường dẫn, lỗi]
  const m = chuan(ten), khop = f => [...kho.keys()].filter(d => f(d) == m || f(d).endsWith('/' + m));
  let ds = khop(d => d);
  if (!ds.length) ds = khop(d => d.replace(/\.[^./]+$/, '')); // cho phép ghi thiếu đuôi .jpg
  if (ds.length == 1) return [ds[0], ''];
  return ['', ds.length ? `có ${ds.length} ảnh cùng tên "${ten}", hãy ghi kèm thư mục, ví dụ ${ds[0]}` : `thiếu ảnh "${ten}"`];
}

/* ---------- ghi zip không nén (MP4 vốn đã nén) ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
async function ghiZip(files) { // files: [{ten, blob}]
  const phan = [], mucLuc = [];
  let vt = 0;
  for (const { ten, blob } of files) {
    let c = -1;
    for (const x of new Uint8Array(await blob.arrayBuffer())) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
    const t = new TextEncoder().encode(ten);
    const dau = (ky, them) => { // phần chung của đầu mục và mục lục
      const v = new DataView(new ArrayBuffer(ky == 0x04034b50 ? 30 : 46)), d = them ? 2 : 0;
      v.setUint32(0, ky, true); v.setUint16(4, 20, true); if (them) v.setUint16(6, 20, true);
      v.setUint16(6 + d, 0x800, true); v.setUint16(12 + d, 0x21, true); // tên UTF-8, ngày 1/1/1980
      v.setUint32(14 + d, ~c >>> 0, true); v.setUint32(18 + d, blob.size, true); v.setUint32(22 + d, blob.size, true); v.setUint16(26 + d, t.length, true);
      if (them) v.setUint32(42, vt, true);
      return v;
    };
    mucLuc.push(dau(0x02014b50, true), t);
    phan.push(dau(0x04034b50), t, blob);
    vt += 30 + t.length + blob.size;
  }
  if (vt > 4e9) throw Error('tổng dung lượng quá 4 GB, hãy tải từng video');
  const cuoi = new DataView(new ArrayBuffer(22)), co = mucLuc.reduce((a, x) => a + x.byteLength, 0);
  cuoi.setUint32(0, 0x06054b50, true); cuoi.setUint16(8, files.length, true); cuoi.setUint16(10, files.length, true); cuoi.setUint32(12, co, true); cuoi.setUint32(16, vt, true);
  return new Blob([...phan, ...mucLuc, cuoi], { type: 'application/zip' });
}

/* ---------- giao diện và hàng chờ ---------- */
const TT = { cho: 'Chờ', dang: 'Đang dựng', duyet: 'Chờ duyệt', dat: 'Đạt', loi: 'Lỗi' };
const MAU = '\ufefftên,giá,size,điểm nổi bật,tên file ảnh,link,kiểu kịch bản,giọng\r\n' +
  'áo thun mẫu,150000,S đến XL,Cổ tròn; Tay ngắn; Có ba màu,ao-thun-1.jpg; ao-thun-2.jpg,https://example.com/ao-thun,Đặt câu hỏi,Ngọc Huyền\r\n' +
  'quần short mẫu,199k,M đến XXL,Hai túi hai bên; Lưng thun,quan-short.jpg,https://example.com/quan-short,Nhìn kỹ,Hải Đăng\r\n' +
  'balo mẫu,"1.250.000đ",,Có ngăn laptop; Hai ngăn bên hông,balo.png,https://example.com/balo,Những điều cần xem,\r\n';

window.HangLoat = async function (x) {
  const { $, idb } = x;
  let ds = [], kho = new Map(), dangChay = false, dangXem = null, dem = 0;
  const bao = t => $('lomsg').textContent = t;
  const luu = () => idb('readwrite', o => o.put({ v: 1, dem, ds: ds.map(({ li, blob, ...it }) => it) }, 'lo'));
  const moi = (the, chu, viec) => { const e = document.createElement(the); e.textContent = chu; if (viec) e.onclick = viec; return e; };
  const sanSang = it => it.tt == 'cho' && !it.loi.length && !it.thieu.length;

  function ve(it) {
    const sai = [...it.loi, ...it.thieu], tt = it.tt == 'cho' && sai.length ? 'loi' : it.tt;
    if (!it.li) {
      it.li = document.createElement('li');
      it.li.append(moi('strong', ''), moi('span', ''), moi('button', 'Xem', () => xem(it)), moi('button', 'Dựng lại', () => dungLai(it)), moi('p', ''));
      it.li.querySelector('span').className = 'tt';
    }
    const [ten, nhan, nutXem, nutLai, ghi] = it.li.children;
    ten.textContent = `Dòng ${it.dong}: ${it.name || '(chưa có tên)'}`;
    nhan.textContent = TT[tt] + (tt == 'dang' && it.tien ? ' ' + it.tien : ''); nhan.dataset.tt = tt;
    nutXem.hidden = !it.blob; nutLai.hidden = !(it.tt == 'duyet' || it.tt == 'dat' || it.tt == 'loi');
    ghi.textContent = [...(it.tt == 'cho' ? sai : []), it.ly, ...it.nhac.map(n => 'Lưu ý: ' + n), it.odd ? 'Lưu ý: video không phải H.264/AAC, có thể không đăng được' : ''].filter(Boolean).join('. ');
    ghi.hidden = !ghi.textContent;
  }
  function veChung() {
    const dem = {};
    for (const it of ds) { const k = it.tt == 'cho' && !sanSang(it) ? 'loi' : it.tt; dem[k] = (dem[k] || 0) + 1; }
    $('lodem').textContent = ds.length ? `${ds.length} sản phẩm: ` + Object.keys(TT).filter(k => dem[k]).map(k => `${dem[k]} ${TT[k].toLowerCase()}`).join(', ') + '.' : 'Chưa có sản phẩm nào.';
    $('lochay').textContent = `Dựng ${ds.filter(sanSang).length} video`;
    $('lochay').disabled = x.ban() || !ds.some(sanSang); $('lodung').hidden = !dangChay;
    $('lotai').disabled = !dem.dat; $('loxoa').disabled = dangChay || !ds.length;
    $('lobang').disabled = $('loanh').disabled = dangChay;
  }
  const veHet = () => { ds.forEach(ve); $('lods').replaceChildren(...ds.map(it => it.li)); veChung(); };

  /* nhận bảng và ảnh */
  function khop() { // ghép lại ảnh cho các dòng chưa dựng, lưu ảnh dùng đến để mở lại trang vẫn còn
    for (const it of ds) {
      if (it.tt != 'cho') continue;
      const kq = it.anh.map(a => timAnh(a, kho));
      it.file = kq.map(k => k[0]).filter(Boolean); it.thieu = kq.map(k => k[1]).filter(Boolean);
      for (const d of it.file) if (!kho.get(d).daLuu) { const f = kho.get(d); f.daLuu = true; idb('readwrite', o => o.put({ d, ten: f.name, blob: f }, 'lo-a-' + d)); }
    }
  }
  async function nhanBang(f) {
    if (ds.some(it => it.blob) && !confirm('Mở bảng mới sẽ xóa danh sách và các video đang có. Tiếp tục?')) return;
    try {
      if (f.size > 2e7) throw Error('file lớn quá 20 MB');
      const byte = await f.arrayBuffer(), giong = [...$('voice').options].map(o => ({ ma: o.value, ten: o.text }));
      const hang = docHang(/\.xlsx$/i.test(f.name) ? await docXLSX(byte) : docCSV(giaiMaChu(byte).replace(/^\ufeff/, '')), giong, x.BAD);
      if (!hang.length) throw Error('bảng chưa có sản phẩm nào');
      for (const k of ['lo-v-', 'lo-a-']) await idb('readwrite', o => o.delete(IDBKeyRange.bound(k, k + '\uffff'))); // bỏ video và ảnh của bảng cũ
      for (const a of kho.values()) a.daLuu = false;
      dongXem(); ds = hang.map(h => ({ ...h, id: ++dem, tt: 'cho', thieu: [], file: [], ly: '' }));
      khop(); veHet(); luu();
      const sai = ds.filter(it => !sanSang(it)).length;
      bao(`Đã đọc ${ds.length} sản phẩm từ ${f.name}.` + (sai ? ` ${sai} dòng chưa dựng được, xem lý do ở từng dòng.` : ''));
    } catch (e) { bao(`Không đọc được ${f.name}: ${e.message}.`); }
  }
  function nhanAnh(files) { // files: [{duong, file}]
    let n = 0;
    for (const { duong, file } of files) if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|avif|bmp|gif)$/i.test(file.name)) { kho.set(chuan(duong), file); n++; }
    khop(); veHet(); luu();
    if (n) bao(`Đã nhận ${n} ảnh.` + (ds.length ? '' : ' Giờ hãy chọn file bảng.'));
    else bao('Không thấy ảnh nào.');
  }
  async function nhan(files) {
    if (x.ban()) return bao('Đang xử lý, hãy thử lại sau khi xong.');
    const laBang = f => /\.(csv|xlsx?|tsv)$/i.test(f.file.name), bang = files.find(laBang), anh = files.filter(f => !laBang(f));
    if (anh.length) nhanAnh(anh);
    if (bang && /\.xls$/i.test(bang.file.name)) bao('File .xls kiểu cũ không đọc được, hãy lưu lại thành .xlsx.');
    else if (bang) await nhanBang(bang.file);
  }
  async function duyetThuMuc(muc, cha = '') { // đọc cả thư mục con
    if (muc.isFile) return [{ duong: cha + muc.name, file: await new Promise((r, j) => muc.file(r, j)) }];
    const doc = muc.createReader(), kq = [];
    for (;;) { // mỗi lần đọc chỉ trả tối đa 100 mục
      const m = await new Promise((r, j) => doc.readEntries(r, j));
      if (!m.length) return kq;
      for (const c of m) kq.push(...await duyetThuMuc(c, cha + muc.name + '/'));
    }
  }
  const tuInput = e => { const f = [...e.target.files].map(file => ({ duong: file.webkitRelativePath || file.name, file })); e.target.value = ''; if (f.length) nhan(f); };
  $('lobang').onclick = () => $('lofbang').click(); $('lofbang').onchange = tuInput;
  $('loanh').onclick = () => $('lofanh').click(); $('lofanh').onchange = tuInput;
  $('lomau').onclick = () => x.taiVe('mau-san-pham.csv', new Blob([MAU], { type: 'text/csv' })).catch(e => bao(e.message));

  /* dựng lần lượt */
  async function chay() {
    if (x.ban()) return;
    dangChay = true; x.batDau();
    const giuTrang = e => e.preventDefault(); addEventListener('beforeunload', giuTrang);
    let khoa, it, xong = 0;
    try { khoa = await navigator.wakeLock.request('screen'); } catch {} // giữ máy không ngủ, không có cũng được
    try {
      while (!x.dung() && (it = ds.find(sanSang))) {
        it.tt = 'dang'; it.ly = ''; it.tien = ''; ve(it); veChung();
        bao(`Đang dựng "${it.name}". Giữ trang này mở.`);
        try {
          const kq = await x.dungMot(it, it.file.map(d => kho.get(d)), t => { it.tien = t; ve(it); });
          it.blob = kq.blob; it.odd = kq.odd; it.tt = 'duyet'; xong++;
          // Đọc lại từ IndexedDB để video nằm trên đĩa thay vì trong bộ nhớ
          await idb('readwrite', o => o.put(kq.blob, 'lo-v-' + it.id));
          const dia = await idb('readonly', o => o.get('lo-v-' + it.id));
          if (dia) it.blob = dia; else it.ly = 'Bộ nhớ trình duyệt đã đầy, hãy tải video này trước khi đóng trang';
        } catch (e) {
          if (e.message == 'stop') it.tt = 'cho'; else { it.tt = 'loi'; it.ly = 'Chưa dựng được: ' + e.message; }
        }
        it.tien = ''; ve(it); veChung(); await luu();
      }
      bao(x.dung() ? `Đã dừng, xong ${xong} video. Bấm Dựng để chạy tiếp.` : `Đã dựng xong ${xong} video. Hãy xem và duyệt từng video.`);
    } finally {
      dangChay = false; removeEventListener('beforeunload', giuTrang); khoa?.release().catch(() => {}); x.ketThuc(); veChung();
    }
  }
  $('lochay').onclick = chay;
  $('lodung').onclick = () => { x.xinDung(); bao('Đang dừng.'); };
  async function dungLai(it) {
    if (it == dangXem) dongXem();
    delete it.blob; it.tt = 'cho'; it.ly = ''; it.odd = false; khop(); ve(it); veChung();
    await idb('readwrite', o => o.delete('lo-v-' + it.id)); luu();
  }

  /* duyệt và tải */
  const capt = it => x.caption(it), ten = it => `${String(it.dong).padStart(2, '0')}-${x.slug(it.name)}`;
  function dongXem() { dangXem = null; $('loxem').hidden = true; URL.revokeObjectURL($('lov').src); $('lov').removeAttribute('src'); $('lov').load(); $('loxem0').append($('loxem')); }
  function xem(it) {
    if (dangXem == it) return dongXem();
    dongXem(); dangXem = it; it.li.append($('loxem')); $('loxem').hidden = false;
    $('lov').src = URL.createObjectURL(it.blob); $('locap').value = capt(it); nutXem();
    it.li.scrollIntoView({ block: 'nearest' });
  }
  function nutXem() { const d = dangXem?.tt == 'dat'; $('lodat').textContent = d ? 'Bỏ duyệt' : 'Đạt'; $('lotai1').disabled = !d; }
  $('lodat').onclick = () => {
    const it = dangXem; it.tt = it.tt == 'dat' ? 'duyet' : 'dat'; ve(it); veChung(); nutXem(); luu();
    const sau = it.tt == 'dat' && ds.find(y => y.tt == 'duyet'); if (sau) xem(sau);
  };
  $('losua').onclick = async () => {
    if (x.ban()) return bao('Đang dựng video khác, hãy sửa sau khi xong.');
    const it = dangXem, thieu = it.file.some(d => !kho.has(d));
    if (thieu) return bao('Không còn ảnh của sản phẩm này, hãy chọn lại thư mục ảnh.');
    try { await x.moDeSua(it, it.file.map(d => kho.get(d))); $('lov').pause(); } catch (e) { bao('Chưa mở được: ' + e.message); }
  };
  $('lotai1').onclick = () => x.taiVe(ten(dangXem) + '.mp4', dangXem.blob).catch(() => bao('Chưa tải được video.'));
  $('lochep').onclick = async () => { try { await navigator.clipboard.writeText($('locap').value); bao('Đã chép caption.'); } catch { $('locap').select(); } };
  $('lotai').onclick = async () => {
    $('lotai').disabled = true; bao('Đang gom video.');
    try {
      const dat = ds.filter(it => it.tt == 'dat'), f = dat.flatMap(it => [{ ten: ten(it) + '.mp4', blob: it.blob }, { ten: ten(it) + '.txt', blob: new Blob(['\ufeff' + capt(it).replace(/\n/g, '\r\n')]) }]);
      await x.taiVe('video-da-duyet.zip', await ghiZip(f)); bao(`Đã gom ${dat.length} video kèm caption và link vào một file zip.`);
    } catch (e) { bao('Chưa tải được: ' + e.message); }
    veChung();
  };
  $('loxoa').onclick = async () => {
    if (!confirm('Xóa danh sách, ảnh và các video đã dựng khỏi trình duyệt?')) return;
    dongXem(); ds = []; kho = new Map(); veHet(); bao('Đã xóa danh sách.');
    await idb('readwrite', o => o.delete(IDBKeyRange.bound('lo', 'lo-\uffff')));
  };

  /* mở lại lô đang làm dở */
  const cu = await idb('readonly', o => o.get('lo'));
  if (Array.isArray(cu?.ds) && cu.ds.length) {
    for (const a of await idb('readonly', o => o.getAll(IDBKeyRange.bound('lo-a-', 'lo-a-\uffff'))) || []) {
      const f = new File([a.blob], a.ten, { type: a.blob.type }); f.daLuu = true; kho.set(a.d, f);
    }
    dem = cu.dem || 0; ds = cu.ds;
    for (const it of ds) {
      if (it.tt == 'dang') it.tt = 'cho';
      if (it.tt == 'duyet' || it.tt == 'dat') { it.blob = await idb('readonly', o => o.get('lo-v-' + it.id)); if (!it.blob) it.tt = 'cho'; }
    }
    khop();
  }
  veHet();
  return { nhan, keo: async dt => { // phải lấy các mục ngay khi thả, trước mọi await
    const muc = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
    try { await nhan((await Promise.all(muc.map(m => duyetThuMuc(m)))).flat()); } catch { bao('Không đọc được thư mục vừa thả.'); }
  }, ve: veChung };
};
}
