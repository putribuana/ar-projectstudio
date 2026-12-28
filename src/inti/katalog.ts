import type { Bunga } from './tipe';

/** Katalog diambil saat berjalan supaya satu bunga bisa ditarik cepat tanpa build ulang. */
export async function muatKatalog(): Promise<Bunga[]> {
  const r = await fetch(`${import.meta.env.BASE_URL}katalog.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`Katalog gagal dimuat: HTTP ${r.status}`);
  return ((await r.json()).bunga as Bunga[]).filter((k) => k.aktif);
}
