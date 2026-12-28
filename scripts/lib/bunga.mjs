// Pustaka permukaan parametrik untuk bunga: kelopak, tabung (batang), permukaan
// putar (dasar bunga, putik, kuncup), serta rangka batang dan gerak dasar.
// Semua mesh berbentuk { pos, nor, col, pijar, idx, joints?, weights? } dan
// warna memakai RGB linear (lihat warna.mjs).
import { campur, heks } from './warna.mjs';

export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const halus = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const jepit = (v, a, b) => Math.min(b, Math.max(a, v));
/** Naik halus, ditahan, lalu turun; bernilai 0 di kedua ujung. */
export const puncak = (t, naik = 0.28, turun = 0.75) => halus(t / naik) * (1 - halus((t - turun) / (1 - turun)));
export { campur, heks };

const kurang = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const satuan = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const fungsi = (v, bawaan) => (typeof v === 'function' ? v : () => v ?? bawaan);

/** Matriks putar dari Euler [x, y, z] urutan YXZ (sama dengan penulis GLB). */
export function matriksPutar([x, y, z]) {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  // R = Ry * Rx * Rz
  const Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  const kali = (A, B) => A.map((r, i) => B[0].map((_, j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  return kali(Ry, kali(Rx, Rz));
}
const terapkan = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];

/**
 * Pengumpul permukaan halus. Tiap titik menyimpan warna, pijar, dan (opsional)
 * tulang: null, 'namaTulang', atau [['tulangA', bobot], ['tulangB', bobot]].
 */
export class Permukaan {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.pijar = []; this.idx = []; this.tulang = []; }

  /**
   * Petak parametrik f(u, v) → [x, y, z] dengan u, v di 0..1 dan nu × nv ruas.
   * Normal dihitung dari turunan f (n = ∂u × ∂v). Opsi: warna(u,v)|rgb,
   * pijar(u,v)|angka, tulang(u,v)|nama, tutupU (u melingkar), balik (muka dibalik).
   */
  patch(f, nu, nv, o = {}) {
    const warna = fungsi(o.warna, [1, 1, 1]), pijar = fungsi(o.pijar, 0), tulang = fungsi(o.tulang, null);
    const dasar = this.pos.length / 3, e = 1e-3, kolom = o.tutupU ? nu : nu + 1;
    const normal = (u, v) => {
      const du = kurang(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = kurang(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
      return silang(du, dv);
    };
    for (let i = 0; i < kolom; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, p = f(u, v);
      let n = normal(u, v);
      // Ujung yang menyempit jadi satu titik: pinjam normal dari sebelahnya.
      if (Math.hypot(n[0], n[1], n[2]) < 1e-9) n = normal(u, v < 0.5 ? v + 0.03 : v - 0.03);
      if (Math.hypot(n[0], n[1], n[2]) < 1e-9) n = normal(u < 0.5 ? u + 0.03 : u - 0.03, v);
      n = satuan(n); if (o.balik) n = [-n[0], -n[1], -n[2]];
      this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(...warna(u, v)); this.pijar.push(pijar(u, v)); this.tulang.push(tulang(u, v));
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = dasar + i * (nv + 1) + j, b = dasar + ((i + 1) % kolom) * (nv + 1) + j;
      if (o.balik) this.idx.push(a, a + 1, b + 1, a, b + 1, b); else this.idx.push(a, b + 1, a + 1, a, b, b + 1);
    }
    return this;
  }

  /** Menempelkan mesh lain dengan transformasi { pos, r (Euler YXZ), s } dan tulang opsional. */
  tambah(m, { pos = [0, 0, 0], r = [0, 0, 0], s = 1, tulang = null, warna = null, pijar = null } = {}) {
    const M = matriksPutar(r), S = Array.isArray(s) ? s : [s, s, s], dasar = this.pos.length / 3, n = m.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const p = terapkan(M, [m.pos[i * 3] * S[0], m.pos[i * 3 + 1] * S[1], m.pos[i * 3 + 2] * S[2]]);
      const q = satuan(terapkan(M, [m.nor[i * 3] / S[0], m.nor[i * 3 + 1] / S[1], m.nor[i * 3 + 2] / S[2]]));
      this.pos.push(p[0] + pos[0], p[1] + pos[1], p[2] + pos[2]); this.nor.push(...q);
      this.col.push(...(warna ?? [m.col[i * 3], m.col[i * 3 + 1], m.col[i * 3 + 2]])); this.pijar.push(pijar ?? m.pijar[i]); this.tulang.push(tulang);
    }
    for (let i = 0; i < m.idx.length; i++) this.idx.push(m.idx[i] + dasar);
    return this;
  }

  /** Mesh akhir. Dengan urutanTulang, bobot kulit ikut ditulis (titik tanpa tulang → tulang pertama). */
  mesh(urutanTulang = null) {
    const n = this.pos.length / 3;
    const m = { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), col: new Float32Array(this.col), pijar: new Float32Array(this.pijar), idx: new Uint32Array(this.idx) };
    if (!urutanTulang) return m;
    m.joints = new Uint8Array(n * 4); m.weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let t = this.tulang[i]; if (t == null) t = [[urutanTulang[0], 1]]; else if (typeof t === 'string') t = [[t, 1]];
      const jumlah = t.reduce((s, [, w]) => s + w, 0) || 1;
      t.slice(0, 4).forEach(([nama, w], q) => { const j = urutanTulang.indexOf(nama); if (j < 0) throw new Error(`Tulang tidak ada: ${nama}`); m.joints[i * 4 + q] = j; m.weights[i * 4 + q] = w / jumlah; });
    }
    return m;
  }
}

/** Menggabungkan beberapa mesh statis menjadi satu. */
export function gabung(...daftar) { const p = new Permukaan(); daftar.forEach((m) => p.tambah(m)); return p.mesh(); }

// ---------- profil lebar kelopak: t = 0 pangkal, 1 ujung ----------
export const PROFIL = {
  bulat: (t) => Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * t)), 0.7),
  lancip: (t) => Math.sin(Math.PI * Math.pow(t, 0.72)) * Math.pow(1 - t * 0.35, 0.5),
  lidah: (t) => (0.35 + 0.65 * Math.pow(Math.sin((Math.PI / 2) * Math.min(1, t * 1.25)), 1.6)) * (1 - halus((t - 0.84) / 0.16)),
  hati: (t) => Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * t)), 0.6) * (1 - 0.55 * halus((t - 0.86) / 0.14)),
  pita: (t) => 0.28 + 0.72 * Math.sin(Math.PI * Math.pow(t, 0.6)) * (1 - 0.6 * t),
};

/**
 * Kelopak kanonik: pangkal di titik asal, memanjang ke +Z, melebar di X,
 * melengkung ke +Y. Letakkan dengan simpul aksesori: pos di dasar bunga,
 * r = [-tegak, sudutPutar, 0]; tegak 0 = rebah mendatar, π/2 = tegak lurus.
 *   panjang, lebar       ukuran
 *   bentuk               nama di PROFIL atau fungsi t → 0..1
 *   lengkung             lengkung memanjang (positif = ujung naik), skala panjang
 *   ujung                lengkung tambahan di ujung (t⁴), positif = ujung menekuk naik
 *   cekung               cekungan melintang (positif = tepi naik), skala lebar
 *   puntir               puntiran sepanjang kelopak, radian
 *   gelombang, nGelombang riak tepi
 *   warna                [pangkal, ujung] | fungsi (u, v, s, t) → rgb
 *   pijar                angka | fungsi (u, v, s, t) → angka
 *   urat                 pijar garis tengah (0..1), tepi: pijar tepi (0..1)
 */
export function kelopak(o) {
  const { panjang = 0.5, lebar = 0.25, lengkung = 0.35, ujung = 0, cekung = 0.25, puntir = 0, gelombang = 0, nGelombang = 3, nu = 8, nv = 14, urat = 0, tepi = 0 } = o;
  const prof = typeof o.bentuk === 'function' ? o.bentuk : PROFIL[o.bentuk ?? 'bulat'];
  const W = Array.isArray(o.warna) && Array.isArray(o.warna[0]) ? ((u, v) => campur(o.warna[0], o.warna[1], halus(v))) : fungsi(o.warna, [1, 1, 1]);
  const P = fungsi(o.pijar, 0);
  const f = (u, v) => {
    const s = u - 0.5, w = prof(v);
    let x = s * lebar * w, y = panjang * (lengkung * v * v + ujung * v * v * v * v) + cekung * lebar * (4 * s * s) * (0.35 + 0.65 * w) + gelombang * lebar * Math.sin(v * Math.PI * nGelombang + s * 6) * (4 * s * s) * v;
    const z = panjang * v;
    if (puntir) { const a = puntir * v, c = Math.cos(a), sn = Math.sin(a); [x, y] = [x * c - y * sn, x * sn + y * c]; }
    return [x, y, z];
  };
  const p = new Permukaan();
  p.patch(f, nu, nv, {
    warna: (u, v) => W(u, v, u - 0.5, v),
    pijar: (u, v) => { const s = Math.abs(u - 0.5); return P(u, v, u - 0.5, v) + urat * Math.exp(-(s * s) / 0.004) * (1 - v) + tepi * halus((s - 0.3) / 0.2) * (0.4 + 0.6 * v); },
  });
  return p.mesh();
}

/**
 * Tabung sepanjang jalur(t) → [x, y, z] dengan jari-jari jari(t). Dipakai untuk
 * batang, tangkai, dan benang sari. tulang(t) memberi bobot kulit per cincin.
 */
export function tabung(jalur, jari, { nt = 12, nr = 8, warna = [1, 1, 1], pijar = 0, tulang = null, urutan = null, tutup = true } = {}) {
  const J = fungsi(jari, 0.02), W = fungsi(warna, [1, 1, 1]), P = fungsi(pijar, 0), Tl = tulang ? fungsi(tulang, null) : null;
  const p = new Permukaan();
  // Kerangka sejajar: normal awal dipilih tegak lurus arah, lalu diangkut sepanjang jalur.
  const bingkai = []; let N = null;
  for (let j = 0; j <= nt; j++) {
    const t = j / nt, c = jalur(t), T = satuan(kurang(jalur(Math.min(1, t + 1e-3)), jalur(Math.max(0, t - 1e-3))));
    if (!N) { const acu = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; N = satuan(silang(acu, T)); }
    else { N = satuan(kurang(N, T.map((v) => v * (N[0] * T[0] + N[1] * T[1] + N[2] * T[2])))); }
    bingkai.push({ c, N, B: silang(T, N), T });
  }
  const f = (u, v) => {
    const b = bingkai[Math.round(v * nt)], a = -u * TAU, r = J(v);
    return [b.c[0] + r * (Math.cos(a) * b.N[0] + Math.sin(a) * b.B[0]), b.c[1] + r * (Math.cos(a) * b.N[1] + Math.sin(a) * b.B[1]), b.c[2] + r * (Math.cos(a) * b.N[2] + Math.sin(a) * b.B[2])];
  };
  p.patch(f, nr, nt, { tutupU: true, warna: (u, v) => W(v, u), pijar: (u, v) => P(v, u), tulang: Tl ? (u, v) => Tl(v) : null });
  if (tutup) for (const [v, arah] of [[1, 1], [0, -1]]) {
    const b = bingkai[v * nt], r = J(v); if (r < 1e-4) continue;
    p.patch((uu, vv) => { const a = -uu * TAU * arah, q = r * (1 - vv); return [b.c[0] + q * (Math.cos(a) * b.N[0] + Math.sin(a) * b.B[0]), b.c[1] + q * (Math.cos(a) * b.N[1] + Math.sin(a) * b.B[1]), b.c[2] + q * (Math.cos(a) * b.N[2] + Math.sin(a) * b.B[2])]; }, nr, 2, { tutupU: true, warna: W(v, 0), pijar: P(v, 0), tulang: Tl ? Tl(v) : null, balik: arah > 0 ? false : true });
  }
  if (tulang && !urutan) throw new Error('tabung: beri `urutan` (rangka.urutan) bila memakai tulang');
  return p.mesh(tulang ? urutan : null);
}

/**
 * Permukaan putar: profil(t) → [jari, y] diputar mengelilingi sumbu Y.
 * Untuk dasar bunga, putik, kuncup, buah, dan daun bulat (dengan riak).
 * riak(sudut, t) opsional menggeser jari-jari.
 */
export function putaran(profil, { nt = 16, nr = 24, warna = [1, 1, 1], pijar = 0, riak = null, balik = false } = {}) {
  const W = fungsi(warna, [1, 1, 1]), P = fungsi(pijar, 0), p = new Permukaan();
  const f = (u, v) => { const [r0, y] = profil(v), a = u * TAU, r = r0 + (riak ? riak(a, v) : 0); return [r * Math.cos(a), y, -r * Math.sin(a)]; };
  p.patch(f, nr, nt, { tutupU: true, warna: (u, v) => W(v, u * TAU), pijar: (u, v) => P(v, u * TAU), balik });
  return p.mesh();
}

/** Bola/elipsoid halus berpusat di titik asal. */
export function bola(r, { ruas = 14, warna = [1, 1, 1], pijar = 0 } = {}) {
  const R = Array.isArray(r) ? r : [r, r, r];
  const p = new Permukaan();
  p.patch((u, v) => { const a = u * TAU, b = v * Math.PI; return [R[0] * Math.sin(b) * Math.cos(a), R[1] * Math.cos(b), -R[2] * Math.sin(b) * Math.sin(a)]; }, ruas, Math.ceil(ruas / 2), { tutupU: true, warna, pijar });
  return p.mesh();
}

/** Mesh ditransformasi menjadi mesh baru (untuk menempel bagian statis tanpa simpul tambahan). */
export function pindah(m, trans) { const p = new Permukaan(); p.tambah(m, trans); return p.mesh(); }

// ---------- rangka batang dan gerak ----------
/**
 * Rangka: akar → batang1..n → kepala di sepanjang jalur(t). Mengembalikan
 * { sendi, urutan, jalur, bobot(t) } dengan bobot(t) untuk kulit tabung batang.
 */
export function rangkaBatang({ tinggi = 1, ruas = 3, jalur = null } = {}) {
  const J = jalur ?? ((t) => [0, tinggi * t, 0]);
  const sendi = { akar: { induk: null, pos: [0, 0, 0] } }; let induk = 'akar';
  for (let i = 1; i <= ruas; i++) { const n = `batang${i}`; sendi[n] = { induk, pos: J((i - 1) / ruas) }; induk = n; }
  sendi.kepala = { induk, pos: J(1) };
  const nama = (i) => (i >= ruas ? 'kepala' : `batang${i + 1}`);
  // Bobot: ruas i memegang t ∈ [i/ruas, (i+1)/ruas), dicampur halus dengan ruas berikutnya.
  const bobot = (t) => { const x = jepit(t, 0, 0.9999) * ruas, i = Math.floor(x), w = halus(x - i); return w < 1e-3 ? nama(i) : [[nama(i), 1 - w], [nama(i + 1), w]]; };
  return { sendi, urutan: Object.keys(sendi), jalur: J, bobot, ruas };
}

/** Goyangan pelan untuk rangka batang: tiap ruas melentur sedikit, kepala mengangguk. */
export function goyang(t, { ruas = 3, kuat = 1, fase = 0 } = {}) {
  const pose = {}, a = t * TAU + fase;
  for (let i = 1; i <= ruas; i++) pose[`batang${i}`] = { r: [0.02 * kuat * Math.sin(a + i * 0.7), 0.012 * kuat * Math.sin(a * 0.5 + i), 0.028 * kuat * Math.cos(a + i * 0.9)] };
  pose.kepala = { r: [0.025 * kuat * Math.sin(a + 2.3), 0.04 * kuat * Math.sin(a * 0.5 + 1), 0.02 * kuat * Math.cos(a + 1.1)] };
  return pose;
}

/** Menumpuk dua pose dengan bobot w: hasil = dasar + (tujuan − dasar) · w. */
export const tumpuk = (dasar, tujuan, w) => {
  const h = { ...dasar };
  for (const [n, p] of Object.entries(tujuan)) {
    const d = dasar[n] ?? {}, k = { ...d };
    for (const [q, nol] of [['r', [0, 0, 0]], ['t', [0, 0, 0]], ['s', [1, 1, 1]]]) {
      if (!p[q] && !d[q]) continue;
      const A = d[q] ?? nol, Z = p[q] ?? A; k[q] = A.map((v, i) => v + (Z[i] - v) * w);
    }
    h[n] = k;
  }
  return h;
};

/**
 * Menata kelopak melingkar sebagai simpul aksesori yang berbagi satu mesh.
 *   nama      awalan nama simpul (kelopakA0, kelopakA1, …)
 *   jumlah    banyak kelopak; tegak: sudut dari mendatar (radian); jari: jarak dari sumbu
 *   y         tinggi pangkal; geser: putaran awal; acak: variasi kecil per kelopak (0..1)
 *   skala     skala tiap kelopak (angka atau fungsi i → angka)
 * Mengembalikan daftar aksesori; sudut tegaknya tersimpan di `tegak` untuk animasi.
 */
export function lingkaran(mesh, { nama, jumlah, tegak = 0.6, jari = 0.05, y = 0, geser = 0, acak = 0, skala = 1, induk = 'kepala', material = 'kelopak', miringSamping = 0 }) {
  const S = fungsi(skala, 1), hasil = [];
  for (let i = 0; i < jumlah; i++) {
    const a = geser + (i / jumlah) * TAU, r = jari, acak1 = acak ? Math.sin(i * 12.9898) * acak : 0, acak2 = acak ? Math.cos(i * 78.233) * acak : 0;
    const s = S(i) * (1 + acak2 * 0.08);
    hasil.push({ nama: `${nama}${i}`, induk, lokal: true, pos: [Math.sin(a) * r, y + acak1 * 0.01, Math.cos(a) * r], r: [-(tegak + acak1 * 0.12), a, miringSamping], s: [s, s, s], mesh, material, tegak });
  }
  return hasil;
}

/** Pose membuka kelopak: w 0..1 menambah sudut buka (radian) pada daftar aksesori kelopak. */
export function buka(daftar, sudut, w = 1, gelombang = 0) {
  const pose = {};
  daftar.forEach((k, i) => { pose[k.nama] = { r: [(sudut + gelombang * Math.sin(i * 1.7)) * w, 0, 0] }; });
  return pose;
}
