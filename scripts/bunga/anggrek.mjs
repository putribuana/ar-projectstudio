// Anggrek Bulan (Phalaenopsis amabilis): tangkai melengkung memikul lima bunga putih
// berurat merah muda samar dengan bibir magenta-kuning bercahaya, tiga daun lebar terkulai,
// akar udara keperakan, dan dua kuncup di ujung tangkai.
import { Permukaan, bola, campur, halus, heks, kelopak, lerp, puncak, putaran, rangkaBatang, tabung, tumpuk, TAU } from '../lib/bunga.mjs';

const putih = heks('#E0D9EC'), putihSepal = heks('#DCE6DE'), merahMudaTipis = heks('#DC8ECB'), merahMudaPangkal = heks('#E39ACF');
const magenta = heks('#D64BD1'), magentaTua = heks('#8E2A8B'), kuning = heks('#FFD86B'), krem = heks('#FFF4DB');
const hijauDaun = heks('#2E7A3C'), hijauMuda = heks('#8CCB70'), hijauTua = heks('#1A4524'), hijauTangkai = heks('#3E7A33'), hijauPucuk = heks('#5E9A4A'), coklatHijau = heks('#55642F');
const perak = heks('#A9BFA8'), hijauAkar = heks('#8CDF7F'), hijauKuncup = heks('#C3DCAE'), merahKuncup = heks('#F1C2E3');

export default function ({ detail = 1 }) {
  const d = (n) => Math.max(3, Math.round(n * (0.5 + 0.5 * detail)));

  // Tangkai bunga: Bézier kubik naik tegak lalu melengkung ke +X dan sedikit ke depan; empat ruas.
  const P = [[0, 0.05, 0], [-0.1, 0.85, -0.02], [0.12, 1.78, 0.05], [0.68, 1.42, 0.16]];
  const jalur = (t) => { const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1, 2].map((j) => k[0] * P[0][j] + k[1] * P[1][j] + k[2] * P[2][j] + k[3] * P[3][j]); };
  const RUAS = 4, rangka = rangkaBatang({ ruas: RUAS, jalur });
  const batang = tabung(jalur, (t) => 0.036 - 0.018 * t, { nt: d(56), nr: d(12), warna: (t) => campur(campur(coklatHijau, hijauTangkai, halus(t * 2)), hijauPucuk, halus((t - 0.5) / 0.5)), tulang: rangka.bobot, urutan: rangka.urutan });
  const sendiDi = (t) => { const i = Math.min(RUAS, Math.floor(t * RUAS)); return { nama: i >= RUAS ? 'kepala' : `batang${i + 1}`, pos: jalur(i / RUAS) }; };
  const T = (() => { const v = [0, 1, 2].map((j) => P[3][j] - P[2][j]), l = Math.hypot(...v); return v.map((x) => x / l); })();

  // Pangkal: mahkota pendek hijau kecoklatan tempat daun dan tangkai bertemu (tertutup di atas).
  const pangkal = putaran((t) => (t < 0.2 ? [0.08 * (t / 0.2), 0.002] : t < 0.85 ? [0.08 - 0.05 * halus((t - 0.2) / 0.65) + 0.005 * Math.sin(t * 9), 0.002 + 0.12 * ((t - 0.2) / 0.65)] : [0.03 * (1 - (t - 0.85) / 0.15), 0.122 + 0.008 * ((t - 0.85) / 0.15)]), { nt: d(14), nr: d(20), warna: (t) => campur(coklatHijau, hijauTua, halus(t)) });

  // Daun: lebar, tebal, berprofil lidah, naik sedikit lalu terkulai; tulang daun lebih terang dan berpijar.
  const daun = kelopak({ panjang: 0.7, lebar: 0.27, bentuk: 'lidah', lengkung: -0.38, ujung: -0.15, cekung: 0.15, puntir: 0.1, nu: d(14), nv: d(30), warna: (u, v, s, t) => campur(campur(hijauTua, hijauDaun, halus(t * 1.3)), hijauMuda, 0.7 * Math.exp(-(s * s) / 0.0015) * (1 - 0.45 * t) + 0.2 * halus((t - 0.8) / 0.2)), urat: 0.45, tepi: 0.05 });
  const letakDaun = [{ a: -1.75, tegak: 0.5, y: 0.05, s: 0.92, roll: 0.1 }, { a: 1.3, tegak: 0.46, y: 0.07, s: 0.88, roll: -0.12 }, { a: 2.9, tegak: 0.6, y: 0.09, s: 0.7, roll: 0.05 }, { a: 0.45, tegak: 0.72, y: 0.1, s: 0.58, roll: -0.08 }];
  const simpulDaun = letakDaun.map((l, k) => ({ nama: `daun${k}`, induk: 'akar', lokal: true, pos: [Math.sin(l.a) * 0.045, l.y, Math.cos(l.a) * 0.045], r: [-l.tegak, l.a, l.roll], s: [l.s, l.s, l.s], mesh: daun, material: 'kelopak' }));

  // Akar udara: lima tabung tipis keperakan merayap keluar dari pangkal, ujungnya hijau berpijar.
  const akar = new Permukaan();
  [0.4, 1.5, 2.6, 3.9, 5.1].forEach((a, k) => {
    const pjg = 0.3 + 0.08 * Math.sin(k * 2.1), goy = 0.6 + k * 0.4;
    akar.tambah(tabung((t) => { const r = 0.05 + pjg * t, w = 0.035 * Math.sin(t * 4.5 + goy) * t; return [Math.sin(a) * r + Math.cos(a) * w, 0.035 * (1 - t) * (1 - t) + 0.014 + 0.012 * Math.sin(t * 6 + k) * t * (1 - t), Math.cos(a) * r - Math.sin(a) * w]; }, (t) => 0.011 - 0.005 * t, { nt: d(18), nr: d(7), warna: (t) => campur(perak, hijauAkar, halus((t - 0.75) / 0.25)), pijar: (t) => 0.55 * halus((t - 0.8) / 0.2) }));
  });

  // Bagian bunga (dibagi semua bunga). Bingkai lokal bunga: pusat di (0, L, 0), menghadap +Y, kelopak memancar di bidang XZ;
  // simpul kelompok diputar Rx(π/2 + tunduk) sehingga wajah bunga menghadap ke depan dan sedikit menunduk.
  const L = 0.15;
  const urat = (s, t) => Math.exp(-(s * s) / 0.0025) * (1 - 0.65 * t) + 0.55 * Math.exp(-((Math.abs(s) - 0.2) ** 2) / 0.001) * (1 - t) * halus(t / 0.15);
  const warnaPutih = (u, v, s, t) => campur(campur(putih, merahMudaPangkal, 0.85 * (1 - halus(t / 0.32))), merahMudaTipis, 0.8 * urat(s, t));
  const warnaSepal = (u, v, s, t) => campur(campur(campur(putih, merahMudaPangkal, 0.6 * (1 - halus(t / 0.25))), putihSepal, halus((t - 0.4) / 0.6)), merahMudaTipis, 0.6 * urat(s, t));
  const bulatLebar = (t) => (t < 0.38 ? lerp(0.22, 1, Math.sin((Math.PI / 2) * (t / 0.38))) : Math.sqrt(Math.max(0, 1 - ((t - 0.38) / 0.62) ** 2)));
  const sepal = kelopak({ panjang: 0.23, lebar: 0.095, bentuk: 'lancip', lengkung: 0.12, ujung: 0.05, cekung: 0.14, nu: d(12), nv: d(22), warna: warnaSepal, urat: 0.04, tepi: 0 });
  const petal = kelopak({ panjang: 0.21, lebar: 0.25, bentuk: bulatLebar, lengkung: 0.1, ujung: 0.04, cekung: 0.08, nu: d(16), nv: d(24), warna: warnaPutih, urat: 0.04, tepi: 0 });
  const tangkai = tabung((t) => [0, L * t, -0.012 * Math.sin(Math.PI * t)], (t) => 0.012 - 0.004 * t, { nt: d(10), nr: d(8), warna: (t) => campur(hijauPucuk, hijauKuncup, 0.5 * t) });

  // Bibir tiga cuping: cuping tengah berbentuk jangkar melengkung ke belakang dengan dua sulur berpijar,
  // dua cuping samping tegak mengapit tugu, dan kalus kuning menyala di tenggorokan.
  const bibirP = new Permukaan();
  const profilTengah = (t) => (t < 0.15 ? lerp(0.35, 0.55, t / 0.15) : t < 0.6 ? lerp(0.55, 1, halus((t - 0.15) / 0.45)) : Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2)) * (1 - 0.3 * halus((t - 0.85) / 0.15)));
  bibirP.tambah(kelopak({ panjang: 0.12, lebar: 0.072, bentuk: profilTengah, lengkung: -0.3, ujung: -0.1, cekung: -0.12, nu: d(10), nv: d(14), warna: (u, v, s, t) => campur(campur(kuning, magenta, halus(t / 0.3)), magentaTua, 0.5 * halus((t - 0.6) / 0.4) + 0.3 * Math.abs(s) * 2), pijar: (u, v, s, t) => 0.55 * (1 - halus(t / 0.35)) + 0.12 }));
  const cuping = kelopak({ panjang: 0.08, lebar: 0.07, bentuk: 'bulat', lengkung: 0.45, ujung: 0.1, cekung: 0.35, nu: d(8), nv: d(10), warna: (u, v, s, t) => campur(kuning, magenta, halus((t - 0.1) / 0.45)), pijar: (u, v, s, t) => 0.5 * (1 - halus(t / 0.4)) + 0.1 });
  bibirP.tambah(cuping, { pos: [0.022, 0.004, 0.014], r: [-1.2, 0.75, 0.35] }); bibirP.tambah(cuping, { pos: [-0.022, 0.004, 0.014], r: [-1.2, -0.75, -0.35] });
  for (const sg of [1, -1]) bibirP.tambah(tabung((t) => [sg * (0.008 + 0.07 * Math.sin(t * 1.9)), -0.048 + 0.035 * t + 0.055 * Math.sin(t * Math.PI), 0.12 + 0.07 * t - 0.12 * t * t], (t) => 0.005 * (1 - 0.5 * t), { nt: d(14), nr: d(6), warna: (t) => campur(magenta, kuning, 0.6 * t), pijar: (t) => 0.4 + 0.6 * t, tutup: false }));
  bibirP.tambah(bola([0.018, 0.011, 0.02], { ruas: d(10), warna: kuning, pijar: 0.95 }), { pos: [0, 0.009, 0.025] });
  const bibir = bibirP.mesh();

  // Tugu: tonjolan krem lonjong dengan tudung sari kuning berpijar.
  const tuguP = new Permukaan();
  tuguP.tambah(bola([0.017, 0.036, 0.016], { ruas: d(12), warna: (u, v) => campur(putih, krem, v), pijar: 0.08 }));
  tuguP.tambah(bola(0.013, { ruas: d(10), warna: kuning, pijar: 0.85 }), { pos: [0, 0.036, 0.005] });
  const tugu = tuguP.mesh();

  const letak = (nama, induk, mesh, a, tegak, jari, y, material = 'kelopak', skala = 1) => ({ nama, induk, lokal: true, pos: [Math.sin(a) * jari, L + y, Math.cos(a) * jari], r: [-tegak, a, 0], s: [skala, skala, skala], mesh, material });
  const bagianBunga = (i) => { const g = `bunga${i}`; return [
    { nama: `tangkai${i}`, induk: g, lokal: true, pos: [0, 0, 0], mesh: tangkai, material: 'badan' },
    letak(`sepal${i}a`, g, sepal, Math.PI, 0.16, 0.02, -0.014),
    letak(`sepal${i}b`, g, sepal, Math.PI + 2.35, 0.1, 0.02, -0.014, 'kelopak', 0.96),
    letak(`sepal${i}c`, g, sepal, Math.PI - 2.35, 0.1, 0.02, -0.014, 'kelopak', 0.96),
    letak(`kelopak${i}L`, g, petal, Math.PI + 1.48, 0.08, 0.016, -0.005),
    letak(`kelopak${i}R`, g, petal, Math.PI - 1.48, 0.08, 0.016, -0.005),
    letak(`bibir${i}`, g, bibir, 0, 0.4, 0.014, 0.004, 'badan'),
    { nama: `tugu${i}`, induk: g, lokal: true, pos: [0, L + 0.008, -0.006], r: [-0.5, 0, 0], mesh: tugu, material: 'badan' },
  ]; };
  // Lima bunga di paruh atas tangkai, berselang-seling kiri-kanan, makin kecil ke ujung.
  const daftarBunga = [{ t: 0.47, yaw: 0.55, tunduk: 0.3, s: 1 }, { t: 0.59, yaw: -0.5, tunduk: 0.32, s: 0.97 }, { t: 0.71, yaw: 0.5, tunduk: 0.3, s: 0.92 }, { t: 0.83, yaw: -0.42, tunduk: 0.36, s: 0.84 }, { t: 0.94, yaw: 0.3, tunduk: 0.42, s: 0.7 }];
  const simpulBunga = daftarBunga.flatMap((b, i) => { const sd = sendiDi(b.t), p = jalur(b.t); return [{ nama: `bunga${i}`, induk: sd.nama, lokal: true, pos: p.map((v, j) => v - sd.pos[j]), r: [Math.PI / 2 + b.tunduk, b.yaw, 0], s: [b.s, b.s, b.s] }, ...bagianBunga(i)]; });

  // Ujung tangkai dan dua kuncup lonjong hijau-merah muda di tangkai pendek.
  const ujung = tabung((t) => T.map((x) => x * 0.15 * t), (t) => 0.0125 * (1 - 0.45 * t), { nt: d(8), nr: d(8), warna: (t) => campur(hijauTangkai, hijauKuncup, 0.5 * t) });
  const kuncupP = new Permukaan();
  kuncupP.tambah(tabung((t) => [0, 0.05 * t, 0], 0.006, { nt: d(4), nr: d(7), warna: hijauTangkai }));
  kuncupP.tambah(bola([0.027, 0.04, 0.027], { ruas: d(14), warna: (u, v) => campur(merahKuncup, hijauKuncup, halus((v - 0.1) / 0.55)), pijar: (u, v) => 0.35 * (1 - halus(v / 0.3)) }), { pos: [0, 0.082, 0] });
  const kuncup = kuncupP.mesh();

  const aksesori = [
    { nama: 'pangkal', induk: 'akar', lokal: true, pos: [0, 0, 0], mesh: pangkal, material: 'badan' },
    ...simpulDaun,
    { nama: 'akarUdara', induk: 'akar', lokal: true, pos: [0, 0, 0], mesh: akar.mesh(), material: 'badan' },
    ...simpulBunga,
    { nama: 'ujungTangkai', induk: 'kepala', lokal: true, pos: [0, 0, 0], mesh: ujung, material: 'badan' },
    { nama: 'kuncup0', induk: 'kepala', lokal: true, pos: T.map((x) => x * 0.06), r: [0.86, 0.72, 0], s: [1.15, 1.15, 1.15], mesh: kuncup, material: 'badan' },
    { nama: 'kuncup1', induk: 'kepala', lokal: true, pos: T.map((x) => x * 0.125), r: [0.95, 0.95, 0], s: [0.8, 0.8, 0.8], mesh: kuncup, material: 'badan' },
  ];

  // Ayunan tangkai yang mulus di kedua ujung (hanya sin(t·TAU)), pengganti goyang() yang memakai a·0.5.
  const ayun = (t, kuat = 1) => { const a = t * TAU, p = {}; for (let i = 1; i <= RUAS; i++) p[`batang${i}`] = { r: [0.016 * kuat * Math.sin(a + i * 0.7), 0.008 * kuat * Math.sin(a + i * 1.3), 0.02 * kuat * Math.cos(a + i * 0.9)] }; p.kepala = { r: [0.02 * kuat * Math.sin(a + 2.3), 0.025 * kuat * Math.sin(a + 1), 0.018 * kuat * Math.cos(a + 1.1)] }; return p; };
  const diam = (t) => {
    const a = t * TAU, pose = ayun(t, 0.7);
    daftarBunga.forEach((b, i) => {
      const f = a + i * 1.1, napas = 0.04 * Math.sin(f + 0.7);
      // Skala diam ditulis tegas agar saluran skala pada Kepak Kupu berangkat dari skala rehat, bukan dari 1.
      pose[`bunga${i}`] = { r: [0.03 * Math.sin(f), 0.02 * Math.cos(f + 0.5), 0.012 * Math.sin(f + 2)], s: [b.s, b.s, b.s] };
      for (const n of ['a', 'b', 'c']) pose[`sepal${i}${n}`] = { r: [0.8 * napas, 0, 0] };
      pose[`kelopak${i}L`] = { r: [napas, 0, 0] }; pose[`kelopak${i}R`] = { r: [napas, 0, 0] };
    });
    letakDaun.forEach((_, k) => { pose[`daun${k}`] = { r: [0.016 * Math.sin(a + k * 2.1), 0, 0.01 * Math.cos(a + k)] }; });
    pose.kuncup0 = { r: [0.03 * Math.sin(a + 1), 0, 0.02 * Math.cos(a)] }; pose.kuncup1 = { r: [0.035 * Math.sin(a + 2), 0, 0.02 * Math.cos(a + 1)] };
    return pose;
  };
  // Kepak Kupu: kedua kelopak lebar tiap bunga mengepak tiga kali seperti sayap kupu-kupu (berselang fase antar bunga),
  // sepal ikut sedikit, bunga menoleh ke depan, mendongak, mengangguk dan sedikit membesar, tangkai menukik lalu terangkat;
  // mulai dan berakhir di pose diam.
  const kepak = (t) => {
    const dasar = diam(t), w = puncak(t, 0.25, 0.75), fase = ((t - 0.1) / 0.8) * 3 * TAU, tujuan = {};
    const ubah = (n, dr, s = null) => { const r = dasar[n]?.r ?? [0, 0, 0]; tujuan[n] = { r: r.map((v, j) => v + dr[j]) }; if (s) tujuan[n].s = s; };
    daftarBunga.forEach((b, i) => {
      const f = fase - i * 0.55, s = Math.sin(f), besar = b.s * (1.1 + 0.03 * s);
      ubah(`kelopak${i}L`, [-0.3 * s, 0, 0]); ubah(`kelopak${i}R`, [-0.3 * s, 0, 0]);
      for (const n of ['a', 'b', 'c']) ubah(`sepal${i}${n}`, [-0.08 * s, 0, 0]);
      ubah(`bunga${i}`, [-0.1 + 0.12 * Math.sin(f - 0.9), -0.5 * b.yaw, 0], [besar, besar, besar]);
    });
    const celup = -0.04 * Math.sin(fase / 3);
    for (let i = 2; i <= RUAS; i++) ubah(`batang${i}`, [0, 0, celup]);
    ubah('kepala', [0.05 * Math.sin(fase / 3 + 0.5), 0, celup]);
    return tumpuk(dasar, tujuan, w);
  };

  return {
    nama: 'Anggrek Bulan', rangka, badan: [{ mesh: batang, material: 'badan' }], aksesori,
    material: { badan: { kasar: 0.55, logam: 0 }, kelopak: { kasar: 0.4, logam: 0, duaSisi: true } },
    animasi: [{ nama: 'Idle', detik: 5, pose: diam }, { nama: 'KepakKupu', detik: 4, pose: kepak }],
  };
}
