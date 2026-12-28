import type * as THREE from 'three/webgpu';
import type { Bunga } from '../inti/tipe';

/** Apa pun yang bisa dipanggil ke kubus: bunga dari GLB atau karakter dari klip video. */
export interface Tubuh {
  readonly akar: THREE.Group;
  /** Ketinggian yang sudah padat, dalam koordinat kubus (-1..1); di bawah ini objek tampak, di atasnya masih asap. */
  readonly padat: { value: number };
  readonly tampak: { value: number };
  readonly data: Bunga;
  readonly padatPenuh: number;
  /** Kembali ke pose awal sebelum dirakit. */
  poseAwal(): void;
  perbarui(dt: number): void;
  /** Dipanggil tiap bingkai setelah matriks kubus diperbarui, untuk objek yang harus selalu menghadap penonton. */
  hadapKamera?(): void;
  /** Memainkan aksi sekali (mekar, atau ulang klip). true bila ada yang dimainkan. */
  mainkanMekar(): boolean;
  /** Mengambil n titik acak di permukaan, dalam koordinat isi kubus, untuk partikel. */
  ambilTitik(n: number, pos: Float32Array, warna: Float32Array): void;
  buang(): void;
}
