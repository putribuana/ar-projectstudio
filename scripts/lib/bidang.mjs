// Mesh bersudut tajam (bilah, cincin, kristal) dengan normal datar.
import { heks } from './warna.mjs';

const kurang = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const satuan = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

export class Bidang {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.pijar = []; this.tulang = []; }
  segitiga(a, b, c, warna, pijar = 0, tulang = null, normal = null) {
    const n = normal ?? satuan(silang(kurang(b, a), kurang(c, a)));
    [a, b, c].forEach((p, i) => {
      const w = Array.isArray(warna[0]) ? warna[i] : warna;
      this.pos.push(...p); this.nor.push(...(Array.isArray(n[0]) ? n[i] : n)); this.col.push(...w);
      this.pijar.push(Array.isArray(pijar) ? pijar[i] : pijar); this.tulang.push(tulang);
    });
    return this;
  }
  /** Titik terurut berlawanan arah jarum jam dilihat dari luar. */
  segiempat(a, b, c, d, warna, pijar = 0, tulang = null) {
    const W = Array.isArray(warna[0]) ? warna : [warna, warna, warna, warna];
    const P = Array.isArray(pijar) ? pijar : [pijar, pijar, pijar, pijar];
    this.segitiga(a, b, c, [W[0], W[1], W[2]], [P[0], P[1], P[2]], tulang);
    return this.segitiga(a, c, d, [W[0], W[2], W[3]], [P[0], P[2], P[3]], tulang);
  }
  /** Bentuk cembung dari daftar muka; arah muka dibetulkan otomatis dari pusatnya. */
  cembung(titik, muka, warnaMuka, tulang, pijarMuka = () => 0) {
    const c = [0, 1, 2].map((q) => titik.reduce((s, p) => s + p[q], 0) / titik.length);
    muka.forEach((m, i) => {
      const p = m.map((q) => titik[q]);
      const n = silang(kurang(p[1], p[0]), kurang(p[2], p[0]));
      const t = kurang(p[0], c);
      const arah = n[0] * t[0] + n[1] * t[1] + n[2] * t[2] < 0 ? [...p].reverse() : p;
      for (let q = 1; q < arah.length - 1; q++) this.segitiga(arah[0], arah[q], arah[q + 1], warnaMuka(i), pijarMuka(i), tulang);
    });
    return this;
  }
  /** Kristal empat sisi dari a ke b, melebar di posisi `tengah`. */
  kristal(a, b, lebar, dalam, { tengah = 0.35, warna, tulang, puntir = 0, pijar = () => 0, ujung = 0 }) {
    const y = satuan(kurang(b, a));
    const acuan = Math.abs(y[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    let x = satuan(silang(y, acuan)), z = silang(x, y);
    const c = Math.cos(puntir), s = Math.sin(puntir);
    [x, z] = [x.map((v, i) => v * c + z[i] * s), z.map((v, i) => v * c - x[i] * s)];
    const m = a.map((v, i) => v + (b[i] - v) * tengah);
    const ring = (o, f) => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([p, q]) => o.map((v, i) => v + x[i] * p * lebar * f + z[i] * q * dalam * f));
    const t = ujung > 0 ? [...ring(a, ujung), ...ring(m, 1), ...ring(b, ujung)] : [a, ...ring(m, 1), b];
    const f = ujung > 0
      ? [[0,1,2,3],[8,9,10,11],...[0,1,2,3].flatMap((i) => { const j = (i + 1) % 4; return [[i, j, 4 + j, 4 + i], [4 + i, 4 + j, 8 + j, 8 + i]]; })]
      : [0,1,2,3].flatMap((i) => { const j = (i + 1) % 4; return [[0, 1 + i, 1 + j], [5, 1 + i, 1 + j]]; });
    return this.cembung(t, f, warna, tulang, pijar);
  }
  mesh(urutanTulang = null) {
    const n = this.pos.length / 3;
    const m = { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), col: new Float32Array(this.col), pijar: new Float32Array(this.pijar), idx: Uint32Array.from({ length: n }, (_, i) => i) };
    if (urutanTulang) {
      m.joints = new Uint8Array(n * 4); m.weights = new Float32Array(n * 4);
      this.tulang.forEach((t, i) => { m.joints[i * 4] = urutanTulang.indexOf(t); m.weights[i * 4] = 1; });
    }
    return m;
  }
}

/** Pita cincin (gelang) dengan penampang segi empat. */
export function cincin(R, lebar, tebal, { ruas = 72, warna = heks('#ffffff'), tepi = warna, pijarTepi = 0 } = {}) {
  const b = new Bidang();
  const prof = [[R - tebal, -lebar], [R, -lebar * 0.7], [R + tebal * 0.5, 0], [R, lebar * 0.7], [R - tebal, lebar], [R - tebal * 1.4, 0]];
  for (let i = 0; i < ruas; i++) {
    const a = (i / ruas) * Math.PI * 2, c = ((i + 1) / ruas) * Math.PI * 2;
    prof.forEach((p, q) => {
      const r = prof[(q + 1) % prof.length];
      const P = (s, t) => [Math.cos(t) * s[0], s[1], Math.sin(t) * s[0]];
      const terang = q === 4 || q === 5;
      b.segiempat(P(p, a), P(r, a), P(r, c), P(p, c), terang ? tepi : warna, terang ? pijarTepi : 0);
    });
  }
  return b.mesh();
}

/** Bola sederhana untuk kubah kaca. */
export function bola(r, { ruas = 28, warna = heks('#ffffff'), pijar = 0, y = 1 } = {}) {
  const pos = [], nor = [], idx = [];
  const m = ruas, n = ruas / 2;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) {
    const f = (j / n) * Math.PI, t = (i / m) * Math.PI * 2;
    const p = [Math.sin(f) * Math.cos(t), Math.cos(f), Math.sin(f) * Math.sin(t)];
    pos.push(p[0] * r, p[1] * r * y, p[2] * r); nor.push(...p);
    if (i < m && j < n) { const a = j * (m + 1) + i; idx.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1); }
  }
  const N = pos.length / 3;
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), col: Float32Array.from({ length: N * 3 }, (_, i) => warna[i % 3]), pijar: new Float32Array(N).fill(pijar) };
}
