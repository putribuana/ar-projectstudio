export interface Tingkat { dpr: number; partikel: number; pendar: boolean }
export const TINGKAT: Tingkat[] = [
  { dpr: 1.5, partikel: 60000, pendar: true },
  { dpr: 1, partikel: 42000, pendar: true },
  { dpr: 1, partikel: 24000, pendar: false },
  { dpr: 0.75, partikel: 12000, pendar: false },
];

/** Menurunkan efek bila laju bingkai di bawah target selama 2 detik (FR-31). */
export class PengawasKualitas {
  private bingkai = 0; private lama = 0; private buruk = 0; fps = 0;
  constructor(public tingkat: number, private target: number, private ubah: (t: Tingkat, n: number) => void) {}
  catat(dt: number) {
    if (dt > 0.5) { this.bingkai = this.lama = this.buruk = 0; return; } // tab baru kembali aktif
    this.bingkai++; this.lama += dt;
    if (this.lama < 0.5) return;
    this.fps = this.bingkai / this.lama; this.bingkai = this.lama = 0;
    this.buruk = this.fps < this.target ? this.buruk + 1 : 0;
    if (this.buruk >= 4) this.turunkan();
  }
  /** Juga dipanggil bila pelacak tangan tertahan karena GPU sibuk merender. */
  turunkan() { this.buruk = -2; if (this.tingkat < TINGKAT.length - 1) this.ubah(TINGKAT[++this.tingkat], this.tingkat); }
}
