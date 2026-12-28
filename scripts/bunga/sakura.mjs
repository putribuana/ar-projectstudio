// Sakura (Prunus serrulata): dahan cokelat gelap naik diagonal dari kiri bawah dengan
// empat ranting, ±54 bunga lima kelopak bertakik (satu mesh dipakai bersama), kuncup
// merah muda, dan kelopak lepas yang berguguran berputar saat klip HujanKelopak.
import { Permukaan, bola, campur, halus, heks, jepit, matriksPutar, puncak, putaran, rangkaBatang, tabung, tumpuk, TAU } from '../lib/bunga.mjs';

const kulitTua = heks('#4A2E24'), kulitMuda = heks('#6B4634'), kayu = heks('#B08968'), kayuTua = heks('#7A5438'), tangkai = heks('#7A4238'), tangkaiMuda = heks('#A0584C');
const putihMuda = heks('#FFE6EE'), merahMuda = heks('#FFB7CF'), pekat = heks('#FF5E9C'), magenta = heks('#E8407F'), magentaTua = heks('#B8285A'), krem = heks('#FFE9A8'), benang = heks('#F6BFD2');

// ---------- alat kecil: acak tetap, vektor, dan arah simpul ----------
const acak = (i, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233 + 0.731) * 43758.5453; return x - Math.floor(x); };
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const jumlah = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const basis = (D) => { const acu = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], N = norm(silang(acu, D)); return [N, silang(D, N)]; };
const singgung = (f, t) => norm(jumlah(f(Math.min(1, t + 1e-3)), f(Math.max(0, t - 1e-3)), -1));
const kaliM = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const eulerYXZ = (M) => { const x = Math.asin(-jepit(M[1][2], -1, 1)); return Math.abs(M[1][2]) < 0.9999999 ? [x, Math.atan2(M[0][2], M[2][2]), Math.atan2(M[1][0], M[1][1])] : [x, Math.atan2(-M[2][0], M[0][0]), 0]; };
/** Euler YXZ agar sumbu +Y lokal mengarah ke d (satuan); guling = putaran di sekitar sumbu itu. */
const arahKe = (d, guling = 0) => { const rx = Math.acos(jepit(d[1], -1, 1)), ry = Math.atan2(d[0], d[2]); return guling ? eulerYXZ(kaliM(matriksPutar([rx, ry, 0]), matriksPutar([0, guling, 0]))) : [rx, ry, 0]; };

// Dahan utama: dari kiri bawah ke kanan atas, sedikit melengkung dan berkelok di kedalaman.
const JALUR = (t) => [-0.75 + 1.3 * t + 0.1 * Math.sin(Math.PI * t), 0.05 + 1.48 * t - 0.1 * Math.sin(Math.PI * t), 0.1 * t + 0.05 * Math.sin(TAU * t)];
const JARI = (t) => 0.058 * (1 - 0.82 * Math.pow(t, 1.2)) + 0.003 * Math.sin(t * 37);
/** Sendi dominan rangka untuk parameter dahan t (mengikuti bobot kulit rangkaBatang). */
const sendiUntuk = (t) => { const x = jepit(t, 0, 0.9999) * 3, i = Math.floor(x), w = halus(x - i), nama = (q) => (q >= 3 ? 'kepala' : `batang${q + 1}`); return w < 0.5 ? nama(i) : nama(i + 1); };
// Ranting: t0 di dahan, arah, panjang, tekukan (t²), gugus bunga [posisi di ranting, jumlah], kuncup di posisi ranting.
const RANTING = [
  { t0: 0.2, arah: [-0.42, 0.8, 0.25], panjang: 0.46, tekuk: [-0.02, 0.1, 0.06], jari: 0.02, gugus: [[0.45, 3], [0.75, 3], [1, 4]], kuncup: [0.3, 0.62] },
  { t0: 0.44, arah: [0.75, 0.2, 0.5], panjang: 0.5, tekuk: [0.02, -0.08, 0.08], jari: 0.021, gugus: [[0.42, 3], [0.74, 3], [1, 4]], kuncup: [0.24, 0.6] },
  { t0: 0.62, arah: [0.05, 0.75, -0.55], panjang: 0.42, tekuk: [0.06, 0.08, 0], jari: 0.019, gugus: [[0.46, 3], [0.76, 3], [1, 4]], kuncup: [0.28, 0.62] },
  { t0: 0.84, arah: [0.8, 0.5, 0.3], panjang: 0.32, tekuk: [0, 0.06, 0.06], jari: 0.017, gugus: [[0.5, 3], [0.82, 3], [1, 4]], kuncup: [0.3, 0.68] },
];
const GUGUS_DAHAN = [[0.3, 3], [0.52, 3], [0.72, 3], [0.99, 4]], KUNCUP_DAHAN = [0.55, 0.9, 1];
// Kelopak lepas yang melayang di sekitar dahan (induk akar).
const LEPAS = [[-0.42, 0.95, 0.3], [0.05, 0.48, 0.34], [0.5, 1.05, 0.3], [-0.6, 0.42, -0.1], [0.28, 1.5, 0.15], [-0.12, 1.25, -0.2], [0.62, 0.7, 0.08], [-0.25, 1.4, 0.22]];

// Warna kelopak: pangkal magenta cepat memutih, ujung merah muda dengan tepi lebih pekat.
const warnaKelopak = (s, t) => { const c = campur(campur(magenta, campur(putihMuda, merahMuda, 0.75), halus(t / 0.3)), merahMuda, halus((t - 0.3) / 0.7)); return campur(c, pekat, 0.5 * halus((t - 0.62) / 0.38) * halus((Math.abs(s) - 0.12) / 0.3)); };
const pijarKelopak = (s, t) => 0.15 * (1 - halus(t / 0.22)) + 0.08 * Math.exp(-(s * s) / 0.004) * (1 - t) + 0.06 * halus((Math.abs(s) - 0.3) / 0.2) * t;

export default function ({ detail = 1 }) {
  const d = (n) => Math.max(3, Math.round(n * (0.5 + 0.5 * detail)));
  const rangka = rangkaBatang({ ruas: 3, jalur: JALUR });

  // Dahan berkulit: cokelat gelap bergurat memanjang, mengecil ke ujung, melentur ikut rangka.
  const dahan = tabung(JALUR, JARI, { nt: d(60), nr: d(16), warna: (t, u) => campur(kulitTua, kulitMuda, jepit(0.12 + 0.45 * t + 0.25 * Math.sin(u * TAU * 5 + t * 40), 0, 1)), tulang: rangka.bobot, urutan: rangka.urutan });
  // Ujung potongan dahan: lingkar tahun kayu, sedikit berpijar.
  const T0 = singgung(JALUR, 0);
  const potongan = putaran((t) => [0.059 * t, 0], { nt: 1, nr: d(18), warna: (t) => campur(kayu, kayuTua, 0.5 + 0.5 * Math.sin(t * 26)), pijar: (t) => 0.12 * (1 - t) });

  /** Kelopak sakura: lebar, pangkal menyempit, ujung berlekuk hati (takik di tengah, sudut membulat). */
  const kelopakSakura = (panjang, lebar, nu, nv) => {
    const prof = (t) => Math.pow(Math.sin(Math.PI * (0.06 + 0.86 * t)), 0.5);
    const f = (u, v) => { const s = u - 0.5, w = prof(v), tarik = halus((v - 0.65) / 0.35) * (0.16 * Math.exp(-(s * s) / 0.018) + 0.12 * Math.pow(2 * Math.abs(s), 3));
      return [s * lebar * w, panjang * (0.28 * v * v + 0.12 * v * v * v * v) + 0.16 * lebar * 4 * s * s * (0.3 + 0.7 * w) - 0.02 * panjang * tarik, panjang * (v - tarik)]; };
    const p = new Permukaan();
    p.patch(f, nu, nv, { warna: (u, v) => warnaKelopak(u - 0.5, v), pijar: (u, v) => pijarKelopak(u - 0.5, v) });
    return p.mesh();
  };

  // Satu mesh bunga: tangkai pendek, kelopak tambahan magenta, lima kelopak, sembilan benang sari berujung krem bercahaya, putik.
  const meshBunga = (() => {
    const p = new Permukaan(), kel = kelopakSakura(0.105, 0.09, d(8), d(16));
    p.tambah(tabung((t) => [0.012 * Math.sin(Math.PI * t), 0.085 * t, 0], (t) => 0.0045 - 0.001 * t, { nt: d(4), nr: d(7), warna: (t) => campur(tangkai, tangkaiMuda, t), tutup: false }));
    p.tambah(putaran((t) => [0.005 + 0.021 * Math.pow(t, 0.7), 0.066 + 0.036 * t], { nt: d(4), nr: d(12), warna: (t) => campur(magentaTua, magenta, t), pijar: (t) => 0.3 * t }));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, tegak = 0.3 + (k % 2) * 0.12 + 0.04 * Math.sin(k * 3.1), s = 0.96 + 0.05 * Math.sin(k * 1.7); p.tambah(kel, { pos: [Math.sin(a) * 0.011, 0.097, Math.cos(a) * 0.011], r: [-tegak, a, 0.06 * Math.cos(k * 2.3)], s }); }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + 0.2, r1 = 0.03 + 0.008 * Math.sin(k * 2.1), h = 0.06 + 0.012 * Math.cos(k * 1.3), jl = (t) => [Math.sin(a) * (0.003 + r1 * t), 0.1 + h * t - 0.015 * t * t, Math.cos(a) * (0.003 + r1 * t)];
      p.tambah(tabung(jl, 0.003, { nt: d(4), nr: d(5), warna: benang, pijar: 0.1, tutup: false }));
      p.tambah(bola(0.0062, { ruas: d(6), warna: krem, pijar: 0.7 }), { pos: jl(1) });
    }
    p.tambah(tabung((t) => [0, 0.1 + 0.075 * t, 0], 0.0032, { nt: 2, nr: d(5), warna: benang, pijar: 0.1, tutup: false }));
    p.tambah(bola(0.0065, { ruas: d(6), warna: pekat, pijar: 0.6 }), { pos: [0, 0.175, 0] });
    return p.mesh();
  })();
  // Satu mesh kuncup: tangkai, kelopak tambahan yang membungkus, bulat lonjong magenta memerah muda di ujung.
  const meshKuncup = (() => {
    const p = new Permukaan();
    p.tambah(tabung((t) => [0.008 * Math.sin(Math.PI * t), 0.05 * t, 0], 0.004, { nt: d(3), nr: d(7), warna: (t) => campur(tangkai, tangkaiMuda, t), tutup: false }));
    p.tambah(putaran((t) => [0.004 + 0.021 * Math.pow(t, 0.6), 0.045 + 0.03 * t], { nt: d(5), nr: d(12), warna: (t) => campur(magentaTua, magenta, t), pijar: (t) => 0.25 * t }));
    p.tambah(bola([0.02, 0.03, 0.02], { ruas: d(12), warna: (u, v) => campur(merahMuda, magenta, halus((v - 0.35) / 0.6)), pijar: (u, v) => 0.3 * (1 - halus(v / 0.5)) }), { pos: [0, 0.08, 0] });
    return p.mesh();
  })();
  const meshLepas = kelopakSakura(0.1, 0.086, d(8), d(16));

  // ---------- penempatan: gugus bunga dan kuncup di ranting serta dahan ----------
  const bunga = [], kuncup = [], ranting = [];
  const taruhGugus = (C, D, rr, n, sendi, u) => {
    const [N, B] = basis(D), awal = acak(bunga.length, 9) * TAU;
    for (let k = 0; k < n; k++) {
      const i = bunga.length, phi = awal + (k / n) * TAU + (acak(i, 1) - 0.5) * 0.8, radial = jumlah(N.map((v) => v * Math.cos(phi)), B.map((v) => v * Math.sin(phi)));
      const arah = norm(jumlah(jumlah(jumlah(radial, D, 0.35 + 0.3 * acak(i, 2)), [0, 1, 0], 0.25), [0, 0, 1], 0.35 * acak(i, 3)));
      const pos = jumlah(jumlah(C, radial, rr * 0.7), D, (k - (n - 1) / 2) * 0.028), s = 0.88 + 0.32 * acak(i, 4);
      bunga.push({ nama: `bunga${i}`, induk: sendi, pos, r: arahKe(arah, acak(i, 5) * TAU), s: [s, s, s], mesh: meshBunga, material: 'kelopak', u, fase: acak(i, 6) * TAU });
    }
  };
  const taruhKuncup = (C, D, rr, sendi, ujung = false) => {
    const i = kuncup.length, [N, B] = basis(D), phi = acak(i, 7) * TAU, radial = jumlah(N.map((v) => v * Math.cos(phi)), B.map((v) => v * Math.sin(phi)));
    const arah = ujung ? D : norm(jumlah(jumlah(radial, D, 0.6), [0, 1, 0], 0.3)), pos = ujung ? C : jumlah(C, radial, rr * 0.7), s = 0.8 + 0.4 * acak(i, 8);
    kuncup.push({ nama: `kuncup${i}`, induk: sendi, pos, r: arahKe(arah, acak(i, 2) * TAU), s: [s, s, s], mesh: meshKuncup, material: 'kelopak', fase: acak(i, 3) * TAU });
  };
  for (const R of RANTING) {
    const P0 = JALUR(R.t0), D0 = norm(R.arah), jr = (t) => jumlah(jumlah(P0, D0, R.panjang * t), R.tekuk, t * t), sendi = sendiUntuk(R.t0);
    const jari = (t) => R.jari * (1 - 0.72 * t);
    ranting.push({ sendi, mesh: tabung(jr, jari, { nt: d(18), nr: d(10), warna: (t, u) => campur(kulitTua, kulitMuda, jepit(0.25 + 0.4 * t + 0.2 * Math.sin(u * TAU * 3 + t * 20), 0, 1)) }) });
    for (const [tc, n] of R.gugus) taruhGugus(jr(tc), singgung(jr, tc), jari(tc), n, sendi, R.t0 + 0.1 * tc);
    for (const tk of R.kuncup) taruhKuncup(jr(tk), singgung(jr, tk), jari(tk), sendi);
    taruhKuncup(jr(1), singgung(jr, 1), 0, sendi, true);
  }
  for (const [tb, n] of GUGUS_DAHAN) taruhGugus(JALUR(tb), singgung(JALUR, tb), JARI(tb), n, sendiUntuk(tb), tb);
  for (const tb of KUNCUP_DAHAN) taruhKuncup(JALUR(tb), singgung(JALUR, tb), JARI(tb), sendiUntuk(tb), tb >= 1);
  // Ranting yang satu sendi digabung jadi satu mesh (koordinat dunia; simpul di titik asal sendi).
  const perSendi = new Map();
  for (const r of ranting) { if (!perSendi.has(r.sendi)) perSendi.set(r.sendi, new Permukaan()); perSendi.get(r.sendi).tambah(r.mesh); }
  const simpulRanting = [...perSendi].map(([sendi, p]) => ({ nama: `ranting_${sendi}`, induk: sendi, pos: [0, 0, 0], mesh: p.mesh(), material: 'badan' }));
  const lepas = LEPAS.map((pos, i) => ({ nama: `lepas${i}`, induk: 'akar', lokal: true, pos, r: [acak(i, 11) * TAU, acak(i, 12) * TAU, acak(i, 13) * TAU], s: [1, 1, 1], mesh: meshLepas, material: 'kelopak', fase: acak(i, 14) * TAU }));

  const aksesori = [
    { nama: 'potongan', induk: 'batang1', lokal: true, pos: jumlah([0, 0, 0], T0, -0.004), r: arahKe(T0), mesh: potongan, material: 'kelopak' },
    ...simpulRanting, ...bunga, ...kuncup, ...lepas,
  ];

  // Ayunan dahan yang mulus berulang (hanya sin/cos dari t·TAU): tiap ruas melentur, kepala mengangguk.
  const ayun = (t, kuat) => { const a = t * TAU, pose = {}; for (let i = 1; i <= 3; i++) pose[`batang${i}`] = { r: [0.018 * kuat * Math.sin(a + i * 0.8), 0.01 * kuat * Math.cos(a + i * 1.3), 0.025 * kuat * Math.sin(a + i * 0.5 + 1)] }; pose.kepala = { r: [0.03 * kuat * Math.sin(a + 2), 0.02 * kuat * Math.cos(a + 1), 0.03 * kuat * Math.sin(a + 0.6)] }; return pose; };
  const diam = (t) => {
    const a = t * TAU, pose = ayun(t, 0.7);
    for (const b of bunga) pose[b.nama] = { r: [0.04 * Math.sin(a + b.fase), 0, 0.04 * Math.cos(a + b.fase * 0.7)] };
    for (const k of kuncup) pose[k.nama] = { r: [0.03 * Math.sin(a + k.fase), 0, 0.03 * Math.cos(a + k.fase)] };
    for (const l of lepas) pose[l.nama] = { t: [0, 0.012 * Math.sin(a + l.fase), 0.006 * Math.cos(a + l.fase)], r: [0.1 * Math.sin(a + l.fase), 0.08 * Math.cos(a + l.fase * 0.5), 0.1 * Math.sin(a + l.fase + 1)] };
    return pose;
  };
  // Hujan Kelopak: bunga berdenyut membesar bergelombang dari pangkal ke ujung dahan, kuncup menggembung,
  // kelopak lepas jatuh berputar lalu terbawa naik lagi, dahan berayun lebih kuat. Mulai dan berakhir di pose diam.
  const mekar = (t) => {
    const w = puncak(t, 0.3, 0.7), pose = tumpuk(diam(t), ayun(t, 2.4), w);
    for (const b of bunga) { const u0 = 0.32 * b.u, wb = puncak(jepit((t - u0) / (1 - u0), 0, 1), 0.3, 0.62), s = b.s[0] * (1 + 0.36 * wb); pose[b.nama] = { ...pose[b.nama], s: [s, s, s] }; }
    for (const k of kuncup) { const s = k.s[0] * (1 + 0.7 * puncak(t, 0.4, 0.66)); pose[k.nama] = { ...pose[k.nama], s: [s, s, s] }; }
    lepas.forEach((l, i) => {
      const d0 = 0.045 * i, e = jepit((t - d0) / (1 - d0), 0, 1), jatuh = puncak(e, 0.55, 0.78), h = halus(e), p = pose[l.nama];
      pose[l.nama] = { t: [p.t[0] + 0.14 * Math.sin(3 * Math.PI * e), p.t[1] - Math.min(0.7, l.pos[1] - 0.06) * jatuh, p.t[2] + 0.1 * Math.sin(TAU * e)], r: [p.r[0] + TAU * h, p.r[1] + 2 * TAU * h, p.r[2]] };
    });
    return pose;
  };

  return {
    nama: 'Sakura', rangka, badan: [{ mesh: dahan, material: 'badan' }], aksesori,
    material: { badan: { kasar: 0.85, logam: 0 }, kelopak: { kasar: 0.7, logam: 0, duaSisi: true } },
    animasi: [{ nama: 'Idle', detik: 5, pose: diam }, { nama: 'HujanKelopak', detik: 4.2, pose: mekar }],
  };
}
