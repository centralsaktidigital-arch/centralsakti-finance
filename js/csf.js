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
        rows.push({ periode: ymStr(per), pokok: pk, bunga: bg, admin: adm, total: pk + bg + adm, sisa: Math.max(0, s) });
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

  window.CSF = Object.assign(CSF, { rp, pct, bulan, bln, tgl, judul, esc, hitung, bungaLabel, api, JENIS, CARA, PRODUK, ym, addM, ymStr, kini, selisihBulan });
})();
