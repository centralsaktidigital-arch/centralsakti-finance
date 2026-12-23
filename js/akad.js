/* Akad pinjaman Central Sakti Finance: data pinjaman terisi dari sistem, data pribadi hanya dipakai saat mencetak (tidak disimpan). */
(function () {
  const C = window.CSF, esc = C.esc, rp = C.rp;
  const PT = { nama: 'PT Agratama Internasional Otomotif', wakil: 'Benny Prayogo', jabatan: 'Direktur Utama', alamat: 'Jl. Pakel No. 136, Banyuanyar, Banjarsari, Surakarta', wa: '0811-295-886' };
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tglL = s => { const [y, m, d] = s.split('-').map(Number); return `${d} ${BLN[m - 1]} ${y}`; };
  const titik = n => `<span class="t" style="width:${n || 40}mm"></span>`;
  const isi = (v, n) => v ? esc(v) : titik(n);
  /* biaya admin di awal untuk rekanan: 1 tahun 200 ribu, 2 tahun 400 ribu, 3 tahun 500 ribu */
  const adminAwal = t => !t ? 0 : t <= 12 ? 200000 : t <= 24 ? 400000 : 500000;
  const akhirBulan = d => { const [y, m] = d.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
  /* jadwal penuh sejak awal kontrak, bukan sisa sekarang */
  function jadwal(p) {
    if (!p.tgl_pinjam || !p.tenor) return null;
    const h = C.hitung(Object.assign({}, p, { status: 'aktif', bayar: [], sisa_pokok_awal: p.pokok_awal, posisi_per: akhirBulan(p.tgl_pinjam) }));
    return h.alasan || !h.rows.length ? null : h.rows;
  }
  const terb = n => String(C.terbilang(n)).replace(/^#\s*|\s*#$/g, '').trim();

  function akad(p, f) {
    const kosong = !p, rek = f.status === 'rekanan', J = kosong ? null : jadwal(p);
    const d = f.tanggal ? f.tanggal.split('-').map(Number) : null, hari = d ? HARI[new Date(Date.UTC(d[0], d[1] - 1, d[2])).getUTCDay()] : null;
    const no = `${!kosong && p.kode ? esc(p.kode) : 'KB ' + titik(14)}/CSF/${d ? ROM[d[1] - 1] + '/' + d[0] : titik(10) + '/' + titik(12)}`;
    const P = kosong ? 0 : +p.pokok_awal, flat = !kosong && p.metode === 'flat', admB = kosong ? 0 : +p.admin_bulanan || 0, admA = +f.adminAwal || 0;
    const besar = P > 10000000, jam = !!f.jaminan, pasangan = kosong || besar;
    const bungaTeks = kosong ? `${titik(14)} % per bulan, ☐ flat &nbsp; ☐ menurun` : p.bunga_persen == null ? `${titik(14)} % per bulan, ${flat ? 'flat' : 'menurun'}` : `${C.pct(p.bunga_persen)} per bulan, ${flat ? 'flat dari pinjaman pokok awal' : 'menurun, dihitung tiap 30 hari dari sisa pokok'}`;
    const caraA = f.adminCara === 'depan' ? 'dibayar di depan' : f.adminCara === 'potong' ? 'dipotong dari dana yang dicairkan' : 'dibayar di depan atau dipotong dari dana yang dicairkan';
    const adminTeks = kosong ? (rek ? '☐ Rp200.000 (tenor sampai 1 tahun) &nbsp; ☐ Rp400.000 (sampai 2 tahun) &nbsp; ☐ Rp500.000 (3 tahun)<br>☐ dibayar di depan &nbsp; ☐ dipotong dari dana yang dicairkan' : 'Rp5.000 setiap angsuran, sudah termasuk dalam angsuran') : [admB ? `${rp(admB)} setiap angsuran, sudah termasuk dalam angsuran` : '', admA ? `${rp(admA)} satu kali, ${caraA}` : ''].filter(Boolean).join('; ') || 'Tidak ada';
    const tot = J ? J.reduce((a, r) => ({ pokok: a.pokok + r.pokok, bunga: a.bunga + r.bunga, admin: a.admin + r.admin, total: a.total + r.total }), { pokok: 0, bunga: 0, admin: 0, total: 0 }) : null;
    const cara = { gaji: 'Potong gaji setiap bulan', transfer: 'Transfer ke rekening Pihak Pertama', kasir: 'Bayar di kasir cabang Central Sakti' }[f.cara];
    const br = (a, b) => `<tr><th>${a}</th><td>${b}</td></tr>`;
    let n = 0; const ps = (j, a) => { n++; return `<section class="ps"><h3><span>Pasal ${n}</span>${j}</h3>${a.length > 1 ? '<ol>' + a.map(x => `<li>${x}</li>`).join('') + '</ol>' : `<p>${a[0]}</p>`}</section>`; };

    const pasal = [
      ps('Pinjaman dan penggunaannya', [
        `Pihak Pertama memberikan pinjaman kepada Pihak Kedua sebesar ${kosong ? 'jumlah yang tercantum dalam Rincian Pinjaman' : `<b>${rp(P)}</b> (${esc(terb(P))})`}, dan Pihak Kedua menerima serta mengakuinya sebagai utang.`,
        'Dana dicairkan ke rekening Pihak Kedua, atau dibayarkan langsung kepada penjual kendaraan atau pihak lain yang disebut dalam Rincian Pinjaman.',
        'Pihak Kedua memakai dana hanya untuk keperluan yang tertulis dalam Rincian Pinjaman.']),
      ps('Bunga dan biaya administrasi', [
        kosong ? 'Bunga dihitung menurut metode yang dipilih dalam Rincian Pinjaman. Bunga <b>flat</b> dihitung dari pinjaman pokok awal, jumlahnya sama setiap bulan. Bunga <b>menurun</b> dihitung tiap 30 hari dari sisa pokok, sehingga berkurang setiap kali pokok dibayar.'
          : flat ? `Bunga bersifat <b>flat</b>, dihitung dari pinjaman pokok awal${p.bunga_bulanan != null ? `, yaitu ${rp(+p.bunga_bulanan)} setiap bulan` : ''}, dan jumlahnya sama sampai akhir tenor.`
            : `Bunga bersifat <b>menurun</b>, dihitung tiap 30 hari dari sisa pokok yang belum dibayar, sehingga berkurang setiap kali pokok dibayar.`,
        kosong ? 'Biaya administrasi sebesar yang tercantum dalam Rincian Pinjaman.' : admB || admA ? `Biaya administrasi: ${adminTeks}.` : 'Pinjaman ini tidak dikenai biaya administrasi.',
        'Tidak ada biaya lain selain yang tertulis dalam perjanjian ini.']),
      ps('Pembayaran angsuran', [
        'Pihak Kedua membayar angsuran setiap bulan sesuai Jadwal Angsuran pada Lampiran 1, yang merupakan bagian tidak terpisahkan dari perjanjian ini.',
        ...(rek ? ['Pembayaran dilakukan lewat transfer ke rekening Pihak Pertama atau di kasir cabang Central Sakti. Pembayaran sah bila tercatat dalam kwitansi resmi Central Sakti Finance.']
          : ['Angsuran dipotong dari gaji bulanan Pihak Kedua berdasarkan persetujuan tertulis dalam perjanjian ini.',
            'Jumlah seluruh potongan gaji dalam satu bulan, termasuk angsuran pinjaman lain, tidak boleh lebih dari 50% dari upah yang diterima bulan itu.',
            'Bila gaji tidak cukup atau tidak terpotong, Pihak Kedua membayar kekurangannya lewat transfer atau di kasir cabang pada bulan yang sama. Pembayaran sah bila tercatat dalam kwitansi resmi Central Sakti Finance.'])]),
      ps('Keterlambatan', [
        'Angsuran yang dibayar lebih dari 3 (tiga) hari setelah jatuh tempo dikenai denda sebesar 0,5% (nol koma lima persen) dari angsuran yang jatuh tempo pada bulan itu.',
        'Denda dihitung satu kali untuk setiap angsuran yang terlambat, dan dibayar bersamaan dengan angsuran tersebut.',
        'Bila angsuran tetap tidak dibayar setelah teguran tertulis, para pihak bermusyawarah mencari penyelesaian. Bila tidak ada kesepakatan, Pihak Pertama berhak menagih seluruh sisa pokok beserta bunga dan denda yang sudah berjalan.']),
      ps('Pelunasan lebih cepat', [
        'Pihak Kedua boleh melunasi pinjaman kapan saja dengan membayar sisa pokok, bunga bulan berjalan, dan kewajiban lain yang belum dibayar.',
        'Pelunasan lebih cepat tidak dikenai penalti.',
        'Pihak Pertama dapat memberi potongan pelunasan. Besarnya disepakati secara tertulis pada saat pelunasan.']),
      ...(rek ? [] : [ps('Berakhirnya hubungan kerja', [
        'Berakhirnya hubungan kerja tidak menghapus kewajiban Pihak Kedua untuk melunasi pinjaman.',
        'Bila Pihak Kedua berhenti secara baik-baik, angsuran boleh dilanjutkan sesuai tenor dan jadwal yang berjalan, dibayar lewat transfer atau di kasir cabang.',
        'Dalam keadaan lain, cara dan jangka waktu pelunasan ditetapkan dengan kesepakatan tertulis para pihak.'])]),
      ...(jam || kosong ? [ps(kosong ? 'Jaminan (berlaku bila ada jaminan)' : 'Jaminan', [
        'Pihak Kedua menyerahkan BPKB asli kendaraan yang disebut dalam Rincian Pinjaman sebagai jaminan. BPKB disimpan Pihak Pertama dan dibuatkan tanda terima.',
        'Selama pinjaman belum lunas, kendaraan tidak boleh dijual, digadaikan, atau dipindahtangankan tanpa izin tertulis Pihak Pertama.',
        'BPKB dikembalikan paling lambat 7 (tujuh) hari kerja setelah pinjaman lunas.'])] : []),
      ps('Kerahasiaan data pribadi', ['Data dan dokumen pribadi Pihak Kedua hanya dipakai untuk keperluan pinjaman ini, disimpan dengan aman, dan tidak diberikan kepada pihak lain tanpa persetujuan Pihak Kedua, kecuali diwajibkan oleh hukum.']),
      ps('Penyelesaian perselisihan', ['Perselisihan diselesaikan secara musyawarah. Bila dalam 30 (tiga puluh) hari tidak tercapai kesepakatan, para pihak memilih penyelesaian melalui Pengadilan Negeri Surakarta.']),
      ps('Penutup', [
        'Perubahan perjanjian ini hanya sah bila dibuat tertulis dan ditandatangani kedua pihak.',
        'Perjanjian ini dibuat rangkap 2 (dua), masing-masing bermeterai cukup dan mempunyai kekuatan hukum yang sama.'])
    ].join('');

    const hdr = `<header class="kop"><svg viewBox="0 0 500 638"><use href="#csf-logo"/></svg><div class="nm"><b>CENTRAL SAKTI FINANCE</b><span>${PT.nama}</span></div><div class="al">Jl. Pakel No. 136, Banyuanyar<br>Banjarsari, Surakarta<br>WhatsApp ${PT.wa}<br>centralsaktifinance.com</div></header>`;
    const barisJ = J ? J.map((r, i) => `<tr><td>${i + 1}</td><td class="l">${r.jatuh ? C.tgl(r.jatuh) : C.bulan(r.periode)}</td><td>${rp(r.pokok)}</td><td>${rp(r.bunga)}</td><td>${rp(r.admin)}</td><td><b>${rp(r.total)}</b></td><td>${rp(r.sisa)}</td></tr>`).join('') : Array.from({ length: kosong ? 36 : p.tenor && p.tenor <= 60 ? p.tenor : 12 }, (_, i) => `<tr><td>${i + 1}</td>${'<td>&nbsp;</td>'.repeat(6)}</tr>`).join('');
    const ttd = (j, nama, sub, mt) => `<div class="tt"><p>${j}</p><div class="rg">${mt ? '<i>Meterai<br>Rp10.000</i>' : ''}</div><b>${nama}</b><small>${sub}</small></div>`;
    const cek = x => `<li>${x}</li>`;

    return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Akad ${kosong ? 'Kosong ' + (rek ? 'Rekanan' : 'Karyawan') : esc((p.kode || 'Pinjaman') + ' ' + f.nama)} - Central Sakti Finance</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&display=swap" rel="stylesheet">
<style>
@page{size:A4;margin:16mm 18mm 20mm;@bottom-left{content:"Paraf Pihak Pertama: ............   Pihak Kedua: ............";font:8.5pt Georgia,serif;color:#566278}@bottom-right{content:"Halaman " counter(page) " dari " counter(pages);font:8.5pt Georgia,serif;color:#566278}}
*{box-sizing:border-box}body{margin:0;background:#e7ebf2;color:#141c2e;font:11pt/1.5 "Source Serif 4",Georgia,"Times New Roman",serif}
.lb{width:210mm;max-width:100%;margin:14px auto;background:#fff;padding:16mm 18mm;box-shadow:0 20px 50px -30px rgba(11,29,69,.5)}
.kop{display:flex;align-items:center;gap:4.5mm;padding-bottom:4mm;border-bottom:.8mm solid #0b1d45;position:relative;margin-bottom:8mm}.kop:after{content:"";position:absolute;left:0;right:0;bottom:-1.6mm;border-bottom:.35mm solid #d9a514}
.kop svg{width:14mm;height:18mm;flex:none}.nm b{display:block;font:800 15pt/1.15 Montserrat,Arial,sans-serif;color:#0b1d45}.nm span{font-size:10pt;color:#3b4760}.al{margin-left:auto;text-align:right;font-size:8.8pt;line-height:1.45;color:#3b4760;max-width:64mm}
h1{font:700 14.5pt/1.3 "Source Serif 4",Georgia,serif;text-align:center;margin:0;color:#0b1d45}.no{text-align:center;margin:1mm 0 7mm}
h2{font:700 11.5pt/1.3 "Source Serif 4",Georgia,serif;color:#0b1d45;margin:7mm 0 2.5mm;break-after:avoid}
p{margin:0 0 2.5mm}ol{margin:0;padding-left:6.5mm}li{margin-bottom:1.4mm;padding-left:1mm}.pihak>li{margin-bottom:3mm}
table.dt{width:100%;table-layout:fixed;overflow-wrap:anywhere;border-collapse:collapse}table.dt th,table.dt td{border:.2mm solid #b9c2d2;padding:1.7mm 2.6mm;text-align:left;vertical-align:top;font-size:10.3pt;line-height:1.4}table.dt th{width:36%;font-weight:600;background:#f4f6fa}tr{break-inside:avoid}
.ps{margin-top:5mm}.ps h3{font:700 11pt/1.35 "Source Serif 4",Georgia,serif;margin:0 0 1.6mm;color:#0b1d45;break-after:avoid}.ps h3 span{display:inline-block;min-width:19mm}.ps li,.ps p{break-inside:avoid;text-wrap:pretty}
.t{display:inline-block;border-bottom:.25mm dotted #333;height:1em;max-width:100%;vertical-align:baseline}
.set{break-inside:avoid;margin-top:7mm;border:.3mm solid #0b1d45;padding:4mm 5mm}.set h2{margin-top:0}
.tg{break-inside:avoid;margin-top:8mm}.gr{display:grid;grid-template-columns:1fr 1fr;gap:7mm 12mm}.tt{text-align:center}.tt p{margin:0}.rg{height:25mm;display:grid;place-items:center}.rg i{border:.25mm dashed #7a869c;font-size:8pt;line-height:1.3;color:#566278;padding:3mm 4mm;font-style:normal}.tt b{display:block;border-top:.25mm solid #141c2e;padding-top:1mm;min-height:6mm}.tt small{font-size:9.3pt;color:#3b4760}
.lam{break-before:page}table.jd{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}table.jd th{font-weight:600;background:#0b1d45;color:#fff;font-size:9.3pt;padding:1.8mm 2mm;text-align:right}table.jd td{border-bottom:.2mm solid #c9d0dc;padding:1.25mm 2mm;text-align:right;font-size:9.6pt;line-height:1.3;white-space:nowrap}table.jd td:first-child,table.jd th:first-child{text-align:center;width:10mm}table.jd .l{text-align:left}table.jd tfoot td{font-weight:700;border-top:.4mm solid #0b1d45;border-bottom:0}
.ck{list-style:none;padding:0}.ck li{padding-left:7mm;position:relative}.ck li:before{content:"";position:absolute;left:0;top:1.1mm;width:3.4mm;height:3.4mm;border:.3mm solid #141c2e}
.bar{position:sticky;top:0;z-index:2;background:#0b1d45;padding:10px;display:flex;justify-content:center}.bar button{min-height:46px;padding:0 26px;border:0;border-radius:10px;background:#ffbc05;color:#1c1400;font:700 16px Montserrat,Arial,sans-serif;cursor:pointer}
@media screen and (max-width:700px){.lb{padding:20px 16px;margin:0}.kop{flex-wrap:wrap}.al{margin-left:0;text-align:left;max-width:none;flex-basis:100%}.sc{overflow-x:auto}.gr{gap:20px}}
@media print{body{background:#fff}.lb{width:auto;margin:0;padding:0;box-shadow:none}.bar{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><svg width="0" height="0" style="position:absolute">${(document.getElementById('csf-logo') || {}).outerHTML || ''}</svg>
<div class="bar"><button onclick="print()">Cetak / simpan PDF</button></div><main class="lb">${hdr}
<h1>SURAT PERJANJIAN PINJAMAN</h1><p class="no">Nomor: ${no}</p>
<p>Pada hari ini, ${hari ? `${hari}, ${tglL(f.tanggal)}` : titik(25) + ', tanggal ' + titik(45)}, di Surakarta, yang bertanda tangan di bawah ini:</p>
<ol class="pihak"><li><b>${PT.wakil}</b>, ${PT.jabatan}, bertindak untuk dan atas nama <b>${PT.nama}</b> (Central Sakti Finance), beralamat di ${PT.alamat}, selanjutnya disebut <b>Pihak Pertama</b>.</li>
<li><b>${isi(f.nama, 70)}</b>, dengan data sebagaimana tercantum di bawah ini, bertindak untuk diri sendiri, selanjutnya disebut <b>Pihak Kedua</b>.</li></ol>
<p>Kedua pihak sepakat mengikatkan diri dalam perjanjian pinjaman dengan ketentuan sebagai berikut.</p>
<h2>Data Pihak Kedua</h2><table class="dt">${br('Nama sesuai KTP', isi(f.nama, 80))}${br('NIK', isi(f.nik, 80))}${br('Tempat, tanggal lahir', isi(f.ttl, 80))}${br('Alamat sesuai KTP', isi(f.alamat, 95))}${br('Status', rek ? 'Rekanan Central Sakti' : 'Karyawan Central Sakti')}${br(rek ? 'Nama usaha' : 'Jabatan dan cabang', isi([f.jabatan, f.cabang].filter(Boolean).join(', '), 80))}${br('Nomor WhatsApp', isi(f.wa, 60))}${rek ? '' : br('Upah per bulan', f.upah ? rp(+f.upah) : 'Rp ' + titik(50))}${br('Keluarga yang bisa dihubungi', isi(f.keluarga, 95))}</table>
<h2>Rincian Pinjaman</h2><table class="dt">${br('Jenis pinjaman', kosong ? (rek ? '' : '☐ Pinjaman karyawan &nbsp; ') + '☐ KDS motor Honda &nbsp; ☐ Dana tunai BPKB' : esc({ kds: 'KDS (Kredit Dalam Sendiri) motor Honda', dana_tunai: 'Dana tunai jaminan BPKB' }[p.produk] || 'Pinjaman karyawan'))}${br('Jumlah pinjaman', kosong ? 'Rp ' + titik(40) + '<br>Terbilang: ' + titik(75) : `<b>${rp(P)}</b><br>Terbilang: ${esc(terb(P))}`)}${br('Keperluan', isi(f.keperluan, 80))}${br('Tenor', !kosong && p.tenor ? `${p.tenor} bulan (${J ? J.length : p.tenor} kali angsuran)` : titik(16) + ' bulan')}${br('Bunga', bungaTeks)}${br('Biaya administrasi', adminTeks)}${br('Angsuran', J ? (flat ? `${rp(J[0].total)} per bulan` : `${rp(J[0].total)} pada bulan pertama, turun sampai ${rp(J[J.length - 1].total)} pada bulan terakhir`) : 'Rp ' + titik(50))}${br('Jatuh tempo', !kosong && p.jatuh_tempo_hari ? `Tanggal ${p.jatuh_tempo_hari} setiap bulan${J && J[0].jatuh ? ', mulai ' + tglL(J[0].jatuh) : ''}` : 'Tanggal ' + titik(14) + ' setiap bulan')}${br('Cara bayar', cara || titik(70))}${br('Pencairan', isi(f.pencairan, 90))}${jam || kosong ? br('Jaminan / kendaraan', isi(f.jamTeks, 95) + (f.jamTeks ? '' : '<br>' + titik(95))) : ''}</table>
<h2>Ketentuan</h2>${pasal}
${rek ? '' : `<div class="set"><h2>Persetujuan potong gaji</h2><p>Saya, Pihak Kedua, menyetujui gaji saya dipotong setiap bulan sebesar angsuran dalam Jadwal Angsuran, mulai gaji bulan ${J ? C.bulan(J[0].periode) : titik(35)} sampai pinjaman lunas, dengan batas potongan sebagaimana diatur dalam Pasal 3. Bila persetujuan ini berakhir karena sebab apa pun, saya tetap wajib membayar angsuran secara langsung.</p></div>`}
<div class="tg"><div><p>Kedua pihak telah membaca dan memahami seluruh isi perjanjian ini, dan menandatanganinya dengan sadar tanpa paksaan dari pihak mana pun.</p><p style="margin:4mm 0">Surakarta, ${d ? tglL(f.tanggal) : titik(50)}</p><div class="gr">
${ttd('Pihak Pertama', PT.wakil, PT.jabatan + ', ' + PT.nama)}${ttd('Pihak Kedua', f.nama ? esc(f.nama) : '&nbsp;', 'Nama terang, Pihak Kedua', true)}</div></div>
<div style="margin-top:8mm"><p>Mengetahui:</p><div class="gr">${pasangan || jam ? ttd('Suami / istri Pihak Kedua', f.pasangan ? esc(f.pasangan) : '&nbsp;', kosong ? 'Wajib bila pinjaman di atas Rp10.000.000' : 'Menyetujui pinjaman ini') : ''}${ttd('Saksi, HRD / Keuangan', '&nbsp;', 'Central Sakti Finance')}</div></div></div>
<div class="lam">${hdr}<h1>LAMPIRAN 1: JADWAL ANGSURAN</h1><p class="no">Perjanjian nomor ${no}${f.nama ? ' atas nama ' + esc(f.nama) : ''}</p><div class="sc"><table class="jd"><thead><tr><th>Ke-</th><th class="l">Jatuh tempo</th><th>Pokok</th><th>Bunga</th><th>Admin</th><th>Angsuran</th><th>Sisa pokok</th></tr></thead><tbody>${barisJ}</tbody>${tot ? `<tfoot><tr><td></td><td class="l">Total</td><td>${rp(tot.pokok)}</td><td>${rp(tot.bunga)}</td><td>${rp(tot.admin)}</td><td>${rp(tot.total)}</td><td></td></tr></tfoot>` : ''}</table></div>
<div style="break-inside:avoid"><h2>Lampiran 2: Kelengkapan dokumen</h2><ul class="ck">${cek('Fotokopi KTP Pihak Kedua')}${cek('Fotokopi Kartu Keluarga')}${cek(rek ? 'NIB atau surat keterangan usaha, dan rekening koran 3 bulan terakhir' : 'Slip gaji terakhir')}${pasangan || jam ? cek('Fotokopi KTP suami / istri') : ''}${jam || kosong ? cek('BPKB asli, fotokopi STNK, dan tanda terima BPKB') : ''}${cek('Bukti pencairan dana')}</ul></div></div>
</main></body></html>`;
  }
  C.akad = akad; C.akadAdminAwal = adminAwal; C.akadJadwal = jadwal;
})();
