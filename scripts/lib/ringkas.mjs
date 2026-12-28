// Mengurangi segitiga sambil menjaga lekuk, normal, warna, dan garis pijar.
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;

export function ringkas(m, sasaranSegitiga) {
  if (m.idx.length / 3 <= sasaranSegitiga) return m;
  const n = m.pos.length / 3, A = 7, sifat = new Float32Array(n * A);
  for (let i = 0; i < n; i++) { sifat.set(m.nor.subarray(i * 3, i * 3 + 3), i * A); sifat.set(m.col.subarray(i * 3, i * 3 + 3), i * A + 3); sifat[i * A + 6] = m.pijar[i]; }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, sifat, A, [0.25, 0.25, 0.25, 0.6, 0.6, 0.6, 0.6], null, Math.floor(sasaranSegitiga) * 3, 0.05, []);
  const peta = new Int32Array(n).fill(-1), pakai = [];
  const baru = idx.map((v) => { if (peta[v] < 0) { peta[v] = pakai.length; pakai.push(v); } return peta[v]; });
  const ambil = (a, s) => { if (!a) return a; const o = new a.constructor(pakai.length * s); pakai.forEach((v, i) => o.set(a.subarray(v * s, v * s + s), i * s)); return o; };
  return { pos: ambil(m.pos, 3), nor: ambil(m.nor, 3), col: ambil(m.col, 3), pijar: ambil(m.pijar, 1), joints: ambil(m.joints, 4), weights: ambil(m.weights, 4), idx: new Uint32Array(baru) };
}
