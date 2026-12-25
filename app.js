const KUNCI = 'dompetku-v1';
const IKON_KATEGORI = { keluar: ['🍹','🚗','🐱','📱','💬','🏠','👕','💄','📅','🧾','📚','🏥','🎓','🎬','📈','🛵','🎁'],
  masuk: ['💵','📈','🎁'], transfer: ['🔁'] };
const BAWAAN_KATEGORI = Object.entries(KATEGORI).flatMap(([jenis, isi]) => Object.entries(isi).map(([nama, kata], i) =>
  ({ id: `k-${jenis}-${i}`, jenis, nama, kata: kata.split(' ').filter(Boolean).join(', '), ikon: IKON_KATEGORI[jenis][i], ubah: 0 })));
const BAWAAN_GRUP = [['Harian','🏦'], ['E-wallet','📲'], ['Tabungan','🐷'], ['Titipan','🤝'], ['Utang/Piutang','📌']]
  .map(([nama, ikon], i) => ({ id: 'g' + i, nama, ikon, ubah: 0 }));
const TEMA = { hijau: ['Hijau', '#3a9475'], pink: ['Pink', '#c96d88'], ungu: ['Ungu', '#8b6fd6'], biru: ['Biru', '#3d86c6'], gelap: ['Gelap', '#2b2430'] };
const PILIHAN_IKON = '💵 🏦 💳 📲 🐷 🤝 📌 🪙 💰 🍹 🍜 ☕ 🚗 🛵 ⛽ 🐱 📱 💬 🏠 💡 👕 💄 📅 🧾 📚 🏥 💊 🎓 🎁 🎬 🎮 ✈️ 🛒 📈 🕌 🌙 👨‍👩‍👧 🔁 ⭐ 🌸'.split(' ');

const kosong = { akun: [], trx: [], kategori: [], grup: [], sub: [], payee: [], utang: [], setelan: {}, ingatan: {} };
let data = { ...kosong };
try { data = { ...data, ...JSON.parse(localStorage.getItem(KUNCI)) }; } catch {}
data = gabung({ ...kosong, kategori: BAWAAN_KATEGORI, grup: BAWAAN_GRUP }, data);

const $ = s => document.querySelector(s);
const el = (tag, attr = {}, ...isi) => {
  const e = Object.assign(document.createElement(tag), attr);
  e.append(...isi.filter(i => i !== null && i !== undefined && i !== false));
  return e;
};
// Sen ditampilkan 2 angka, hanya kalau ada
const rp = n => {
  const v = duaDesimal(n), sen = Number.isInteger(v) ? 0 : 2;
  return (v < 0 ? '-' : '') + 'Rp' + Math.abs(v).toLocaleString('id-ID', { minimumFractionDigits: sen, maximumFractionDigits: sen });
};
const teksAngka = n => String(n ?? '').replace('.', ',');
// Pemisah ribuan otomatis: 50000 → 50.000, desimal pakai koma (maks 2 digit). Rumus (9500+11000) tetap utuh.
const rapiUang = teks => teks.replace(/\d[\d.,]*/g, tok => {
  const k = tok.indexOf(',');
  const bulat = (k < 0 ? tok : tok.slice(0, k)).replace(/[.,]/g, '').replace(/^0+(?=\d)/, '');
  return bulat.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (k < 0 ? '' : ',' + tok.slice(k + 1).replace(/[.,]/g, '').slice(0, 2));
});
const teksUang = n => rapiUang(teksAngka(n));
// Rapikan isi kolom sambil menjaga posisi kursor
function rapikanInput(i) {
  const lama = i.value, pos = i.selectionStart ?? lama.length;
  const hitung = lama.slice(0, pos).match(/[\d,]/g)?.length || 0;
  const baru = rapiUang(lama);
  if (baru === lama) return;
  i.value = baru;
  let p = Math.min(pos, baru.length);
  if (hitung) { let n = 0; p = 0; while (p < baru.length && n < hitung) { if (/[\d,]/.test(baru[p])) n++; p++; } }
  try { i.setSelectionRange(p, p); } catch { /* tipe input tanpa kursor */ }
}
function uang(i) {
  i.addEventListener('input', ev => {
    // Titik yang diketik sendiri dianggap koma desimal (titik ribuan dibuat otomatis)
    if (ev.data === '.') {
      const pos = i.selectionStart, v = i.value, kiri = v.slice(0, pos - 1), tokenKiri = kiri.match(/[\d.,]*$/)[0];
      i.value = kiri + (tokenKiri.includes(',') ? '' : ',') + v.slice(pos);
      const p = pos - (tokenKiri.includes(',') ? 1 : 0); i.setSelectionRange(p, p);
    }
    rapikanInput(i);
  });
  rapikanInput(i);
  return i;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Urutan buatanmu; yang belum pernah diatur tetap di belakang sesuai urutan masuk
const berurut = daftar => daftar.filter(x => !x.hapus).sort((a, b) => (a.urut ?? 1e9) - (b.urut ?? 1e9));
const akunAktif = () => berurut(data.akun);
const namaAkun = id => data.akun.find(a => a.id === id)?.nama || '?';
const saldo = a => duaDesimal(data.trx.filter(t => !t.hapus).reduce((s, t) =>
  s + (t.ke === a.id ? t.nominal : 0) - (t.dari === a.id ? t.nominal : 0), a.awal || 0));

const grupAktif = () => berurut(data.grup);
const katAktif = jenis => data.kategori.filter(k => k.jenis === jenis && !k.hapus);
const katTampil = jenis => katAktif(jenis).filter(k => !k.sembunyi);
const subAktif = () => data.sub.filter(x => !x.hapus);
const subTersedia = (jenis, kat) => subAktif().filter(x => !x.sembunyi && x.jenis === jenis && x.kategori === kat);
const payeeAktif = () => data.payee.filter(x => !x.hapus);
// Kamus ikon bawaan (offline): kata kunci → emoji. Dipakai untuk menyarankan ikon dari nama.
const KAMUS_IKON = [
 ['🛵','gojek ojek motor ojol maxim'],['🚗','grab mobil taksi taxi car travel'],['📦','gosend paket kirim kurir ongkir jne jnt sicepat resi'],
 ['☕','kopi coffee cafe kafe starbucks latte'],['🍽️','warteg makan makanan food resto restoran warung lunch dinner'],['🍜','mie mi bakso soto ramen nasi'],
 ['🍔','burger fast mcd kfc pizza'],['🍞','roti bakery kue cake dessert'],['🍹','minum minuman jus boba teh es drink'],['🛒','belanja grocery supermarket indomaret alfamart pasar sayur'],
 ['🥦','sayur buah organik'],['⛽','bensin bbm pertamax pertalite solar spbu'],['🅿️','parkir'],['🛣️','tol'],['🚆','kereta krl commuter mrt lrt'],['🚌','bus busway transjakarta angkot'],
 ['✈️','pesawat tiket flight bandara liburan'],['🏨','hotel penginapan villa'],['🔧','servis service bengkel montir'],['🚙','kendaraan stnk pajak kendaraan'],
 ['💡','listrik pln token'],['💧','air pdam'],['🔥','gas lpg'],['📶','internet wifi indihome'],['📱','pulsa paket data kuota hp telepon'],['🏠','rumah kontrakan kos kost sewa cicilan rumah'],
 ['🧹','kebersihan cleaning laundry cuci'],['🛋️','furnitur perabot'],['👕','baju pakaian fashion kaos kemeja'],['👟','sepatu sandal'],['👜','tas dompet'],
 ['💄','makeup kosmetik skincare kecantikan salon'],['💇','potong rambut barber'],['💊','obat apotek vitamin'],['🩺','dokter klinik rumah sakit rs berobat medical'],['🦷','dokter gigi'],
 ['🏥','bpjs kesehatan asuransi'],['🎓','sekolah kuliah spp kursus pendidikan les'],['📚','buku perpustakaan gramedia'],['🖊️','alat tulis atk'],
 ['🎬','bioskop film nonton netflix'],['🎮','game steam playstation'],['🎵','musik spotify konser'],['🎁','kado hadiah gift'],['🎉','ulang tahun party acara'],['💍','nikah pernikahan wedding'],
 ['🕌','zakat infaq sedekah donasi masjid'],['🙏','sumbangan amal'],['🐱','kucing pet hewan whiskas'],['🐶','anjing'],['🐟','ikan'],
 ['👶','bayi anak popok susu'],['🧸','mainan'],['👨‍👩‍👧','keluarga orang tua ibu bapak ayah'],['🤝','teman arisan patungan pinjam utang piutang'],['💬','sosial traktir'],
 ['💰','gaji salary bonus thr pendapatan income'],['📈','investasi saham reksadana emas crypto'],['🪙','tabungan nabung'],['🏦','bank bunga admin bank'],['🧾','fee biaya admin pajak tagihan'],
 ['🔁','transfer topup top up'],['↩️','refund cashback kembali'],['🛠️','perbaikan renovasi tukang'],['💻','laptop komputer elektronik gadget'],['📷','kamera foto'],['🏋️','gym olahraga fitness'],
 ['🏊','renang'],['⚽','futsal bola sepak'],['🌐','domain hosting langganan subscription'],['☁️','cloud storage'],['🛍️','shopee lazada tokopedia tiktokshop tiktok blibli bukalapak olshop marketplace zalora shein'],['🏪','alfamart indomaret alfa minimarket toko store shop mart warung'],['🏬','mall transmart hypermart giant superindo carrefour ranch'],['🛡️','asuransi'],['📅','cicilan kredit paylater']];
const sarankanIkon = nama => {
  const n = String(nama || '').toLowerCase().trim();
  if (!n) return [];
  const skor = new Map();
  for (const [e, kw] of KAMUS_IKON) for (const k of kw.split(' ')) {
    if (k.length < 2) continue;
    const ada = new RegExp(`(^|[^a-z0-9])${k}`).test(n) || n.includes(k);
    if (ada) skor.set(e, Math.max(skor.get(e) || 0, k.length + (n === k ? 5 : 0)));
  }
  return [...skor].sort((x, y) => y[1] - x[1]).map(x => x[0]).slice(0, 8);
};
const utangAktif = () => data.utang.filter(x => !x.hapus);
const namaUtang = id => data.utang.find(x => x.id === id)?.nama || '';
// Rekap satu buku: piutang = pengeluaran (talangan) lalu dicicil lewat pemasukan; utang = kebalikannya
function rekapUtang(b) {
  const pinjam = b.arah === 'utang' ? 'masuk' : 'keluar';
  const trx = data.trx.filter(t => !t.hapus && t.utang === b.id && t.peran !== 'abaikan').sort(urutWaktu);
  let total = duaDesimal(b.awal || 0), bayar = 0; const pihak = {};
  const baris = trx.map(t => {
    const p = t.peran === 'pinjam' ? true : t.peran === 'bayar' ? false : t.jenis === pinjam;
    if (p) total = duaDesimal(total + t.nominal);
    else { bayar = duaDesimal(bayar + t.nominal); const k = t.payee || '(tanpa nama)'; pihak[k] = duaDesimal((pihak[k] || 0) + t.nominal); }
    return { t, pinjam: p, sisa: duaDesimal(total - bayar) };
  });
  return { awal: duaDesimal(b.awal || 0), trx, baris, total, bayar, sisa: duaDesimal(total - bayar), pihak };
}
const PAYEE_UMUM = ['Shopee', 'Tokopedia', 'Lazada', 'TikTok Shop', 'Blibli', 'Bukalapak', 'Indomaret', 'Alfamart'];
const ikonBawaanPayee = nama => sarankanIkon(nama)[0] || '👤';
const ikonPayee = nama => data.payee.find(x => !x.hapus && x.nama === nama)?.ikon || ikonBawaanPayee(nama);
const ikonBawaanSub = (nama, jenis, kat) => sarankanIkon(nama)[0] || ikonKat(jenis, kat);
const peta = () => Object.fromEntries(Object.keys(KATEGORI).map(j => [j, Object.fromEntries(katTampil(j).map(k => [k.nama, k.kata || '']))]));
const ikonKat = (jenis, nama) => katAktif(jenis).find(k => k.nama === nama)?.ikon || '🏷️';
const ikonAkun = a => a?.ikon || (/^(cash|tunai)$/i.test(a?.nama) ? '💵' : '') || grupAktif().find(g => g.nama === a?.grup)?.ikon || '👛';

// Kategori/kelompok dari impor atau backup lama ikut didaftarkan
function rapikan() {
  const ada = new Set(data.kategori.filter(k => !k.hapus).map(k => k.jenis + '|' + k.nama));
  const adaSub = new Set(data.sub.map(x => `${x.jenis}|${x.kategori}|${x.nama}`.toLowerCase()));
  const adaPayee = new Set(data.payee.map(x => x.nama.toLowerCase()));
  for (const t of data.trx) {
    if (t.hapus) continue;
    if (!ada.has(t.jenis + '|' + t.kategori)) {
      ada.add(t.jenis + '|' + t.kategori);
      data.kategori.push({ id: `k-${t.jenis}-${t.kategori}`.toLowerCase(), jenis: t.jenis, nama: t.kategori, kata: '', ikon: '🏷️', ubah: 1 });
    }
    const ks = `${t.jenis}|${t.kategori}|${t.sub}`.toLowerCase();
    if (t.sub && t.jenis !== 'transfer' && !adaSub.has(ks)) {
      adaSub.add(ks);
      data.sub.push({ id: 's-' + ks.replace(/\|/g, '-'), jenis: t.jenis, kategori: t.kategori, nama: t.sub, ikon: ikonBawaanSub(t.sub, t.jenis, t.kategori), ubah: 1 });
    }
    if (t.payee && !adaPayee.has(t.payee.toLowerCase())) {
      adaPayee.add(t.payee.toLowerCase());
      data.payee.push({ id: 'p-' + t.payee.toLowerCase(), nama: t.payee, ikon: ikonBawaanPayee(t.payee), ubah: 1 });
    }
  }
  for (const a of akunAktif()) if (!grupAktif().some(g => g.nama === a.grup))
    data.grup.push({ id: 'g-' + a.grup, nama: a.grup, ikon: '📁', ubah: 1 });
}
function pakaiTema() {
  const tema = TEMA[data.setelan.tema] ? data.setelan.tema : 'hijau';
  document.documentElement.dataset.tema = tema;
  $('meta[name=theme-color]').content = TEMA[tema][1];
  $('#judul').textContent = '👛 ' + (data.setelan.nama || 'Dompetku');
}

function simpan() {
  rapikan();
  try { localStorage.setItem(KUNCI, JSON.stringify(data)); }
  catch { alert('Gagal menyimpan di perangkat ini. Jangan pakai mode penyamaran.'); }
}

// ---------- Chat ----------
function balon(kelas, ...isi) {
  const b = el('div', { className: 'balon ' + kelas }, ...isi);
  $('#pesan').append(b);
  b.scrollIntoView({ block: 'end' });
  return b;
}
const tombol = (teks, fn, kelas = '') => el('button', { type: 'button', textContent: teks, onclick: fn, className: kelas });

function lengkapi(t, b) {
  const tanya = (soal, pilihan) => b.replaceChildren(soal,
    el('div', { className: 'aksi' }, ...pilihan.map(([teks, fn]) => tombol(teks, () => { fn(); lengkapi(t, b); })),
      tombol('Batal', () => b.replaceChildren('Dibatalkan.'))));
  const ket = `${rp(t.nominal)} ${t.catatan}`.trim();
  if (t.perluCek) return tanya(`Maksudnya berapa? (${t.catatan})`,
    [t.nominal, t.nominal * 1000].map(n => [rp(n), () => { t.nominal = n; t.perluCek = false; }]));
  const sisi = t.jenis !== 'masuk' && !t.dari ? 'dari' : t.jenis !== 'keluar' && !t.ke ? 'ke' : null;
  if (sisi) return tanya(`${ket}\n${sisi === 'dari' ? 'Dari' : 'Masuk ke'} akun mana?`,
    akunAktif().filter(a => a.id !== t.dari && a.id !== t.ke).map(a => [`${ikonAkun(a)} ${a.nama}`, () => { t[sisi] = a.id; }]));
  delete t.perluCek;
  if (t.tglSemua) return konfirmasiBanyak(t, b);
  Object.assign(t, { id: uid(), ubah: Date.now(), jam: jamIni() });
  data.trx.push(t);
  simpan();
  kartu(t, b);
}

// Beberapa tanggal sekaligus: tampilkan dulu, baru simpan
function konfirmasiBanyak(t, b) {
  const { tglSemua, ...dasar } = t;
  const tgl = x => x.split('-').reverse().join('/');
  const info = `${ringkas({ ...dasar, tgl: tglSemua[0] }).split('\n')[0]}\n` +
    (t.jenis === 'transfer' ? tujuanTeks(t) : namaAkun(t.dari || t.ke)) +
    (t.catatan ? ` · ${t.catatan}` : '') +
    `\n${tglSemua.length} transaksi: ${tglSemua.map(tgl).join(', ')}\nTotal ${rp(t.nominal * tglSemua.length)}`;
  b.replaceChildren(info, el('div', { className: 'aksi' },
    tombol('Simpan semua', () => {
      const baru = tglSemua.map(x => ({ ...dasar, tgl: x, id: uid(), ubah: Date.now() }));
      data.trx.push(...baru);
      simpan();
      b.replaceChildren(`✅ Tersimpan\n${info}`, el('div', { className: 'aksi' }, tombol('Batalkan semua', () => {
        for (const x of baru) Object.assign(x, { hapus: true, ubah: Date.now() });
        simpan(); b.replaceChildren('Dibatalkan.');
      })));
    }, 'utama'),
    tombol('Batal', () => b.replaceChildren('Dibatalkan.'))));
  b.scrollIntoView({ block: 'nearest' });
}

function ringkas(t) {
  const akun = t.jenis === 'transfer' ? tujuanTeks(t) : namaAkun(t.dari || t.ke);
  const tanda = { keluar: '−', masuk: '+', transfer: '⇄' }[t.jenis];
  return `${ikonKat(t.jenis, t.kategori)} ${tanda} ${rp(t.nominal)} · ${t.kategori}${t.sub ? ' › ' + t.sub : ''}\n${akun} · ${t.tgl.split('-').reverse().join('/')}` +
    (t.catatan ? `\n${t.catatan}` : '') + (t.payee ? `\n${ikonPayee(t.payee)} ${t.payee}` : '') + (t.utang && namaUtang(t.utang) ? `\n🤝 ${namaUtang(t.utang)}` : '') +
    (t.potongan?.length ? `\nPotongan ${rp(totalPotongan(t.potongan))}: ${t.potongan.map(p => p.nama).join(', ')}` : '');
}
function kartu(t, b) {
  b.replaceChildren(...[t.hapus ? 'Dihapus.' : '✅ ' + ringkas(t),
    !t.hapus && el('div', { className: 'aksi' }, tombol('Ubah', () => ubahTrx(t, b)))].filter(Boolean));
  b.scrollIntoView({ block: 'nearest' });
}

$('#kirim').onsubmit = e => {
  e.preventDefault();
  const teks = $('#teks').value.trim();
  if (!teks) return;
  if (!akunAktif().length) return alert('Tambahkan akun dulu di Pengaturan > Akun & pos, atau muat file akun di Pengaturan > Data & backup.');
  balon('saya', teks);
  for (const baris of teks.split('\n').filter(x => x.trim())) {
    const t = baca(baris, akunAktif(), data.ingatan, new Date(), peta(), { subs: subAktif(), payee: [...new Set([...payeeAktif().map(x => x.nama), ...PAYEE_UMUM])] });
    const b = balon('app');
    if (!t.nominal) b.textContent = `Nominalnya belum ada: "${baris}". Contoh: 25rb kopi gopay`;
    else lengkapi(t, b);
  }
  $('#teks').value = '';
};
// Enter = kirim di laptop; di HP enter = baris baru
$('#teks').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#kirim').requestSubmit(); }
};

// ---------- Dialog ----------
let judulBerikut = '';
const judulDialog = t => { judulBerikut = t; };
// Kepala dialog: ✓ simpan di kiri, 🗑 hapus (kalau ada) dan × tutup di kanan
function kepalaDialog(judul, { simpan, hapus }) {
  const d = $('#dlg');
  return el('div', { className: 'kepala-form' },
    tombol('✓', simpan, 'bulatan utama simpan-ikon'), el('b', { textContent: judul }),
    el('div', { className: 'kanan-form' }, hapus ? tombol('🗑', hapus, 'bulatan hapus-ikon') : '', tombol('×', () => d.close(), 'bulatan')));
}
function dialog(isi, onSimpan, onHapus) {
  const d = $('#dlg');
  let judul = judulBerikut; judulBerikut = '';
  if (isi[0]?.tagName === 'H2') { judul = isi[0].textContent; isi = isi.slice(1); }
  const f = el('form', { method: 'dialog' });
  f.append(kepalaDialog(judul || 'Isi data', { simpan: () => f.requestSubmit(),
    hapus: onHapus && (() => { if (confirm('Yakin dihapus?')) { onHapus(); d.close(); } }) }), ...isi);
  f.onsubmit = e => { e.preventDefault(); if (onSimpan() !== false) d.close(); };
  d.replaceChildren(f);
  d.showModal();
  document.activeElement?.blur?.();
}
function isian(label, nilai, opsi) {
  const i = opsi ? el('select', {}, ...opsi.map(([v, t]) => el('option', { value: v, textContent: t }))) : el('input');
  i.value = nilai ?? '';
  return [el('label', {}, label, i), i];
}

// ---------- Potongan pendapatan (BPJS, pajak, dll.) ----------
const CONTOH_POTONGAN = ['BPJS Kesehatan', 'BPJS Ketenagakerjaan', 'Potongan keterlambatan', 'PPh 21', 'Koperasi', 'Zakat', 'Cicilan kantor'];
const totalPotongan = daftar => duaDesimal((daftar || []).reduce((n, p) => n + p.nilai, 0));
function isianPotongan(awal, berubah) {
  const baris = el('div');
  const saran = el('datalist', { id: 'daftar-potongan' }, ...CONTOH_POTONGAN.map(value => el('option', { value })));
  const ambil = () => [...baris.children].map(x => x.isi()).filter(p => p.nilai).map(p => ({ nama: p.nama || 'Potongan', nilai: p.nilai }));
  const tambah = (p = {}) => {
    const nama = el('input', { value: p.nama || '', placeholder: 'Nama potongan', ariaLabel: 'Nama potongan' });
    nama.setAttribute('list', 'daftar-potongan');
    const nilai = uang(el('input', { value: p.nilai ? teksUang(p.nilai) : '', placeholder: 'Rp', inputMode: 'decimal', ariaLabel: 'Nilai potongan' }));
    const b = el('div', { className: 'potong' }, nama, nilai, tombol('×', () => { b.remove(); berubah(); }, 'bulatan'));
    b.isi = () => ({ nama: nama.value.trim(), nilai: Math.abs(keAngka(nilai.value)) });
    nilai.oninput = berubah;
    baris.append(b);
  };
  (awal || []).forEach(tambah);
  return { ambil, kotak: el('div', { className: 'potongan' }, el('small', { textContent: 'Potongan (opsional)' }), baris, saran,
    tombol('➕ Tambah potongan', () => tambah(), 'blok')) };
}
const teksPotongan = (kotor, daftar) => daftar.length
  ? `Masuk ke akun: ${rp(duaDesimal(kotor - totalPotongan(daftar)))} (potongan ${rp(totalPotongan(daftar))})` : '';

const JENIS = [['keluar', 'Keluar'], ['masuk', 'Masuk'], ['transfer', 'Transfer']];

// Form tambah (t kosong) atau ubah transaksi
// Deretan pilihan berikon (subkategori / payee) dengan tombol "＋ Baru" langsung di form
function buatPil({ judul, daftar, nilai, ubah, tambah, adaIkon }) {
  const kotak = el('div', { className: 'pilbox' });
  let buka = false;
  kotak.gambar = () => {
    const sekarang = nilai();
    const pil = daftar().map(x => {
      const c = tombol('', () => { ubah(x.nama === nilai() ? '' : x.nama); kotak.gambar(); }, 'pil' + (x.nama === sekarang ? ' pilih' : ''));
      if (x.ikon) c.append(el('i', { textContent: x.ikon }));
      c.append(el('span', { textContent: x.nama }));
      return c;
    });
    let baru = '';
    if (buka) {
      const nama = el('input', { placeholder: 'Nama baru', ariaLabel: 'Nama baru' });
      const ikon = adaIkon ? el('input', { placeholder: '🏷️', className: 'mini', ariaLabel: 'Ikon' }) : '';
      const saranBaris = el('div', { className: 'saran-ikon-form', hidden: true });
      if (adaIkon) nama.oninput = () => {
        const h = sarankanIkon(nama.value);
        saranBaris.replaceChildren(...h.map(x => tombol(x, () => { ikon.value = x; ikon.dataset.sentuh = 1; })));
        saranBaris.hidden = !h.length;
        if (h.length && !ikon.dataset.sentuh) ikon.value = h[0];
      };
      if (adaIkon) ikon.oninput = () => { ikon.dataset.sentuh = 1; };
      baru = el('div', {}, el('div', { className: 'tambah-baru' }, nama, ikon, tombol('Tambah', () => {
        const n = nama.value.trim();
        if (!n) return;
        const dipakai = tambah(n, ikon && ikon.value.trim());
        buka = false; ubah(dipakai); kotak.gambar();
      }, 'utama'), tombol('×', () => { buka = false; kotak.gambar(); }, 'bulatan')), saranBaris);
    }
    kotak.replaceChildren(el('small', { textContent: judul() }),
      el('div', { className: 'pilwrap' }, ...pil, tombol('＋ Baru', () => { buka = true; kotak.gambar(); }, 'pil')), baru);
    if (buka) kotak.querySelector('input').focus();
  };
  return kotak;
}
const pakaiHitung = (daftar, kunci) => {
  const h = {};
  for (const x of data.trx) if (!x.hapus && kunci(x)) h[kunci(x)] = (h[kunci(x)] || 0) + 1;
  return [...daftar].sort((a, b) => (h[b.nama] || 0) - (h[a.nama] || 0));
};

// Kolom isian dengan daftar pilihan tersembunyi (panah ▾), dipakai untuk catatan dan payee
function buatCombo({ label, nilai, opsi, placeholder, hias = () => '' }) {
  const input = el('input', { value: nilai || '', placeholder, autocomplete: 'off', ariaLabel: label });
  const daftar = el('div', { className: 'opsi-daftar', hidden: true });
  const panah = tombol('▾', () => (daftar.hidden ? buka() : tutup()), 'combo-panah');
  panah.setAttribute('aria-label', 'Tampilkan pilihan');
  let semuaDulu = false;
  const isi = () => {
    const semua = opsi(), ketik = input.value.trim().toLowerCase();
    const o = semua.filter(x => semuaDulu || !ketik || x.toLowerCase().includes(ketik));
    daftar.replaceChildren(...(o.length ? o.map(x => tombol((hias(x) ? hias(x) + ' ' : '') + x, () => { input.value = x; tutup(); input.dispatchEvent(new Event('input')); }, 'opsi'))
      : [el('small', { textContent: semua.length ? 'Tidak ada yang cocok. Teks yang diketik akan dipakai.' : 'Belum ada pilihan. Ketik saja, nanti tersimpan.' })]));
  };
  const buka = () => { semuaDulu = true; isi(); daftar.hidden = false; panah.classList.add('buka'); };
  const tutup = () => { daftar.hidden = true; panah.classList.remove('buka'); };
  input.oninput = () => { semuaDulu = false; if (!daftar.hidden) isi(); };
  const kotak = el('div', { className: 'combo' }, el('small', { textContent: label }), el('div', { className: 'combo-isi' }, input, panah), daftar);
  return { kotak, input, tutup, segar: () => { if (!daftar.hidden) isi(); } };
}

// Papan angka + kalkulator (muncul saat kolom nominal disentuh)
function buatKeypad(input, berubah) {
  const tulis = c => {
    const i = input.selectionStart ?? input.value.length, j = input.selectionEnd ?? i;
    input.value = input.value.slice(0, i) + c + input.value.slice(j);
    input.setSelectionRange(i + c.length, i + c.length); rapikanInput(input); berubah();
  };
  const hapus = () => {
    const i = input.selectionStart ?? input.value.length, j = input.selectionEnd ?? i;
    const dari = i === j ? Math.max(0, i - 1) : i;
    input.value = input.value.slice(0, dari) + input.value.slice(j);
    input.setSelectionRange(dari, dari); rapikanInput(input); berubah();
  };
  const k = (teks, fn, kelas = '') => { const b = tombol(teks, fn, 'tuts ' + kelas); b.onpointerdown = e => e.preventDefault(); return b; };
  const kotak = el('div', { className: 'keypad', hidden: true },
    k('AC', () => { input.value = ''; berubah(); }, 'ac'), k('DEL', hapus, 'del'),
    k('OK', () => { const n = hitungRumus(input.value); if (n !== null && input.value.trim()) input.value = teksUang(n); berubah(); kotak.hidden = true; }, 'ok lebar'),
    ...['7', '8', '9'].map(c => k(c, () => tulis(c))), k('÷', () => tulis('÷'), 'op'),
    ...['4', '5', '6'].map(c => k(c, () => tulis(c))), k('×', () => tulis('×'), 'op'),
    ...['1', '2', '3'].map(c => k(c, () => tulis(c))), k('−', () => tulis('−'), 'op'),
    k('0', () => tulis('0'), 'lebar'), k(',', () => tulis(','), ''), k('+', () => tulis('+'), 'op'));
  return kotak;
}

// Form tambah (t kosong) atau ubah transaksi
function formTrx(t, b, awal = {}) {
  const baru = !t;
  if (!akunAktif().length) return alert('Tambahkan akun dulu di Pengaturan.');
  const v = { jenis: 'keluar', tgl: hariIni(), catatan: '', sub: '', payee: '', ...awal, ...t };
  const d = $('#dlg');
  const akun = data.akun.filter(a => !a.hapus || a.id === v.dari || a.id === v.ke)
    .sort((x, y) => (x.urut ?? 1e9) - (y.urut ?? 1e9)).map(a => [a.id, `${ikonAkun(a)} ${a.nama}`]);
  let jenis = v.jenis, kategori = v.kategori, subPilih = v.sub || '';

  // Nominal boleh berupa rumus; papan angka muncul saat kolom disentuh
  const nominal = el('input', { className: 'besar', inputMode: 'none', autocomplete: 'off', placeholder: '0', ariaLabel: 'Nominal',
    value: v.nominal ? teksUang(v.kotor || v.nominal) : '' });
  uang(nominal);
  const hasilRumus = el('small', { className: 'bersih' }), bersih = el('small', { className: 'bersih' });
  const nilaiNominal = () => Math.abs(hitungRumus(nominal.value) ?? 0);
  const hitungBersih = () => {
    const teks = nominal.value.trim(), n = hitungRumus(teks);
    const pakaiRumus = /\d\s*[-+*/x×÷:−]\s*[\d(]/i.test(teks);
    hasilRumus.textContent = !teks || !pakaiRumus ? '' : n === null ? '⚠️ Rumusnya belum benar' : `= ${rp(n)}`;
    bersih.textContent = jenis === 'masuk' ? teksPotongan(nilaiNominal(), potongan.ambil()) : '';
    infoLewat();
  };
  const potongan = isianPotongan(v.potongan, () => hitungBersih());
  const keypad = buatKeypad(nominal, hitungBersih);
  nominal.oninput = hitungBersih;
  nominal.onfocus = nominal.onclick = () => { keypad.hidden = false; keypad.scrollIntoView({ block: 'nearest' }); };

  const [ld, dari] = isian('Dari akun', v.dari || akun[0][0], akun);
  const [lk, ke] = isian('Ke akun', v.ke || akun[0][0], akun);
  const tgl = el('input', { type: 'date', value: v.tgl, ariaLabel: 'Tanggal' });
  const geserTgl = n => { const x = new Date((tgl.value || hariIni()) + 'T00:00'); x.setDate(x.getDate() + n); tgl.value = iso(x); };
  const [lf, fee] = isian('Biaya admin', ''); fee.inputMode = 'decimal'; fee.placeholder = '0'; uang(fee);
  const infoPindah = el('small', { className: 'info' });
  const tab = el('div', { className: 'segmen' }), pilihan = el('div', { className: 'chip' });

  // Via = hanya keterangan (mis. Flip); tidak membuat catatan di akun itu
  const viaCombo = buatCombo({ label: 'Lewat / via (keterangan saja)', nilai: v.via, placeholder: 'mis. Flip (opsional)',
    opsi: () => {
      const h = new Map();
      for (const x of data.trx) if (!x.hapus && x.via) h.set(x.via, (h.get(x.via) || 0) + 1);
      const dipakai = [...h].sort((p, q) => q[1] - p[1]).map(x => x[0]);
      return [...dipakai, ...akunAktif().map(a => a.nama).filter(nm => !dipakai.includes(nm))];
    } });
  const infoLewat = () => {
    const per = jenis === 'transfer' && baru;
    infoPindah.hidden = !per;
    if (!per) return;
    const nm = id => data.akun.find(a => a.id === id)?.nama || '?', biaya = Math.abs(keAngka(fee.value)), via = viaCombo.input.value.trim();
    infoPindah.textContent = `Dicatat 1 transfer: ${nm(dari.value)} → ${nm(ke.value)}${via ? ` (via ${via})` : ''}` + (biaya ? ` + biaya admin ${rp(biaya)} dari ${nm(dari.value)}` : '');
  };
  for (const x of [dari, ke]) x.onchange = infoLewat;
  viaCombo.input.addEventListener('input', infoLewat);
  fee.oninput = infoLewat;

  const [lu, utangSel] = isian('Utang-piutang', v.utang || '', [['', 'Bukan'], ...utangAktif().map(b => [b.id, `🤝 ${b.nama}`]), ['__baru', '＋ Buku baru…']]);
  utangSel.onchange = () => {
    if (utangSel.value !== '__baru') return;
    const nama = (prompt('Nama buku utang-piutang (mis. Nikahan Kakak):') || '').trim();
    if (!nama) { utangSel.value = ''; return; }
    const ada = utangAktif().find(b => b.nama.toLowerCase() === nama.toLowerCase());
    const b = ada || { id: uid(), nama, arah: 'piutang', pihak: '', ubah: Date.now() };
    if (!ada) data.utang.push(b);
    simpan();
    utangSel.append(el('option', { value: b.id, textContent: `🤝 ${b.nama}` }));
    utangSel.value = b.id; utangSel.dispatchEvent(new Event('change'));
  };
  const [lr, peranSel] = isian('Peran di buku ini', v.peran || '', [['', 'Otomatis (transfer = pembayaran)'], ['pinjam', 'Talangan / pinjaman'], ['bayar', 'Pembayaran'], ['abaikan', 'Abaikan (cuma pindah akun)']]);
  const tampilPeran = () => { lr.hidden = !utangSel.value || utangSel.value === '__baru'; };
  utangSel.addEventListener('change', tampilPeran); tampilPeran();
  const catatanCombo = buatCombo({ label: 'Catatan', nilai: v.catatan, placeholder: 'opsional',
    opsi: () => {
      const h = new Map();
      for (const x of data.trx) if (!x.hapus && x.catatan && x.jenis === jenis && x.kategori === kategori && (!subPilih || x.sub === subPilih))
        h.set(x.catatan, (h.get(x.catatan) || 0) + 1);
      return [...h].sort((p, q) => q[1] - p[1]).slice(0, 30).map(x => x[0]);
    } });
  const payeeCombo = buatCombo({ label: jenis === 'masuk' ? 'Sumber dana / pembayar' : jenis === 'transfer' ? 'Payee (penerima / pengirim)' : 'Payee (toko / penerima)', nilai: v.payee, placeholder: 'opsional',
    hias: ikonPayee,
    opsi: () => {
      const punya = pakaiHitung(payeeAktif(), x => x.payee).map(x => x.nama);
      return [...punya, ...PAYEE_UMUM.filter(u => !punya.some(p => p.toLowerCase() === u.toLowerCase()))];
    } });

  const subKotak = buatPil({ judul: () => 'Subkategori', adaIkon: true, nilai: () => subPilih,
    ubah: n => { subPilih = n; catatanCombo.segar(); },
    daftar: () => {
      const isi = pakaiHitung(subTersedia(jenis, kategori), x => x.jenis === jenis && x.kategori === kategori && x.sub);
      return subPilih && !isi.some(x => x.nama === subPilih) ? [{ nama: subPilih, ikon: '🏷️' }, ...isi] : isi;
    },
    tambah: (n, ik) => {
      const ada = subAktif().find(x => x.jenis === jenis && x.kategori === kategori && x.nama.toLowerCase() === n.toLowerCase());
      if (ada) { if (ada.sembunyi) Object.assign(ada, { sembunyi: false, ubah: Date.now() }); simpan(); return ada.nama; }
      data.sub.push({ id: uid(), jenis, kategori, nama: n, ikon: ik || ikonBawaanSub(n, jenis, kategori), ubah: Date.now() });
      simpan(); return n;
    } });

  const gambar = () => {
    tab.replaceChildren(...JENIS.map(([j, teks]) => tombol(teks, () => { jenis = j; kategori = undefined; subPilih = ''; gambar(); }, j === jenis ? 'pilih' : '')));
    const nama = katTampil(jenis).map(k => k.nama);
    const biasa = { keluar: 'Others', masuk: 'Income', transfer: 'General Transfer' }[jenis];
    if (!kategori) kategori = nama.includes(biasa) ? biasa : nama[0];
    if (!nama.includes(kategori)) nama.push(kategori);
    pilihan.replaceChildren(...nama.map(n => {
      const c = tombol('', () => { if (n !== kategori) subPilih = ''; kategori = n; gambar(); }, n === kategori ? 'pilih' : '');
      c.append(el('i', { textContent: ikonKat(jenis, n) }), el('span', { textContent: n }));
      return c;
    }));
    ld.hidden = jenis === 'masuk'; lk.hidden = jenis === 'keluar';
    viaCombo.kotak.hidden = jenis !== 'transfer';
    lf.hidden = !(baru && jenis === 'transfer');
    if (jenis !== 'transfer') viaCombo.input.value = '';
    pilihan.hidden = jenis === 'transfer' && nama.length < 2;
    subKotak.hidden = jenis === 'transfer';
    potongan.kotak.hidden = jenis !== 'masuk';
    payeeCombo.kotak.querySelector('small').textContent = jenis === 'masuk' ? 'Sumber dana / pembayar' : jenis === 'transfer' ? 'Payee (penerima / pengirim)' : 'Payee (toko / penerima)';
    subKotak.gambar(); catatanCombo.segar(); hitungBersih();
  };
  gambar();

  const hapusTrx = () => {
    if (!confirm('Yakin dihapus?')) return;
    Object.assign(t, { hapus: true, ubah: Date.now() }); simpan(); if (b) kartu(t, b); segarkan(); d.close();
  };
  const info = el('small', { className: 'info' });
  const simpanForm = lagi => {
    if (hitungRumus(nominal.value) === null && nominal.value.trim()) return alert('Rumus nominal belum benar');
    const kotor = nilaiNominal(), daftarPotongan = jenis === 'masuk' ? potongan.ambil() : [];
    const n = duaDesimal(kotor - totalPotongan(daftarPotongan));
    if (!kotor || !tgl.value) return alert('Nominal dan tanggal wajib diisi');
    if (n <= 0) return alert('Potongan tidak boleh sebesar atau melebihi nominalnya');
    if (jenis === 'transfer' && dari.value === ke.value) return alert('Akun asal dan tujuan harus beda');
    const namaPayee = payeeCombo.input.value.trim();
    const payeeFix = namaPayee && (payeeAktif().find(x => x.nama.toLowerCase() === namaPayee.toLowerCase())?.nama || namaPayee);
    if (payeeFix && !payeeAktif().some(x => x.nama === payeeFix)) data.payee.push({ id: uid(), nama: payeeFix, ikon: ikonBawaanPayee(payeeFix), ubah: Date.now() });
    const catatan = catatanCombo.input.value.trim();
    const isi = { nominal: n, kotor: daftarPotongan.length ? kotor : 0, potongan: daftarPotongan, jenis, dari: jenis === 'masuk' ? null : dari.value, ke: jenis === 'keluar' ? null : ke.value,
      kategori, sub: jenis === 'transfer' ? '' : subPilih, payee: payeeFix || '', via: jenis === 'transfer' ? viaCombo.input.value.trim() : '', utang: utangSel.value, peran: utangSel.value ? peranSel.value : '', tgl: tgl.value, catatan, ubah: Date.now() };
    if (baru && jenis === 'transfer') {
      const biaya = Math.abs(keAngka(fee.value));
      const legs = susunPindah({ nominal: n, dari: dari.value, via: isi.via, ke: ke.value, biaya, tgl: tgl.value, catatan });
      for (const x of legs) { if (x.jenis === 'transfer') { x.kategori = kategori; x.utang = utangSel.value; x.peran = utangSel.value ? peranSel.value : ''; } x.payee = payeeFix || ''; }
      data.trx.push(...legs);
    } else if (baru) data.trx.push({ ...isi, id: uid(), jam: jamIni() });
    else Object.assign(t, isi);
    if (catatan) data.ingatan[jenis + ':' + catatan.toLowerCase()] = kategori;
    simpan(); if (b && t) kartu(t, b); segarkan();
    if (!lagi) return d.close();
    nominal.value = fee.value = catatanCombo.input.value = payeeCombo.input.value = ''; subPilih = ''; viaCombo.input.value = ''; gambar();
    info.textContent = '✅ Tersimpan. Lanjut isi berikutnya.';
  };
  const f = el('form', {},
    kepalaDialog(baru ? 'Catat transaksi' : 'Ubah transaksi', { simpan: () => simpanForm(false), hapus: baru ? null : hapusTrx }),
    tab, el('div', { className: 'nominal' }, el('span', { textContent: 'Rp' }), nominal), hasilRumus, bersih,
    el('div', { className: 'tanggal' }, tombol('‹', () => geserTgl(-1), 'bulatan'), tgl, tombol('›', () => geserTgl(1), 'bulatan')),
    pilihan, subKotak, el('div', { className: 'dua' }, ld, lk), viaCombo.kotak, potongan.kotak, lf, infoPindah, payeeCombo.kotak, lu, lr, catatanCombo.kotak, info,
    baru ? el('div', { className: 'bawah' }, tombol('Simpan & tambah lagi', () => simpanForm(true))) : '',
    keypad);
  f.onsubmit = e => { e.preventDefault(); simpanForm(false); };
  f.addEventListener('focusin', e => { if (e.target !== nominal) keypad.hidden = true; });
  d.replaceChildren(f);
  d.showModal();
  d.blur?.(); document.activeElement?.blur?.();
}
const ubahTrx = (t, b) => formTrx(t, b);

// ---------- Riwayat per akun ----------
const lihat = { ids: [], judul: '', akun: null, mode: 'bulan', tgl: new Date() };
function bukaRiwayat(a, denganSub) {
  const anggota = denganSub ? [a, ...subDari(a)] : [a];
  const ids = anggota.map(x => x.id);
  const terakhir = data.trx.filter(t => !t.hapus && (ids.includes(t.dari) || ids.includes(t.ke)) && t.tgl <= hariIni())
    .reduce((m, t) => t.tgl > m ? t.tgl : m, '');
  Object.assign(lihat, { ids, akun: a.id, judul: !denganSub && subDari(a).length ? `${a.nama} · Bagian utama` : a.nama,
    tgl: terakhir ? new Date(terakhir + 'T00:00') : new Date() });
  pindah('akun');
}
function gambarRiwayat() {
  const a = data.akun.find(x => x.id === lihat.akun);
  if (!a || a.hapus) return pindah('saldo');
  const ids = new Set(lihat.ids), tahun = lihat.mode === 'tahun';
  const y = lihat.tgl.getFullYear(), m = lihat.tgl.getMonth();
  const mulai = iso(new Date(y, tahun ? 0 : m, 1)), akhir = iso(new Date(y, tahun ? 12 : m + 1, 0));
  // Saldo berjalan dihitung dari saldo awal, urut waktu
  let jalan = data.akun.filter(x => ids.has(x.id)).reduce((s, x) => s + (x.awal || 0), 0);
  let sebelum = jalan, masuk = 0, keluar = 0;
  const isi = [];
  for (const t of data.trx.filter(t => !t.hapus && (ids.has(t.dari) || ids.has(t.ke))).sort(urutWaktu)) {
    const efek = (ids.has(t.ke) ? t.nominal : 0) - (ids.has(t.dari) ? t.nominal : 0);
    jalan = duaDesimal(jalan + efek);
    if (t.tgl < mulai) sebelum = jalan;
    else if (t.tgl <= akhir) {
      if (efek > 0) masuk += efek; else keluar -= efek;
      isi.push({ t, efek, jalan });
    }
  }
  const sekarang = data.akun.filter(x => ids.has(x.id)).reduce((s, x) => s + saldo(x), 0);
  const geser = n => { lihat.tgl = tahun ? new Date(y + n, m, 1) : new Date(y, m + n, 1); gambarRiwayat(); };
  const angka = (judul, n, kelas = '') => el('div', {}, el('small', { textContent: judul }), el('b', { textContent: rp(n), className: kelas }));
  const daftar = [];
  let hari = '', kartuHari;
  for (const { t, efek, jalan: s } of isi.reverse()) {
    if (t.tgl !== hari) {
      hari = t.tgl;
      daftar.push(el('h2', { textContent: new Date(hari + 'T00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }),
        kartuHari = el('div', { className: 'kartu daftar' }));
    }
    const lawan = t.jenis === 'transfer' ? tujuanTeks(t) : lihat.ids.length > 1 ? namaAkun(t.dari || t.ke) : '';
    kartuHari.append(el('button', { type: 'button', className: 'baris', onclick: () => formTrx(t) },
      el('span', { className: 'ikon', textContent: ikonKat(t.jenis, t.kategori) }),
      el('span', { className: 'nama' }, el('div', { textContent: t.sub || t.kategori }),
        el('small', { textContent: [lawan, t.catatan, t.potongan?.length ? `potongan ${rp(totalPotongan(t.potongan))}` : ''].filter(Boolean).join(' · ') })),
      el('span', { className: 'kanan' }, el('div', { textContent: (efek > 0 ? '+' : '') + rp(efek), className: efek > 0 ? 'plus' : efek < 0 ? 'minus' : '' }),
        el('small', { textContent: rp(s) }))));
  }
  $('#akun').replaceChildren(
    el('div', { className: 'aksi atas' }, tombol('‹ Saldo', () => pindah('saldo')), tombol('✏️ Ubah akun', () => ubahAkun(a))),
    el('div', { className: 'total' }, el('div', { textContent: `${ikonAkun(a)} ${lihat.judul}` }), el('b', { textContent: rp(sekarang) })),
    el('div', { className: 'segmen' }, ...[['bulan', 'Bulan'], ['tahun', 'Tahun']].map(([k, teks]) =>
      tombol(teks, () => { lihat.mode = k; gambarRiwayat(); }, lihat.mode === k ? 'pilih' : ''))),
    el('div', { className: 'tanggal' }, tombol('‹', () => geser(-1), 'bulatan'),
      el('b', { textContent: tahun ? y : lihat.tgl.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) }), tombol('›', () => geser(1), 'bulatan')),
    el('div', { className: 'kartu angka3' }, angka('Saldo awal', sebelum), angka('Masuk', masuk, 'plus'), angka('Keluar', keluar, 'minus')),
    ...(daftar.length ? daftar : [el('p', {}, el('small', { textContent: 'Belum ada transaksi di periode ini.' }))]));
}

// ---------- Saldo ----------
// Akun induk dan sub-akunnya (satu tingkat)
const induk = a => akunAktif().find(x => x.id === a.induk && x !== a);
const subDari = a => akunAktif().filter(x => x !== a && induk(x) === a);
function segarkan() {
  pakaiTema();
  if (!$('#beranda').hidden) gambarBeranda();
  if (!$('#saldo').hidden) gambarSaldo();
  if (!$('#akun').hidden) gambarRiwayat();
  if (!$('#budget').hidden) gambarBudget();
  if (!$('#laporan').hidden) hasilLaporan();
  if (!$('#utang').hidden) gambarUtang();
  if (!$('#atur').hidden) gambarAtur();
}
function isianIkon(nilai, inputNama) {
  const [label, i] = isian('Ikon (pilih, atau ketik emoji sendiri)', nilai);
  const saran = el('div', { className: 'ikon-pilih saran-ikon', hidden: true });
  const pilihan = el('div', { className: 'ikon-pilih' }, ...PILIHAN_IKON.map(x => tombol(x, () => { i.value = x; sentuh = true; })));
  let sentuh = !!nilai && !!inputNama && !!inputNama.value;
  i.addEventListener('input', () => { sentuh = true; });
  if (inputNama) {
    const segar = () => {
      const h = sarankanIkon(inputNama.value);
      saran.replaceChildren(el('small', { textContent: 'Saran ikon dari nama:' }), ...h.map(x => tombol(x, () => { i.value = x; sentuh = true; })));
      saran.hidden = !h.length;
      if (h.length && !sentuh) i.value = h[0];
    };
    inputNama.addEventListener('input', segar);
    segar();
  }
  return [el('div', {}, label, saran, pilihan), i];
}
const kembar = (daftar, nama, diri) => daftar.some(x => x !== diri && x.nama.toLowerCase() === nama.toLowerCase());

function ubahAkun(a) {
  const [ln, n] = isian('Nama akun / pos', a?.nama);
  const [lg, g] = isian('Kelompok', a?.grup || grupAktif()[0].nama, grupAktif().map(x => [x.nama, `${x.ikon} ${x.nama}`]));
  const [ls, s] = isian('Saldo awal (sebelum transaksi di aplikasi ini)', teksUang(a?.awal || 0)); uang(s);
  const [ll, l] = isian('Nama panggilan di chat (pisahkan koma)', (a?.alias || []).join(', '));
  const [li, ik] = isianIkon(a?.ikon);
  const [lp, ind] = isian('Sub-akun dari (rekening aslinya)', (a && induk(a)?.id) || '',
    [['', 'Bukan sub-akun'], ...akunAktif().filter(x => x !== a && !induk(x)).map(x => [x.id, `${ikonAkun(x)} ${x.nama}`])]);
  lp.hidden = !!a && subDari(a).length > 0;
  judulDialog('Akun');
  dialog([ln, lp, lg, ls, ll, li], () => {
    const nama = n.value.trim();
    if (!nama || kembar(akunAktif(), nama, a)) return alert('Nama wajib diisi dan tidak boleh sama'), false;
    const baru = { nama, induk: ind.value, grup: g.value, ikon: ik.value.trim(), awal: keAngka(s.value),
      alias: l.value.split(',').map(x => x.trim()).filter(Boolean), ubah: Date.now() };
    if (a) Object.assign(a, baru); else data.akun.push({ id: uid(), ...baru });
    simpan(); segarkan();
  }, a && (() => { Object.assign(a, { hapus: true, ubah: Date.now() }); simpan(); segarkan(); }));
}

function ubahGrup(g) {
  const [ln, n] = isian('Nama kelompok', g?.nama);
  const [li, ik] = isianIkon(g?.ikon || '📁');
  const [lb, bb] = isian('Dihitung sebagai uang bebasku?', g && !bebasGrup(g) ? 'tidak' : '', [['', 'Ya'], ['tidak', 'Tidak (titipan, utang, dll.)']]);
  judulDialog('Kelompok akun');
  dialog([ln, lb, li], () => {
    const nama = n.value.trim();
    if (!nama || kembar(grupAktif(), nama, g)) return alert('Nama wajib diisi dan tidak boleh sama'), false;
    const baru = { nama, bukanBebas: bb.value === 'tidak', ikon: ik.value.trim() || '📁', ubah: Date.now() };
    if (g) {
      for (const a of data.akun) if (a.grup === g.nama) Object.assign(a, { grup: nama, ubah: Date.now() });
      Object.assign(g, baru);
    } else data.grup.push({ id: uid(), ...baru });
    simpan(); segarkan();
  }, g && (() => {
    if (akunAktif().some(a => a.grup === g.nama)) return alert('Pindahkan dulu akun di kelompok ini.');
    Object.assign(g, { hapus: true, ubah: Date.now() }); simpan(); segarkan();
  }));
}

function ubahKategori(jenis, k) {
  const [ln, n] = isian('Nama kategori', k?.nama);
  const [lk, kata] = isian('Kata kunci di chat (pisahkan koma)', k?.kata);
  const [ls, s] = isian('Tampilan', k?.sembunyi ? 'ya' : '', [['', 'Dipakai'], ['ya', 'Disembunyikan']]);
  const [li, ik] = isianIkon(k?.ikon || '🏷️', n);
  const terakhir = () => k && !k.sembunyi && katTampil(jenis).length === 1;
  judulDialog('Kategori');
  dialog([ln, lk, ls, li], () => {
    const nama = n.value.trim();
    if (!nama || kembar(katAktif(jenis), nama, k)) return alert('Nama wajib diisi dan tidak boleh sama'), false;
    if (s.value && terakhir()) return alert('Minimal satu kategori harus dipakai'), false;
    const baru = { nama, kata: kata.value.trim(), sembunyi: !!s.value, ikon: ik.value.trim() || '🏷️', ubah: Date.now() };
    if (!k) data.kategori.push({ id: uid(), jenis, ...baru });
    else {
      if (nama !== k.nama) {
        for (const t of data.trx) if (t.jenis === jenis && t.kategori === k.nama) Object.assign(t, { kategori: nama, ubah: Date.now() });
        if (jenis === 'keluar' && data.setelan.pos) data.setelan = { ...data.setelan, ubah: Date.now(),
          pos: data.setelan.pos.map(y => y.kategori === k.nama ? { ...y, kategori: nama } : y) };
        for (const x of data.sub) if (x.jenis === jenis && x.kategori === k.nama) Object.assign(x, { kategori: nama, ubah: Date.now() });
        for (const key in data.ingatan) if (key.startsWith(jenis + ':') && data.ingatan[key] === k.nama) data.ingatan[key] = nama;
      }
      Object.assign(k, baru);
    }
    simpan(); segarkan();
  }, k && (() => {
    if (data.trx.some(t => !t.hapus && t.jenis === jenis && t.kategori === k.nama))
      return alert('Kategori ini sudah dipakai transaksi. Sembunyikan saja.');
    if (terakhir()) return alert('Minimal satu kategori harus dipakai');
    Object.assign(k, { hapus: true, ubah: Date.now() }); simpan(); segarkan();
  }));
}

function ubahSub(x, jenisAwal = 'keluar', kategoriAwal) {
  const jenis = x?.jenis || jenisAwal;
  const kats = katAktif(jenis).map(k => [k.nama, `${k.ikon} ${k.nama}`]);
  const [ln, n] = isian('Nama subkategori', x?.nama);
  const [lk, kat] = isian('Di kategori', x?.kategori || kategoriAwal || kats[0][0], kats);
  const [ls, sem] = isian('Tampilan', x?.sembunyi ? 'ya' : '', [['', 'Dipakai'], ['ya', 'Disembunyikan']]);
  const [li, ik] = isianIkon(x?.ikon || ikonKat(jenis, kat.value), n);
  const dipakai = () => x && data.trx.some(t => !t.hapus && t.jenis === jenis && t.kategori === x.kategori && t.sub === x.nama);
  judulDialog('Subkategori');
  dialog([ln, lk, ls, li], () => {
    const nama = n.value.trim();
    if (!nama || subAktif().some(y => y !== x && y.jenis === jenis && y.kategori === kat.value && y.nama.toLowerCase() === nama.toLowerCase()))
      return alert('Nama wajib diisi dan tidak boleh sama di kategori ini'), false;
    const baru = { nama, kategori: kat.value, sembunyi: !!sem.value, ikon: ik.value.trim() || '🏷️', ubah: Date.now() };
    if (!x) data.sub.push({ id: uid(), jenis, ...baru });
    else {
      for (const t of data.trx) if (t.jenis === jenis && t.kategori === x.kategori && t.sub === x.nama) Object.assign(t, { kategori: baru.kategori, sub: nama, ubah: Date.now() });
      Object.assign(x, baru);
    }
    simpan(); segarkan();
  }, x && (() => {
    if (dipakai()) return alert('Sudah dipakai transaksi. Sembunyikan saja.');
    Object.assign(x, { hapus: true, ubah: Date.now() }); simpan(); segarkan();
  }));
}
function ubahPayee(p) {
  const [ln, n] = isian('Nama (toko, marketplace, atau orang)', p?.nama);
  const [li, ik] = isianIkon(p?.ikon || (p ? ikonPayee(p.nama) : ''), n);
  judulDialog('Payee');
  dialog([ln, li], () => {
    const nama = n.value.trim();
    if (!nama || payeeAktif().some(y => y !== p && y.nama.toLowerCase() === nama.toLowerCase())) return alert('Nama wajib diisi dan tidak boleh sama'), false;
    const ikon = ik.value.trim() || ikonBawaanPayee(nama);
    if (!p) data.payee.push({ id: uid(), nama, ikon, ubah: Date.now() });
    else {
      for (const t of data.trx) if (t.payee === p.nama) Object.assign(t, { payee: nama, ubah: Date.now() });
      Object.assign(p, { nama, ikon, ubah: Date.now() });
    }
    simpan(); segarkan();
  }, p && (() => {
    if (data.trx.some(t => !t.hapus && t.payee === p.nama)) return alert('Sudah dipakai transaksi, jadi tidak bisa dihapus.');
    Object.assign(p, { hapus: true, ubah: Date.now() }); simpan(); segarkan();
  }));
}

const angkaEl = n => el('span', { textContent: rp(n), className: n < 0 ? 'minus' : '' });
const baris = (ikon, nama, kanan, fn) => el('button', { type: 'button', className: 'baris', onclick: fn },
  el('span', { className: 'ikon', textContent: ikon }), el('span', { className: 'nama', textContent: nama }), kanan || '');

function gambarSaldo() {
  const total = akunAktif().reduce((s, a) => s + saldo(a), 0);
  const barisAkun = a => {
    const sub = subDari(a);
    if (!sub.length) return baris(ikonAkun(a), a.nama, angkaEl(saldo(a)), () => bukaRiwayat(a));
    return el('div', { className: 'induk' },
      baris(ikonAkun(a), a.nama, angkaEl(sub.reduce((s, x) => s + saldo(x), saldo(a))), () => bukaRiwayat(a, true)),
      el('div', { className: 'anak' },
        baris('', 'Bagian utama', angkaEl(saldo(a)), () => bukaRiwayat(a)),
        ...sub.map(x => baris('', x.nama, angkaEl(saldo(x)), () => bukaRiwayat(x)))));
  };
  const bagian = grupAktif().map(g => {
    const isi = akunAktif().filter(a => a.grup === g.nama && !induk(a));
    if (!isi.length) return null;
    const jumlah = isi.flatMap(a => [a, ...subDari(a)]).reduce((s, a) => s + saldo(a), 0);
    return el('details', { open: true },
      el('summary', {}, el('h2', {}, `${g.ikon} ${g.nama}`, angkaEl(jumlah))), ...isi.map(barisAkun));
  });
  const riwayat = data.trx.filter(t => !t.hapus).sort((a, b) => urutWaktu(b, a)).slice(0, 30);
  $('#saldo').replaceChildren(el('div', { className: 'total' }, el('div', { textContent: 'Total semua pos' }), el('b', { textContent: rp(total) })),
    ...bagian.filter(Boolean),
    riwayat.length ? el('h2', { textContent: '🕘 30 transaksi terakhir (ketuk untuk ubah)' }) : '',
    ...riwayat.map(t => el('button', { className: 'baris', onclick: () => ubahTrx(t, el('div')), textContent: ringkas(t), style: 'white-space:pre-wrap' })));
}

// ---------- Pengaturan ----------
function susun(daftar) {
  daftar.forEach((x, i) => Object.assign(x, { urut: i, ubah: Date.now() }));
  simpan(); segarkan();
}
// Baris yang bisa digeser (tahan pegangan ⠿ lalu seret), atau pakai panah atas/bawah di keyboard.
// 'anak' ikut berpindah bersama barisnya (mis. sub-akun).
function barisUrut(x, saudara, ubah, kelas = '', anak = []) {
  const unit = el('div', { className: 'unit' });
  unit._kel = saudara; unit._obj = x;
  const pegangan = el('button', { type: 'button', className: 'pegangan', textContent: '⠿', title: 'Tahan lalu geser' });
  pegangan.ariaLabel = `Geser ${x.nama}`;
  const urutan = () => [...unit.parentNode.children].filter(c => c._kel === saudara).map(c => c._obj);
  pegangan.onpointerdown = e => {
    e.preventDefault();
    unit.classList.add('seret');
    const gulir = $('main');
    const pindah = y => {
      const lain = [...unit.parentNode.children].filter(c => c._kel === saudara && c !== unit);
      const sasaran = lain.find(c => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
      if (sasaran) { if (sasaran !== unit.nextElementSibling) unit.parentNode.insertBefore(unit, sasaran); }
      else if (lain.length) { const akhir = lain[lain.length - 1]; if (akhir.nextElementSibling !== unit) akhir.after(unit); }
    };
    const gerak = ev => {
      pindah(ev.clientY);
      const r = gulir.getBoundingClientRect();
      if (ev.clientY < r.top + 70) gulir.scrollTop -= 14; else if (ev.clientY > r.bottom - 70) gulir.scrollTop += 14;
    };
    const selesai = () => {
      for (const [n, f] of [['pointermove', gerak], ['pointerup', selesai], ['pointercancel', selesai]]) document.removeEventListener(n, f);
      unit.classList.remove('seret');
      const baru = urutan();
      if (baru.some((o, i) => o !== saudara[i])) susun(baru);
    };
    for (const [n, f] of [['pointermove', gerak], ['pointerup', selesai], ['pointercancel', selesai]]) document.addEventListener(n, f);
  };
  pegangan.onkeydown = e => {
    const i = saudara.indexOf(x), arah = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!arah || !saudara[i + arah]) return;
    e.preventDefault();
    const d = [...saudara]; [d[i], d[i + arah]] = [d[i + arah], d[i]]; susun(d);
  };
  unit.append(el('div', { className: 'urut ' + kelas },
    baris(x.awal === undefined ? x.ikon : ikonAkun(x), x.nama, null, () => ubah(x)), pegangan), ...anak);
  return unit;
}
let halaman = '', jenisKat = 'keluar';
const buka = h => { halaman = h; gambarAtur(); $('main').scrollTop = 0; };
const HALAMAN = {
  akun: ['👛', 'Akun & pos', () => {
    const isi = [tombol('➕ Tambah akun', () => ubahAkun(), 'blok'), tombol('🔤 Urutkan semua A–Z', () => {
      if (!confirm('Urutan akun diganti jadi A–Z?')) return;
      susun([...akunAktif()].sort((a, b) => a.nama.localeCompare(b.nama, 'id')));
    }, 'blok'), el('p', {}, el('small', { textContent: 'Tahan ⠿ di kanan lalu geser untuk mengatur posisi. Sub-akun diatur di dalam induknya.' }))];
    for (const g of grupAktif()) {
      const utama = akunAktif().filter(a => a.grup === g.nama && !induk(a));
      if (!utama.length) continue;
      isi.push(el('h2', { textContent: `${g.ikon} ${g.nama}` }), el('div', { className: 'kartu daftar' }, ...utama.map(a =>
        barisUrut(a, utama, ubahAkun, '', subDari(a).map(x => barisUrut(x, subDari(a), ubahAkun, 'sub'))))));
    }
    return isi;
  }],
  grup: ['📁', 'Kelompok akun', () => [tombol('➕ Tambah kelompok', () => ubahGrup(), 'blok'),
    el('div', { className: 'kartu daftar' }, ...grupAktif().map(g => barisUrut(g, grupAktif(), ubahGrup)))]],
  kategori: ['🏷️', 'Kategori & kata kunci', () => [
    el('div', { className: 'aksi pilah' }, ...[['keluar', 'Keluar'], ['masuk', 'Masuk'], ['transfer', 'Transfer']]
      .map(([j, t]) => tombol(t, () => { jenisKat = j; gambarAtur(); }, j === jenisKat ? 'utama' : ''))),
    tombol('➕ Tambah kategori', () => ubahKategori(jenisKat), 'blok'),
    ...katAktif(jenisKat).map(k => baris(k.ikon, k.nama + (k.sembunyi ? ' (disembunyikan)' : ''), null, () => ubahKategori(jenisKat, k)))]],
  tampilan: ['🎨', 'Tampilan', () => {
    const [ln, n] = isian('Nama aplikasi (di bagian atas)', data.setelan.nama || 'Dompetku');
    const atur = isi => { data.setelan = { ...data.setelan, ...isi, ubah: Date.now() }; simpan(); segarkan(); };
    n.onchange = () => atur({ nama: n.value.trim() });
    return [ln, el('h2', { textContent: 'Tema warna' }), ...Object.entries(TEMA).map(([id, [nama, warna]]) =>
      baris('', nama + ((data.setelan.tema || 'hijau') === id ? ' ✓' : ''), el('span', { className: 'bulat', style: 'background:' + warna }), () => atur({ tema: id })))];
  }],
  sub: ['🧩', 'Subkategori', () => {
    const isi = [tombol('➕ Tambah subkategori', () => ubahSub(null, jenisKat), 'blok'),
      el('div', { className: 'aksi pilah' }, ...[['keluar', 'Keluar'], ['masuk', 'Masuk']].map(([j, t]) => tombol(t, () => { jenisKat = j; gambarAtur(); }, j === jenisKat ? 'utama' : '')))];
    for (const k of katAktif(jenisKat)) {
      const anak = subAktif().filter(x => x.jenis === jenisKat && x.kategori === k.nama);
      if (!anak.length) continue;
      isi.push(el('h2', { textContent: `${k.ikon} ${k.nama}` }), el('div', { className: 'kartu daftar' },
        ...anak.map(x => baris(x.ikon, x.nama + (x.sembunyi ? ' (disembunyikan)' : ''), null, () => ubahSub(x)))));
    }
    return isi;
  }],
  payee: ['🏪', 'Payee (toko & orang)', () => [tombol('➕ Tambah payee', () => ubahPayee(), 'blok'),
    el('p', {}, el('small', { textContent: 'Untuk toko/marketplace (Shopee, Tokopedia, …) dan orang: sumber dana masuk atau tujuan dana keluar. Muncul di form dan dikenali otomatis di chat.' })),
    ...(payeeAktif().length ? [el('div', { className: 'kartu daftar' }, ...[...payeeAktif()].sort((a, b) => a.nama.localeCompare(b.nama, 'id')).map(p => baris(ikonPayee(p.nama), p.nama, null, () => ubahPayee(p))))] : [])]],
  gajian: ['📅', 'Pendapatan & periode', () => {
    const utama = sumberUtama();
    return [tombol('➕ Tambah sumber pendapatan', () => ubahSumber(), 'blok'),
      ...sumber().map(x => baris('💰', x.nama, el('small', { textContent: `tgl ${x.tgl}${x === utama || x.id === utama?.id ? ' · acuan periode' : ''}` }), () => ubahSumber(x))),
      el('p', {}, el('small', { textContent: 'Tiap sumber punya pengingat sendiri. Periode di Beranda mengikuti sumber acuan, dari tanggal cairnya sampai cair berikutnya.' }))];
  }],
  data: ['💾', 'Data & backup', () => isiData]
};
function gambarAtur() {
  const h = HALAMAN[halaman];
  $('#atur').replaceChildren(...(h
    ? [tombol('‹ Pengaturan', () => buka('')), el('h2', { textContent: `${h[0]} ${h[1]}` }), ...h[2]()]
    : Object.entries(HALAMAN).map(([id, [ikon, nama]]) => baris(ikon, nama, el('span', { textContent: '›' }), () => buka(id)))));
}

// ---------- Sumber pendapatan ----------
const sumber = () => data.setelan.sumber || (data.setelan.gajian ? [{ id: 's0', nama: 'Gaji', tgl: data.setelan.gajian }] : []);
const sumberUtama = () => sumber().find(x => x.id === data.setelan.utama) || sumber()[0];
function ubahSumber(x) {
  const [ln, n] = isian('Nama (mis. Gaji, Honor)', x?.nama);
  const [lt, t] = isian('Cair tiap tanggal', x?.tgl || 1, Array.from({ length: 31 }, (_, i) => [i + 1, 'Tanggal ' + (i + 1)]));
  const [lu, u] = isian('Jadikan acuan periode di Beranda?', x && sumberUtama()?.id === x.id ? 'ya' : '', [['', 'Tidak'], ['ya', 'Ya']]);
  const [lj, j] = isian('THP / gaji kotor (acuan pos di Budget)', x?.jumlah ? teksUang(x.jumlah) : ''); j.inputMode = 'decimal'; uang(j);
  const [ld, dasar] = isian('Acuan persen & pembagian', x?.dasar || '', [['', 'THP bersih (setelah potongan)'], ['kotor', 'THP kotor (sebelum potongan)']]);
  const [la, ak] = isian('Masuk ke akun', x?.akun || '', [['', 'Belum dipilih'], ...akunAktif().map(a => [a.id, `${ikonAkun(a)} ${a.nama}`])]);
  const atur = (daftar, utama) => { data.setelan = { ...data.setelan, sumber: daftar, utama, gajian: 0, ubah: Date.now() }; simpan(); segarkan(); };
  judulDialog('Sumber pendapatan');
  dialog([ln, lt, lj, ld, la, lu], () => {
    const nama = n.value.trim();
    if (!nama) return alert('Nama wajib diisi'), false;
    const isi = { ...x, id: x?.id || uid(), nama, tgl: Number(t.value), jumlah: Math.abs(keAngka(j.value)), akun: ak.value, dasar: dasar.value };
    const daftar = x ? sumber().map(y => y.id === x.id ? isi : y) : [...sumber(), isi];
    atur(daftar, u.value ? isi.id : sumberUtama()?.id);
  }, x && (() => atur(sumber().filter(y => y.id !== x.id), data.setelan.utama)));
}

// ---------- Beranda ----------
const bebasGrup = g => !(g.bukanBebas ?? ['g3', 'g4'].includes(g.id));
const akunBebas = () => akunAktif().filter(a => { const g = grupAktif().find(x => x.nama === a.grup); return !g || bebasGrup(g); });
// Tanggal gajian pada bulan tertentu (31 di bulan pendek = hari terakhir)
const tglGajian = (y, b, h) => new Date(y, b, Math.min(h, new Date(y, b + 1, 0).getDate()));
function periode(sekarang, gajian, off = 0) {
  const y = sekarang.getFullYear(), b = sekarang.getMonth(), h = gajian || 1;
  const geser = sekarang < tglGajian(y, b, h) ? -1 : 0;
  const mulai = n => tglGajian(y, b + geser + n + off, h);
  return { lalu: mulai(-1), awal: mulai(0), berikut: mulai(1) };
}
const hariAntara = (a, b) => Math.round((b - a) / 864e5);
const pendek = d => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

function ringkasan(sekarang) {
  const p = periode(sekarang, sumberUtama()?.tgl);
  const bebas = new Set(akunBebas().map(a => a.id));
  const antara = (dari, sampai) => data.trx.filter(t => !t.hapus && t.jenis !== 'transfer'
    && bebas.has(t.dari || t.ke) && t.tgl >= iso(dari) && t.tgl <= iso(sampai));
  const jumlah = (daftar, jenis) => daftar.filter(t => t.jenis === jenis).reduce((s, t) => s + t.nominal, 0);
  const ini = antara(p.awal, sekarang);
  // Dibandingkan dengan periode lalu sampai hari ke sekian yang sama
  const sama = new Date(p.lalu); sama.setDate(sama.getDate() + hariAntara(p.awal, sekarang));
  const akhirLalu = new Date(p.awal); akhirLalu.setDate(akhirLalu.getDate() - 1);
  const lalu = antara(p.lalu, sama < akhirLalu ? sama : akhirLalu);
  const perKat = {};
  for (const t of ini) if (t.jenis === 'keluar') perKat[t.kategori] = (perKat[t.kategori] || 0) + t.nominal;
  return { p, bebas: akunBebas().reduce((s, a) => s + saldo(a), 0), masuk: jumlah(ini, 'masuk'), keluar: jumlah(ini, 'keluar'),
    keluarLalu: jumlah(lalu, 'keluar'), boros: Object.entries(perKat).sort((a, b) => b[1] - a[1]).slice(0, 3) };
}

function pengingat(sekarang, p) {
  const daftar = [];
  const terakhir = data.trx.filter(t => !t.hapus && t.tgl <= iso(sekarang)).reduce((m, t) => t.tgl > m ? t.tgl : m, '');
  const jeda = terakhir && hariAntara(new Date(terakhir + 'T00:00'), sekarang);
  if (jeda > 2) daftar.push(['✍️', `Terakhir nyatat ${pendek(new Date(terakhir + 'T00:00'))} (${jeda} hari lalu). Yuk lanjutin.`, () => pindah('chat')]);
  if (!sumber().length) daftar.push(['📅', 'Atur tanggal pendapatanmu dulu yuk.', () => { pindah('atur'); buka('gajian'); }]);
  for (const x of sumber()) {
    const sisa = hariAntara(sekarang, periode(new Date(sekarang.getTime() - 864e5), x.tgl).berikut);
    // Di hari cair hitung yang belum dipindahkan; sebelumnya hitung semua pos transfer
    const pos = sisa === 0 ? hitungBudget(x, sekarang).pos.filter(r => !r.selesai).map(r => r.x) : semuaPos().filter(y => y.sumber === x.id);
    const n = pos.filter(y => y.tipe === 'transfer').length;
    const siap = n ? ` Ada ${n} pos yang perlu dipindahkan.` : '';
    if (sisa === 0) daftar.push(['🎉', `Hari ini ${x.nama} cair!${siap}`, () => bukaBudget(x.id)]);
    else if (sisa <= 7) daftar.push(['💸', `${x.nama} cair ${sisa} hari lagi.${siap}`, () => bukaBudget(x.id)]);
  }
  let backup = '';
  try { backup = localStorage.getItem(KUNCI + '-backup') || ''; } catch {}
  if (data.trx.length && (!backup || hariAntara(new Date(backup + 'T00:00'), sekarang) > 30))
    daftar.push(['💾', backup ? 'Sudah lebih dari sebulan belum backup.' : 'Datamu belum pernah di-backup.', () => { pindah('atur'); buka('data'); }]);
  return daftar;
}

function gambarBeranda() {
  const wadah = $('#beranda');
  if (!akunAktif().length) return wadah.replaceChildren(el('h2', { textContent: 'Selamat datang 👋' }),
    baris('💾', 'Muat file akun atau backup', '', () => { pindah('atur'); buka('data'); }),
    baris('👛', 'Tambah akun sendiri', '', () => { pindah('atur'); buka('akun'); }));
  const sekarang = new Date(); sekarang.setHours(0, 0, 0, 0);
  const r = ringkasan(sekarang), akhir = new Date(r.p.berikut); akhir.setDate(akhir.getDate() - 1);
  const angka = (judul, n, kelas = '') => el('div', {}, el('small', { textContent: judul }), el('b', { textContent: rp(n), className: kelas }));
  const selisih = r.keluar - r.keluarLalu;
  const ingat = pengingat(sekarang, r.p);
  wadah.replaceChildren(
    el('div', { className: 'total' }, el('div', { textContent: 'Uang bebas kamu' }), el('b', { textContent: rp(r.bebas) }),
      ''),
    el('div', { className: 'aksi cepat' }, tombol('✍️ Catat', () => pindah('chat'), 'utama'), tombol('🎯 Budget', () => bukaBudget(), 'utama')),
    ...posDiBeranda(sekarang),
    ingat.length ? el('h2', { textContent: '🔔 Pengingat' }) : '',
    ...ingat.map(([ikon, teks, fn]) => baris(ikon, teks, '', fn || (() => {}))),
    el('h2', { textContent: `📊 Periode ${pendek(r.p.awal)} – ${pendek(akhir)}` }),
    el('div', { className: 'kartu angka3' }, angka('Masuk', r.masuk), angka('Keluar', r.keluar), angka('Sisa', r.masuk - r.keluar, r.masuk < r.keluar ? 'minus' : '')),
    el('p', {}, el('small', { textContent: !r.keluarLalu ? 'Belum ada pembanding dari periode lalu.'
      : `Pengeluaran ${selisih > 0 ? 'naik' : 'turun'} ${rp(Math.abs(selisih))} dibanding periode lalu di hari yang sama.` })),
    el('h2', { textContent: '🔥 Paling boros' }),
    ...(r.boros.length ? r.boros.map(([nama, n]) => el('div', { className: 'kartu boros' },
      el('div', {}, el('span', { textContent: `${ikonKat('keluar', nama)} ${nama}` }), el('b', { textContent: rp(n) })),
      el('div', { className: 'batang', style: `width:${Math.round(n / r.boros[0][1] * 100)}%` })))
      : [el('p', {}, el('small', { textContent: 'Belum ada pengeluaran di periode ini.' }))]));
}

// ---------- Budget: pos-pos dari tiap pendapatan ----------
// Daftar "Rutin Gajian" versi sebelumnya otomatis jadi pos
const semuaPos = () => data.setelan.pos || (data.setelan.rutin || []).map((x, i) => ({ id: 'r' + i, nama: 'Ke ' + namaAkun(x.ke), ikon: '🔁',
  sumber: sumberUtama()?.id || '', tipe: 'transfer', dari: x.dari, ke: x.ke, cara: 'nominal', nilai: x.nominal }));
const simpanPos = daftar => { data.setelan = { ...data.setelan, pos: daftar, rutin: [], ubah: Date.now() }; simpan(); segarkan(); };
const nilaiPos = (x, s, sekarang, off = 0) => x.tipe === 'potongan' ? potonganPos(x, s, sekarang, off).nilai : x.cara === 'persen' ? duaDesimal(dasarPos(s, sekarang, off) * x.nilai / 100) : x.nilai;

// Hitung nilai dan realisasi tiap pos pada periode berjalan sumbernya
function hitungBudget(s, sekarang, off = 0) {
  const { p, dari, sampai } = rentang(s, sekarang, off);
  // Transfer jatah hanya dihitung sejak pendapatan periode itu tercatat masuk
  const masukAwal = s ? awalMasuk(s, sekarang, off) : '';
  const trx = data.trx.filter(t => !t.hapus && t.tgl >= dari && t.tgl <= sampai
    && !(t.jenis === 'transfer' && s && (masukAwal ? t.tgl < masukAwal : off === 0)));
  const bebas = new Set(akunBebas().map(a => a.id));
  const dana = {}; // transfer dari->ke dibagi berurutan ke pos yang pasangannya sama
  for (const t of trx) if (t.jenis === 'transfer') dana[t.dari + '>' + t.ke] = (dana[t.dari + '>' + t.ke] || 0) + t.nominal;
  const daftar = semuaPos().filter(x => (s ? x.sumber === s.id : !sumber().some(y => y.id === x.sumber)));
  const pasangan = x => [...new Set([x.lewat || x.dari, x.dari])].map(d => d + '>' + x.ke);
  return { p, pos: daftar.map((x, i) => {
    const target = nilaiPos(x, s, sekarang, off);
    let jadi = 0;
    if (x.tipe === 'potongan') jadi = potonganPos(x, s, sekarang, off).tercatat ? target : 0;
    else if (x.tipe === 'belanja') jadi = trx.filter(t => t.jenis === 'keluar' && t.kategori === x.kategori && bebas.has(t.dari)).reduce((n, t) => n + t.nominal, 0);
    else for (const k of pasangan(x)) {
      // Pos terakhir dengan pasangan akun yang sama menampung sisanya
      const terakhir = !daftar.slice(i + 1).some(y => y.tipe === 'transfer' && pasangan(y).includes(k));
      const ambil = terakhir ? dana[k] || 0 : Math.min(dana[k] || 0, Math.max(0, target - jadi));
      dana[k] = (dana[k] || 0) - ambil;
      jadi += ambil;
    }
    jadi = duaDesimal(jadi);
    return { x, target, jadi, sisa: Math.max(0, duaDesimal(target - jadi)), selesai: (x.tipe === 'transfer' || x.tipe === 'potongan') && target > 0 && jadi >= target };
  }) };
}

function ubahPos(x, idSumber) {
  if (!akunAktif().length) return alert('Tambahkan akun dulu.');
  const s0 = sumber().find(s => s.id === (x?.sumber || idSumber));
  const akun = akunAktif().map(a => [a.id, `${ikonAkun(a)} ${a.nama}`]);
  const [ln, nama] = isian('Nama pos (mis. Tabungan, Jatah makan)', x?.nama);
  const [ls, sb] = isian('Dari pendapatan', s0?.id || sumber()[0].id, sumber().map(s => [s.id, '💰 ' + s.nama]));
  const [lt, tipe] = isian('Jenis pos', x?.tipe || 'transfer', [['transfer', 'Pindahkan ke akun'], ['belanja', 'Jatah belanja kategori'], ['potongan', 'Potongan gaji (otomatis dari gaji masuk)']]);
  const [ld, dari] = isian('Dari akun', x?.dari || s0?.akun || akun[0][0], akun);
  const [lk, ke] = isian('Tujuan akun', x?.ke || akun[0][0], akun);
  const [lw, lewat] = isian('Via (hanya keterangan, tidak dicatat di akun itu)', x?.lewat || '', [['', 'Langsung, tanpa via'], ...akun]);
  const [lb, biaya] = isian('Biaya admin biasanya (boleh kosong)', x?.biaya ? teksUang(x.biaya) : ''); biaya.inputMode = 'decimal'; uang(biaya);
  const [lg, kat] = isian('Kategori', x?.kategori || katTampil('keluar')[0].nama,
    [...new Set([...katTampil('keluar').map(k => k.nama), ...(x?.kategori ? [x.kategori] : [])])].map(n => [n, `${ikonKat('keluar', n)} ${n}`]));
  const [lc, cara] = isian('Hitung pakai', x?.cara || 'nominal', [['nominal', 'Nominal tetap (Rp)'], ['persen', 'Persentase pendapatan (%)']]);
  const [lv, nilai] = isian('Nilai', x?.nilai ? teksUang(x.nilai) : ''); nilai.inputMode = 'decimal'; uang(nilai);
  const [lp, potong] = isian('Nama potongan di gaji (mis. BPJS)', x?.potong || '');
  const [li, ik] = isianIkon(x?.ikon || '🎯');
  const hasil = el('small', { className: 'info' });
  const sesuaikan = () => {
    ld.hidden = lk.hidden = lw.hidden = lb.hidden = tipe.value !== 'transfer'; lg.hidden = tipe.value !== 'belanja';
    lp.hidden = tipe.value !== 'potongan'; lc.hidden = lv.hidden = tipe.value === 'potongan';
    const s = sumber().find(y => y.id === sb.value), n = Math.abs(keAngka(nilai.value));
    const sekarang = new Date(); sekarang.setHours(0, 0, 0, 0);
    const dasar = dasarPos(s, sekarang);
    hasil.textContent = cara.value !== 'persen' || !n ? '' : dasar ? `= ${rp(duaDesimal(dasar * n / 100))} dari ${rp(dasar)}`
      : 'Isi THP pendapatan dulu supaya persentasenya bisa dihitung.';
  };
  for (const i of [tipe, cara, sb, nilai]) i.oninput = sesuaikan;
  sesuaikan();
  judulDialog('Pos budget');
  dialog([ln, ls, lt, ld, lw, lk, lb, lg, lp, lc, lv, hasil, li], () => {
    const n = Math.abs(keAngka(nilai.value));
    if (tipe.value === 'potongan' && sumber().find(y => y.id === sb.value)?.dasar !== 'kotor')
      return alert('Pos potongan dipakai di pendapatan dengan acuan "THP kotor". Ubah dulu acuannya di pengaturan pendapatan itu.'), false;
    if (!nama.value.trim() || (!n && tipe.value !== 'potongan')) return alert('Nama dan nilai wajib diisi'), false;
    if (tipe.value === 'transfer' && dari.value === ke.value)
      return alert('Akun asal, perantara, dan tujuan harus beda'), false;
    const isi = { id: x?.id || uid(), nama: nama.value.trim(), ikon: ik.value.trim() || '🎯', sumber: sb.value, tipe: tipe.value,
      dari: dari.value, ke: ke.value, lewat: lewat.value, biaya: Math.abs(keAngka(biaya.value)), kategori: kat.value, cara: cara.value, nilai: n, potong: potong.value.trim() };
    simpanPos(x ? semuaPos().map(y => y.id === x.id ? isi : y) : [...semuaPos(), isi]);
  }, x && (() => simpanPos(semuaPos().filter(y => y.id !== x.id))));
}

// Satu pemindahan = satu transfer (perantara/via hanya keterangan) + biaya admin terpisah dari akun asal
function susunPindah({ nominal, dari, via, ke, biaya, tgl, catatan }) {
  const kunci = uid(), hasil = [];
  const tambah = isi => hasil.push({ id: `${kunci}-${hasil.length + 1}`, ubah: Date.now(), jam: jamIni(), tgl, sub: '', catatan, ...isi });
  tambah({ jenis: 'transfer', dari, ke, nominal, kategori: 'General Transfer', ...(via ? { via } : {}) });
  if (biaya) tambah({ jenis: 'keluar', dari, ke: null, nominal: biaya, kategori: 'Fee', sub: 'Transfer Fee' });
  return hasil;
}
const tujuanTeks = t => `${namaAkun(t.dari)} → ${namaAkun(t.ke)}${t.via ? ` (via ${t.via})` : ''}`;

function dialogPindah(r) {
  const akun = akunAktif().map(a => [a.id, `${ikonAkun(a)} ${a.nama}`]);
  const [ln, n] = isian('Nominal', teksUang(r.sisa)); n.inputMode = 'decimal'; uang(n);
  const [ld, dari] = isian('Dari', r.x.dari, akun);
  const [lw, lewat] = isian('Via (hanya keterangan, tidak dicatat di akun itu)', r.x.lewat || '', [['', 'Langsung, tanpa via'], ...akun]);
  const [lk, ke] = isian('Ke', r.x.ke, akun);
  const [lb, biaya] = isian('Biaya admin', r.x.biaya ? teksUang(r.x.biaya) : ''); biaya.inputMode = 'decimal'; biaya.placeholder = '0'; uang(biaya);
  const [lt, tgl] = isian('Tanggal'); tgl.type = 'date'; tgl.value = hariIni();
  const cek = el('div', { className: 'kartu cek' });
  const isi = () => ({ nominal: Math.abs(keAngka(n.value)), dari: dari.value, via: lewat.value ? namaAkun(lewat.value) : '', ke: ke.value,
    biaya: Math.abs(keAngka(biaya.value)), tgl: tgl.value, catatan: r.x.nama });
  const tampil = () => {
    const v = isi();
    cek.replaceChildren(el('small', { textContent: 'Yang akan dicatat:' }), ...susunPindah(v).map(t => el('div', {},
      el('span', { textContent: t.jenis === 'transfer' ? tujuanTeks(t) : `Biaya admin (${namaAkun(t.dari)})` }),
      el('b', { textContent: rp(t.nominal) }))));
  };
  for (const i of [n, dari, lewat, ke, biaya]) i.oninput = tampil;
  tampil();
  dialog([el('h2', { textContent: `${r.x.ikon} ${r.x.nama}` }), ln, ld, lw, lk, lb, lt, cek], () => {
    const v = isi();
    if (!v.nominal || !v.tgl) return alert('Nominal dan tanggal wajib diisi'), false;
    if (v.dari === v.ke) return alert('Akun asal dan tujuan harus beda'), false;
    data.trx.push(...susunPindah(v)); simpan(); segarkan();
  });
}

// Pendapatan yang sudah tercatat masuk di periode ini
function rentang(s, sekarang, off = 0) {
  const p = periode(sekarang, s?.tgl, off), akhir = new Date(p.berikut); akhir.setDate(akhir.getDate() - 1);
  return { p, akhir, dari: iso(p.awal), sampai: off < 0 ? iso(akhir) : iso(sekarang) };
}
function masukPeriode(s, sekarang, off = 0) {
  const { dari, sampai } = rentang(s, sekarang, off), nama = s.nama.toLowerCase();
  return data.trx.filter(t => !t.hapus && t.jenis === 'masuk' && t.tgl >= dari && t.tgl <= sampai
    && (t.sumber === s.id || (t.ke === s.akun && (t.catatan || '').toLowerCase().includes(nama))));
}
const sudahMasuk = (s, sekarang, off = 0) => masukPeriode(s, sekarang, off).reduce((n, t) => n + t.nominal, 0);
const awalMasuk = (s, sekarang, off = 0) => masukPeriode(s, sekarang, off).map(t => t.tgl).sort()[0] || '';
function dialogMasuk(s) {
  const [ln, n] = isian('THP', s.jumlah ? teksUang(s.jumlah) : ''); n.inputMode = 'decimal'; uang(n);
  const [lk, ke] = isian('Masuk ke akun', s.akun || akunAktif()[0].id, akunAktif().map(a => [a.id, `${ikonAkun(a)} ${a.nama}`]));
  const [lt, tgl] = isian('Tanggal'); tgl.type = 'date'; tgl.value = hariIni();
  const [li, ingat] = isian('Pakai potongan ini lagi bulan depan?', 'ya', [['ya', 'Ya'], ['', 'Tidak, kali ini saja']]);
  const hasil = el('small', { className: 'bersih' });
  const hitung = () => { hasil.textContent = teksPotongan(Math.abs(keAngka(n.value)), potongan.ambil()); };
  const potongan = isianPotongan(s.potongan, () => hitung());
  n.oninput = hitung; hitung();
  dialog([el('h2', { textContent: `💰 ${s.nama} cair` }), ln, potongan.kotak, hasil, li, lk, lt], () => {
    const kotor = Math.abs(keAngka(n.value)), daftar = potongan.ambil(), nominal = duaDesimal(kotor - totalPotongan(daftar));
    if (!kotor || !tgl.value) return alert('Jumlah dan tanggal wajib diisi'), false;
    if (nominal <= 0) return alert('Potongan tidak boleh sebesar atau melebihi THP'), false;
    if (ingat.value) data.setelan = { ...data.setelan, sumber: sumber().map(x => x.id === s.id ? { ...x, potongan: daftar.filter(p => !/telat|lambat/i.test(p.nama)) } : x), ubah: Date.now() };
    data.trx.push({ id: uid(), ubah: Date.now(), jam: jamIni(), tgl: tgl.value, jenis: 'masuk', nominal, dari: null, ke: ke.value,
      kategori: 'Income', sub: '', catatan: s.nama, sumber: s.id, kotor: daftar.length ? kotor : 0, potongan: daftar });
    simpan(); segarkan();
  });
}

// Uang yang benar-benar dibagi: yang sudah tercatat masuk, atau perkiraan THP dikurangi potongan
const kotorMasuk = (s, sekarang, off = 0) => duaDesimal(masukPeriode(s, sekarang, off).reduce((n, t) => n + (t.kotor || t.nominal), 0));
// Potongan gaji yang namanya cocok (mis. BPJS): dari gaji yang sudah dicatat, atau perkiraan bila belum
function potonganPos(x, s, sekarang, off = 0) {
  if (!s) return { nilai: 0, tercatat: false };
  const kata = (x.potong || x.nama).trim().toLowerCase(), masuk = masukPeriode(s, sekarang, off);
  const cocok = l => (l || []).filter(p => p.nama.toLowerCase().includes(kata)).reduce((n, p) => n + p.nilai, 0);
  return masuk.length ? { nilai: duaDesimal(masuk.reduce((n, t) => n + cocok(t.potongan), 0)), tercatat: true } : { nilai: duaDesimal(cocok(s.potongan)), tercatat: false };
}
const dasarPos = (s, sekarang, off = 0) => s?.dasar === 'kotor' ? kotorMasuk(s, sekarang, off) || s.jumlah || 0 : s ? sudahMasuk(s, sekarang, off) || Math.max(0, duaDesimal((s.jumlah || 0) - totalPotongan(s.potongan))) : 0;

function kartuPos(r, lalu = false) {
  const belanja = r.x.tipe === 'belanja', lebih = belanja && r.jadi > r.target;
  const persen = r.target ? Math.min(100, Math.round(r.jadi / r.target * 100)) : 0;
  const status = belanja ? (lebih ? `Lewat ${rp(duaDesimal(r.jadi - r.target))}` : `Sisa ${rp(r.sisa)} · terpakai ${rp(r.jadi)}`)
    : r.x.tipe === 'potongan' ? (r.selesai ? '✅ Sudah dipotong dari gaji' : r.target ? 'Menunggu gaji masuk (perkiraan)' : 'Belum ada potongan tercatat')
    : r.selesai ? '✅ Sudah dipindahkan' : r.jadi ? `Kurang ${rp(r.sisa)}` : 'Belum dipindahkan';
  return el('div', { className: 'kartu pos' },
    el('button', { type: 'button', className: 'judul', onclick: () => ubahPos(r.x) },
      el('span', { className: 'ikon', textContent: r.x.ikon }),
      el('span', { className: 'nama' }, el('div', { textContent: r.x.nama }), el('small', { textContent: belanja
        ? `Jatah ${r.x.kategori}` : r.x.tipe === 'potongan' ? `Potongan "${r.x.potong || r.x.nama}" dari gaji` : namaAkun(r.x.dari) + ' → ' + namaAkun(r.x.ke) + (r.x.lewat ? ` (via ${namaAkun(r.x.lewat)})` : '') })),
      el('span', { className: 'kanan' }, el('b', { textContent: rp(r.target) }), el('small', { textContent: r.x.cara === 'persen' ? teksAngka(r.x.nilai) + '%' : '' }))),
    el('div', { className: 'rel' }, el('div', { className: 'batang' + (lebih ? ' lebih' : ''), style: `width:${persen}%` })),
    el('div', { className: 'status' }, el('small', { textContent: status, className: lebih ? 'minus' : '' }),
      r.x.tipe === 'transfer' && !lalu && !r.selesai && r.sisa ? tombol('Pindahkan', () => dialogPindah(r), 'utama') : ''));
}

let sumberDilihat = '', budgetOff = 0;
// Navigasi periode: ‹ periode lalu · periode berikut ›
function navPeriode(ket) {
  return el('div', { className: 'navper' }, tombol('‹', () => { budgetOff--; gambarBudget(); }, 'bulatan'),
    el('button', { type: 'button', className: 'ketper', disabled: !budgetOff, onclick: () => { budgetOff = 0; gambarBudget(); } },
      el('b', { textContent: budgetOff ? (budgetOff === -1 ? 'Periode lalu' : `${-budgetOff} periode lalu`) : 'Periode berjalan' }), el('small', { textContent: ket + (budgetOff ? ' · tap untuk kembali' : '') })),
    tombol('›', () => { budgetOff++; gambarBudget(); }, 'bulatan' + (budgetOff ? '' : ' mati')));
}
const persenTeks = n => n.toFixed(2).replace('.', ',') + '%';

// Rekap gabungan semua sumber pendapatan: pos bernama sama dijumlahkan, persen dari total pendapatan gabungan
function gambarRekap(wadah, tabs, sekarang) {
  const off = budgetOff, dasar = sumber().map(s => [s, dasarPos(s, sekarang, off)]);
  const totalMasuk = duaDesimal(dasar.reduce((n, [, d]) => n + d, 0));
  const baris = new Map();
  for (const [s] of dasar) for (const r of hitungBudget(s, sekarang, off).pos) {
    const kunci = r.x.nama.trim().toLowerCase();
    const b = baris.get(kunci) || { nama: r.x.nama.trim(), ikon: r.x.ikon, n: 0, dari: [] };
    b.n = duaDesimal(b.n + r.target); b.dari.push([s.nama, r.target]); baris.set(kunci, b);
  }
  const daftar = [...baris.values()].filter(b => b.n);
  const dibagi = duaDesimal(daftar.reduce((n, b) => n + b.n, 0)), sisa = duaDesimal(totalMasuk - dibagi);
  const pct = n => totalMasuk ? n / totalMasuk * 100 : 0;
  const kartuBaris = (ikon, nama, n, ket, kelas = '') => el('div', { className: 'rekap-baris ' + kelas },
    el('span', { className: 'ikon', textContent: ikon }),
    el('span', { className: 'nama' }, el('div', { textContent: nama }), ket ? el('small', { textContent: ket }) : ''),
    el('span', { className: 'kanan' }, el('b', { textContent: persenTeks(pct(n)) }), el('small', { textContent: rp(n) })),
    el('div', { className: 'rel' }, el('div', { className: 'batang', style: `width:${Math.min(100, Math.max(0, pct(n)))}%` })));
  const ketRekap = sumber().map(s => { const q = rentang(s, sekarang, off); return `${s.nama} ${pendek(q.p.awal)}–${pendek(q.akhir)}`; }).join(' · ');
  wadah.replaceChildren(tabs, navPeriode(ketRekap),
    el('div', { className: 'total' }, el('div', { textContent: 'Total pendapatan gabungan' }), el('b', { textContent: rp(totalMasuk) }),
      el('div', { className: 'kecil', textContent: dasar.map(([s, d]) => `${s.nama} ${rp(d)}`).join(' + ') })),
    el('div', { className: 'kartu rekap' },
      ...daftar.map(b => kartuBaris(b.ikon || '🔹', b.nama, b.n, b.dari.length > 1 ? b.dari.map(([sn, v]) => `${sn} ${rp(v)}`).join(' · ') : b.dari[0][0])),
      sisa ? kartuBaris(sisa < 0 ? '⚠️' : '🕊️', sisa < 0 ? 'Kelebihan dibagi' : 'Belum dibagi', Math.abs(sisa), '', sisa < 0 ? 'minus' : '') : '',
      el('div', { className: 'rekap-baris jumlah' }, el('span', { className: 'nama' }, el('b', { textContent: 'Total' })),
        el('span', { className: 'kanan' }, el('b', { textContent: persenTeks(totalMasuk ? 100 + (sisa < 0 ? -pct(sisa) : 0) : 0) }), el('small', { textContent: rp(sisa < 0 ? dibagi : totalMasuk) })))),
    el('p', {}, el('small', { textContent: 'Pos dengan nama yang sama di beberapa pendapatan digabung jadi satu baris. Persen dihitung dari total pendapatan gabungan.' })));
}

function gambarBudget() {
  const wadah = $('#budget');
  if (!sumber().length) return wadah.replaceChildren(el('h2', { textContent: '🎯 Budget' }),
    el('p', {}, el('small', { textContent: 'Mulai dengan menambah sumber pendapatan (gaji, honor, dll.).' })),
    tombol('➕ Tambah sumber pendapatan', () => ubahSumber(), 'blok utama'));
  const sekarang = new Date(); sekarang.setHours(0, 0, 0, 0);
  const rekap = sumber().length > 1 && sumberDilihat === 'rekap';
  const s = sumber().find(x => x.id === sumberDilihat) || sumberUtama();
  const tabs = el('div', { className: 'segmen gulir' }, ...sumber().map(x => tombol(x.nama, () => { sumberDilihat = x.id; gambarBudget(); }, !rekap && x.id === s.id ? 'pilih' : '')),
    ...(sumber().length > 1 ? [tombol('📊 Rekap', () => { sumberDilihat = 'rekap'; gambarBudget(); }, rekap ? 'pilih' : '')] : []));
  if (rekap) return gambarRekap(wadah, tabs, sekarang);
  const off = budgetOff, lalu = off < 0;
  const { p, pos } = hitungBudget(s, sekarang, off);
  const { akhir } = rentang(s, sekarang, off);
  const total = duaDesimal(pos.reduce((n, r) => n + r.target, 0)), sisa = duaDesimal(dasarPos(s, sekarang, off) - total);
  const lepas = hitungBudget(null, sekarang, off).pos;
  wadah.replaceChildren(
    tabs, navPeriode(`${pendek(p.awal)} – ${pendek(akhir)}`),
    el('button', { type: 'button', className: 'total tekan', onclick: () => ubahSumber(s) },
      el('div', { textContent: `${s.nama} · tgl ${s.tgl} ✏️` }), el('b', { textContent: s.jumlah || sudahMasuk(s, sekarang, off) ? rp(dasarPos(s, sekarang, off)) : 'Isi THP' }),
      s.jumlah && dasarPos(s, sekarang, off) !== s.jumlah ? el('div', { className: 'kecil', textContent: `THP ${rp(s.jumlah)}` }) : '',
      el('div', { className: 'kecil', textContent: `Periode ${pendek(p.awal)} – ${pendek(akhir)}` })),
    sudahMasuk(s, sekarang, off) ? el('p', {}, el('small', { textContent: `✅ Sudah tercatat masuk ${rp(sudahMasuk(s, sekarang, off))} di periode ini.` }))
      : lalu ? el('p', {}, el('small', { textContent: 'Belum ada pendapatan tercatat di periode ini (angka memakai perkiraan THP).' }))
      : tombol(`💰 Catat ${s.nama} masuk`, () => dialogMasuk(s), 'blok'),
    el('div', { className: 'kartu angka3' }, ...[['Dibagi ke pos', total, ''], [sisa < 0 ? 'Kelebihan' : 'Belum dibagi', Math.abs(sisa), sisa < 0 ? 'minus' : 'plus']]
      .map(([j, n, k]) => el('div', {}, el('small', { textContent: j }), el('b', { textContent: rp(n), className: k })))),
    ...pos.map(r => kartuPos(r, lalu)),
    tombol('➕ Tambah pos', () => ubahPos(null, s.id), 'blok utama'),
    ...(lepas.length ? [el('h2', { textContent: 'Pos tanpa sumber' }), ...lepas.map(r => kartuPos(r, lalu))] : []));
}

// Beranda: pos yang perlu diatur di 7 hari pertama sejak gajian
function posDiBeranda(sekarang) {
  return sumber().flatMap(s => {
    const { p, pos } = hitungBudget(s, sekarang);
    const belum = pos.filter(r => r.x.tipe === 'transfer' && !r.selesai && r.target);
    const masuk = !sudahMasuk(s, sekarang);
    if (hariAntara(p.awal, sekarang) > 7 || !pos.length || (!belum.length && !masuk)) return [];
    return [el('h2', { textContent: `🎯 Atur pos ${s.nama} (cair ${pendek(p.awal)})` }), el('div', { className: 'kartu daftar' },
      masuk ? baris('💰', `Catat ${s.nama} masuk`, el('b', { textContent: s.jumlah ? rp(dasarPos(s, sekarang)) : '' }), () => dialogMasuk(s)) : '',
      ...belum.map(r => baris(r.x.ikon, `${r.x.nama} · ${namaAkun(r.x.ke)}`, el('b', { textContent: rp(r.sisa) }), () => dialogPindah(r))))];
  });
}
const bukaBudget = id => { sumberDilihat = id || ''; budgetOff = 0; pindah('budget'); };

// ---------- Laporan ----------
const saring = { utang: '', periode: 'ini', dari: '', sampai: '', jenis: '', akun: 'bebas', kategori: '', cari: '', per: 'kategori', tampil: 50 };

function rentangLaporan() {
  const n = new Date(); n.setHours(0, 0, 0, 0);
  const y = n.getFullYear(), m = n.getMonth(), tgl = (a, b, c) => iso(new Date(a, b, c));
  const p = periode(n, sumberUtama()?.tgl), sehari = d => { const x = new Date(d); x.setDate(x.getDate() - 1); return iso(x); };
  return { ini: [iso(p.awal), sehari(p.berikut)], lalu: [iso(p.lalu), sehari(p.awal)], bulan: [tgl(y, m, 1), tgl(y, m + 1, 0)],
    bulanLalu: [tgl(y, m - 1, 1), tgl(y, m, 0)], tahun: [tgl(y, 0, 1), tgl(y, 11, 31)], tahunLalu: [tgl(y - 1, 0, 1), tgl(y - 1, 11, 31)],
    semua: ['', ''], pilih: [saring.dari, saring.sampai] }[saring.periode];
}
function akunTersaring() {
  if (!saring.akun) return null;
  if (saring.akun === 'bebas') return new Set(akunBebas().map(a => a.id));
  if (saring.akun.startsWith('g:')) return new Set(akunAktif().filter(a => a.grup === saring.akun.slice(2)).map(a => a.id));
  const a = akunAktif().find(x => x.id === saring.akun);
  return new Set(a ? [a.id, ...subDari(a).map(x => x.id)] : []);
}
function trxTersaring() {
  const [dari, sampai] = rentangLaporan(), akun = akunTersaring(), kata = saring.cari.toLowerCase().trim();
  return data.trx.filter(t => !t.hapus && (!dari || t.tgl >= dari) && (!sampai || t.tgl <= sampai)
    && (!saring.jenis || t.jenis === saring.jenis)
    && (!akun || akun.has(t.dari) || akun.has(t.ke))
    && (!saring.kategori || t.kategori === saring.kategori)
    && (!saring.utang || (saring.utang === 'ya' ? !!t.utang : saring.utang === 'bukan' ? !t.utang : t.utang === saring.utang))
    && (!kata || [t.catatan, t.payee, t.sub, t.kategori, t.dari && namaAkun(t.dari), t.ke && namaAkun(t.ke), String(t.nominal)]
      .join(' ').toLowerCase().includes(kata))).sort((a, b) => urutWaktu(b, a));
}

function gambarLaporan() {
  const pilihan = (label, kunci, opsi) => {
    const [l, i] = isian(label, saring[kunci], opsi);
    i.onchange = () => { saring[kunci] = i.value; saring.tampil = 50; if (kunci === 'jenis') saring.kategori = ''; gambarLaporan(); };
    return l;
  };
  const tanggal = (label, kunci) => {
    const [l, i] = isian(label); i.type = 'date'; i.value = saring[kunci];
    i.onchange = () => { saring[kunci] = i.value; hasilLaporan(); };
    return l;
  };
  const namaKat = [...new Set(data.kategori.filter(k => !k.hapus && (!saring.jenis || k.jenis === saring.jenis)).map(k => k.nama))];
  const [lc, cari] = isian('Cari catatan, toko, akun, nominal', saring.cari); cari.type = 'search'; cari.placeholder = 'mis. shopee';
  cari.oninput = () => { saring.cari = cari.value; saring.tampil = 50; hasilLaporan(); };
  $('#laporan').replaceChildren(
    el('div', { className: 'kartu saring' },
      pilihan('Periode', 'periode', [['ini', 'Periode gajian ini'], ['lalu', 'Periode gajian lalu'], ['bulan', 'Bulan ini'], ['bulanLalu', 'Bulan lalu'],
        ['tahun', 'Tahun ini'], ['tahunLalu', 'Tahun lalu'], ['semua', 'Semua waktu'], ['pilih', 'Pilih tanggal sendiri']]),
      pilihan('Jenis', 'jenis', [['', 'Semua'], ...JENIS]),
      saring.periode === 'pilih' ? el('div', { className: 'dua lebar' }, tanggal('Dari tanggal', 'dari'), tanggal('Sampai', 'sampai')) : '',
      pilihan('Akun', 'akun', [['bebas', 'Uang bebas saja'], ['', 'Semua akun'],
        ...grupAktif().map(g => ['g:' + g.nama, `Kelompok ${g.nama}`]), ...akunAktif().map(a => [a.id, `${ikonAkun(a)} ${a.nama}`])]),
      pilihan('Kategori', 'kategori', [['', 'Semua'], ...namaKat.map(n => [n, n])]),
      pilihan('Utang-piutang', 'utang', [['', 'Semua'], ['ya', 'Yang ditandai saja'], ['bukan', 'Yang bukan'], ...utangAktif().map(b => [b.id, `🤝 ${b.nama}`])]),
      el('div', { className: 'lebar' }, lc),
      tombol('↺ Reset filter', () => { Object.assign(saring, { periode: 'ini', jenis: '', akun: 'bebas', kategori: '', utang: '', cari: '', tampil: 50 }); gambarLaporan(); }, 'lebar')),
    el('div', { id: 'hasil' }));
  hasilLaporan();
}

function hasilLaporan() {
  const trx = trxTersaring(), jumlah = j => duaDesimal(trx.filter(t => t.jenis === j).reduce((n, t) => n + t.nominal, 0));
  const masuk = jumlah('masuk'), keluar = jumlah('keluar'), pindah_ = jumlah('transfer');
  const potong = totalPotongan(trx.flatMap(t => t.potongan || []));
  const angka = (judul, n, kelas = '') => el('div', {}, el('small', { textContent: judul }), el('b', { textContent: rp(n), className: kelas }));
  // Rincian: ikut jenis yang dipilih, kalau semua tampilkan pengeluaran
  const jenis = saring.jenis || 'keluar', dasar = trx.filter(t => t.jenis === jenis), kelompok = {};
  for (const t of dasar) {
    const k = saring.per === 'akun' ? namaAkun(t.dari || t.ke) : saring.per === 'sub' ? t.sub || t.kategori : saring.per === 'payee' ? t.payee || '(tanpa payee)' : t.kategori;
    kelompok[k] ??= { n: 0, kali: 0, t };
    kelompok[k].n = duaDesimal(kelompok[k].n + t.nominal); kelompok[k].kali++;
  }
  const rincian = Object.entries(kelompok).sort((a, b) => b[1].n - a[1].n), total = jumlah(jenis);
  // Grafik per bulan (paling banyak 12 bulan terakhir)
  const bulan = {};
  for (const t of dasar) bulan[t.tgl.slice(0, 7)] = (bulan[t.tgl.slice(0, 7)] || 0) + t.nominal;
  const deret = Object.entries(bulan).sort().slice(-12), puncak = Math.max(...deret.map(x => x[1]), 1);
  const namaJenis = { keluar: 'Pengeluaran', masuk: 'Pemasukan', transfer: 'Transfer' }[jenis];
  $('#hasil').replaceChildren(
    el('div', { className: 'kartu angka3' }, ...(saring.jenis === 'transfer' ? [angka('Total transfer', pindah_)]
      : [angka('Masuk', masuk, 'plus'), angka('Keluar', keluar, 'minus'), angka('Selisih', duaDesimal(masuk - keluar), masuk < keluar ? 'minus' : '')])),
    potong ? el('p', {}, el('small', { textContent: `Total potongan pendapatan: ${rp(potong)}` })) : '',
    deret.length > 1 ? el('h2', { textContent: `📈 ${namaJenis} per bulan` }) : '',
    deret.length > 1 ? el('div', { className: 'kartu grafik' }, ...deret.map(([b, n]) => el('div', { title: rp(n) },
      el('small', { textContent: n >= 1e6 ? teksAngka(Math.round(n / 1e5) / 10) + 'jt' : Math.round(n / 1000) + 'rb' }),
      el('span', { style: `height:${Math.max(2, Math.round(n / puncak * 80))}px` }),
      el('small', { textContent: new Date(b + '-01T00:00').toLocaleDateString('id-ID', { month: 'short' }) })))) : '',
    el('h2', { textContent: `🧩 Rincian ${namaJenis.toLowerCase()}` }),
    el('div', { className: 'segmen' }, ...[['kategori', 'Kategori'], ['sub', 'Sub'], ['payee', 'Payee'], ['akun', 'Akun']].map(([k, teks]) =>
      tombol(teks, () => { saring.per = k; hasilLaporan(); }, saring.per === k ? 'pilih' : ''))),
    ...(rincian.length ? rincian.map(([nama, r]) => el('div', { className: 'kartu boros' },
      el('div', {}, el('span', { textContent: `${saring.per === 'akun' ? '' : saring.per === 'payee' ? (r.t.payee ? ikonPayee(r.t.payee) + ' ' : '') : ikonKat(jenis, r.t.kategori) + ' '}${nama} · ${r.kali}×` }), el('b', { textContent: rp(r.n) })),
      el('div', { className: 'batang', style: `width:${Math.round(r.n / rincian[0][1].n * 100)}%` }),
      el('small', { textContent: Math.round(r.n / total * 100) + '%' }))) : [el('p', {}, el('small', { textContent: 'Tidak ada data untuk filter ini.' }))]),
    el('h2', { textContent: `🧾 ${trx.length} transaksi` }),
    trx.length ? tombol('🤝 Tandai hasil ini ke utang-piutang', () => tandaiMassal(trx), 'blok') : '',
    trx.length ? tombol('📄 Ekspor hasil ini (CSV)', () => unduh(`laporan-${hariIni()}.csv`, csv(trx), 'text/csv'), 'blok') : '',
    ...trx.slice(0, saring.tampil).map(t => el('button', { type: 'button', className: 'baris', textContent: ringkas(t), style: 'white-space:pre-wrap', onclick: () => formTrx(t) })),
    trx.length > saring.tampil ? tombol('Tampilkan lebih banyak', () => { saring.tampil += 100; hasilLaporan(); }, 'blok') : '');
}

// ---------- Utang-piutang ----------
let utangDilihat = '';
function ubahUtang(b) {
  const [ln, n] = isian('Nama buku', b?.nama);
  const [la, arah] = isian('Jenis', b?.arah || 'piutang', [['piutang', 'Piutang: orang lain berutang padaku'], ['utang', 'Utang: aku berutang ke orang lain']]);
  const [lp, pihak] = isian('Pihak terkait (opsional)', b?.pihak); pihak.placeholder = 'mis. Ortu dan Kakak';
  const [lw, awal] = isian('Total piutang / utang awal (di luar transaksi yang dicatat, opsional)', b?.awal ? teksUang(b.awal) : ''); awal.inputMode = 'decimal'; awal.placeholder = '0'; uang(awal);
  judulDialog('Buku utang-piutang');
  dialog([ln, la, lp, lw, el('p', {}, el('small', { textContent: 'Angka awal ditambahkan ke total, lalu transaksi yang ditandai ikut menambah atau mengurangi. Piutang: pengeluaran yang ditandai dihitung sebagai talangan, pemasukan sebagai pembayaran. Utang kebalikannya.' }))], () => {
    const nama = n.value.trim();
    if (!nama || utangAktif().some(x => x !== b && x.nama.toLowerCase() === nama.toLowerCase())) return alert('Nama wajib diisi dan tidak boleh sama'), false;
    const isi = { nama, arah: arah.value, pihak: pihak.value.trim(), awal: Math.abs(keAngka(awal.value)), ubah: Date.now() };
    if (b) Object.assign(b, isi); else { data.utang.push(b = { id: uid(), ...isi }); utangDilihat = b.id; }
    simpan(); segarkan();
  }, b && (() => {
    for (const t of data.trx) if (t.utang === b.id) Object.assign(t, { utang: '', ubah: Date.now() });
    Object.assign(b, { hapus: true, ubah: Date.now() }); utangDilihat = ''; simpan(); segarkan();
  }));
}
// Tandai (atau lepas tanda) banyak transaksi sekaligus dari hasil filter Laporan
function tandaiMassal(trx) {
  const isi = trx;
  const [lb, pilih] = isian('Tandai ke buku', utangAktif()[0]?.id || '__baru', [...utangAktif().map(b => [b.id, `🤝 ${b.nama}`]), ['__baru', '＋ Buku baru'], ['__lepas', 'Lepas tanda utang-piutang']]);
  const [ln, nama] = isian('Nama buku baru', ''); ln.hidden = pilih.value !== '__baru';
  pilih.onchange = () => { ln.hidden = pilih.value !== '__baru'; };
  judulDialog('Tandai transaksi');
  dialog([el('p', { textContent: `${isi.length} transaksi (pemasukan dan pengeluaran) dari hasil filter akan diubah. Transfer yang ditandai dihitung sebagai pembayaran.` }), lb, ln], () => {
    let id = '';
    if (pilih.value === '__baru') {
      const nm = nama.value.trim();
      if (!nm) return alert('Isi nama buku baru'), false;
      let b = utangAktif().find(x => x.nama.toLowerCase() === nm.toLowerCase());
      if (!b) data.utang.push(b = { id: uid(), nama: nm, arah: 'piutang', pihak: '', ubah: Date.now() });
      id = b.id;
    } else if (pilih.value !== '__lepas') id = pilih.value;
    for (const t of isi) Object.assign(t, { utang: id, ubah: Date.now() });
    if (id) utangDilihat = id;
    simpan(); segarkan();
    alert(id ? `${isi.length} transaksi ditandai. Lihat di menu Utang-Piutang.` : `Tanda dilepas dari ${isi.length} transaksi.`);
  });
}
const tglPendek = tgl => new Date(tgl + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
function strukUtang(b) {
  const r = rekapUtang(b), L = 34;
  const kolom = (kiri, kanan) => { kiri = String(kiri); return (kiri.length + kanan.length >= L ? kiri.slice(0, Math.max(1, L - kanan.length - 1)) : kiri).padEnd(L - kanan.length) + kanan; };
  const tengah = t => ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
  const garis = '-'.repeat(L), duit = n => rp(n);
  const label = b.arah === 'utang' ? ['Pinjaman diterima', 'Dibayar'] : ['Talangan', 'Dibayar'];
  const baris = [tengah('DOMPETKU'), tengah(b.arah === 'utang' ? 'REKAP UTANG' : 'REKAP PIUTANG'), '', b.nama, ...(b.pihak ? [`Pihak: ${b.pihak}`] : []), `Per ${tglPendek(hariIni())}`, garis];
  baris.push(label[0].toUpperCase());
  if (r.awal) baris.push(kolom(' Saldo awal', duit(r.awal)));
  for (const x of r.baris.filter(x => x.pinjam)) baris.push(kolom(` ${x.t.tgl.slice(8)}/${x.t.tgl.slice(5, 7)} ${x.t.payee || x.t.catatan || x.t.kategori}`, duit(x.t.nominal)));
  baris.push(garis, 'PEMBAYARAN');
  const bayar = r.baris.filter(x => !x.pinjam);
  if (!bayar.length) baris.push(' (belum ada)');
  for (const x of bayar) baris.push(kolom(` ${x.t.tgl.slice(8)}/${x.t.tgl.slice(5, 7)} ${x.t.payee || x.t.catatan || x.t.kategori}`, duit(x.t.nominal)));
  baris.push(garis, kolom(`Total ${label[0].toLowerCase()}`, duit(r.total)), kolom(label[1], duit(r.bayar)), kolom('SISA', duit(r.sisa)));
  const pihak = Object.entries(r.pihak).sort((x, y) => y[1] - x[1]);
  if (pihak.length) { baris.push(garis, 'PEMBAYARAN PER PIHAK'); for (const [n, v] of pihak) baris.push(kolom(` ${n}`, duit(v))); }
  baris.push(garis, tengah(r.sisa <= 0 && r.total ? 'LUNAS, terima kasih' : 'Terima kasih'));
  return baris;
}
function gambarStrukPNG(baris, nama) {
  const c = el('canvas'), lh = 24, pad = 22, lebar = 420;
  c.width = lebar * 2; c.height = (baris.length * lh + pad * 2) * 2;
  const x = c.getContext('2d'); x.scale(2, 2);
  x.fillStyle = '#fff'; x.fillRect(0, 0, lebar, c.height);
  x.fillStyle = '#222'; x.font = '14px "Courier New", monospace'; x.textBaseline = 'top';
  baris.forEach((t, i) => x.fillText(t, pad, pad + i * lh));
  c.toBlob(async blob => {
    const file = new File([blob], nama, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch { /* dibatalkan: lanjut unduh */ } }
    const a = el('a', { href: URL.createObjectURL(blob), download: nama }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}
function dialogStruk(b) {
  const baris = strukUtang(b), d = $('#dlg');
  const f = el('form', { method: 'dialog' },
    el('div', { className: 'kepala-form' }, tombol('🖼️', () => gambarStrukPNG(baris, `struk-${b.nama.replace(/[^\p{L}\d]+/gu, '-')}-${hariIni()}.png`), 'bulatan utama simpan-ikon'),
      el('b', { textContent: 'Struk rekap' }), el('div', { className: 'kanan-form' }, tombol('×', () => d.close(), 'bulatan'))),
    el('pre', { className: 'struk', textContent: baris.join('\n') }),
    el('div', { className: 'aksi' }, tombol('📋 Salin teks', async () => { try { await navigator.clipboard.writeText(baris.join('\n')); alert('Tersalin.'); } catch { alert('Tidak bisa menyalin di browser ini.'); } })));
  d.replaceChildren(f); d.showModal(); document.activeElement?.blur?.();
}
function gambarUtang() {
  const wadah = $('#utang');
  const b = utangAktif().find(x => x.id === utangDilihat);
  if (!b) {
    utangDilihat = '';
    const kartuBuku = x => {
      const r = rekapUtang(x), persen = r.total ? Math.min(100, Math.round(r.bayar / r.total * 100)) : 0;
      return el('button', { type: 'button', className: 'kartu buku', onclick: () => { utangDilihat = x.id; gambarUtang(); } },
        el('div', { className: 'atas' }, el('b', { textContent: `🤝 ${x.nama}` }), el('small', { textContent: x.arah === 'utang' ? 'Utang' : 'Piutang' })),
        el('div', { className: 'sisa' }, el('small', { textContent: r.sisa <= 0 && r.total ? 'Lunas' : 'Sisa' }), el('b', { textContent: rp(Math.max(0, r.sisa)) })),
        el('div', { className: 'rel' }, el('div', { className: 'batang', style: `width:${persen}%` })),
        el('small', { textContent: `Dibayar ${rp(r.bayar)} dari ${rp(r.total)} · ${persen}%${x.pihak ? ' · ' + x.pihak : ''}` }));
    };
    wadah.replaceChildren(el('h2', { textContent: '🤝 Utang-Piutang' }),
      el('p', {}, el('small', { textContent: 'Catat transaksi seperti biasa. Beri tanda "Utang-piutang" di form (atau tandai banyak sekaligus dari Laporan), lalu rekapnya muncul di sini. Uang titipan yang masuk dulu ke akun lain baru dihitung sebagai pembayaran saat kamu tandai transfer pemindahannya.' })),
      tombol('➕ Buku baru', () => ubahUtang(null), 'blok'),
      ...(utangAktif().length ? utangAktif().map(kartuBuku) : [el('p', {}, el('small', { textContent: 'Belum ada buku. Contoh: "Nikahan Kakak".' }))]));
    return;
  }
  const r = rekapUtang(b), persen = r.total ? Math.min(100, Math.round(r.bayar / r.total * 100)) : 0;
  const lbl = b.arah === 'utang' ? ['Pinjaman diterima', 'Sudah dibayar'] : ['Total talangan', 'Sudah dibayar'];
  const pihak = Object.entries(r.pihak).sort((x, y) => y[1] - x[1]);
  wadah.replaceChildren(
    el('div', { className: 'dua' }, tombol('‹ Daftar', () => { utangDilihat = ''; gambarUtang(); }), tombol('✏️ Ubah buku', () => ubahUtang(b))),
    el('h2', { textContent: `🤝 ${b.nama}` }),
    b.pihak ? el('p', {}, el('small', { textContent: `${b.arah === 'utang' ? 'Utang ke' : 'Piutang dari'}: ${b.pihak}` })) : '',
    el('div', { className: 'total' }, el('div', { textContent: r.sisa <= 0 && r.total ? 'Lunas 🎉' : 'Sisa belum dibayar' }), el('b', { textContent: rp(Math.max(0, r.sisa)) }),
      el('div', { className: 'kecil', textContent: `${persen}% sudah dibayar` })),
    el('div', { className: 'kartu angka3' }, el('div', {}, el('small', { textContent: lbl[0] }), el('b', { textContent: rp(r.total) })),
      el('div', {}, el('small', { textContent: lbl[1] }), el('b', { textContent: rp(r.bayar), className: 'plus' })),
      el('div', {}, el('small', { textContent: 'Sisa' }), el('b', { textContent: rp(r.sisa), className: r.sisa > 0 ? 'minus' : '' }))),
    el('div', { className: 'dua' }, tombol('🧾 Struk rekap', () => dialogStruk(b), 'utama'), tombol('📋 Salin rekap', async () => {
      try { await navigator.clipboard.writeText(strukUtang(b).join('\n')); alert('Rekap tersalin.'); } catch { alert('Tidak bisa menyalin di browser ini.'); }
    })),
    ...(pihak.length ? [el('h2', { textContent: 'Pembayaran per pihak' }), el('div', { className: 'kartu rekap' },
      ...pihak.map(([n, v]) => el('div', { className: 'rekap-baris' }, el('span', { className: 'ikon', textContent: ikonPayee(n) }),
        el('span', { className: 'nama' }, el('div', { textContent: n })),
        el('span', { className: 'kanan' }, el('b', { textContent: rp(v) }), el('small', { textContent: r.bayar ? Math.round(v / r.bayar * 100) + '% dari pembayaran' : '' })))))] : []),
    el('h2', { textContent: `Riwayat (${r.baris.length})` }),
    ...(r.baris.length ? [...r.baris].reverse().map(x => el('button', { type: 'button', className: 'kartu tl ' + (x.pinjam ? 'pinjam' : 'bayar'), onclick: () => formTrx(x.t) },
      el('div', { className: 'atas' }, el('b', { textContent: (x.pinjam ? (b.arah === 'utang' ? 'Pinjaman ' : 'Talangan ') : 'Pembayaran ') + rp(x.t.nominal) }), el('small', { textContent: tglPendek(x.t.tgl) })),
      el('small', { textContent: [x.t.payee && `${ikonPayee(x.t.payee)} ${x.t.payee}`, x.t.catatan, x.t.jenis === 'transfer' ? tujuanTeks(x.t) : namaAkun(x.t.dari || x.t.ke)].filter(Boolean).join(' · ') }),
      el('small', { className: 'sisa-tl', textContent: `Sisa setelah ini ${rp(x.sisa)}` })))
      : (r.awal ? [] : [el('p', {}, el('small', { textContent: 'Belum ada transaksi yang ditandai. Tandai lewat form transaksi atau dari Laporan.' }))])),
    ...(r.awal ? [el('div', { className: 'kartu tl pinjam' }, el('div', { className: 'atas' }, el('b', { textContent: (b.arah === 'utang' ? 'Pinjaman awal ' : 'Talangan awal ') + rp(r.awal) }), el('small', { textContent: 'di luar catatan' })))] : []));
}

// ---------- Atur: backup ----------
function unduh(nama, isi, tipe) {
  const a = el('a', { href: URL.createObjectURL(new Blob([isi], { type: tipe })), download: nama });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const hariIni = () => iso(new Date());
const jamIni = () => new Date().toTimeString().slice(0, 5).replace(':', '');
const urutWaktu = (a, b) => a.tgl.localeCompare(b.tgl) || (a.jam || '').localeCompare(b.jam || '') || a.id.localeCompare(b.id);
const selCSV = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const susunCSV = baris => '﻿' + [KOLOM, ...baris].map(b => b.map(selCSV).join(',')).join('\n');
const csv = (daftar = data.trx.filter(t => !t.hapus)) => susunCSV([...daftar].sort(urutWaktu).map(t =>
  [t.tgl, t.jenis, t.nominal, t.dari ? namaAkun(t.dari) : '', t.ke ? namaAkun(t.ke) : '', t.sub ? `${t.kategori} - ${t.sub}` : t.kategori, t.catatan, '', t.id, t.payee || '', t.via || '', t.utang ? namaUtang(t.utang) : '', t.utang ? t.peran || '' : '']));
const template = () => susunCSV([
  ['11-12-2026', 'keluar', 25000, 'Gopay', '', 'Food', 'kopi (contoh)', '', 'CONTOH'],
  ['11-12-2026', 'masuk', 21168, 'Shopeepay', '', 'Income', 'refund (contoh)', '', 'CONTOH'],
  ['11-12-2026', 'transfer', 100000, 'BSI', 'Mandiri', 'General Transfer', 'contoh', 2500, 'CONTOH']]);

const berkasCSV = el('input', { type: 'file', id: 'file-csv', accept: '.csv,text/csv', hidden: true });
berkasCSV.onchange = async () => {
  const file = berkasCSV.files[0];
  berkasCSV.value = '';
  let hasil;
  try { hasil = bacaCSV(teksDari(await file.arrayBuffer()), data.akun); } catch (e) { return alert(e.message); }
  const ada = new Map(data.trx.map(t => [t.id, t]));
  const baru = hasil.trx.filter(t => !ada.has(t.id));
  const beda = hasil.trx.filter(t => {
    const x = ada.get(t.id);
    return x && !x.hapus && ['tgl', 'jam', 'jenis', 'nominal', 'dari', 'ke', 'kategori', 'sub', 'catatan', 'payee'].some(k => (x[k] || '') !== (t[k] || ''));
  });
  const lewat = hasil.gagal.length
    ? `\n${hasil.gagal.length} baris dilewati (nominal/tanggal/akun kosong atau salah), mis. baris ${hasil.gagal.slice(0, 8).join(', ')}` : '';
  const bedaAwal = Object.entries(hasil.awal || {}).some(([id, n]) => data.akun.some(a => a.id === id && (a.awal || 0) !== n));
  if (!baru.length && !beda.length && !bedaAwal) return alert('Tidak ada transaksi baru atau berubah.' + lewat);
  const awal = hasil.awal || {};
  const dipakai = new Set([...hasil.trx.flatMap(t => [t.dari, t.ke]), ...Object.keys(awal)]);
  const akunBaru = hasil.akunBaru.filter(a => dipakai.has(a.id) && !data.akun.some(x => x.id === a.id && !x.hapus));
  const [lm, m] = isian('Saldo akun sekarang', hasil.awal ? 'hitung' : 'tetap', hasil.awal
    ? [['hitung', 'Dihitung dari data lama (saldo awal ikut file)'], ['tetap', 'Tetap, ini cuma riwayat']]
    : [['tetap', 'Tetap, ini cuma riwayat'], ['hitung', 'Ikut berubah oleh data ini']]);
  const [lu, u] = isian('Data yang sudah ada tapi isinya beda', 'ya', [['ya', 'Perbarui dengan isi file'], ['', 'Biarkan']]);
  lu.hidden = !beda.length;
  const manual = data.trx.some(t => !t.hapus && !t.id.startsWith('lama-'));
  judulDialog('Impor data');
  dialog([el('p', { textContent: `${baru.length} transaksi baru, ${beda.length} berbeda.` +
    (akunBaru.length ? `\nAkun baru: ${akunBaru.map(a => a.nama).join(', ')}` : '') + lewat +
    (hasil.awal && manual ? '\nPerhatian: transaksi yang sudah kamu ketik di sini ikut dihitung. Cek jangan sampai dobel.' : ''),
    style: 'white-space:pre-wrap;margin-bottom:12px' }), lm, lu], () => {
    const dulu = new Map(akunAktif().map(a => [a.id, saldo(a)]));
    for (const a of akunBaru) {
      data.akun = data.akun.filter(x => x.id !== a.id);
      data.akun.push({ ...a, ubah: Date.now() });
    }
    data.trx.push(...baru.map(({ utangNama, ...t }) => {
      if (utangNama) {
        let b = data.utang.find(x => !x.hapus && x.nama.toLowerCase() === utangNama.toLowerCase());
        if (!b) data.utang.push(b = { id: uid(), nama: utangNama, arah: 'piutang', pihak: '', ubah: Date.now() });
        t.utang = b.id;
      }
      return t;
    }));
    if (u.value) for (const t of beda) Object.assign(ada.get(t.id), t, { ubah: Date.now() });
    for (const a of akunAktif()) {
      let nilai = a.awal || 0;
      if (m.value === 'tetap') nilai = duaDesimal(nilai + (dulu.get(a.id) ?? 0) - saldo(a));
      else if (hasil.awal && dipakai.has(a.id)) nilai = awal[a.id] || 0;
      if (nilai !== (a.awal || 0)) Object.assign(a, { awal: nilai, ubah: Date.now() });
    }
    simpan(); segarkan();
  });
};
const berkas = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
berkas.onchange = async () => {
  try {
    const masuk = JSON.parse(await berkas.files[0].text());
    if (!Array.isArray(masuk.akun) || !Array.isArray(masuk.trx)) throw 0;
    data = gabung(data, masuk); simpan(); segarkan();
    alert(`Berhasil digabung. ${akunAktif().length} akun, ${data.trx.filter(t => !t.hapus).length} transaksi.`);
  } catch { alert('File ini bukan backup Dompetku.'); }
  berkas.value = '';
};
// Transfer lewat perantara versi lama (2 transfer + akun perantara tercatat) → 1 transfer dengan keterangan via
function rapikanLewatLama() {
  const grup = new Map();
  for (const t of data.trx) {
    if (t.hapus) continue;
    const m = /^([a-z0-9]{8,20})-([1-4])$/.exec(t.id);
    if (m) grup.set(m[1], [...(grup.get(m[1]) || []), t]);
  }
  const gabung = [];
  for (const l of grup.values()) {
    const tr = l.filter(t => t.jenis === 'transfer').sort((a, b) => a.id.localeCompare(b.id));
    if (tr.length === 2 && tr[0].ke === tr[1].dari && tr[0].dari !== tr[1].ke) gabung.push([tr[0], tr[1], l.filter(t => t.jenis === 'keluar')]);
  }
  if (!gabung.length) return alert('Tidak ada transfer lewat perantara versi lama yang perlu dirapikan.');
  if (!confirm(`${gabung.length} transfer lewat perantara akan digabung jadi 1 transfer (perantara jadi keterangan "via"). Saldo akun perantara tidak lagi tercatat bolak-balik. Lanjutkan?\n\nSaran: backup dulu.`)) return;
  const sekarang = Date.now();
  for (const [t1, t2, biaya] of gabung) {
    const perantara = t1.ke;
    Object.assign(t1, { ke: t2.ke, nominal: t2.nominal, via: namaAkun(perantara), ubah: sekarang });
    Object.assign(t2, { hapus: true, ubah: sekarang });
    for (const f of biaya) if (f.dari === perantara) Object.assign(f, { dari: t1.dari, ubah: sekarang });
  }
  simpan(); segarkan();
  alert(`${gabung.length} transfer sudah dirapikan.`);
}
const isiData = [
  tombol('🔧 Rapikan transfer "lewat perantara" lama', rapikanLewatLama, 'blok'),
  tombol('⬇️ Backup data (untuk pindah HP/laptop)', () => {
    unduh(`dompetku-${hariIni()}.json`, JSON.stringify(data), 'application/json');
    try { localStorage.setItem(KUNCI + '-backup', hariIni()); } catch {}
  }, 'blok'),
  tombol('⬆️ Muat file akun / backup (digabung)', () => berkas.click(), 'blok'),
  tombol('📄 Ekspor CSV (buka di Excel)', () => unduh(`dompetku-${hariIni()}.csv`, csv(), 'text/csv'), 'blok'),
  tombol('📥 Impor CSV (data aplikasi lama)', () => berkasCSV.click(), 'blok'),
  tombol('📝 Unduh template CSV', () => unduh('template-dompetku.csv', template(), 'text/csv'), 'blok'),
  el('p', {}, el('small', { textContent: 'Data hanya tersimpan di perangkat ini. Backup rutin, misalnya tiap gajian.' }))];
document.body.append(berkas, berkasCSV);

// ---------- Navigasi ----------
const bukaMenu = ya => { $('#menu').hidden = $('#tirai').hidden = !ya; };
$('#tutup').onclick = () => bukaMenu(false);
// Dari halaman riwayat, form langsung terisi akun yang sedang dilihat
$('#tambah').onclick = () => formTrx(null, null, $('#akun').hidden ? {} : { dari: lihat.akun });
$('#burger').onclick = () => bukaMenu(true);
$('#tirai').onclick = () => bukaMenu(false);
function pindah(tab) {
  bukaMenu(false);
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('aktif', x.dataset.tab === tab));
  for (const id of ['beranda', 'chat', 'saldo', 'akun', 'budget', 'utang', 'laporan', 'atur']) $('#' + id).hidden = id !== tab;
  $('#tambah').hidden = ['chat', 'atur', 'budget', 'laporan', 'utang'].includes(tab);
  $('#kirim').hidden = tab !== 'chat';
  $('main').scrollTop = tab === 'chat' ? $('main').scrollHeight : 0;
  if (tab === 'beranda') gambarBeranda();
  if (tab === 'saldo') gambarSaldo();
  if (tab === 'akun') gambarRiwayat();
  if (tab === 'budget') gambarBudget();
  if (tab === 'laporan') gambarLaporan();
  if (tab === 'utang') gambarUtang();
  if (tab === 'atur') buka('');
}
document.querySelectorAll('nav button').forEach(n => n.onclick = () => pindah(n.dataset.tab));

rapikan(); pakaiTema();
balon('app', akunAktif().length
  ? 'Hai! Ketik transaksimu, satu baris satu transaksi.\nContoh:\n25rb kopi gopay\ntf 100rb bsi ke mandiri\ngaji 3jt bsi'
  : 'Hai! Mulai dengan memuat file akun-awal.json di Pengaturan > Data & backup, atau tambah akun di Pengaturan > Akun & pos.');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

gambarBeranda();
