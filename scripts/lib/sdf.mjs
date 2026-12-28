// Pustaka kecil signed distance field: bentuk dasar, penggabungan halus, dan
// perubahan menjadi mesh lewat metode "surface nets".

export const smin = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Kerucut membulat dari a ke b dengan jari-jari ra dan rb. */
export const tulang = (a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / l2));
    const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
  };
};

export const elips = (c, r) => (x, y, z) => {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};

export const kotak = (c, h, r = 0.01) => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

/** Cangkang rok/jubah: kerucut berongga yang terbuka di bagian depan. */
export const rok = ({ y0, y1, r0, r1, tebal, bukaan = 0, pipih = 0.8, lipit = 0, jumlahLipit = 12 }) => (x, y, z) => {
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  const zz = z / pipih;
  const sudut = Math.atan2(x, zz);
  const R = r0 + (r1 - r0) * t + Math.cos(sudut * jumlahLipit) * lipit * (1 - t);
  const d = Math.abs(Math.hypot(x, zz) - R) * 0.8 - tebal;
  const batasY = Math.max(y0 - y, y - y1);
  const celah = bukaan > 0 ? (bukaan * (1.15 - t) - Math.abs(sudut)) * R : -1;
  return Math.max(d, batasY, celah);
};

/** Gabungan beberapa bagian. Tiap bagian: { f, k, tulang, warna, pijar } */
export class Bentuk {
  constructor() { this.bagian = []; this.riak = null; }
  tambah(f, { k = 0.03, tulang = 'pinggul', warna = [1, 1, 1], pijar = 0 } = {}) {
    this.bagian.push({ f, k, tulang, warna, pijar });
    return this;
  }
  jarak(x, y, z) {
    let d = 1e3;
    for (const b of this.bagian) d = smin(d, b.f(x, y, z), b.k);
    return this.riak ? d + this.riak(x, y, z) : d;
  }
  normal(x, y, z, e = 0.003) {
    const nx = this.jarak(x + e, y, z) - this.jarak(x - e, y, z);
    const ny = this.jarak(x, y + e, z) - this.jarak(x, y - e, z);
    const nz = this.jarak(x, y, z + e) - this.jarak(x, y, z - e);
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }
}

/** Mengubah bentuk menjadi mesh { pos, nor, idx } dengan ukuran sel h. */
export function jadikanMesh(bentuk, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz).fill(1);
  const id = (i, j, k) => i + nx * (j + ny * k);
  const px = (i) => min[0] + i * h, py = (j) => min[1] + j * h, pz = (k) => min[2] + k * h;

  // Blok yang jauh dari permukaan dilewati supaya cepat.
  const B = 6, rad = B * h * 0.9 + 0.05;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = bentuk.jarak(px(i + B / 2), py(j + B / 2), pz(k + B / 2));
    const jauh = Math.abs(c) > rad;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
      V[id(ii, jj, kk)] = jauh ? c : bentuk.jarak(px(ii), py(jj), pz(kk));
  }

  const pos = [], nor = [], idx = [];
  const peta = new Int32Array(nx * ny * nz).fill(-1);
  const sudut = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const rusuk = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = sudut.map(([a, b, c]) => V[id(i + a, j + b, k + c)]);
    let neg = 0; for (const q of v) if (q < 0) neg++;
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of rusuk) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += sudut[a][0] + (sudut[b][0] - sudut[a][0]) * t;
      sy += sudut[a][1] + (sudut[b][1] - sudut[a][1]) * t;
      sz += sudut[a][2] + (sudut[b][2] - sudut[a][2]) * t; n++;
    }
    let x = px(i + sx / n), y = py(j + sy / n), z = pz(k + sz / n);
    let N = bentuk.normal(x, y, z);
    const d = Math.max(-h * 0.5, Math.min(h * 0.5, bentuk.jarak(x, y, z)));
    x -= N[0] * d; y -= N[1] * d; z -= N[2] * d;
    N = bentuk.normal(x, y, z);
    peta[id(i, j, k)] = pos.length / 3;
    pos.push(x, y, z); nor.push(...N);
  }
  const segi = (a, b, c, d, balik) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (balik) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0;
    if (s !== V[id(i + 1, j, k)] < 0) segi(peta[id(i, j - 1, k - 1)], peta[id(i, j, k - 1)], peta[id(i, j, k)], peta[id(i, j - 1, k)], !s);
    if (s !== V[id(i, j + 1, k)] < 0) segi(peta[id(i - 1, j, k - 1)], peta[id(i - 1, j, k)], peta[id(i, j, k)], peta[id(i, j, k - 1)], !s);
    if (s !== V[id(i, j, k + 1)] < 0) segi(peta[id(i - 1, j - 1, k)], peta[id(i, j - 1, k)], peta[id(i, j, k)], peta[id(i - 1, j, k)], !s);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}

/** Warna, pijar, dan bobot tulang untuk tiap titik mesh. */
export function warnai(mesh, bentuk, { urutanTulang = null, lukis = null, lunak = 0.018 } = {}) {
  const n = mesh.pos.length / 3;
  const col = new Float32Array(n * 3), pijar = new Float32Array(n);
  const joints = urutanTulang ? new Uint8Array(n * 4) : null, weights = urutanTulang ? new Float32Array(n * 4) : null;
  const w = urutanTulang ? new Float64Array(urutanTulang.length) : null;
  for (let i = 0; i < n; i++) {
    const x = mesh.pos[i * 3], y = mesh.pos[i * 3 + 1], z = mesh.pos[i * 3 + 2];
    let best = 1e9, bb = null; const ds = bentuk.bagian.map((b) => b.f(x, y, z));
    bentuk.bagian.forEach((b, q) => { if (ds[q] < best - 1e-5) { best = ds[q]; bb = b; } });
    let c = bb.warna, p = bb.pijar;
    if (lukis) { const r = lukis(x, y, z, bb, [mesh.nor[i * 3], mesh.nor[i * 3 + 1], mesh.nor[i * 3 + 2]]); if (r) { c = r.warna ?? c; p = r.pijar ?? p; } }
    col.set(c, i * 3); pijar[i] = p;
    if (!w) continue;
    w.fill(0);
    bentuk.bagian.forEach((b, q) => { const t = urutanTulang.indexOf(b.tulang); const v = Math.exp(-(ds[q] - best) / lunak); if (v > w[t]) w[t] = v; });
    const urut = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4);
    const tot = urut.reduce((s, t) => s + w[t], 0);
    urut.forEach((t, q) => { joints[i * 4 + q] = w[t] > 0.004 ? t : 0; weights[i * 4 + q] = w[t] > 0.004 ? w[t] / tot : 0; });
    const s = weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3];
    for (let q = 0; q < 4; q++) weights[i * 4 + q] /= s;
  }
  return { ...mesh, col, pijar, joints, weights };
}
