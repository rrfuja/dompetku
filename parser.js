// Membaca satu baris chat menjadi transaksi. Tanpa AI, jalan offline.
const KATEGORI = {
  keluar: {
    'Food': 'makan kopi jajan sarapan bakso ayam nasi minum snack gofood grabfood',
    'Transportation': 'gojek grab goride gocar ojek bensin parkir tol kereta angkot bus',
    'Pet': 'kucing pet whiskas pasir',
    'Personal 3C': 'hp laptop charger kabel headset',
    'Social': 'kondangan traktir sumbangan sedekah infaq kado',
    'Living': 'kos listrik air galon sabun belanja token wifi',
    'Clothing': 'baju celana sepatu jilbab kerudung',
    'Beauty': 'skincare eyeliner lipstik bedak salon makeup sunscreen',
    'Subscription': 'netflix spotify youtube langganan pulsa kuota',
    'Fee': 'admin fee biaya pajak',
    'Publications': 'buku komik novel majalah',
    'Medical': 'obat dokter apotek vitamin klinik',
    'Education': 'kursus kelas kuliah seminar',
    'Entertainment': 'bioskop nonton game liburan',
    'Investment': 'investasi reksadana saham emas',
    'Car/Motor': 'servis oli ban motor mobil bengkel',
    'Others': ''
  },
  masuk: { 'Income': 'gaji bonus thr honor', 'Investment': 'dividen bagi hasil bunga', 'Others': 'refund cashback' },
  transfer: { 'General Transfer': '' }
};
const duaDesimal = n => Math.round(n * 100) / 100;
// "25.000,50" atau "25,000.50" -> 25000.5. Pemisah diikuti 1-2 angka = desimal, selain itu ribuan
function keAngka(s) {
  s = String(s).trim();
  const [, bulat, pecahan] = s.match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  const n = Number(bulat.replace(/\D/g, '') + (pecahan ? '.' + pecahan : '')) || 0;
  return s.startsWith('-') ? -n : n;
}
// Padanan kata Indonesia untuk nama kategori bawaan
const PADANAN = { transportasi: 'Transportation', transport: 'Transportation', makanan: 'Food', hewan: 'Pet', sosial: 'Social',
  pakaian: 'Clothing', kecantikan: 'Beauty', langganan: 'Subscription', biaya: 'Fee', kesehatan: 'Medical', pendidikan: 'Education',
  hiburan: 'Entertainment', investasi: 'Investment', kendaraan: 'Car/Motor', lainnya: 'Others', pendapatan: 'Income' };
const BULAN = ['jan','feb','mar','apr','mei','jun','jul','agu','sep','okt','nov','des'];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

function baca(baris, akun, ingatan = {}, hariIni = new Date(), kategoriku = KATEGORI, ekstra = {}) {
  let s = ' ' + baris.toLowerCase().trim() + ' ';

  // 1. Nama akun dulu (yang terpanjang dulu), supaya angka di "BCA 2" tidak dikira nominal
  const nama = akun.flatMap(a => [a.nama, ...(a.alias || [])].map(n => ({ n: n.toLowerCase().trim(), id: a.id })))
    .filter(x => x.n).sort((a, b) => b.n.length - a.n.length);
  const temu = [];
  for (const { n, id } of nama) {
    // "bsi 2 nov" = BSI tanggal 2 Nov, bukan akun "BSI 2"
    const bukanTanggal = / \d+$/.test(n) ? `(?!\\s*(?:(?:-|,|s/d|sd|sampai|dan)\\s*\\d{1,2}\\s*)?(?:${BULAN.join('|')}))` : '';
    const re = new RegExp(`(?<![\\p{L}\\d])${esc(n)}(?![\\p{L}\\d])${bukanTanggal}`, 'u');
    let m;
    while ((m = re.exec(s))) {
      const sebelum = s.slice(0, m.index).trim().split(' ').pop();
      temu.push({ id, pos: m.index, sebelum });
      s = s.slice(0, m.index) + '§'.repeat(n.length) + s.slice(m.index + n.length);
    }
  }
  temu.sort((a, b) => a.pos - b.pos);

  // 2. Tanggal
  let tgl = new Date(hariIni.getFullYear(), hariIni.getMonth(), hariIni.getDate());
  let m, tglSemua = null;
  // Banyak tanggal: "1-5 des", "28 nov - 2 des", "1,3,7 des"
  const bln = `(${BULAN.join('|')})[a-z]*`, sd = '\\s*(?:-|–|sampai|sampe|s/d|sd)\\s*';
  const rentang = s.match(new RegExp(`\\b(?:(?:tgl|tanggal)\\s*)?(\\d{1,2})(?:\\s*${bln})?${sd}(\\d{1,2})\\s*${bln}(?![a-z])`));
  const deret = s.match(new RegExp(`\\b(?:(?:tgl|tanggal)\\s*)?(\\d{1,2}(?:\\s*(?:,|dan|&)\\s*\\d{1,2})+)\\s*${bln}(?![a-z])`));
  const tahunIni = hariIni.getFullYear();
  const buat = (h, b, y) => { const d = new Date(y, b, h); return d.getMonth() === (b + 12) % 12 && d.getDate() === h ? d : null; };
  let daftarTgl = null, cocok = null;
  if (rentang) {
    const [teks, h1, b1, h2, b2] = rentang;
    const akhirB = BULAN.indexOf(b2), awalB = b1 ? BULAN.indexOf(b1) : akhirB;
    let y = tahunIni;
    if (new Date(y, awalB, +h1) > hariIni) y--;
    const awal = buat(+h1, awalB, y), akhir = buat(+h2, akhirB, akhirB < awalB ? y + 1 : y);
    if (awal && akhir && akhir >= awal && akhir - awal <= 62 * 864e5) {
      daftarTgl = []; cocok = teks;
      for (const d = awal; d <= akhir; d.setDate(d.getDate() + 1)) daftarTgl.push(iso(d));
    }
  } else if (deret) {
    const b = BULAN.indexOf(deret[2]);
    const hari = deret[1].match(/\d+/g).map(h => buat(+h, b, new Date(tahunIni, b, +h) > hariIni ? tahunIni - 1 : tahunIni));
    if (hari.every(Boolean)) { daftarTgl = [...new Set(hari.map(iso))]; cocok = deret[0]; }
  }
  if (daftarTgl) {
    s = s.replace(cocok, ' ').replace(/\b(masing[\s-]*masing|@|per ?hari|tiap hari|setiap hari)(?![a-z])/g, ' ');
    tglSemua = daftarTgl.length > 1 ? daftarTgl : null;
    tgl = new Date(daftarTgl[0] + 'T00:00');
  }
  else if (/\bkemar[ie]n\b/.test(s)) { tgl.setDate(tgl.getDate() - 1); s = s.replace(/\bkemar[ie]n\b/, ' '); }
  else if ((m = s.match(new RegExp(`\\b(\\d{1,2})\\s*(${BULAN.join('|')})[a-z]*\\b`)))) {
    tgl = new Date(tgl.getFullYear(), BULAN.indexOf(m[2]), +m[1]);
    if (tgl > hariIni) tgl.setFullYear(tgl.getFullYear() - 1);
    s = s.replace(m[0], ' ');
  } else if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})\b/))) {
    tgl = new Date(tgl.getFullYear(), +m[2] - 1, +m[1]);
    if (tgl > hariIni) tgl.setFullYear(tgl.getFullYear() - 1);
    s = s.replace(m[0], ' ');
  } else if ((m = s.match(/\b(?:tgl|tanggal)\s*(\d{1,2})\b/))) {
    const bulan = +m[1] > hariIni.getDate() ? tgl.getMonth() - 1 : tgl.getMonth();
    tgl = new Date(tgl.getFullYear(), bulan, +m[1]);
    s = s.replace(m[0], ' ');
  }

  // 3. Nominal: 25rb, 25k, 1,5jt, 150.000, 21168. Angka bersatuan / terbesar yang dipakai
  const angka = [...s.matchAll(/(?<![\p{L}\d.,])(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta)?(?![\p{L}\d])/gu)]
    .map(x => {
      const satuan = x[2];
      let n;
      if (satuan) n = duaDesimal(parseFloat(x[1].replace(',', '.')) * (/^j/.test(satuan) ? 1e6 : 1e3));
      else n = keAngka(x[1]);
      return { n, satuan, teks: x[0] };
    });
  const pilih = angka.find(a => a.satuan) || angka.sort((a, b) => b.n - a.n)[0];
  if (pilih) s = s.replace(pilih.teks, ' ');

  // 4. Jenis
  const adaMasuk = /\b(gaji|bonus|thr|honor|masuk|terima|refund|cashback|dividen|kiriman)\b/.test(s);
  const adaTf = /\b(tf|transfer|pindah|topup|top up)\b/.test(s);
  const jenis = temu.length >= 2 || adaTf ? 'transfer' : adaMasuk ? 'masuk' : 'keluar';

  let dari = null, ke = null;
  if (jenis === 'transfer') {
    const tujuan = temu.find(t => t.sebelum === 'ke');
    const asal = temu.find(t => t.sebelum === 'dari');
    ke = tujuan?.id ?? null;
    dari = asal?.id ?? temu.find(t => t !== tujuan)?.id ?? null;
    if (!ke) ke = temu.find(t => t.id !== dari && t !== asal)?.id ?? null;
  } else if (jenis === 'masuk') ke = temu[0]?.id ?? null;
  else dari = temu[0]?.id ?? null;

  const bersih = s.replace(/§+/g, ' ').replace(/(?<![\p{L}])(dari|ke|di|pakai|pake|via|tf|transfer|tanggal|tgl)(?![\p{L}])/gu, ' ')
    .replace(/\s+/g, ' ').trim();

  // 5. Penanda eksplisit: "subkategori X", "kategori X", "payee X", "catatan X"
  const MARKER = /(?<![\p{L}\d])(sub[\s-]*kategori|subkat|kategori|payee|toko|merchant|penjual|pembayar|payer|penerima|pengirim|sumber|catatan|keterangan|note)(?![\p{L}\d])/giu;
  const bagian = { bebas: '', sub: '', kategori: '', payee: '', catatan: '' };
  const kunciDari = w => /^sub/i.test(w) ? 'sub' : /^kategori/i.test(w) ? 'kategori' : /^(catatan|keterangan|note)/i.test(w) ? 'catatan' : 'payee';
  let kunci = 'bebas', akhir = 0;
  for (const mm of bersih.matchAll(MARKER)) { bagian[kunci] += ' ' + bersih.slice(akhir, mm.index); kunci = kunciDari(mm[1]); akhir = mm.index + mm[0].length; }
  bagian[kunci] += ' ' + bersih.slice(akhir);
  for (const k in bagian) bagian[k] = bagian[k].replace(/\s+/g, ' ').trim();

  const daftar = kategoriku[jenis];
  const kataRe = w => new RegExp(`(?<![\\p{L}\\d])${esc(w)}(?![\\p{L}\\d])`, 'iu');
  const adaKata = (teks, w) => kataRe(w).test(teks);
  const hapusKata = (teks, w) => teks.replace(kataRe(w), ' ').replace(/\s+/g, ' ').trim();
  const kapital = t => t.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  const namaKategori = k => [k.toLowerCase(), ...Object.entries(PADANAN).filter(([, v]) => v === k).map(([w]) => w)];
  const cariKategori = teks => { for (const k of Object.keys(daftar)) for (const w of namaKategori(k)) if (adaKata(teks, w)) return [k, w]; return null; };

  let kategori = null, sub = '', payee = '', bebas = bagian.bebas;
  if (bagian.kategori) {
    const h = cariKategori(bagian.kategori);
    if (h) kategori = h[0]; else bebas = (bebas + ' ' + bagian.kategori).trim();
  }
  { const h = cariKategori(bebas); if (h && (!kategori || h[0] === kategori)) { kategori = h[0]; bebas = hapusKata(bebas, h[1]); } }

  const subs = (ekstra.subs || []).filter(x => x.jenis === jenis);
  if (bagian.sub) {
    const kecil = bagian.sub.toLowerCase();
    const dikenal = subs.find(x => x.nama.toLowerCase() === kecil && (!kategori || x.kategori === kategori)) || subs.find(x => x.nama.toLowerCase() === kecil);
    sub = dikenal ? dikenal.nama : kapital(bagian.sub);
    if (dikenal && !kategori && dikenal.kategori in daftar) kategori = dikenal.kategori;
  } else {
    const h = subs.filter(x => !kategori || x.kategori === kategori).sort((a, b) => b.nama.length - a.nama.length).find(x => adaKata(bebas, x.nama));
    if (h) { sub = h.nama; bebas = hapusKata(bebas, h.nama); if (!kategori && h.kategori in daftar) kategori = h.kategori; }
  }

  const daftarPayee = ekstra.payee || [];
  if (bagian.payee) payee = daftarPayee.find(x => x.toLowerCase() === bagian.payee.toLowerCase()) || kapital(bagian.payee);
  else {
    const h = [...daftarPayee].sort((a, b) => b.length - a.length).find(x => adaKata(bebas, x));
    if (h) { payee = h; bebas = hapusKata(bebas, h); }
  }

  const catatan = [bebas, bagian.catatan].filter(Boolean).join(' ');

  // 6. Kategori: penanda eksplisit > subkategori dikenal > pilihanmu sebelumnya > kata kunci
  if (!kategori) {
    kategori = ingatan[jenis + ':' + catatan];
    if (!(kategori in daftar)) {
      const kata = ` ${catatan} `;
      const biasa = { keluar: 'Others', masuk: 'Income', transfer: 'General Transfer' }[jenis];
      kategori = Object.keys(daftar).find(k => daftar[k].split(/[,\s]+/).some(w => w && kata.includes(` ${w.toLowerCase()} `)))
        || (biasa in daftar ? biasa : Object.keys(daftar)[0]);
    }
  }
  return { jenis, nominal: pilih?.n || 0, perluCek: !!pilih && !pilih.satuan && pilih.n < 1000,
    dari, ke, kategori, sub, payee, catatan, tgl: iso(tgl), ...(tglSemua && { tglSemua }) };
}

// Kalkulator: "9500+9500+11000", "3x9.500", "12rb+9,5rb", "(1+2)*3". Tanpa eval.
function hitungRumus(teks) {
  const s = String(teks).toLowerCase().replace(/[×x*]/g, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-').trim();
  if (!s) return null;
  const token = [], re = /\s*(?:(\d[\d.,]*)\s*(rb|ribu|k|jt|juta)?|([+\-*/()]))/y;
  let pos = 0;
  while (pos < s.length) {
    re.lastIndex = pos;
    const m = re.exec(s);
    if (!m) { if (/^\s*$/.test(s.slice(pos))) break; return null; }
    token.push(m[3] ? m[3] : { n: m[2] ? duaDesimal(parseFloat(m[1].replace(',', '.')) * (/^j/.test(m[2]) ? 1e6 : 1e3)) : keAngka(m[1]) });
    pos = re.lastIndex;
  }
  let i = 0;
  const faktor = () => {
    const t = token[i++];
    if (t === '-') { const v = faktor(); return v === null ? null : -v; }
    if (t === '(') { const v = ekspresi(); return token[i++] === ')' ? v : null; }
    return t && typeof t === 'object' ? t.n : null;
  };
  const suku = () => {
    let v = faktor();
    while (v !== null && (token[i] === '*' || token[i] === '/')) {
      const op = token[i++], r = faktor();
      if (r === null || (op === '/' && r === 0)) return null;
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const ekspresi = () => {
    let v = suku();
    while (v !== null && (token[i] === '+' || token[i] === '-')) {
      const op = token[i++], r = suku();
      if (r === null) return null;
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const hasil = ekspresi();
  return hasil === null || i < token.length || !isFinite(hasil) ? null : duaDesimal(hasil);
}

// Gabung dua kumpulan data: per id, yang terakhir diubah yang menang
function gabung(a, b) {
  const satu = (x = [], y = []) => {
    const peta = new Map(x.map(i => [i.id, i]));
    for (const i of y) if (!peta.has(i.id) || i.ubah > peta.get(i.id).ubah) peta.set(i.id, i);
    return [...peta.values()];
  };
  const baru = (b.setelan?.ubah || 0) > (a.setelan?.ubah || 0) ? b.setelan : a.setelan;
  return { akun: satu(a.akun, b.akun), trx: satu(a.trx, b.trx), kategori: satu(a.kategori, b.kategori),
    grup: satu(a.grup, b.grup), sub: satu(a.sub, b.sub), payee: satu(a.payee, b.payee), utang: satu(a.utang, b.utang), setelan: baru || {}, ingatan: { ...b.ingatan, ...a.ingatan } };
}

// ---------- CSV ----------
const KOLOM = ['Tanggal', 'Jenis', 'Nominal', 'Dari', 'Ke', 'Kategori', 'Catatan', 'Biaya Admin', 'ID', 'Payee', 'Via', 'Utang', 'Peran'];

function pecahCSV(teks) {
  teks = teks.replace(/^﻿/, '');
  const kepala = teks.split('\n')[0];
  const pemisah = [';', '\t', ','].sort((a, b) => kepala.split(b).length - kepala.split(a).length)[0];
  const hasil = []; let baris = [], sel = '', kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c !== '"') sel += c;
      else if (teks[i + 1] === '"') { sel += '"'; i++; }
      else kutip = false;
    } else if (c === '"' && !sel) kutip = true;
    else if (c === pemisah) { baris.push(sel); sel = ''; }
    else if (c === '\n') { baris.push(sel); hasil.push(baris); baris = []; sel = ''; }
    else if (c !== '\r') sel += c;
  }
  if (sel || baris.length) { baris.push(sel); hasil.push(baris); }
  return hasil.filter(b => b.some(x => x.trim()));
}

const angkaCSV = s => Math.abs(keAngka(s));
function tanggalCSV(s) {
  let m = s.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/), y, b, h;
  if (m) [, y, b, h] = m.map(Number);
  else if ((m = s.trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/))) [, h, b, y] = m.map(Number);
  else return null;
  const d = new Date(y, b - 1, h);
  return d.getMonth() === b - 1 && d.getDate() === h ? iso(d) : null;
}

// UTF-8, atau Big5 (dipakai ekspor aplikasi lama untuk tanda baca tertentu)
function teksDari(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('big5').decode(buf); }
}
function angkaLama(s) {
  s = String(s).trim();
  s = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  return s ? duaDesimal(Number(s)) || 0 : 0;
}

// Ekspor asli aplikasi lama. Baris SYSTEM/INIT_AMOUNT = saldo awal akun
function bacaLama([kepala, ...isi], akun) {
  const judul = kepala.map(x => x.trim().toLowerCase());
  const trx = [], akunBaru = [], gagal = [], awal = {};
  const idAkun = nama => {
    const n = nama.toLowerCase();
    if (!n) return null;
    let a = [...akun, ...akunBaru].find(x => !x.hapus && x.nama.toLowerCase() === n);
    if (!a) akunBaru.push(a = { id: 'imp-' + n, nama, grup: 'Harian', alias: [], awal: 0, ubah: 1 });
    return a.id;
  };
  isi.forEach((b, i) => {
    const ambil = x => (b[judul.indexOf(x)] ?? '').trim();
    let dari = ambil('expense(transfer out)'), ke = ambil('income(transfer in)');
    let nominal = angkaLama(ambil('amount'));
    if (ambil('category') === 'SYSTEM') {
      const id = idAkun(ke || dari);
      if (id) awal[id] = nominal;
      return;
    }
    const d = ambil('date').match(/^(\d{4})(\d\d)(\d\d)$/);
    const tgl = d && tanggalCSV(`${d[1]}-${d[2]}-${d[3]}`);
    if (!tgl || !nominal || (!dari && !ke)) return gagal.push(i + 2);
    if (nominal < 0) { [dari, ke] = [ke, dari]; nominal = -nominal; }
    const jenis = dari && ke ? 'transfer' : dari ? 'keluar' : 'masuk';
    const utama = ambil('category'), sub = ambil('sub-category');
    trx.push({ id: 'lama-' + (ambil('uid') || ambil('id')), ubah: 1, tgl, jam: ambil('time') && ambil('time').padStart(4, '0'), jenis, nominal,
      dari: idAkun(dari), ke: idAkun(ke), kategori: (jenis === 'transfer' ? sub : utama) || utama,
      sub: jenis === 'transfer' ? '' : sub, catatan: ambil('note'), payee: ambil('payee/payer') });
  });
  return { trx, akunBaru, gagal, awal };
}

// Hasil: transaksi, akun baru, dan baris yang gagal dibaca
function bacaCSV(teks, akun) {
  const semua = pecahCSV(teks);
  const [kepala = [], ...isi] = semua;
  if (kepala.some(x => x.trim().toLowerCase() === 'expense(transfer out)')) return bacaLama(semua, akun);
  const judul = kepala.map(x => x.trim().toLowerCase());
  const cari = (...n) => judul.findIndex(x => n.includes(x));
  const k = { tgl: cari('tanggal', 'date'), jenis: cari('jenis', 'type'), nominal: cari('nominal', 'amount'),
    dari: cari('dari', 'from', 'account', 'akun'), ke: cari('ke', 'to'), kat: cari('kategori', 'category'),
    cat: cari('catatan', 'note'), payee: cari('payee', 'penerima'), via: cari('via'), utang: cari('utang'), peran: cari('peran'), fee: cari('biaya admin', 'fee'), id: cari('id') };
  const kurang = ['tgl', 'jenis', 'nominal', 'dari'].filter(x => k[x] < 0);
  if (kurang.length) throw new Error('Kolom tidak ditemukan. Samakan judul kolom dengan template.');
  const trx = [], akunBaru = [], gagal = [], hitung = {};
  const idAkun = nama => {
    const n = nama.toLowerCase();
    if (!n) return null;
    let a = [...akun, ...akunBaru].find(x => !x.hapus && x.nama.toLowerCase() === n);
    if (!a) akunBaru.push(a = { id: 'imp-' + n, nama, grup: 'Harian', alias: [], awal: 0, ubah: 1 });
    return a.id;
  };
  isi.forEach((b, i) => {
    const ambil = x => (b[k[x]] ?? '').trim().replace(/^'(?=[=+\-@])/, '');
    if (ambil('id') === 'CONTOH') return;
    const j = ambil('jenis').toLowerCase();
    const jenis = /^(keluar|pengeluaran|expense)/.test(j) ? 'keluar' : /^(masuk|pemasukan|income)/.test(j) ? 'masuk'
      : /^(transfer|tf)/.test(j) ? 'transfer' : null;
    const tgl = tanggalCSV(ambil('tgl')), nominal = angkaCSV(ambil('nominal'));
    let dari = ambil('dari'), ke = ambil('ke');
    if (jenis === 'masuk') { ke = ke || dari; dari = ''; }
    if (jenis === 'keluar') ke = '';
    if (!jenis || !tgl || !nominal || (jenis !== 'masuk' && !dari) || (jenis !== 'keluar' && !ke)
      || (jenis === 'transfer' && dari.toLowerCase() === ke.toLowerCase())) return gagal.push(i + 2);
    const [utama, ...sisa] = ambil('kat').split(' - ').map(x => x.trim());
    const sub = sisa.join(' - ');
    const kategori = (jenis === 'transfer' ? sub || utama : utama) || Object.keys(KATEGORI[jenis]).at(jenis === 'masuk' ? 0 : -1);
    const catatan = ambil('cat');
    // ID dari isi baris, supaya file yang sama diimpor dua kali tidak dobel
    const kunci = [tgl, jenis, nominal, dari, ke, kategori, catatan].join('|').toLowerCase();
    hitung[kunci] = (hitung[kunci] || 0) + 1;
    const id = ambil('id') || `csv-${kunci}-${hitung[kunci]}`;
    trx.push({ id, ubah: 1, tgl, jenis, nominal, dari: idAkun(dari), ke: idAkun(ke), kategori, sub: jenis === 'transfer' ? '' : sub, catatan, payee: ambil('payee'), ...(ambil('utang') ? { utangNama: ambil('utang'), ...(['pinjam', 'bayar', 'abaikan'].includes(ambil('peran')) ? { peran: ambil('peran') } : {}) } : {}), ...(jenis === 'transfer' && ambil('via') ? { via: ambil('via') } : {}) });
    const fee = angkaCSV(ambil('fee'));
    if (fee && jenis === 'transfer') trx.push({ id: id + '-fee', ubah: 1, tgl, jenis: 'keluar', nominal: fee,
      dari: idAkun(dari), ke: null, kategori: 'Fee', catatan: 'Biaya transfer' });
  });
  return { trx, akunBaru, gagal };
}
if (typeof module !== 'undefined') module.exports = { hitungRumus, keAngka, baca, gabung, bacaCSV, teksDari, KATEGORI };
