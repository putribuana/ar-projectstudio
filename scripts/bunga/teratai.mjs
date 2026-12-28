// Teratai (Nelumbo nucifera): tiga lingkar kelopak merah muda memutih, dasar
// bunga emas berlubang biji, benang sari bercahaya, dua daun bundar, dan riak air.
import { Permukaan, bola, buka, campur, gabung, goyang, halus, heks, kelopak, lingkaran, puncak, putaran, rangkaBatang, tabung, tumpuk, TAU } from '../lib/bunga.mjs';

const hijau = heks('#3f8a46'), hijauMuda = heks('#9ad97f'), hijauTua = heks('#245c33'), putih = heks('#fff6fa'), merahMuda = heks('#ff8fc2'), merahTua = heks('#f2459a');
const emas = heks('#f2c14e'), kuning = heks('#ffe7a0'), biru = heks('#9fe8ff');

export default function ({ detail = 1 }) {
  const d = (n) => Math.max(3, Math.round(n * (0.5 + 0.5 * detail)));
  const T = 1.0;
  const rangka = rangkaBatang({ tinggi: T, ruas: 3, jalur: (t) => [0.05 * Math.sin(t * 1.6), T * t, 0.03 * Math.sin(t * 2.4)] });

  // Batang berkulit, melentur mengikuti tiga ruas rangka.
  const batang = tabung(rangka.jalur, (t) => 0.034 - 0.009 * t, { nt: d(16), nr: d(10), warna: (t) => campur(hijauTua, hijau, t), tulang: rangka.bobot, urutan: rangka.urutan });

  // Dasar bunga: kerucut terbalik beratap datar dengan lubang biji.
  const lubang = [[0, 0]]; for (let i = 0; i < 6; i++) lubang.push([0.095, (i / 6) * TAU]); for (let i = 0; i < 11; i++) lubang.push([0.17, ((i + 0.5) / 11) * TAU]);
  const dekatLubang = (r, a) => lubang.some(([lr, la]) => Math.hypot(r * Math.cos(a) - lr * Math.cos(la), r * Math.sin(a) - lr * Math.sin(la)) < 0.026);
  const atas = 0.31;
  const dasar = putaran((t) => (t < 0.68 ? [0.055 + 0.175 * halus(t / 0.68), 0.015 + atas * (t / 0.68)] : [0.23 * (1 - (t - 0.68) / 0.32), atas + 0.015 + 0.01 * Math.sin(((t - 0.68) / 0.32) * Math.PI)]),
    { nt: d(20), nr: d(30), warna: (t, a) => (t > 0.7 && dekatLubang(0.23 * (1 - (t - 0.68) / 0.32), a) ? hijauTua : campur(emas, kuning, Math.min(1, t * 1.2))), pijar: (t) => (t > 0.9 ? 0.15 : 0) });
  const biji = new Permukaan(); for (const [r, a] of lubang) biji.tambah(bola(0.02, { ruas: d(8), warna: hijauMuda, pijar: 0.75 }), { pos: [r * Math.cos(a), atas + 0.03, -r * Math.sin(a)] });

  // Benang sari: 40 tangkai kuning melengkung keluar dengan ujung bercahaya.
  const sari = new Permukaan();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + (i % 2) * 0.04, r0 = 0.07 + (i % 2) * 0.02, r1 = r0 + 0.17;
    const jalur = (t) => { const r = r0 + (r1 - r0) * t; return [Math.sin(a) * r, 0.03 + 0.26 * t - 0.12 * t * t, Math.cos(a) * r]; };
    sari.tambah(tabung(jalur, 0.0055, { nt: d(6), nr: d(6), warna: campur(emas, kuning, 0.5), tutup: false }));
    sari.tambah(bola(0.013, { ruas: d(7), warna: kuning, pijar: 1 }), { pos: jalur(1) });
  }

  // Kelopak: pangkal hampir putih, ujung merah muda dengan tepi lebih pekat.
  const warnaKelopak = (u, v, s, t) => campur(campur(putih, merahMuda, halus((t - 0.25) / 0.75)), merahTua, 0.65 * halus((t - 0.72) / 0.28) + 0.3 * Math.abs(s) * 2 * t);
  const petal = (panjang, lebar, nv) => kelopak({ panjang, lebar, bentuk: 'lancip', lengkung: 0.5, ujung: 0.35, cekung: 0.4, nu: d(8), nv: d(nv), warna: warnaKelopak, tepi: 0.4, urat: 0.12 });
  const A = lingkaran(petal(0.82, 0.44, 16), { nama: 'kelopakA', jumlah: 8, tegak: 0.3, jari: 0.11, y: 0.03, acak: 0.6 });
  const B = lingkaran(petal(0.76, 0.4, 16), { nama: 'kelopakB', jumlah: 8, tegak: 0.68, jari: 0.095, y: 0.05, geser: TAU / 16, acak: 0.6 });
  const C = lingkaran(petal(0.64, 0.32, 14), { nama: 'kelopakC', jumlah: 7, tegak: 1.05, jari: 0.075, y: 0.07, geser: 0.2, acak: 0.5 });

  // Daun bundar beriak dengan urat memancar; dua helai di tangkai pendek.
  const urat = (a) => { const q = ((a * 18) / TAU) % 1; return Math.min(q, 1 - q); };
  const daun = putaran((t) => [0.46 * t, 0.11 * t * t], { nt: d(14), nr: d(36), riak: (a, t) => 0.018 * Math.sin(a * 9) * t, warna: (t, a) => campur(campur(hijauTua, hijau, halus(t * 1.4)), hijauMuda, urat(a) < 0.06 ? 0.45 : 0), pijar: (t, a) => (urat(a) < 0.05 ? 0.3 * t : 0) + 0.25 * halus((t - 0.9) / 0.1) });
  const letakDaun = [{ pos: [0.4, 0.44, 0.08], r: [0.22, 0.4, -0.18], s: 1 }, { pos: [-0.36, 0.3, -0.16], r: [-0.12, -0.6, 0.22], s: 0.78 }];
  const tangkai = new Permukaan();
  letakDaun.forEach((l) => tangkai.tambah(tabung((t) => [l.pos[0] * t * t, l.pos[1] * t, l.pos[2] * t * t], (t) => 0.022 - 0.008 * t, { nt: d(10), nr: d(8), warna: (t) => campur(hijauTua, hijau, t) })));

  // Riak air di permukaan: dua cincin tipis bercahaya.
  const cincin = (r) => putaran((t) => [r - 0.035 + 0.035 * t, 0.004], { nt: 1, nr: d(48), warna: biru, pijar: (t) => 0.9 * Math.sin(t * Math.PI) });

  const aksesori = [
    { nama: 'dasar', induk: 'kepala', lokal: true, pos: [0, -0.01, 0], mesh: dasar, material: 'badan' },
    { nama: 'biji', induk: 'kepala', lokal: true, pos: [0, 0, 0], mesh: biji.mesh(), material: 'badan' },
    { nama: 'benangSari', induk: 'kepala', lokal: true, pos: [0, 0, 0], mesh: sari.mesh(), material: 'badan' },
    ...A, ...B, ...C,
    ...letakDaun.map((l, i) => ({ nama: `daun${i}`, induk: 'akar', lokal: true, pos: l.pos, r: l.r, s: [l.s, l.s, l.s], mesh: daun, material: 'kelopak' })),
    { nama: 'tangkaiDaun', induk: 'akar', lokal: true, pos: [0, 0, 0], mesh: tangkai.mesh(), material: 'badan' },
    { nama: 'riak0', induk: 'akar', lokal: true, pos: [0, 0, 0], mesh: cincin(0.32), material: 'kaca' },
    { nama: 'riak1', induk: 'akar', lokal: true, pos: [0, 0, 0], mesh: cincin(0.5), material: 'kaca' },
  ];

  const diam = (t) => {
    const a = t * TAU, napas = 0.035 * Math.sin(a);
    return {
      ...goyang(t, { ruas: 3, kuat: 0.8 }),
      ...buka(A, napas, 1, 0.01), ...buka(B, napas * 0.8, 1, 0.01), ...buka(C, napas * 0.6, 1, 0.01),
      daun0: { r: [0.02 * Math.sin(a + 1), 0, 0.02 * Math.cos(a) ] }, daun1: { r: [0.02 * Math.sin(a + 2.5), 0, 0.015 * Math.cos(a + 1)] },
      riak0: { s: [1 + 0.08 * Math.sin(a), 1, 1 + 0.08 * Math.sin(a)] }, riak1: { s: [1 + 0.06 * Math.sin(a + 2), 1, 1 + 0.06 * Math.sin(a + 2)] },
    };
  };
  // Mekar Fajar: kelopak membuka lebar dari dalam ke luar, dasar bunga naik sedikit, riak meluas.
  const mekar = (t) => {
    const w = puncak(t, 0.32, 0.68), wC = puncak(Math.min(1, t * 1.15), 0.26, 0.66), wA = puncak(Math.max(0, t - 0.06), 0.3, 0.7);
    return tumpuk(diam(t), {
      ...buka(A, 0.32, wA, 0.03), ...buka(B, 0.5, w, 0.03), ...buka(C, 0.75, wC, 0.03),
      kepala: { r: [-0.1 * w, 0, 0], t: [0, 0.04 * w, 0] },
      riak0: { s: [1 + 0.9 * w, 1, 1 + 0.9 * w] }, riak1: { s: [1 + 0.6 * w, 1, 1 + 0.6 * w] },
    }, 1);
  };

  return {
    nama: 'Teratai', rangka, badan: [{ mesh: batang, material: 'badan' }], aksesori,
    material: { badan: { kasar: 0.6, logam: 0 }, kelopak: { kasar: 0.5, logam: 0, duaSisi: true }, kaca: { kasar: 0.1, logam: 0, opasitas: 0.55, duaSisi: true } },
    animasi: [{ nama: 'Idle', detik: 5, pose: diam }, { nama: 'MekarFajar', detik: 4.2, pose: mekar }],
  };
}
