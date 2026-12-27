/* Đọc bảng CSV/XLSX, ghi CSV và zip. Dùng chung cho phần hàng loạt và phần theo dõi. */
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

/* ---------- dùng chung ---------- */
// Bỏ dấu, chữ thường, để so tên cột và tên giọng
const bo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function docTep(f) { // File .csv, .tsv hoặc .xlsx -> [{dong, o}]
  if (f.size > 2e7) throw Error('file lớn quá 20 MB');
  if (/\.xls$/i.test(f.name)) throw Error('file .xls kiểu cũ không đọc được, hãy lưu lại thành .xlsx');
  const byte = await f.arrayBuffer();
  return /\.xlsx$/i.test(f.name) ? docXLSX(byte) : docCSV(giaiMaChu(byte).replace(/^\ufeff/, ''));
}
function timCot(bang, ten) { // ten: {khóa: [các tên cột]} -> {dau: dòng tiêu đề, cot: {khóa: vị trí hoặc -1}}
  const dau = bang.findIndex(h => h.o.some(x => x.trim()));
  if (dau < 0) throw Error('bảng trống');
  const td = bang[dau].o.map(bo);
  return { dau, cot: Object.fromEntries(Object.entries(ten).map(([k, ds]) => [k, td.findIndex(t => ds.includes(t))])) };
}
const ghiCSV = hang => new Blob(['\ufeff' + hang.map(h => h.map(x => /[",\n\r;]/.test(x = String(x ?? '')) ? `"${x.replace(/"/g, '""')}"` : x).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv' });
window.Bang = { docTep, timCot, ghiCSV, ghiZip, bo };
}
