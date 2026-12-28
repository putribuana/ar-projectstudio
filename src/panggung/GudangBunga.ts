import type { Bunga } from '../inti/tipe';
import type { Tubuh } from './Tubuh';
import { TubuhBunga } from './TubuhBunga';
import { TubuhVideo } from './TubuhVideo';

/** Memuat sesuai kebutuhan: hanya objek aktif dan satu berikutnya. Bunga dari GLB, karakter dari klip video. */
export class GudangBunga {
  private isi = new Map<string, Promise<Tubuh>>();
  constructor(private ponsel: boolean) {}

  ambil(k: Bunga): Promise<Tubuh> {
    let p = this.isi.get(k.id);
    if (!p) {
      p = this.cobaDuaKali(k); this.isi.set(k.id, p);
      p.catch(() => { if (this.isi.get(k.id) === p) this.isi.delete(k.id); });
    }
    return p;
  }
  private muat(k: Bunga): Promise<Tubuh> { return k.video ? TubuhVideo.muat(k) : TubuhBunga.muat(k, this.ponsel); }
  private async cobaDuaKali(k: Bunga) {
    try { return await this.muat(k); }
    catch { await new Promise((r) => setTimeout(r, 400)); return this.muat(k); }
  }
  /** Melepas memori semua objek selain yang disebut. */
  sisakan(id: (string | undefined)[]) {
    for (const [k, p] of this.isi) if (!id.includes(k)) { this.isi.delete(k); void p.then((t) => t.buang(), () => {}); }
  }
}
