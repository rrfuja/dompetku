const KUNCI = 'dompetku-v1';
const IKON_KATEGORI = { keluar: ['🍹','🚗','🐱','📱','💬','🏠','👕','💄','📅','🧾','📚','🏥','🎓','🎬','📈','🛵','🎁'],
  masuk: ['💵','📈','🎁'], transfer: ['🔁'] };
const BAWAAN_KATEGORI = Object.entries(KATEGORI).flatMap(([jenis, isi]) => Object.entries(isi).map(([nama, kata], i) =>
  ({ id: `k-${jenis}-${i}`, jenis, nama, kata: kata.split(' ').filter(Boolean).join(', '), ikon: IKON_KATEGORI[jenis][i], ubah: 0 })));
const BAWAAN_GRUP = [['Harian','🏦'], ['E-wallet','📲'], ['Tabungan','🐷'], ['Titipan','🤝'], ['Utang/Piutang','📌']]
  .map(([nama, ikon], i) => ({ id: 'g' + i, nama, ikon, ubah: 0 }));
const TEMA = { pink: ['Pink', '#c96d88'], ungu: ['Ungu', '#8b6fd6'], biru: ['Biru', '#3d86c6'], hijau: ['Hijau', '#2f9e7a'], gelap: ['Gelap', '#2b2430'] };
const PILIHAN_IKON = '💵 🏦 💳 📲 🐷 🤝 📌 🪙 💰 🍹 🍜 ☕ 🚗 🛵 ⛽ 🐱 📱 💬 🏠 💡 👕 💄 📅 🧾 📚 🏥 💊 🎓 🎁 🎬 🎮 ✈️ 🛒 📈 🕌 🌙 👨‍👩‍👧 🔁 ⭐ 🌸'.split(' ');

const kosong = { akun: [], trx: [], kategori: [], grup: [], setelan: {}, ingatan: {} };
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
const peta = () => Object.fromEntries(Object.keys(KATEGORI).map(j => [j, Object.fromEntries(katTampil(j).map(k => [k.nama, k.kata || '']))]));
const ikonKat = (jenis, nama) => katAktif(jenis).find(k => k.nama === nama)?.ikon || '🏷️';
const ikonAkun = a => a?.ikon || (/^(cash|tunai)$/i.test(a?.nama) ? '💵' : '') || grupAktif().find(g => g.nama === a?.grup)?.ikon || '👛';

// Kategori/kelompok dari impor atau backup lama ikut didaftarkan
function rapikan() {
  for (const t of data.trx) if (!t.hapus && !katAktif(t.jenis).some(k => k.nama === t.kategori))
    data.kategori.push({ id: `k-${t.jenis}-${t.kategori}`.toLowerCase(), jenis: t.jenis, nama: t.kategori, kata: '', ikon: '🏷️', ubah: 1 });
  for (const a of akunAktif()) if (!grupAktif().some(g => g.nama === a.grup))
    data.grup.push({ id: 'g-' + a.grup, nama: a.grup, ikon: '📁', ubah: 1 });
}
function pakaiTema() {
  const tema = TEMA[data.setelan.tema] ? data.setelan.tema : 'pink';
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
  Object.assign(t, { id: uid(), ubah: Date.now() });
  data.trx.push(t);
  simpan();
  kartu(t, b);
}

// Beberapa tanggal sekaligus: tampilkan dulu, baru simpan
function konfirmasiBanyak(t, b) {
  const { tglSemua, ...dasar } = t;
  const tgl = x => x.split('-').reverse().join('/');
  const info = `${ringkas({ ...dasar, tgl: tglSemua[0] }).split('\n')[0]}\n` +
    (t.jenis === 'transfer' ? `${namaAkun(t.dari)} → ${namaAkun(t.ke)}` : namaAkun(t.dari || t.ke)) +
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
  const akun = t.jenis === 'transfer' ? `${namaAkun(t.dari)} → ${namaAkun(t.ke)}` : namaAkun(t.dari || t.ke);
  const tanda = { keluar: '−', masuk: '+', transfer: '⇄' }[t.jenis];
  return `${ikonKat(t.jenis, t.kategori)} ${tanda} ${rp(t.nominal)} · ${t.kategori}${t.sub ? ' › ' + t.sub : ''}\n${akun} · ${t.tgl.split('-').reverse().join('/')}` +
    (t.catatan ? `\n${t.catatan}` : '');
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
    const t = baca(baris, akunAktif(), data.ingatan, new Date(), peta());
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
function dialog(isi, onSimpan, onHapus) {
  const d = $('#dlg');
  const f = el('form', { method: 'dialog' }, ...isi, el('div', { className: 'aksi' },
    el('button', { className: 'utama', textContent: 'Simpan' }),
    tombol('Tutup', () => d.close()),
    onHapus && tombol('Hapus', () => { if (confirm('Yakin dihapus?')) { onHapus(); d.close(); } })));
  f.onsubmit = e => { e.preventDefault(); if (onSimpan() !== false) d.close(); };
  d.replaceChildren(f);
  d.showModal();
}
function isian(label, nilai, opsi) {
  const i = opsi ? el('select', {}, ...opsi.map(([v, t]) => el('option', { value: v, textContent: t }))) : el('input');
  i.value = nilai ?? '';
  return [el('label', {}, label, i), i];
}

function ubahTrx(t, b) {
  const akun = data.akun.filter(a => !a.hapus || a.id === t.dari || a.id === t.ke).map(a => [a.id, `${ikonAkun(a)} ${a.nama}`]);
  const opsiKat = (jenis, pilih) => [...new Set([...katTampil(jenis).map(k => k.nama), ...(pilih ? [pilih] : [])])]
    .map(n => [n, `${ikonKat(jenis, n)} ${n}`]);
  const [ln, n] = isian('Nominal', teksAngka(t.nominal)); n.inputMode = 'decimal';
  const [lj, j] = isian('Jenis', t.jenis, [['keluar', 'Pengeluaran'], ['masuk', 'Pemasukan'], ['transfer', 'Transfer']]);
  const [ld, d] = isian('Dari akun', t.dari || akun[0][0], akun);
  const [lk, k] = isian('Ke akun', t.ke || akun[0][0], akun);
  const [lg, g] = isian('Kategori', t.kategori, opsiKat(t.jenis, t.kategori));
  const [lt, tg] = isian('Tanggal', null); tg.type = 'date'; tg.value = t.tgl;
  const [lc, c] = isian('Catatan', t.catatan);
  const [lsub, sub] = isian('Subkategori (boleh kosong)', t.sub);
  sub.setAttribute('list', 'daftar-sub');
  const saran = el('datalist', { id: 'daftar-sub' }, ...[...new Set(data.trx.filter(x => x.sub && x.kategori === t.kategori).map(x => x.sub))]
    .map(value => el('option', { value })));
  const sesuaikan = () => { ld.hidden = j.value === 'masuk'; lk.hidden = j.value === 'keluar'; };
  j.onchange = () => {
    g.replaceChildren(...opsiKat(j.value).map(([value, textContent]) => el('option', { value, textContent })));
    sesuaikan();
  };
  sesuaikan();
  dialog([ln, lj, ld, lk, lg, lsub, saran, lt, lc], () => {
    const nominal = Math.abs(keAngka(n.value));
    if (!nominal || !tg.value) return alert('Nominal dan tanggal wajib diisi'), false;
    if (j.value === 'transfer' && d.value === k.value) return alert('Akun asal dan tujuan harus beda'), false;
    Object.assign(t, { nominal, jenis: j.value, dari: j.value === 'masuk' ? null : d.value,
      ke: j.value === 'keluar' ? null : k.value, kategori: g.value, sub: sub.value.trim(), tgl: tg.value, catatan: c.value.trim(), ubah: Date.now() });
    if (t.catatan) data.ingatan[t.jenis + ':' + t.catatan.toLowerCase()] = t.kategori;
    simpan(); kartu(t, b); if (!$('#saldo').hidden) gambarSaldo();
  }, () => { Object.assign(t, { hapus: true, ubah: Date.now() }); simpan(); kartu(t, b); if (!$('#saldo').hidden) gambarSaldo(); });
}

// ---------- Saldo ----------
// Akun induk dan sub-akunnya (satu tingkat)
const induk = a => akunAktif().find(x => x.id === a.induk && x !== a);
const subDari = a => akunAktif().filter(x => x !== a && induk(x) === a);
function segarkan() {
  pakaiTema();
  if (!$('#beranda').hidden) gambarBeranda();
  if (!$('#saldo').hidden) gambarSaldo();
  if (!$('#atur').hidden) gambarAtur();
}
function isianIkon(nilai) {
  const [label, i] = isian('Ikon (pilih, atau ketik emoji sendiri)', nilai);
  const pilihan = el('div', { className: 'ikon-pilih' }, ...PILIHAN_IKON.map(x => tombol(x, () => { i.value = x; })));
  return [el('div', {}, label, pilihan), i];
}
const kembar = (daftar, nama, diri) => daftar.some(x => x !== diri && x.nama.toLowerCase() === nama.toLowerCase());

function ubahAkun(a) {
  const [ln, n] = isian('Nama akun / pos', a?.nama);
  const [lg, g] = isian('Kelompok', a?.grup || grupAktif()[0].nama, grupAktif().map(x => [x.nama, `${x.ikon} ${x.nama}`]));
  const [ls, s] = isian('Saldo awal (sebelum transaksi di aplikasi ini)', teksAngka(a?.awal || 0));
  const [ll, l] = isian('Nama panggilan di chat (pisahkan koma)', (a?.alias || []).join(', '));
  const [li, ik] = isianIkon(a?.ikon);
  const [lp, ind] = isian('Sub-akun dari (rekening aslinya)', (a && induk(a)?.id) || '',
    [['', 'Bukan sub-akun'], ...akunAktif().filter(x => x !== a && !induk(x)).map(x => [x.id, `${ikonAkun(x)} ${x.nama}`])]);
  lp.hidden = !!a && subDari(a).length > 0;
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
  const [li, ik] = isianIkon(k?.ikon || '🏷️');
  const terakhir = () => k && !k.sembunyi && katTampil(jenis).length === 1;
  dialog([ln, lk, ls, li], () => {
    const nama = n.value.trim();
    if (!nama || kembar(katAktif(jenis), nama, k)) return alert('Nama wajib diisi dan tidak boleh sama'), false;
    if (s.value && terakhir()) return alert('Minimal satu kategori harus dipakai'), false;
    const baru = { nama, kata: kata.value.trim(), sembunyi: !!s.value, ikon: ik.value.trim() || '🏷️', ubah: Date.now() };
    if (!k) data.kategori.push({ id: uid(), jenis, ...baru });
    else {
      if (nama !== k.nama) {
        for (const t of data.trx) if (t.jenis === jenis && t.kategori === k.nama) Object.assign(t, { kategori: nama, ubah: Date.now() });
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

const angkaEl = n => el('span', { textContent: rp(n), className: n < 0 ? 'minus' : '' });
const baris = (ikon, nama, kanan, fn) => el('button', { type: 'button', className: 'baris', onclick: fn },
  el('span', { className: 'ikon', textContent: ikon }), el('span', { className: 'nama', textContent: nama }), kanan || '');

function gambarSaldo() {
  const total = akunAktif().reduce((s, a) => s + saldo(a), 0);
  const barisAkun = a => {
    const sub = subDari(a);
    if (!sub.length) return baris(ikonAkun(a), a.nama, angkaEl(saldo(a)), () => ubahAkun(a));
    return el('div', { className: 'induk' },
      baris(ikonAkun(a), a.nama, angkaEl(sub.reduce((s, x) => s + saldo(x), saldo(a))), () => ubahAkun(a)),
      el('div', { className: 'anak' },
        baris('', 'Bagian utama', angkaEl(saldo(a)), () => ubahAkun(a)),
        ...sub.map(x => baris('', x.nama, angkaEl(saldo(x)), () => ubahAkun(x)))));
  };
  const bagian = grupAktif().map(g => {
    const isi = akunAktif().filter(a => a.grup === g.nama && !induk(a));
    if (!isi.length) return null;
    const jumlah = isi.flatMap(a => [a, ...subDari(a)]).reduce((s, a) => s + saldo(a), 0);
    return el('details', { open: true },
      el('summary', {}, el('h2', {}, `${g.ikon} ${g.nama}`, angkaEl(jumlah))), ...isi.map(barisAkun));
  });
  const riwayat = data.trx.filter(t => !t.hapus).sort((a, b) => b.tgl.localeCompare(a.tgl) || b.id.localeCompare(a.id)).slice(0, 30);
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
// Baris dengan tombol naik/turun di antara saudaranya
function barisUrut(x, saudara, ubah, kelas = '') {
  const i = saudara.indexOf(x);
  const geser = (arah, label) => {
    const b = tombol(label, () => { const d = [...saudara]; [d[i], d[i + arah]] = [d[i + arah], d[i]]; susun(d); }, 'panah');
    b.disabled = !saudara[i + arah];
    b.ariaLabel = `${arah < 0 ? 'Naikkan' : 'Turunkan'} ${x.nama}`;
    return b;
  };
  return el('div', { className: 'urut ' + kelas },
    baris(x.awal === undefined ? x.ikon : ikonAkun(x), x.nama, null, () => ubah(x)),
    geser(-1, '▲'), geser(1, '▼'));
}
let halaman = '', jenisKat = 'keluar';
const buka = h => { halaman = h; gambarAtur(); $('main').scrollTop = 0; };
const HALAMAN = {
  akun: ['👛', 'Akun & pos', () => {
    const isi = [tombol('➕ Tambah akun', () => ubahAkun(), 'blok'), tombol('🔤 Urutkan semua A–Z', () => {
      if (!confirm('Urutan akun diganti jadi A–Z?')) return;
      susun([...akunAktif()].sort((a, b) => a.nama.localeCompare(b.nama, 'id')));
    }, 'blok'), el('p', {}, el('small', { textContent: 'Pakai ▲ ▼ untuk mengatur posisi. Sub-akun diatur di dalam induknya.' }))];
    for (const g of grupAktif()) {
      const utama = akunAktif().filter(a => a.grup === g.nama && !induk(a));
      if (!utama.length) continue;
      isi.push(el('h2', { textContent: `${g.ikon} ${g.nama}` }), el('div', { className: 'kartu daftar' }, ...utama.flatMap(a => [
        barisUrut(a, utama, ubahAkun), ...subDari(a).map(x => barisUrut(x, subDari(a), ubahAkun, 'sub'))])));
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
      baris('', nama + ((data.setelan.tema || 'pink') === id ? ' ✓' : ''), el('span', { className: 'bulat', style: 'background:' + warna }), () => atur({ tema: id })))];
  }],
  gajian: ['📅', 'Gajian & periode', () => {
    const [lt, t] = isian('Gajian tiap tanggal', data.setelan.gajian || '',
      [['', 'Belum diatur (periode per bulan kalender)'], ...Array.from({ length: 31 }, (_, i) => [i + 1, 'Tanggal ' + (i + 1)])]);
    t.onchange = () => { data.setelan = { ...data.setelan, gajian: Number(t.value) || 0, ubah: Date.now() }; simpan(); segarkan(); };
    return [lt, el('p', {}, el('small', { textContent: 'Di Beranda, satu periode dihitung dari gajian ke gajian. Bulan yang lebih pendek pakai tanggal terakhirnya.' }))];
  }],
  data: ['💾', 'Data & backup', () => isiData]
};
function gambarAtur() {
  const h = HALAMAN[halaman];
  $('#atur').replaceChildren(...(h
    ? [tombol('‹ Pengaturan', () => buka('')), el('h2', { textContent: `${h[0]} ${h[1]}` }), ...h[2]()]
    : Object.entries(HALAMAN).map(([id, [ikon, nama]]) => baris(ikon, nama, el('span', { textContent: '›' }), () => buka(id)))));
}

// ---------- Beranda ----------
const bebasGrup = g => !(g.bukanBebas ?? ['g3', 'g4'].includes(g.id));
const akunBebas = () => akunAktif().filter(a => { const g = grupAktif().find(x => x.nama === a.grup); return !g || bebasGrup(g); });
// Tanggal gajian pada bulan tertentu (31 di bulan pendek = hari terakhir)
const tglGajian = (y, b, h) => new Date(y, b, Math.min(h, new Date(y, b + 1, 0).getDate()));
function periode(sekarang, gajian) {
  const y = sekarang.getFullYear(), b = sekarang.getMonth(), h = gajian || 1;
  const geser = sekarang < tglGajian(y, b, h) ? -1 : 0;
  const mulai = n => tglGajian(y, b + geser + n, h);
  return { lalu: mulai(-1), awal: mulai(0), berikut: mulai(1) };
}
const hariAntara = (a, b) => Math.round((b - a) / 864e5);
const pendek = d => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

function ringkasan(sekarang) {
  const p = periode(sekarang, data.setelan.gajian);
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
  if (!data.setelan.gajian) daftar.push(['📅', 'Atur tanggal gajian dulu yuk.', () => { pindah('atur'); buka('gajian'); }]);
  else {
    const sisa = hariAntara(sekarang, p.berikut);
    if (+p.awal === +sekarang) daftar.push(['🎉', 'Hari ini gajian!', bukaRutin]);
    else if (sisa <= 7) daftar.push(['💸', `Gajian ${sisa} hari lagi.`]);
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
      el('div', { className: 'kecil', textContent: 'di luar titipan dan utang' })),
    el('div', { className: 'aksi cepat' }, tombol('✍️ Catat', () => pindah('chat'), 'utama'), tombol('🔁 Rutin Gajian', bukaRutin, 'utama')),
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

// ---------- Rutin Gajian: daftar transfer bulanan, disimpan sekaligus ----------
function bukaRutin() {
  const opsi = [['', 'Pilih akun'], ...akunAktif().map(a => [a.id, `${ikonAkun(a)} ${a.nama}`])];
  const daftar = el('div');
  const tambah = (x = {}) => {
    const [ld, d] = isian('Dari', x.dari, opsi), [lk, k] = isian('Ke', x.ke, opsi);
    const [ln, n] = isian('Nominal', x.nominal ? teksAngka(x.nominal) : ''); n.inputMode = 'decimal';
    const wadah = el('fieldset', {}, ld, lk, ln, tombol('Hapus baris ini', () => wadah.remove()));
    wadah.ambil = () => ({ dari: d.value, ke: k.value, nominal: Math.abs(keAngka(n.value)) });
    daftar.append(wadah);
  };
  (data.setelan.rutin?.length ? data.setelan.rutin : [{}]).forEach(tambah);
  const [lc, catat] = isian('Setelah disimpan', 'ya', [['ya', 'Catat juga transfernya hari ini'], ['', 'Simpan daftarnya saja']]);
  dialog([el('h2', { textContent: '🔁 Rutin Gajian' }), daftar, tombol('➕ Tambah baris', () => tambah(), 'blok'), lc], () => {
    const isi = [...daftar.children].map(x => x.ambil()).filter(x => x.dari || x.ke || x.nominal);
    if (isi.some(x => !x.dari || !x.ke || x.dari === x.ke)) return alert('Tiap baris perlu akun asal dan tujuan yang berbeda'), false;
    const dicatat = catat.value ? isi.filter(x => x.nominal) : [];
    if (dicatat.length && !confirm(`Catat ${dicatat.length} transfer hari ini, total ${rp(dicatat.reduce((s, x) => s + x.nominal, 0))}?`)) return false;
    data.setelan = { ...data.setelan, rutin: isi, ubah: Date.now() };
    data.trx.push(...dicatat.map(x => ({ ...x, id: uid(), ubah: Date.now(), jenis: 'transfer', kategori: 'General Transfer',
      sub: '', catatan: 'rutin gajian', tgl: hariIni() })));
    simpan(); segarkan();
  });
}

// ---------- Atur: backup ----------
function unduh(nama, isi, tipe) {
  const a = el('a', { href: URL.createObjectURL(new Blob([isi], { type: tipe })), download: nama });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const hariIni = () => iso(new Date());
const selCSV = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const susunCSV = baris => '﻿' + [KOLOM, ...baris].map(b => b.map(selCSV).join(',')).join('\n');
const csv = () => susunCSV(data.trx.filter(t => !t.hapus).sort((a, b) => a.tgl.localeCompare(b.tgl)).map(t =>
  [t.tgl, t.jenis, t.nominal, t.dari ? namaAkun(t.dari) : '', t.ke ? namaAkun(t.ke) : '', t.sub ? `${t.kategori} - ${t.sub}` : t.kategori, t.catatan, '', t.id]));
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
    return x && !x.hapus && ['tgl', 'jenis', 'nominal', 'dari', 'ke', 'kategori', 'sub', 'catatan'].some(k => (x[k] || '') !== (t[k] || ''));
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
  dialog([el('p', { textContent: `${baru.length} transaksi baru, ${beda.length} berbeda.` +
    (akunBaru.length ? `\nAkun baru: ${akunBaru.map(a => a.nama).join(', ')}` : '') + lewat +
    (hasil.awal && manual ? '\nPerhatian: transaksi yang sudah kamu ketik di sini ikut dihitung. Cek jangan sampai dobel.' : ''),
    style: 'white-space:pre-wrap;margin-bottom:12px' }), lm, lu], () => {
    const dulu = new Map(akunAktif().map(a => [a.id, saldo(a)]));
    for (const a of akunBaru) {
      data.akun = data.akun.filter(x => x.id !== a.id);
      data.akun.push({ ...a, ubah: Date.now() });
    }
    data.trx.push(...baru.map(t => ({ ...t })));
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
const isiData = [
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
$('#burger').onclick = () => bukaMenu(true);
$('#tirai').onclick = () => bukaMenu(false);
function pindah(tab) {
  bukaMenu(false);
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('aktif', x.dataset.tab === tab));
  for (const id of ['beranda', 'chat', 'saldo', 'atur']) $('#' + id).hidden = id !== tab;
  $('#kirim').hidden = tab !== 'chat';
  $('main').scrollTop = tab === 'chat' ? $('main').scrollHeight : 0;
  if (tab === 'beranda') gambarBeranda();
  if (tab === 'saldo') gambarSaldo();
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
