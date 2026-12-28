import type { Fase, Perintah } from '../inti/tipe';
import { bacaBentuk, pusatTelapak, type BentukTangan, type Titik } from './ciri';
import { SatuEuro } from './penghalus';

export const TAHAN_BUKA = 300, TAHAN_TUTUP = 600, BINGKAI_STABIL = 3;

export interface TanganMasuk { dunia: Titik[]; layar: Titik[] }
export interface Tangan {
  id: number; x: number; y: number; mentah: BentukTangan; bentuk: BentukTangan; sejak: number;
  /** 0..1, kemajuan gestur yang harus ditahan. */
  kemajuan: number; peran: 'penahan' | 'putar' | 'skala' | 'genggam' | 'mekar' | null;
}
interface Jejak extends Tangan {
  calon: BentukTangan; hitung: number; fx: SatuEuro; fy: SatuEuro; terakhir: number;
  xl: number; yl: number; x0: number; y0: number; siap: boolean; genggam: boolean;
}
interface Konteks { fase: Fase; kenaBunga(x: number, y: number): boolean }

/** Mengubah titik tangan menjadi perintah. Posisi memakai koordinat layar 0..1. */
export class MesinGestur {
  private jejak: Jejak[] = [];
  private nomor = 1;
  private penahan: number | null = null;
  private duaKepal = 0; private sudahTutup = false; private jarakLama = 0;

  constructor(private kirim: (p: Perintah) => void) {}

  proses(masuk: TanganMasuk[], t: number, k: Konteks): readonly Tangan[] {
    this.cocokkan(masuk, t);
    const J = this.jejak.filter((j) => j.terakhir === t);
    J.forEach((j) => { j.kemajuan = 0; j.peran = null; });

    if (this.tutup(J, t, k)) return J;
    this.tentukanPenahan(J, t, k);
    if (k.fase === 'terurai') this.rakitBerikutnya(J);
    else if (this.penahan !== null) this.galeri(J, t, k);
    else this.manipulasi(J, k);
    J.forEach((j) => { j.xl = j.x; j.yl = j.y; });
    return J;
  }

  private cocokkan(masuk: TanganMasuk[], t: number) {
    const sisa = new Set(this.jejak);
    for (const m of masuk) {
      const c = pusatTelapak(m.layar);
      let j: Jejak | undefined, d = 0.28;
      for (const q of sisa) { const e = Math.hypot(q.x - c.x, q.y - c.y); if (e < d) { d = e; j = q; } }
      if (j) sisa.delete(j);
      else {
        j = { id: this.nomor++, x: c.x, y: c.y, xl: c.x, yl: c.y, x0: c.x, y0: c.y, mentah: 'lain', bentuk: 'lain', calon: 'lain', hitung: 0, sejak: t, kemajuan: 0, peran: null, siap: true, genggam: false, fx: new SatuEuro(), fy: new SatuEuro(), terakhir: t };
        this.jejak.push(j);
      }
      j.x = j.fx.saring(c.x, t); j.y = j.fy.saring(c.y, t); j.terakhir = t;
      j.mentah = bacaBentuk(m.dunia, j.bentuk === 'cubit');
      if (j.mentah === j.calon) j.hitung++; else { j.calon = j.mentah; j.hitung = 1; }
      if (j.hitung >= BINGKAI_STABIL && j.calon !== j.bentuk) { j.bentuk = j.calon; j.sejak = t; j.x0 = j.x; j.y0 = j.y; j.xl = j.x; j.yl = j.y; j.genggam = false; if (j.bentuk !== 'buka') j.siap = true; }
    }
    // Tangan yang hilang sebentar masih diingat supaya tidak ada lompatan (FR-22).
    this.jejak = this.jejak.filter((j) => t - j.terakhir < 300);
  }

  private tutup(J: Jejak[], t: number, k: Konteks) {
    const dua = J.length === 2 && J.every((j) => j.bentuk === 'kepal');
    if (!dua) { this.duaKepal = 0; this.sudahTutup = false; return false; }
    this.duaKepal ||= t;
    if (k.fase === 'kosong' || k.fase === 'menutup' || this.sudahTutup) return true;
    // Kepalan yang baru saja merakit karakter boleh dipakai lagi setelah ditahan penuh.
    const p = Math.min(1, (t - this.duaKepal) / TAHAN_TUTUP);
    J.forEach((j) => { j.kemajuan = p; j.genggam = false; });
    if (p >= 1) { this.sudahTutup = true; this.penahan = null; this.kirim({ jenis: 'tutup' }); }
    return true;
  }

  private tentukanPenahan(J: Jejak[], t: number, k: Konteks) {
    const p = J.find((j) => j.id === this.penahan);
    if (this.penahan !== null && p?.bentuk !== 'buka') this.penahan = null;
    if (this.penahan !== null) { p!.peran = 'penahan'; return; }
    for (const j of J) {
      if (j.bentuk !== 'buka') continue;
      if (Math.hypot(j.x - j.x0, j.y - j.y0) > 0.09) { j.sejak = t; j.x0 = j.x; j.y0 = j.y; } // tangan sedang melintas
      const kosong = k.fase === 'kosong';
      if (kosong) j.kemajuan = Math.min(1, (t - j.sejak) / TAHAN_BUKA);
      if (t - j.sejak < TAHAN_BUKA) continue;
      this.penahan = j.id; j.peran = 'penahan';
      // Tangan lain yang sudah terbuka harus menutup dulu sebelum bisa mengurai.
      J.forEach((q) => { if (q !== j) q.siap = q.bentuk !== 'buka'; });
      if (kosong) this.kirim({ jenis: 'muncul', x: j.x, y: j.y });
      return;
    }
  }

  private jarakDua = 0; private geserDua = 0;
  /** Satu telapak ditahan; tangan kedua memilih: huruf L memekarkan, telapak terbuka mengatur ukuran atau mengurai. */
  private galeri(J: Jejak[], t: number, k: Konteks) {
    const p = J.find((j) => j.id === this.penahan)!, lain = J.find((j) => j.id !== this.penahan);
    if (!lain || lain.bentuk !== 'buka') { this.jarakDua = this.geserDua = 0; if (lain?.bentuk === 'huruf-l') this.mekar(lain, k); return; }
    // Dua telapak terbuka: jarak keduanya mengatur ukuran. Telapak kedua yang baru dibuka dan diam sejenak mengurai bunga;
    // bila kedua tangan sempat merenggang atau merapat, itu dibaca sebagai mengubah ukuran, bukan mengurai.
    if (lain.hitung === BINGKAI_STABIL) this.geserDua = 0;
    const d = Math.hypot(p.x - lain.x, p.y - lain.y), ada = k.fase !== 'kosong' && k.fase !== 'menutup';
    if (this.jarakDua > 0.02 && d > 0.02) {
      this.geserDua += Math.abs(d - this.jarakDua);
      if (ada && d !== this.jarakDua) { lain.peran = 'skala'; this.kirim({ jenis: 'skala', faktor: d / this.jarakDua }); }
    }
    this.jarakDua = d;
    if (this.geserDua > 0.04) lain.siap = false;
    if (lain.siap && t - lain.sejak >= TAHAN_BUKA && (k.fase === 'tampil' || k.fase === 'merakit')) { lain.siap = false; this.kirim({ jenis: 'urai' }); }
  }

  /** Huruf L (telunjuk dan jempol terentang) memainkan animasi mekar, sekali tiap kali bentuknya dibentuk. */
  private mekar(j: Jejak, k: Konteks) {
    j.peran = 'mekar';
    if (k.fase === 'tampil' && j.mentah === 'huruf-l' && j.hitung === BINGKAI_STABIL) this.kirim({ jenis: 'mekar' });
  }

  private rakitBerikutnya(J: Jejak[]) {
    if (J.some((j) => j.id !== this.penahan && j.bentuk === 'kepal')) this.kirim({ jenis: 'berikutnya' });
  }

  private manipulasi(J: Jejak[], k: Konteks) {
    if (k.fase === 'kosong' || k.fase === 'menutup') return;
    // Gerakan hanya dipakai saat bentuk mentah dan stabil sama, supaya melepas tidak menggeser (FR-19).
    const cubit = J.filter((j) => j.bentuk === 'cubit' && j.mentah === 'cubit');
    if (cubit.length === 2) {
      const d = Math.hypot(cubit[0].x - cubit[1].x, cubit[0].y - cubit[1].y);
      cubit.forEach((j) => { j.peran = 'skala'; });
      if (this.jarakLama > 0.02 && d > 0.02) this.kirim({ jenis: 'skala', faktor: d / this.jarakLama });
      this.jarakLama = d;
      return;
    }
    this.jarakLama = 0;
    const L = J.find((j) => j.bentuk === 'huruf-l'); if (L) this.mekar(L, k);
    if (cubit.length === 1 && !J.some((j) => j.bentuk === 'cubit' && j !== cubit[0])) {
      const j = cubit[0]; j.peran = 'putar';
      if (j.x !== j.xl || j.y !== j.yl) this.kirim({ jenis: 'putar', dx: j.x - j.xl, dy: j.y - j.yl });
      return;
    }
    const kepal = J.filter((j) => j.bentuk === 'kepal');
    if (kepal.length !== 1) return;
    const j = kepal[0];
    if (!j.genggam && j.hitung === BINGKAI_STABIL && k.kenaBunga(j.x, j.y)) j.genggam = true;
    if (!j.genggam) return;
    j.peran = 'genggam';
    if (j.mentah === 'kepal' && (j.x !== j.xl || j.y !== j.yl)) this.kirim({ jenis: 'geser', dx: j.x - j.xl, dy: j.y - j.yl });
  }
}
