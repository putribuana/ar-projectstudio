import type { Titik } from '../src/gestur/ciri';
/** Tangan buatan: 21 titik dunia untuk tiap bentuk, plus posisi di layar. */
export function tanganPalsu(bentuk: 'buka' | 'kepal' | 'cubit' | 'huruf-l' | 'lain', x = 0.5, y = 0.5) {
  const d: Titik[] = [{ x: 0, y: 0, z: 0 }];
  d.push({ x: -0.03, y: -0.02, z: 0 }, { x: -0.045, y: -0.04, z: 0 }, { x: -0.055, y: -0.06, z: 0 }, { x: -0.065, y: -0.08, z: 0 });
  for (let f = 0; f < 4; f++) {
    // 'huruf-l' dan 'lain': hanya telunjuk lurus; bedanya, pada 'lain' jempol ikut terlipat ke telapak.
    const X = -0.025 + f * 0.018, lipat = bentuk === 'kepal' || ((bentuk === 'lain' || bentuk === 'huruf-l') && f > 0);
    d.push({ x: X, y: -0.088, z: 0 });
    if (lipat) d.push({ x: X, y: -0.1, z: -0.03 }, { x: X, y: -0.08, z: -0.045 }, { x: X, y: -0.06, z: -0.03 });
    else d.push({ x: X, y: -0.125, z: 0 }, { x: X, y: -0.15, z: 0 }, { x: X, y: -0.17, z: 0 });
  }
  if (bentuk === 'cubit') { d[8] = { x: -0.045, y: -0.125, z: -0.03 }; d[4] = { x: -0.05, y: -0.12, z: -0.03 }; }
  if (bentuk === 'kepal' || bentuk === 'lain') d[4] = { x: -0.01, y: -0.07, z: -0.045 };
  return { dunia: d, layar: d.map((p) => ({ x: x + p.x, y: y + p.y + 0.0704, z: p.z })) };
}
