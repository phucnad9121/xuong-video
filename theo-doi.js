/* Theo dõi kết quả: ghi tay hoặc nhập CSV số view, click, đơn, hoa hồng của từng video,
   rồi so theo kiểu mở đầu, giọng, độ dài và mẫu video. Chỉ lưu trong trình duyệt.
   app.js gọi TheoDoi(x) khi khởi động xong. */
{
const { docTep, timCot, ghiCSV, bo } = Bang;
const COT = [ // khóa, tên khi xuất, các tên chấp nhận khi nhập
  ['ma', 'mã', ['ma', 'ma video']], ['ngay', 'ngày', ['ngay', 'ngay dang']], ['ten', 'tên', ['ten', 'ten video', 'ten san pham', 'san pham']],
  ['kenh', 'kênh', ['kenh', 'nen tang']], ['kieu', 'kiểu mở đầu', ['kieu mo dau', 'kieu kich ban', 'kieu']], ['giong', 'giọng', ['giong', 'giong doc']],
  ['mau', 'mẫu video', ['mau video']], ['giay', 'độ dài (giây)', ['do dai giay', 'do dai', 'giay']],
  ['view', 'view', ['view', 'views', 'luot xem']], ['click', 'click', ['click', 'clicks', 'luot click', 'luot nhap']],
  ['don', 'đơn', ['don', 'don hang', 'so don']], ['hoahong', 'hoa hồng', ['hoa hong', 'hoa hong d']],
];
const SO = ['view', 'click', 'don', 'hoahong'];

function docSo(chu) { // "1.234", "1,2K", "12.500đ" -> số; trống -> null; không hiểu -> NaN
  const s = String(chu ?? '').trim().replace(/\s|đ$|vnđ$|₫$/gi, '');
  if (!s) return null;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return +s.replace(/[.,]/g, '');
  const m = s.replace(',', '.').match(/^(\d+(?:\.\d+)?)(k|m|tr)?$/i);
  return m ? Math.round(m[1] * ({ k: 1e3, m: 1e6, tr: 1e6 }[m[2]?.toLowerCase()] || 1) * 100) / 100 : NaN;
}
function docNgay(chu) { // nhận 2026-12-27, 27/12/2026 và số ngày của Excel
  const s = chu.trim(); let m;
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Math.round((s - 25569) * 864e5)).toISOString().slice(0, 10);
  if (m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)) return [m[1], m[2].padStart(2, '0'), m[3].padStart(2, '0')].join('-');
  if (m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/)) return [m[3], m[2].padStart(2, '0'), m[1].padStart(2, '0')].join('-');
  return '';
}
const homNay = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const nhomDai = g => !g ? 'Chưa rõ' : g < 10 ? 'Dưới 10 giây' : g < 15 ? '10 đến 15 giây' : g < 20 ? '15 đến 20 giây' : 'Từ 20 giây';

function soSanh(ds, nhom) { // [{ten, n, view, ctr, tile, hoahong}], nhiều view nhất trước
  const o = new Map();
  for (const r of ds) { const ten = nhom(r) || 'Chưa rõ', k = bo(ten); if (!o.has(k)) o.set(k, { ten, ds: [] }); o.get(k).ds.push(r); }
  const tb = (ds, k) => { const c = ds.filter(r => r[k] != null); return c.length ? c.reduce((a, r) => a + r[k], 0) / c.length : null; };
  // Tỷ lệ chỉ tính trên các video có đủ cả hai số
  const tyle = (ds, a, b) => { const c = ds.filter(r => r[a] != null && r[b]), m = c.reduce((t, r) => t + r[b], 0); return m ? c.reduce((t, r) => t + r[a], 0) / m : null; };
  return [...o.values()].map(({ ten, ds }) => ({ ten, n: ds.length, view: tb(ds, 'view'), ctr: tyle(ds, 'click', 'view'), tile: tyle(ds, 'don', 'click'), hoahong: tb(ds, 'hoahong') })).sort((a, b) => (b.view ?? -1) - (a.view ?? -1));
}

window.TheoDoi = async function (x) {
  const { $, idb } = x;
  let ds = [];
  const cu = await idb('readonly', o => o.get('kq'));
  if (Array.isArray(cu?.ds)) ds = cu.ds;
  const luu = () => idb('readwrite', o => o.put({ v: 1, ds }, 'kq'));
  const bao = t => $('tdmsg').textContent = t;
  const moi = r => ({ ma: 'td-' + Math.random().toString(36).slice(2, 10), ngay: homNay(), ten: '', kenh: '', kieu: '', giong: '', mau: '', giay: null, view: null, click: null, don: null, hoahong: null, ...r });
  const e = (the, chu = '', gan = {}) => Object.assign(document.createElement(the), { textContent: chu }, gan);
  const vn = (n, le = 0) => n == null ? '–' : n.toLocaleString('vi-VN', { maximumFractionDigits: le });
  const pt = n => n == null ? '–' : vn(n * 100, 1) + '%';

  function oNhap(r, k, nhan) {
    const i = e('input', '', { value: r[k] ?? '', type: k == 'ngay' ? 'date' : 'text' });
    i.setAttribute('aria-label', `${nhan} của ${r.ten || 'video chưa có tên'}`);
    if (SO.includes(k)) i.inputMode = 'numeric';
    i.onchange = () => {
      if (SO.includes(k)) {
        const n = docSo(i.value);
        i.setAttribute('aria-invalid', Number.isNaN(n));
        if (Number.isNaN(n)) return bao(`"${i.value}" không phải số. Ví dụ đúng: 1234 hoặc 1,2K.`);
        r[k] = n; i.value = n ?? '';
      } else r[k] = i.value.trim();
      luu(); veSoSanh(); bao('Đã lưu.');
    };
    return i;
  }
  function veBang() {
    $('tdbang').hidden = !ds.length; $('tdxuat').disabled = $('tdxoa').disabled = !ds.length;
    $('tdhang').replaceChildren(...ds.flatMap(r => {
      const h = e('tr'), ten = e('td'), xoa = e('td');
      const ct = e('tr', '', { className: 'ct' }), chu = e('td', '', { colSpan: 8 });
      ten.append(oNhap(r, 'ten', 'Tên'));
      chu.append(e('small', [r.kieu, r.giong, r.mau, r.giay ? vn(r.giay, 1) + ' giây' : ''].filter(Boolean).join(' · ') || 'Chưa rõ kiểu mở đầu, giọng và độ dài')); ct.append(chu);
      xoa.append(e('button', 'Xóa', { onclick: () => { ds = ds.filter(y => y != r); luu(); ve(); bao(`Đã xóa "${r.ten}" khỏi bảng.`); } }));
      h.append(ten, ...[['ngay', 'Ngày'], ['kenh', 'Kênh'], ['view', 'View'], ['click', 'Click'], ['don', 'Đơn'], ['hoahong', 'Hoa hồng']].map(([k, n]) => { const o = e('td'); o.append(oNhap(r, k, n)); return o; }), xoa);
      return [h, ct];
    }));
  }
  function veSoSanh() {
    const co = ds.filter(r => r.view != null);
    $('tdss').hidden = !co.length;
    $('tdluu').textContent = co.length < 10 ? `Mới có ${co.length} video có số view, chưa đủ để kết luận. Nên xem khi mỗi nhóm có từ 5 video.` : 'Nhóm dưới 5 video chỉ để tham khảo.';
    $('tdnhom').replaceChildren(...[['Kiểu mở đầu', r => r.kieu], ['Giọng', r => r.giong], ['Độ dài', r => nhomDai(r.giay)], ['Mẫu video', r => r.mau]].map(([tua, nhom]) => {
      const b = e('table'), dau = e('tr'), than = e('tbody'), th = e('thead'), khung = e('div', '', { className: 'cuon' });
      dau.append(...[tua, 'Video', 'View TB', 'Click/view', 'Đơn/click', 'Hoa hồng TB'].map(c => e('th', c, { scope: 'col' }))); th.append(dau);
      for (const g of soSanh(co, nhom)) {
        const h = e('tr'); if (g.n < 5) h.className = 'it';
        h.append(e('th', g.ten, { scope: 'row' }), ...[vn(g.n), vn(g.view), pt(g.ctr), pt(g.tile), g.hoahong == null ? '–' : vn(g.hoahong) + 'đ'].map(c => e('td', c)));
        than.append(h);
      }
      b.append(th, than); khung.append(b); return khung;
    }));
  }
  const ve = () => { veBang(); veSoSanh(); };

  async function nhap(f) {
    try {
      const bang = await docTep(f), { dau, cot } = timCot(bang, Object.fromEntries(COT.map(c => [c[0], c[2]])));
      if (cot.ten < 0 && cot.ma < 0) throw Error('thiếu cột "tên"');
      let them = 0, sua = 0; const loi = [], sau = ds.map(r => ({ ...r }));
      for (const { dong, o } of bang.slice(dau + 1)) {
        if (!o.some(c => c.trim())) continue;
        const r = {}, sai = [];
        for (const [k, nhan] of COT) {
          const c = (o[cot[k]] ?? '').trim(); if (!c) continue;
          r[k] = k == 'ngay' ? docNgay(c) : SO.includes(k) || k == 'giay' ? docSo(c) : c;
          if (Number.isNaN(r[k]) || k == 'ngay' && !r[k]) sai.push(`${nhan} "${c}"`);
        }
        if (sai.length) { loi.push(`dòng ${dong} sai ${sai.join(', ')}`); continue; }
        // Tìm theo mã, không có mã thì theo tên (và kênh, ngày nếu bảng có ghi)
        let khop = r.ma ? sau.filter(y => y.ma == r.ma) : [];
        if (!r.ma) khop = sau.filter(y => bo(y.ten) == bo(r.ten || '') && (!r.kenh || !y.kenh || bo(y.kenh) == bo(r.kenh)) && (!r.ngay || y.ngay == r.ngay));
        if (!r.ma && !r.ten) loi.push(`dòng ${dong} chưa có tên`);
        else if (khop.length > 1) loi.push(`dòng ${dong} trùng tên với ${khop.length} video, hãy ghi thêm mã hoặc ngày`);
        else if (khop.length) { Object.assign(khop[0], r); sua++; }
        else { sau.push(moi(r)); them++; }
      }
      ds = sau; luu(); ve();
      bao(`Đã nhập ${f.name}: thêm ${them}, cập nhật ${sua} video.` + (loi.length ? ` Bỏ qua ${loi.length} dòng: ${loi.slice(0, 5).join('; ')}${loi.length > 5 ? '; ...' : ''}.` : ''));
    } catch (er) { bao(`Không đọc được ${f.name}: ${er.message}.`); }
  }
  $('tdthem').onclick = () => { ds.unshift(moi({})); luu(); ve(); $('tdhang').querySelector('input').focus(); };
  $('tdnhap').onclick = () => $('tdfile').click();
  $('tdfile').onchange = ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) nhap(f); };
  $('tdxuat').onclick = () => x.taiVe('theo-doi-video.csv', ghiCSV([COT.map(c => c[1]), ...ds.map(r => COT.map(c => r[c[0]]))])).catch(er => bao(er.message));
  $('tdxoa').onclick = () => { if (confirm('Xóa toàn bộ bảng theo dõi? Hãy xuất CSV trước nếu còn cần.')) { ds = []; luu(); ve(); bao('Đã xóa bảng theo dõi.'); } };
  ve();
  return { them(moiCo) { // ghi video vừa tải, bỏ qua video đã có trong bảng
    const them = moiCo.filter(r => !ds.some(y => y.ma == r.ma)).map(({ luc, ...r }) => moi(r));
    if (!them.length) return;
    ds.unshift(...them); luu(); ve(); bao(`Đã thêm ${them.length} video vừa tải vào bảng. Đăng xong hãy ghi số liệu.`);
  } };
};
}
