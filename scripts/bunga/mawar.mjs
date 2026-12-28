// Mawar (Rosa × hybrida): satu kuntum merah tua mekar penuh yang mengangguk ke
// penonton — inti spiral rapat, lima lingkar kelopak makin terbuka dengan tepi
// bercahaya, lima daun kelopak hijau menjuntai, batang berduri, dua daun majemuk.
import { Permukaan, buka, campur, goyang, halus, heks, jepit, kelopak, lingkaran, puncak, putaran, rangkaBatang, tumpuk, TAU } from '../lib/bunga.mjs';

const merahGelap = heks('#6b0a1f'), merahTua = heks('#b3122e'), merah = heks('#ff2e55'), merahMuda = heks('#ff8fa8');
const hijauTua = heks('#2c6a34'), hijau = heks('#4f9c45'), hijauMuda = heks('#a8d96c'), coklat = heks('#7a3b2e'), coklatMuda = heks('#d9a06a');

const kurang = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const satuan = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const campur3 = (a, b, w) => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
const fungsi = (v, bawaan) => (typeof v === 'function' ? v : () => v ?? bawaan);

/**
 * Pengganti tabung() pustaka: tabung() menulis normal nol untuk semua titik (turunan
 * sepanjang jalur dihitung pada cincin yang sama) dan lilitan dindingnya menghadap ke
 * dalam, sehingga di tampilan tabung tampak merah muda rata. Di sini bingkai antar
 * cincin diinterpolasi (turunan tidak nol), lilitan menghadap keluar, tutup konsisten.
 */
export function pipa(jalur, jari, { nt = 12, nr = 8, warna = [1, 1, 1], pijar = 0, tulang = null, urutan = null, tutup = true } = {}) {
  const J = fungsi(jari, 0.02), W = fungsi(warna, [1, 1, 1]), P = fungsi(pijar, 0), Tl = tulang ? fungsi(tulang, null) : null;
  const bingkai = []; let N = null;
  for (let j = 0; j <= nt; j++) {
    const t = j / nt, c = jalur(t), T = satuan(kurang(jalur(Math.min(1, t + 1e-3)), jalur(Math.max(0, t - 1e-3))));
    if (!N) { const acu = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; N = satuan(silang(acu, T)); }
    else N = satuan(kurang(N, T.map((v) => v * (N[0] * T[0] + N[1] * T[1] + N[2] * T[2]))));
    bingkai.push({ c, N, B: silang(T, N), T });
  }
  const ambil = (v) => { const x = jepit(v, 0, 1) * nt, i = Math.min(nt - 1, Math.floor(x)), w = x - i, a = bingkai[i], b = bingkai[i + 1]; return { c: campur3(a.c, b.c, w), N: campur3(a.N, b.N, w), B: campur3(a.B, b.B, w) }; };
  const titik = (b, a, r) => [b.c[0] + r * (Math.cos(a) * b.N[0] + Math.sin(a) * b.B[0]), b.c[1] + r * (Math.cos(a) * b.N[1] + Math.sin(a) * b.B[1]), b.c[2] + r * (Math.cos(a) * b.N[2] + Math.sin(a) * b.B[2])];
  const p = new Permukaan();
  p.patch((u, v) => titik(ambil(v), u * TAU, J(v)), nr, nt, { tutupU: true, warna: (u, v) => W(v, u), pijar: (u, v) => P(v, u), tulang: Tl ? (u, v) => Tl(v) : null });
  if (tutup) for (const [v, arah] of [[1, 1], [0, -1]]) {
    const b = bingkai[v * nt], r = J(v); if (r < 1e-4) continue;
    p.patch((uu, vv) => titik(b, uu * TAU * arah, r * (1 - vv)), nr, 2, { tutupU: true, warna: W(v, 0), pijar: P(v, 0), tulang: Tl ? Tl(v) : null });
  }
  return p.mesh(tulang ? urutan : null);
}

export default function ({ detail = 1 }) {
  const d = (n) => Math.max(3, Math.round(n * (0.5 + 0.5 * detail)));
  // Batang melengkung ke +Z di ujung atas supaya menyatu dengan kuntum yang mengangguk ke arah kamera (kamera di +Z).
  const T = 1.12, ANGGUK = 0.55, jariBatang = (t) => 0.036 - 0.012 * t;
  const rangka = rangkaBatang({ tinggi: T, ruas: 3, jalur: (t) => [0.06 * Math.sin(t * 1.5), T * t, 0.03 * Math.sin(t * 2.3) + 0.17 * t * t * t * t] });
  const batang = pipa(rangka.jalur, jariBatang, { nt: d(22), nr: d(10), warna: (t) => campur(hijauTua, hijau, 0.35 + 0.65 * t), tulang: rangka.bobot, urutan: rangka.urutan });

  // Dasar bunga: guci hijau kecil di puncak batang, tertutup di atas. Inti: kuncup spiral rapat dengan alur bercahaya.
  const dasar = putaran((t) => (t < 0.8 ? [0.03 + 0.064 * halus(t / 0.44) * (1 - 0.33 * halus((t - 0.44) / 0.36)), -0.1 + 0.125 * t] : [0.072 * (1 - (t - 0.8) / 0.2), 0]), { nt: d(16), nr: d(24), warna: (t) => campur(hijau, hijauMuda, Math.min(1, t * 1.1)) });
  const inti = putaran((t) => [0.046 * Math.sqrt(1 - t * t) * (1 + 0.06 * Math.sin(t * 9)), 0.18 * t], { nt: d(18), nr: d(26), riak: (a, t) => 0.004 * Math.sin(3 * a + 11 * t) * (1 - t), warna: (t, a) => campur(merahGelap, merahTua, 0.3 + 0.5 * t * t + 0.12 * Math.sin(3 * a + 11 * t)), pijar: (t, a) => 0.75 * Math.pow(Math.max(0, Math.cos(3 * a + 11 * t)), 12) * (0.3 + 0.7 * t) });

  // Profil kelopak mawar: pangkal sempit (kuku), bahu lebar dekat ujung, ujung tumpul bertakik. p menggeser bahu ke ujung.
  const profil = (p) => (t) => Math.pow(Math.sin(Math.PI * 0.98 * Math.pow(t, p)), 0.55) * (1 - 0.5 * halus((t - 0.9) / 0.1)) + 0.03;
  // Warna: merah tua pekat di pangkal → merah menyala → merah muda hanya di tepi dan ujung; gelap 0..1 memekatkan lingkar dalam.
  const warnaKelopak = (gelap) => { const pangkal = campur(merahTua, merahGelap, 0.4 + 0.45 * gelap), tengah = campur(merahTua, merah, 0.5 - 0.35 * gelap), pinggir = campur(merah, merahMuda, 0.7 - 0.45 * gelap);
    return (u, v, s, t) => campur(campur(pangkal, tengah, halus((t - 0.1) / 0.55)), pinggir, 0.85 * Math.max(halus((t - 0.78) / 0.22), halus((Math.abs(s) - 0.38) / 0.12))); };
  const petal = (o, gelap, p = 1.45) => kelopak({ nu: d(18), nv: d(26), bentuk: profil(p), warna: warnaKelopak(gelap), tepi: 0.22 + 0.25 * gelap, urat: 0.06, pijar: (u, v, s, t) => 0.25 * halus((t - 0.88) / 0.12), ...o });

  // Lima lingkar di bawah simpul 'kuntum': A spiral dalam hampir tegak dan cekung, lalu B..E makin besar, makin rebah, ujung makin menggulung keluar.
  const K = { induk: 'kuntum' };
  const A = lingkaran(petal({ panjang: 0.37, lebar: 0.23, lengkung: 0.18, ujung: -0.2, cekung: 0.42, gelombang: 0.02, nGelombang: 4 }, 1, 1.2), { ...K, nama: 'kelopakA', jumlah: 6, tegak: 1.46, jari: 0.044, y: 0.012, geser: 0.3, acak: 0.5, miringSamping: 0.32 });
  const B = lingkaran(petal({ panjang: 0.44, lebar: 0.32, lengkung: 0.26, ujung: -0.3, cekung: 0.32, gelombang: 0.03, nGelombang: 4 }, 0.75, 1.3), { ...K, nama: 'kelopakB', jumlah: 7, tegak: 1.22, jari: 0.058, y: 0.004, geser: TAU / 14 + 0.3, acak: 0.6, miringSamping: 0.26 });
  const C = lingkaran(petal({ panjang: 0.5, lebar: 0.39, lengkung: 0.32, ujung: -0.38, cekung: 0.28, gelombang: 0.04, nGelombang: 5 }, 0.5), { ...K, nama: 'kelopakC', jumlah: 8, tegak: 0.96, jari: 0.068, y: -0.006, geser: TAU / 16 + 0.6, acak: 0.6, miringSamping: 0.2 });
  const D = lingkaran(petal({ panjang: 0.54, lebar: 0.46, lengkung: 0.38, ujung: -0.48, cekung: 0.24, gelombang: 0.05, nGelombang: 5 }, 0.25), { ...K, nama: 'kelopakD', jumlah: 8, tegak: 0.68, jari: 0.076, y: -0.016, geser: TAU / 16 + 0.9, acak: 0.6, miringSamping: 0.14 });
  const E = lingkaran(petal({ panjang: 0.57, lebar: 0.52, lengkung: 0.4, ujung: -0.52, cekung: 0.2, gelombang: 0.06, nGelombang: 5 }, 0), { ...K, nama: 'kelopakE', jumlah: 9, tegak: 0.42, jari: 0.082, y: -0.026, geser: TAU / 18 + 1.2, acak: 0.6, miringSamping: 0.08 });

  // Daun kelopak (sepal): lima helai hijau sempit menjuntai di bawah kelopak terluar.
  const daunKelopak = kelopak({ panjang: 0.34, lebar: 0.1, bentuk: 'lancip', lengkung: -0.25, ujung: -0.1, cekung: 0.3, nu: d(6), nv: d(14), warna: (u, v, s, t) => campur(hijauTua, hijauMuda, 0.15 + 0.85 * halus(t)), tepi: 0.2, urat: 0.15 });
  const S = lingkaran(daunKelopak, { ...K, nama: 'daunKelopak', jumlah: 5, tegak: -0.12, jari: 0.072, y: -0.038, geser: 0.5, acak: 0.4, material: 'daun' });

  // Duri: kerucut melengkung ke bawah dengan ujung bercahaya, menempel pada ruas batang terdekat supaya ikut melentur.
  const duri = pipa((t) => [0.085 * t, -0.04 * t * t, 0], (t) => 0.019 * Math.pow(1 - t, 0.7) + 0.00005, { nt: d(8), nr: d(8), warna: (t) => campur(campur(hijau, coklat, 0.5), campur(coklatMuda, merahMuda, 0.5), halus(t)), pijar: (t) => 0.6 * t * t * t });
  const sendiDi = (t) => (t < 1 / 3 ? 'batang1' : t < 2 / 3 ? 'batang2' : 'batang3');
  const diBatang = (t, a, dalam) => { const p = rangka.jalur(t), q = rangka.sendi[sendiDi(t)].pos, r = jariBatang(t) * dalam; return [p[0] + Math.sin(a) * r - q[0], p[1] - q[1], p[2] + Math.cos(a) * r - q[2]]; };
  const letakDuri = [0.08, 0.18, 0.3, 0.42, 0.55, 0.67, 0.79, 0.9].map((t, i) => { const a = i * 2.4 + 0.7; return { nama: `duri${i}`, induk: sendiDi(t), lokal: true, pos: diBatang(t, a, 0.7), r: [0, a - Math.PI / 2, 0.15 * Math.sin(i * 3.1)], mesh: duri, material: 'badan' }; });

  // Daun majemuk: tangkai pendek dengan tiga anak daun bulat telur bergerigi (riak tepi 9 gelombang) dan urat tengah bercahaya.
  // Kedua daun condong ke sisi kamera dan sedikit terguling (r.z) agar permukaannya terlihat dari depan.
  const profilDaun = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.85);
  const anakDaun = kelopak({ panjang: 0.32, lebar: 0.21, bentuk: profilDaun, lengkung: 0.04, ujung: -0.12, cekung: 0.06, gelombang: 0.07, nGelombang: 9, nu: d(12), nv: d(22), warna: (u, v, s, t) => campur(campur(hijauTua, hijau, halus(0.15 + 0.85 * t)), hijauMuda, 0.4 * halus((Math.abs(s) - 0.36) / 0.14)), urat: 0.35, tepi: 0.12 });
  const jalurTangkai = (t) => [0, 0.07 * Math.sin(Math.PI * t * 0.9), 0.42 * t];
  const tangkai = pipa(jalurTangkai, (t) => 0.013 - 0.005 * t, { nt: d(8), nr: d(7), warna: (t) => campur(hijau, coklat, 0.3 * t) });
  const letakDaun = [{ t: 0.38, hadap: 1.0, angkat: -0.3, guling: 0.5, s: 1 }, { t: 0.62, hadap: -1.9, angkat: -0.25, guling: -0.5, s: 0.9 }];
  const daun = letakDaun.flatMap((l, i) => {
    const n = `daun${i}`, anak = (akhiran, pos, r, s) => ({ nama: `anakDaun${i}${akhiran}`, induk: n, lokal: true, pos, r, s: [s, s, s], mesh: anakDaun, material: 'daun' });
    return [{ nama: n, induk: sendiDi(l.t), lokal: true, pos: diBatang(l.t, l.hadap, 0.6), r: [l.angkat, l.hadap, l.guling], s: [l.s, l.s, l.s] },
      { nama: `tangkai${i}`, induk: n, lokal: true, pos: [0, 0, 0], mesh: tangkai, material: 'badan' },
      anak('u', jalurTangkai(1), [0.3, 0, 0], 1), anak('k', jalurTangkai(0.56), [0.25, 0.95, 0.15], 0.84), anak('n', jalurTangkai(0.56), [0.25, -0.95, -0.15], 0.84)];
  });

  const aksesori = [
    { nama: 'kuntum', induk: 'kepala', lokal: true, pos: [0, 0, 0], r: [ANGGUK, 0, 0] },
    { nama: 'dasar', ...K, lokal: true, pos: [0, 0, 0], mesh: dasar, material: 'badan' },
    { nama: 'inti', ...K, lokal: true, pos: [0, 0.008, 0], mesh: inti, material: 'kelopak' },
    ...A, ...B, ...C, ...D, ...E, ...S, ...letakDuri, ...daun,
  ];

  // Diam: batang bergoyang, kelopak bernapas ±2.5° (lingkar dalam lebih tenang), daun kelopak dan daun ikut sedikit.
  const lingkar = [A, B, C, D, E], napasLingkar = [0.45, 0.65, 0.8, 1, 1];
  const diam = (t) => {
    const a = t * TAU, napas = 0.045 * Math.sin(a), pose = goyang(t, { ruas: 3, kuat: 0.75 });
    lingkar.forEach((L, i) => Object.assign(pose, buka(L, napas * napasLingkar[i], 1, 0)));
    Object.assign(pose, buka(S, 0.03 * Math.sin(a + 1.5), 1, 0));
    pose.daun0 = { r: [0.025 * Math.sin(a + 1), 0, 0.02 * Math.cos(a)] }; pose.daun1 = { r: [0.025 * Math.sin(a + 2.5), 0, 0.015 * Math.cos(a + 1)] };
    return pose;
  };
  // Mekar Merah: lingkar luar membuka dulu lalu menyusul ke dalam (waktu dipadatkan agar semua kembali ke pose diam),
  // kepala mengangguk lebih jauh ke penonton (+x = ke arah kamera), daun kelopak merunduk, daun terangkat, inti mengembang.
  const mekar = (t) => {
    const tahap = (tunda) => puncak(jepit((t - tunda) / (1 - tunda), 0, 1), 0.3, 0.66);
    const dasarPose = diam(t), tujuan = {}, bukaLingkar = [0.95, 0.78, 0.6, 0.42, 0.26], tundaLingkar = [0.2, 0.15, 0.1, 0.05, 0];
    lingkar.forEach((L, i) => { const w = tahap(tundaLingkar[i]); L.forEach((k, j) => { tujuan[k.nama] = { r: [dasarPose[k.nama].r[0] + (bukaLingkar[i] + 0.05 * Math.sin(j * 1.7)) * w, 0, 0] }; }); });
    const w = tahap(0.06), k = dasarPose.kepala, wInti = tahap(0.2);
    tujuan.kepala = { r: [k.r[0] + 0.16 * w, k.r[1], k.r[2]], t: [0, 0.025 * w, 0] };
    for (const n of ['daun0', 'daun1']) { const r = dasarPose[n].r; tujuan[n] = { r: [r[0] - 0.2 * w, r[1], r[2]] }; }
    S.forEach((s) => { tujuan[s.nama] = { r: [dasarPose[s.nama].r[0] + 0.25 * w, 0, 0] }; });
    tujuan.inti = { s: [1 + 0.12 * wInti, 1 + 0.06 * wInti, 1 + 0.12 * wInti] };
    return tumpuk(dasarPose, tujuan, 1);
  };

  return {
    nama: 'Mawar', rangka, badan: [{ mesh: batang, material: 'badan' }], aksesori,
    material: { badan: { kasar: 0.6, logam: 0 }, kelopak: { kasar: 0.45, logam: 0, duaSisi: true }, daun: { kasar: 0.55, logam: 0, duaSisi: true } },
    animasi: [{ nama: 'Idle', detik: 5, pose: diam }, { nama: 'MekarMerah', detik: 4, pose: mekar }],
  };
}
