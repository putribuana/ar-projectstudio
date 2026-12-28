export interface Titik { x: number; y: number; z: number }
export type BentukTangan = 'buka' | 'kepal' | 'cubit' | 'huruf-l' | 'lain';

export const CUBIT_MULAI = 0.25;
export const CUBIT_SELESAI = 0.35;

const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Membaca bentuk tangan dari 21 titik dunia (meter), jadi tidak tergantung jarak ke kamera. */
export function bacaBentuk(p: Titik[], sedangCubit = false): BentukTangan {
  const ukuran = jarak(p[0], p[9]) || 1e-6;
  const jari = [[8, 6, 5], [12, 10, 9], [16, 14, 13], [20, 18, 17]];
  const terlipat = jari.map(([ujung, tengah, pangkal]) => jarak(p[ujung], p[0]) < jarak(p[tengah], p[0]) * 1.02 && jarak(p[ujung], p[pangkal]) < ukuran * 0.62);
  if (terlipat.every(Boolean)) return 'kepal';
  const cubit = jarak(p[4], p[8]) / ukuran;
  if (cubit < (sedangCubit ? CUBIT_SELESAI : CUBIT_MULAI)) return 'cubit';
  const lurus = jari.map(([ujung, tengah]) => jarak(p[ujung], p[0]) > jarak(p[tengah], p[0]) * 1.12);
  if (lurus.every(Boolean) && cubit > 0.5) return 'buka';
  // Huruf L: telunjuk lurus, tiga jari lain terlipat, jempol terentang menjauhi telapak (jauh dari pangkal kelingking).
  if (lurus[0] && terlipat[1] && terlipat[2] && terlipat[3] && cubit > 0.7 && jarak(p[4], p[17]) > ukuran * 0.9) return 'huruf-l';
  return 'lain';
}

/** Pusat telapak: tidak bergeser saat jari membuka atau menutup. */
export function pusatTelapak(p: Titik[]) {
  const i = [0, 5, 9, 13, 17];
  return { x: i.reduce((s, q) => s + p[q].x, 0) / 5, y: i.reduce((s, q) => s + p[q].y, 0) / 5 };
}
