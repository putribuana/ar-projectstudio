// Dahlia (Dahlia pinnata): satu kepala besar berisi 134 kelopak tergulung yang
// tersusun spiral Fibonacci (sudut emas), kuning di pusat → jingga → magenta
// berpijar di tepi; cawan seludang hijau, batang tebal, dan tiga daun majemuk bergerigi.
import { Permukaan, buka, campur, halus, heks, jepit, kelopak, lerp, lingkaran, puncak, putaran, rangkaBatang, TAU } from '../lib/bunga.mjs';

const kuning = heks('#FFD95A'), krem = heks('#FFF1B0'), jingga = heks('#FF7A3D'), magenta = heks('#FF2E88'), merahTua = heks('#B8164F');
const hijauTua = heks('#2D6A3E'), hijau = heks('#4F9B52'), hijauMuda = heks('#9BD77E');
const EMAS = Math.PI * (3 - Math.sqrt(5)); // sudut emas ≈ 137,508°
// Kelopak dibagi enam pita menurut f = i/(N−1): tiap pita berbagi satu mesh, simpulnya hanya beda skala dan putaran.
const N = 134, PITA = [[0, 0.06], [0.06, 0.16], [0.16, 0.32], [0.32, 0.52], [0.52, 0.75], [0.75, 1.001]];

/** Jenjang warna kepala: 0 kuning (pusat) → 0,45 jingga → 1 magenta (ujung terluar). */
const jenjang = (g) => (g < 0.45 ? campur(kuning, jingga, halus(g / 0.45)) : campur(jingga, magenta, halus((g - 0.45) / 0.55)));

// ---- pengganti tabung()/bola() pustaka: tabung pustaka menulis normal nol (bingkai dibulatkan per cincin) dan bola pustaka menghadap ke dalam ----
const kurang = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const satuan = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, fn = (v, bawaan) => (typeof v === 'function' ? v : () => v ?? bawaan);
/** Tabung sepanjang jalur(t) dengan bingkai yang diinterpolasi antar cincin, sehingga normalnya benar dan menghadap ke luar. */
function tabungHalus(jalur, jari, { nt = 12, nr = 8, warna = [1, 1, 1], pijar = 0, tulang = null, urutan = null, tutup = true } = {}) {
  const J = fn(jari, 0.02), W = fn(warna, [1, 1, 1]), P = fn(pijar, 0), Tl = tulang ? fn(tulang, null) : null, bingkai = []; let Nn = null;
  for (let j = 0; j <= nt; j++) {
    const t = j / nt, c = jalur(t), T = satuan(kurang(jalur(Math.min(1, t + 1e-3)), jalur(Math.max(0, t - 1e-3))));
    if (!Nn) { const acu = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; Nn = satuan(silang(acu, T)); } else Nn = satuan(kurang(Nn, T.map((v) => v * (Nn[0] * T[0] + Nn[1] * T[1] + Nn[2] * T[2]))));
    bingkai.push({ c, N: Nn, B: silang(T, Nn), T });
  }
  const di = (v) => { const x = jepit(v, 0, 1) * nt, i = Math.min(nt - 1, Math.floor(x)), w = x - i, a = bingkai[i], b = bingkai[i + 1], L = (p, q) => p.map((pv, k) => pv + (q[k] - pv) * w); return { c: L(a.c, b.c), N: L(a.N, b.N), B: L(a.B, b.B) }; };
  const titik = (b, a, r) => [b.c[0] + r * (Math.cos(a) * b.N[0] + Math.sin(a) * b.B[0]), b.c[1] + r * (Math.cos(a) * b.N[1] + Math.sin(a) * b.B[1]), b.c[2] + r * (Math.cos(a) * b.N[2] + Math.sin(a) * b.B[2])];
  const p = new Permukaan();
  p.patch((u, v) => titik(di(v), u * TAU, J(v)), nr, nt, { tutupU: true, warna: (u, v) => W(v, u), pijar: (u, v) => P(v, u), tulang: Tl ? (u, v) => Tl(v) : null });
  if (tutup) for (const [v, arah] of [[1, 1], [0, -1]]) {
    const b = bingkai[v * nt], r = J(v), awal = p.nor.length; if (r < 1e-4) continue;
    p.patch((uu, vv) => titik(b, uu * TAU * arah, r * (1 - vv)), nr, 2, { tutupU: true, warna: W(v, 0), pijar: P(v, 0), tulang: Tl ? Tl(v) : null });
    for (let i = awal; i < p.nor.length; i += 3) [p.nor[i], p.nor[i + 1], p.nor[i + 2]] = b.T.map((x) => x * arah); // tutup rata: pusatnya runcing, normal hitungan jadi nol
  }
  return p.mesh(tulang ? urutan : null);
}
/** Goyangan batang seperti goyang() pustaka, tetapi semua sukunya berperiode satu siklus (goyang() memakai sin(a/2) sehingga tak mulus saat berulang). */
function goyangMulus(t, { ruas = 3, kuat = 1 } = {}) {
  const pose = {}, a = t * TAU;
  for (let i = 1; i <= ruas; i++) pose[`batang${i}`] = { r: [0.02 * kuat * Math.sin(a + i * 0.7), 0.012 * kuat * Math.sin(a + i), 0.028 * kuat * Math.cos(a + i * 0.9)] };
  pose.kepala = { r: [0.025 * kuat * Math.sin(a + 2.3), 0.04 * kuat * Math.sin(a + 1), 0.02 * kuat * Math.cos(a + 1.1)] };
  return pose;
}
/** Mengganti normal nol (puncak runcing permukaan putar) dengan n(x, y, z). */
const isiNormalNol = (m, n) => { for (let i = 0; i < m.nor.length; i += 3) if (Math.hypot(m.nor[i], m.nor[i + 1], m.nor[i + 2]) < 0.5) [m.nor[i], m.nor[i + 1], m.nor[i + 2]] = n(m.pos[i], m.pos[i + 1], m.pos[i + 2]); return m; };
/** Bola/elipsoid dengan normal menghadap ke luar. */
function bolaLuar(r, { ruas = 10, warna = [1, 1, 1], pijar = 0 } = {}) {
  const R = Array.isArray(r) ? r : [r, r, r], p = new Permukaan();
  p.patch((u, v) => { const a = u * TAU, b = v * Math.PI; return [R[0] * Math.sin(b) * Math.cos(a), R[1] * Math.cos(b), -R[2] * Math.sin(b) * Math.sin(a)]; }, ruas, Math.ceil(ruas / 2), { tutupU: true, warna, pijar, balik: true });
  for (let i = 0; i < p.nor.length; i += 3) [p.nor[i], p.nor[i + 1], p.nor[i + 2]] = satuan([p.pos[i] / R[0] ** 2, p.pos[i + 1] / R[1] ** 2, p.pos[i + 2] / R[2] ** 2]); // kutub bola kecil: normal analitik
  return p.mesh();
}

export default function ({ detail = 1 }) {
  const d = (n) => Math.max(3, Math.round(n * (0.5 + 0.5 * detail)));
  const T = 0.9;
  const rangka = rangkaBatang({ tinggi: T, ruas: 3, jalur: (t) => [0.04 * Math.sin(t * 2.2), T * t, 0.06 * t * t] });

  // Batang tebal berkulit, agak condong ke depan di puncaknya.
  const batang = tabungHalus(rangka.jalur, (t) => 0.034 - 0.01 * t, { nt: d(18), nr: d(12), warna: (t) => campur(hijauTua, hijau, 0.3 + 0.5 * t), tulang: rangka.bobot, urutan: rangka.urutan });

  // Ukuran, sudut tegak, jarak dari sumbu, dan tinggi pangkal kelopak sebagai fungsi f: 0 pusat … 1 tepi.
  const panjang = (f) => 0.13 + 0.31 * Math.pow(f, 0.75), lebar = (f) => 0.07 + 0.1 * Math.pow(f, 0.75);
  const tegak = (f) => 1.5 - 1.25 * Math.pow(f, 0.7), jari = (f) => 0.035 + 0.125 * Math.sqrt(f), tinggi = (f) => 0.015 + 0.22 * Math.pow(1 - f, 1.2);
  // Pita dalam: helai tumpul tergulung rapat (bunga tabung yang mengatup); pita luar: lancip, lebih rebah, ujungnya sedikit melengkung balik.
  const meshPita = PITA.map(([a, z], b) => {
    const fm = (a + z) / 2, dalam = b < 2;
    return kelopak({ panjang: panjang(fm), lebar: lebar(fm), bentuk: dalam ? 'bulat' : 'lancip', lengkung: b < 3 ? 0.35 : 0.15, ujung: b < 3 ? 0.1 : -0.1, cekung: 0.85 - 0.55 * fm, nu: d(14), nv: d(22),
      warna: (u, v, s, t) => campur(campur(jenjang(jepit(0.55 * fm + 0.45 * halus(t), 0, 1)), krem, 0.35 * (1 - t) * (1 - 4 * s * s)), merahTua, (0.4 * Math.abs(s) * 2 * t + 0.3 * halus(t)) * fm),
      pijar: (u, v, s, t) => (0.15 + 0.4 * fm) * halus((t - 0.6) / 0.4), tepi: 0.1 });
  });
  const perPita = PITA.map(() => []), semuaKelopak = [];
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), b = PITA.findIndex(([a, z]) => f >= a && f < z), fm = (PITA[b][0] + PITA[b][1]) / 2, a = i * EMAS, s = panjang(f) / panjang(fm);
    const acak1 = Math.sin(i * 12.9898) * 0.5, acak2 = Math.cos(i * 78.233) * 0.5;
    const k = { nama: `kelopak${i}`, induk: 'pusaran', lokal: true, pos: [Math.sin(a) * jari(f), tinggi(f), Math.cos(a) * jari(f)], r: [-(tegak(f) + (0.02 + 0.05 * f) * acak1), a, (0.03 + 0.07 * f) * acak2], s: [s, s, s], mesh: meshPita[b], material: 'kelopak', tegak: tegak(f) };
    perPita[b].push(k); semuaKelopak.push(k);
  }

  // Pusat: kubah kecil berisi bunga tabung kuning yang berpijar.
  const pusat = new Permukaan();
  pusat.tambah(isiNormalNol(putaran((t) => [0.06 * Math.cos((t * Math.PI) / 2), 0.07 * Math.sin((t * Math.PI) / 2)], { nt: d(8), nr: d(20), warna: campur(kuning, jingga, 0.5), pijar: 0.2 }), () => [0, 1, 0]));
  for (let j = 0; j < 40; j++) {
    const fj = (j + 0.5) / 40, rr = 0.055 * Math.sqrt(fj), aa = j * EMAS, fi = Math.asin(Math.min(1, rr / 0.06));
    pusat.tambah(bolaLuar([0.011, 0.016, 0.011], { ruas: d(8), warna: campur(krem, kuning, fj), pijar: 0.85 }), { pos: [Math.cos(aa) * rr, 0.068 * Math.cos(fi), -Math.sin(aa) * rr] });
  }
  // Bantalan: kerucut pengisi di bawah kelopak supaya tak ada rongga yang terlihat dari samping.
  const bantalan = putaran((t) => [0.19 - 0.15 * halus(t), 0.03 + 0.17 * t], { nt: d(8), nr: d(24), warna: (t) => campur(merahTua, jingga, 0.3 + 0.5 * t) });

  // Cawan seludang hijau menutup ujung batang, dengan sembilan helai seludang menjulur di bawah kelopak terluar.
  const cawan = putaran((t) => (t < 0.7 ? [0.03 + 0.17 * halus(t / 0.7), -0.06 + 0.1 * (t / 0.7)] : [0.2 - 0.04 * ((t - 0.7) / 0.3), 0.04 + 0.025 * Math.sin((((t - 0.7) / 0.3) * Math.PI) / 2)]),
    { nt: d(10), nr: d(28), warna: (t) => campur(hijauTua, hijau, t), pijar: (t) => 0.15 * halus((t - 0.8) / 0.2) });
  const helaiSeludang = kelopak({ panjang: 0.22, lebar: 0.08, bentuk: 'lancip', lengkung: 0.1, ujung: -0.12, cekung: 0.35, nu: d(6), nv: d(10), warna: [hijauTua, hijau], tepi: 0.15 });
  const seludang = lingkaran(helaiSeludang, { nama: 'seludang', jumlah: 9, tegak: 0, jari: 0.14, y: 0, induk: 'kepalaBunga', acak: 0.4 });

  // Daun majemuk menyirip: helai ujung lebar dan dua pasang helai samping bergerigi, berbagi satu mesh untuk tiga daun.
  const warnaDaun = (u, v, s, t) => campur(campur(hijauTua, hijau, 0.3 + 0.4 * halus(t) + 0.3 * Math.abs(s) * 2), hijauMuda, 0.25 * halus((t - 0.6) / 0.4) + 0.2 * halus((Math.abs(s) - 0.35) / 0.15));
  const helai = (panjang, lebar) => kelopak({ panjang, lebar, bentuk: 'bulat', lengkung: -0.22, ujung: -0.06, cekung: 0.1, gelombang: 0.08, nGelombang: 9, nu: d(10), nv: d(18), warna: warnaDaun, urat: 0.12, tepi: 0.04 });
  const daun = new Permukaan();
  daun.tambah(helai(0.34, 0.24), { pos: [0, 0, 0.26] });
  for (const [z, sisi, sk] of [[0.19, 1, 0.9], [0.19, -1, 0.9], [0.08, 1, 0.78], [0.08, -1, 0.78]]) daun.tambah(helai(0.28, 0.2), { pos: [0, 0, z], r: [0.15, sisi * 1.05, -sisi * 0.25], s: sk });
  daun.tambah(tabungHalus((t) => [0, 0.002, 0.28 * t], (t) => 0.011 - 0.004 * t, { nt: d(6), nr: d(7), warna: hijau }));
  const daunMesh = daun.mesh();
  const letakDaun = [{ t: 0.3, arah: 0.95, s: 1.05, roll: 0.15 }, { t: 0.48, arah: -2.25, s: 0.95, roll: -0.12 }, { t: 0.62, arah: 2.7, s: 0.85, roll: 0.1 }];
  const sendiDi = (t) => `batang${Math.min(3, Math.floor(t * 3) + 1)}`;
  const tangkai = [], daunSimpul = [];
  letakDaun.forEach((l, i) => {
    const induk = sendiDi(l.t), J = rangka.sendi[induk].pos, C = rangka.jalur(l.t).map((v, q) => v - J[q]);
    const P = [C[0] + 0.09 * Math.sin(l.arah), C[1] + 0.035, C[2] + 0.09 * Math.cos(l.arah)];
    tangkai.push({ nama: `tangkai${i}`, induk, lokal: true, pos: [0, 0, 0], material: 'badan',
      mesh: tabungHalus((t) => [lerp(C[0], P[0], t), lerp(C[1], P[1], t) + 0.012 * Math.sin(Math.PI * t), lerp(C[2], P[2], t)], (t) => 0.014 - 0.004 * t, { nt: d(6), nr: d(7), warna: (t) => campur(hijauTua, hijau, 0.3 + 0.4 * t) }) });
    daunSimpul.push({ nama: `daun${i}`, induk, lokal: true, pos: P, r: [-0.42, l.arah, l.roll], s: [l.s, l.s, l.s], mesh: daunMesh, material: 'kelopak' });
  });

  // Kepala menunduk ke arah penonton; 'pusaran' adalah simpul pemutar seluruh spiral kelopak.
  const aksesori = [
    { nama: 'kepalaBunga', induk: 'kepala', lokal: true, pos: [0, 0, 0], r: [0.5, 0, 0] },
    { nama: 'cawan', induk: 'kepalaBunga', lokal: true, pos: [0, 0, 0], mesh: cawan, material: 'kelopak' },
    ...seludang,
    { nama: 'pusaran', induk: 'kepalaBunga', lokal: true, pos: [0, 0, 0] },
    { nama: 'bantalan', induk: 'pusaran', lokal: true, pos: [0, 0, 0], mesh: bantalan, material: 'badan' },
    { nama: 'pusat', induk: 'pusaran', lokal: true, pos: [0, 0.165, 0], mesh: pusat.mesh(), material: 'badan' },
    ...semuaKelopak,
    ...tangkai, ...daunSimpul,
  ];

  const diam = (t) => {
    const a = t * TAU, pose = goyangMulus(t, { ruas: 3, kuat: 0.7 });
    perPita.forEach((p, b) => Object.assign(pose, buka(p, 0.04 * Math.sin(a + b * 0.7), 1, 0.006)));
    pose.pusaran = { r: [0, 0.012 * Math.sin(a), 0] }; pose.kepalaBunga = { r: [0.02 * Math.sin(a + 1), 0, 0.015 * Math.sin(a)] };
    pose.pusat = { s: [1 + 0.03 * Math.sin(a), 1 + 0.03 * Math.sin(a), 1 + 0.03 * Math.sin(a)] };
    letakDaun.forEach((l, i) => { pose[`daun${i}`] = { r: [0.025 * Math.sin(a + i * 2.1), 0, 0.02 * Math.cos(a + i * 1.3)] }; });
    return pose;
  };
  // Pusaran: kepala berputar satu putaran penuh pada porosnya sambil mendongak, kelopak membuka dan sedikit membesar
  // bergelombang dari pusat ke tepi, lalu semuanya kembali ke pose diam.
  // Semua gerak ditambahkan di atas pose diam, jadi awal dan akhir klip persis sama dengan Idle (putaran 2π ≡ 0).
  const pusaran = (t) => {
    const w = puncak(t, 0.3, 0.62), pose = diam(t);
    pose.pusaran = { r: [0, pose.pusaran.r[1] + TAU * halus(t), 0] }; pose.kepalaBunga = { r: [pose.kepalaBunga.r[0] - 0.32 * w, 0, pose.kepalaBunga.r[2]] }; pose.pusat = { s: pose.pusat.s.map((v) => v * (1 + 0.3 * w)) };
    perPita.forEach((p, b) => {
      const wb = puncak(jepit((t - 0.05 * b) / 0.75, 0, 1), 0.34, 0.6), sudut = lerp(0.9, 0.2, b / 5);
      p.forEach((k, i) => { pose[k.nama] = { r: [pose[k.nama].r[0] + (sudut + 0.03 * Math.sin(i * 1.7)) * wb, 0, 0], s: k.s.map((v) => v * (1 + 0.1 * wb)) }; });
    });
    return pose;
  };

  return {
    nama: 'Dahlia', rangka, badan: [{ mesh: batang, material: 'badan' }], aksesori,
    material: { badan: { kasar: 0.6, logam: 0 }, kelopak: { kasar: 0.5, logam: 0, duaSisi: true } },
    animasi: [{ nama: 'Idle', detik: 5, pose: diam }, { nama: 'Pusaran', detik: 4.4, pose: pusaran }],
  };
}
