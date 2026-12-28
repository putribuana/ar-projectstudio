import { Color, Matrix4 } from 'three/webgpu';
import { uniform } from 'three/tsl';

/** Nilai yang dibagi antara kubus, tubuh, partikel, dan latar. */
export const U = {
  waktu: uniform(0),
  utama: uniform(new Color('#EAF2FF')),
  kedua: uniform(new Color('#7A5CFF')),
  balikIsi: uniform(new Matrix4()),
  kabut: uniform(0),
  kilat: uniform(0),
};
export type Seragam = typeof U;
