import type { Bahasa, Bunga, Fase } from './tipe';

export type StatusAlat = 'mati' | 'meminta' | 'menyala' | 'gagal' | 'tidak-ada';

export interface Keadaan {
  bahasa: Bahasa;
  katalog: Bunga[];
  fase: Fase;
  aktif: string | null;
  kamera: StatusAlat;
  tangan: number;
  gelap: boolean;
  geraksedikit: boolean;
  pintasanHuruf: boolean;
}

type Pendengar = (k: Readonly<Keadaan>, lama: Readonly<Keadaan>) => void;

/** Satu sumber kebenaran untuk seluruh aplikasi. */
export function buatToko(awal: Keadaan) {
  let k = awal;
  const dengar = new Set<Pendengar>();
  return {
    get: () => k as Readonly<Keadaan>,
    set(ubah: Partial<Keadaan>) {
      if ((Object.keys(ubah) as (keyof Keadaan)[]).every((q) => Object.is(k[q], ubah[q]))) return;
      const lama = k; k = { ...k, ...ubah };
      dengar.forEach((f) => f(k, lama));
    },
    pantau(f: Pendengar) { dengar.add(f); f(k, k); return () => dengar.delete(f); },
  };
}
export type Toko = ReturnType<typeof buatToko>;
