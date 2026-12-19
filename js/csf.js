/* Central Sakti Finance: sambungan ke database dan hitungan sisa pinjaman (dipakai portal & admin).
   Kunci di bawah adalah kunci publik Supabase; data dilindungi aturan akses di database. */
(function () {
  const CSF = {
    URL: 'https://uoyzpnxaomrvhorykvsb.supabase.co',
    KEY: 'sb_publishable_ppDoXLzjpZ_rMXkCgrGd1g_AXq5m5nR',
    WA: '62811295886'
  };
  const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

  const rp = n => (n == null || isNaN(n)) ? '–' : (n < -0.5 ? '−' : '') + 'Rp' + Math.round(Math.abs(n)).toLocaleString('id-ID');
  const pct = n => n == null ? '–' : (+n).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%';
  const num = v => v == null || v === '' ? null : +v;
  const ym = s => { const [y, m] = String(s).split('-').map(Number); return { y, m }; };
  const addM = (a, k) => { const t = a.y * 12 + (a.m - 1) + k; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; };
  const ymStr = a => `${a.y}-${String(a.m).padStart(2, '0')}-01`;
  const bulan = s => { if (!s) return '–'; const a = ym(s); return `${BULAN[a.m - 1]} ${a.y}`; };
  const bln = s => { if (!s) return '–'; const a = ym(s); return `${BLN[a.m - 1]} ${a.y}`; };
  const tgl = s => { if (!s) return '–'; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return `${d} ${BLN[m - 1]} ${y}`; };
  const jatuhTempo = (per, hari) => { if (!per || !hari) return null; const a = ym(per), akhir = new Date(Date.UTC(a.y, a.m, 0)).getUTCDate(); return `${a.y}-${String(a.m).padStart(2, '0')}-${String(Math.min(hari, akhir)).padStart(2, '0')}`; };
  const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const selisihHari = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const kini = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; };
  const selisihBulan = (a, b) => (b.y - a.y) * 12 + (b.m - a.m);
  const judul = s => String(s || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const JENIS = { angsuran: 'Angsuran', bunga_saja: 'Bunga saja', sebagian: 'Sebagian', pelunasan: 'Pelunasan', lainnya: 'Lainnya' };
  const CARA = { potong_gaji: 'Potong gaji (GreatDay)', kasir: 'Kasir', transfer: 'Transfer', lainnya: 'Lainnya' };
  const PRODUK = { pinjaman_karyawan: 'Pinjaman karyawan', kds: 'KDS motor', dana_tunai: 'Dana tunai BPKB' };

  /* Hitung posisi satu pinjaman dari syarat kontraknya (hasil negosiasi) dan pembayaran yang tercatat. */
  function hitung(p) {
    const P = +p.pokok_awal, bayar = (p.bayar || []).slice().sort((a, b) => a.periode < b.periode ? -1 : 1);
    const pokokSistem = bayar.reduce((s, b) => s + (+b.pokok || 0), 0);
    const sisa = Math.max(0, +p.sisa_pokok_awal - pokokSistem);
    const lunas = p.status === 'lunas' || sisa <= 1;
    const last = bayar.length ? bayar[bayar.length - 1].periode : null;
    const mulai = last ? addM(ym(last), 1) : addM(ym(p.posisi_per), 1);
    const r = p.bunga_persen == null ? null : +p.bunga_persen / 100;
    const adm = +p.admin_bulanan || 0;
    const rows = []; let alasan = null;
    if (!lunas) {
      let s = sisa, per = mulai;
      while (s > 0.5 && rows.length < 120) {
        let bg, pk;
        if (p.metode === 'flat') {
          bg = num(p.bunga_bulanan) || 0;
          pk = num(p.pokok_bulanan) || (p.tenor ? P / p.tenor : null);
        } else {
          if (r == null) { alasan = 'Persen bunga belum diisi'; break; }
          bg = Math.round(s * r);
          pk = p.cicilan != null ? +p.cicilan - adm - bg : (num(p.pokok_bulanan) || (p.tenor ? P / p.tenor : null));
        }
        if (!pk || pk <= 0) { alasan = alasan || 'Tenor atau pokok per bulan belum diisi'; break; }
        pk = Math.min(pk, s); s -= pk;
        rows.push({ periode: ymStr(per), jatuh: jatuhTempo(ymStr(per), p.jatuh_tempo_hari), pokok: pk, bunga: bg, admin: adm, total: pk + bg + adm, sisa: Math.max(0, s) });
        per = addM(per, 1);
      }
      if (rows.length >= 120) alasan = 'Lebih dari 120 bulan';
    }
    const now = kini();
    const jalan = p.tgl_pinjam ? Math.max(0, selisihBulan(ym(p.tgl_pinjam), now)) : null;
    return {
      P, sisa, lunas, rows, alasan, bayar,
      pokokTerbayar: P - sisa,
      pokokSebelum: P - +p.sisa_pokok_awal,
      bungaSistem: bayar.reduce((s, b) => s + (+b.bunga || 0), 0),
      adminSistem: bayar.reduce((s, b) => s + (+b.admin || 0), 0),
      dendaSistem: bayar.reduce((s, b) => s + (+b.denda || 0), 0),
      next: rows[0] || null,
      mulai: ymStr(mulai),
      lunasPada: rows.length && !alasan ? rows[rows.length - 1].periode : null,
      sisaAngsuran: alasan ? null : rows.length,
      angsuranKe: p.metode === 'flat' && p.tenor && !alasan ? Math.max(0, p.tenor - rows.length) : null,
      jalan,
      lewatTenor: !lunas && p.tenor && jalan != null && jalan > p.tenor,
      telatHari: rows[0] && rows[0].jatuh ? Math.max(0, selisihHari(rows[0].jatuh, hariIni())) : 0,
      hariLagi: rows[0] && rows[0].jatuh ? selisihHari(hariIni(), rows[0].jatuh) : null,
      progres: P > 0 ? Math.min(1, Math.max(0, (P - sisa) / P)) : 0
    };
  }

  function bungaLabel(p) {
    if (p.metode === 'flat') return `Flat ${pct(p.bunga_persen)}/bulan` + (p.bunga_bulanan != null ? ` · ${rp(+p.bunga_bulanan)}` : '');
    return p.bunga_persen == null ? 'Menurun · persen belum diisi' : `Menurun ${pct(p.bunga_persen)} dari sisa pokok`;
  }

  async function api(path, { method = 'GET', body, token, prefer } = {}) {
    const h = { apikey: CSF.KEY, 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    if (prefer) h.Prefer = prefer;
    let r;
    try { r = await fetch(CSF.URL + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { throw new Error('Tidak tersambung ke server. Periksa internet Anda.'); }
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (_) { }
    if (!r.ok) { const e = new Error((j && (j.pesan || j.message || j.msg || j.error_description)) || ('Gagal (' + r.status + ')')); e.status = r.status; e.data = j; throw e; }
    return j;
  }


  /* ===== tagihan & kwitansi ===== */
  function terbilang(n) {
    n = Math.floor(Math.abs(+n || 0));
    const a = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    const f = x => x < 12 ? a[x] : x < 20 ? f(x - 10) + ' belas' : x < 100 ? f(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + f(x % 10) : '')
      : x < 200 ? 'seratus' + (x - 100 ? ' ' + f(x - 100) : '') : x < 1000 ? f(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + f(x % 100) : '')
      : x < 2000 ? 'seribu' + (x - 1000 ? ' ' + f(x - 1000) : '') : x < 1e6 ? f(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + f(x % 1000) : '')
      : x < 1e9 ? f(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + f(x % 1e6) : '') : f(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + f(x % 1e9) : '');
    const t = n === 0 ? 'nol' : f(n);
    return t.charAt(0).toUpperCase() + t.slice(1) + ' rupiah';
  }
  const kodeNo = p => (p.kode || 'KDS').replace(/\s/g, '');
  /* nomor kwitansi tetap: kode pinjaman + bulan (+ urutan kalau sebulan lebih dari sekali) */
  function nomorKwitansi(p, h, b) {
    const sama = h.bayar.filter(x => x.periode === b.periode), i = sama.indexOf(b);
    return `KWT/${kodeNo(p)}/${b.periode.slice(0, 7).replace('-', '')}${i > 0 ? '-' + (i + 1) : ''}`;
  }
  function sisaSetelah(p, h, b) {
    let s = +p.sisa_pokok_awal;
    for (const x of h.bayar) { s -= +x.pokok || 0; if (x === b) break; }
    return Math.max(0, s);
  }
  function dokumen(o) {
    const sym = (document.getElementById('csf-logo') || {}).outerHTML || '';
    const baris = o.rows.filter(r => r[1]).map(r => `<tr><td>${esc(r[0])}</td><td class="r">${rp(r[1])}</td></tr>`).join('');
    return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(o.judul)} ${esc(o.nomor)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Montserrat:wght@800&display=swap" rel="stylesheet">
<style>@page{size:A5;margin:12mm}*{box-sizing:border-box}body{margin:0;background:#eef1f6;font:14px/1.5 "Plus Jakarta Sans",Arial,sans-serif;color:#121d36}
.lb{max-width:560px;margin:16px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 20px 50px -30px rgba(11,29,69,.5);position:relative}
.hd{display:flex;align-items:center;gap:12px;padding:18px 22px;background:linear-gradient(160deg,#17346f,#0a1a40);color:#fff;border-bottom:4px solid #FFBC05}
.hd svg{width:38px;height:49px;flex:none}.hd b{font:800 15px Montserrat,sans-serif;display:block;letter-spacing:.01em}.hd small{color:#c6d0e4;font-size:12px}
.hd .j{margin-left:auto;text-align:right}.hd .j small{display:block!important;font-size:11.5px;color:#c6d0e4}.hd .j b{font:800 17px "Plus Jakarta Sans",sans-serif;color:#ffd75e}.hd .j small{display:block}
.bd{padding:18px 22px}.g{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px;margin-bottom:14px}.g small{display:block;color:#566278;font-size:11.5px}.g b{font-size:14.5px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td{padding:8px 0;border-bottom:1px solid #e1e6ef}.r{text-align:right;white-space:nowrap}
.tot{display:flex;justify-content:space-between;align-items:baseline;margin-top:12px;padding:12px 14px;border-radius:12px;background:#fff7dd;border:1px solid #f3d999}
.tot b{font-size:22px;letter-spacing:-.02em}.tb{font-style:italic;color:#566278;font-size:13px;margin-top:6px}
.ct{margin-top:14px;font-size:12.5px;color:#3b4760}.ct p{margin:3px 0}.ft{display:flex;justify-content:space-between;align-items:flex-end;margin-top:22px;font-size:12px;color:#566278}
.ttd{text-align:center;min-width:150px}.ttd span{display:block;margin-top:44px;border-top:1px solid #9aa5ba;padding-top:4px}
.cap{position:absolute;right:22px;top:96px;transform:rotate(-12deg);border:3px solid #127a4a;color:#127a4a;font:800 20px Montserrat,sans-serif;padding:4px 12px;border-radius:8px;opacity:.85}
.no-print{max-width:560px;margin:0 auto 16px;display:flex;gap:8px;padding:0 4px}.no-print button{flex:1;min-height:46px;border:0;border-radius:12px;font:700 15px "Plus Jakarta Sans",sans-serif;background:#0b1d45;color:#fff;cursor:pointer}
@media(max-width:460px){.hd{padding:14px 16px}.hd small{display:none}.hd b{font-size:13px}.hd .j b{font-size:15px}.bd{padding:14px 16px}.cap{top:76px}}
@media print{body{background:#fff}.lb{box-shadow:none;margin:0;max-width:none;border-radius:0}.no-print{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>
<svg width="0" height="0" style="position:absolute">${sym}</svg>
<div class="lb">${o.cap ? `<div class="cap">${esc(o.cap)}</div>` : ''}
<div class="hd"><svg viewBox="0 0 500 638"><use href="#csf-logo"/></svg><div><b>CENTRAL SAKTI FINANCE</b><small>Central Sakti Group · Surakarta–Wonogiri</small></div><div class="j"><b>${esc(o.judul)}</b><small>${esc(o.nomor)}</small></div></div>
<div class="bd"><div class="g"><div><small>${esc(o.labelKepada || 'Kepada')}</small><b>${esc(o.kepada)}</b><small>${esc(o.kepadaSub || '')}</small></div><div><small>Tanggal</small><b>${esc(o.tanggal)}</b></div>
<div style="grid-column:1/-1"><small>${esc(o.labelUntuk || 'Untuk')}</small><b>${esc(o.untuk)}</b></div></div>
<table>${baris}</table>
<div class="tot"><span>${esc(o.labelTotal || 'Total')}</span><b>${rp(o.total)}</b></div><div class="tb">${terbilang(o.total)}</div>
<div class="ct">${(o.catatan || []).filter(Boolean).map(c => `<p>${esc(c)}</p>`).join('')}</div>
<div class="ft"><span>Dokumen dibuat oleh sistem Central Sakti Finance.<br>Admin WhatsApp 0811-295-886</span><div class="ttd">${esc(o.ttd || 'Admin')}<span>Central Sakti Finance</span></div></div></div></div>
<div class="no-print"><button onclick="print()">Cetak / simpan PDF</button></div></body></html>`;
  }
  function kwitansi(p, h, b, nama, sub, oleh) {
    const tot = (+b.pokok || 0) + (+b.bunga || 0) + (+b.admin || 0) + (+b.denda || 0), sisa = sisaSetelah(p, h, b);
    return {
      judul: 'KWITANSI', nomor: nomorKwitansi(p, h, b), tanggal: b.tgl_bayar ? tgl(b.tgl_bayar) : bulan(b.periode),
      labelKepada: 'Telah diterima dari', kepada: judul(nama), kepadaSub: sub, labelUntuk: 'Untuk pembayaran',
      untuk: `${JENIS[b.jenis] || 'Pembayaran'} ${bulan(b.periode)} · ${p.kode || 'Tanpa nomor KB'} · ${PRODUK[p.produk] || 'Pinjaman'}`,
      rows: [['Pokok', +b.pokok], ['Bunga', +b.bunga], ['Biaya admin', +b.admin], ['Denda', +b.denda]], labelTotal: 'Jumlah diterima', total: tot,
      catatan: [b.cara ? 'Cara bayar: ' + CARA[b.cara] : null, 'Sisa pokok setelah pembayaran ini: ' + rp(sisa), b.catatan && !/^Dari rekap/.test(b.catatan) ? 'Catatan: ' + b.catatan : null],
      cap: sisa <= 1 ? 'LUNAS' : null, ttd: oleh || 'Admin'
    };
  }
  function teksWA(o) {
    return `*${o.judul} ${o.nomor}*\nCentral Sakti Finance\n\n${o.labelKepada || 'Kepada'}: ${o.kepada}\n${o.labelUntuk || 'Untuk'}: ${o.untuk}\n` +
      o.rows.filter(r => r[1]).map(r => `${r[0]}: ${rp(r[1])}`).join('\n') + `\n*${o.labelTotal || 'Total'}: ${rp(o.total)}*\n` + (o.catatan || []).filter(Boolean).join('\n');
  }
  function cetak(html) {
    const w = window.open('', '_blank');
    if (!w) { alert('Izinkan pop-up di browser untuk mencetak.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    w.onload = () => setTimeout(() => { try { w.focus(); w.print(); } catch (_) { } }, 500);
  }
  window.CSF = Object.assign(CSF, { jatuhTempo, hariIni, selisihHari, terbilang, nomorKwitansi, sisaSetelah, dokumen, kwitansi, teksWA, cetak, rp, pct, bulan, bln, tgl, judul, esc, hitung, bungaLabel, api, JENIS, CARA, PRODUK, ym, addM, ymStr, kini, selisihBulan });
})();
