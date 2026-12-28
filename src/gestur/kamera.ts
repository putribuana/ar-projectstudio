import { WEBKIT } from '../inti/peramban';
import type { TanganMasuk } from './mesin';
import type { Titik } from './ciri';

const LEBAR = 384;

/** Mengurus kamera dan worker pelacak. Gambar hanya berpindah ke worker di tab ini. */
export class KameraTangan {
  readonly video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
  private arusAktif: MediaStream | null = null;
  private pekerja: Worker | null = null;
  private siap: Promise<void> | null = null;
  /** Median lama satu deteksi, dalam milidetik. */
  ms = 0;
  /** Arus kamera yang sedang menyala, misalnya untuk merekam video pindai. */
  get arus() { return this.arusAktif; }
  private sibuk = false; private jalan = false; private tLama = 0; private cekTerang = 0;
  private kecil = Object.assign(document.createElement('canvas'), { width: 16, height: 9 });
  constructor(private o: { hasil(t: TanganMasuk[], waktu: number): void; terang(n: number): void }) {}

  /** Memuat model lebih awal di latar belakang, tanpa menyentuh kamera. */
  siapkan() {
    return (this.siap ??= new Promise<void>((ok, gagal) => {
      const p = (this.pekerja = new Worker(new URL('./tangan.worker.ts', import.meta.url), { type: 'module' }));
      p.onerror = (e) => gagal(new Error(e.message || 'worker gagal'));
      p.onmessage = ({ data }) => {
        if (data.jenis === 'siap') { document.documentElement.dataset.pelacak = data.delegasi; ok(); }
        else if (data.jenis === 'delegasi') document.documentElement.dataset.pelacak = data.delegasi;
        else if (data.jenis === 'gagal') gagal(new Error(data.pesan));
        else { this.sibuk = false; this.ms = data.ms ?? this.ms; if (this.jalan) this.o.hasil(this.keLayar(data.layar, data.dunia), data.t); }
      };
      p.postMessage({ jenis: 'siap', dasar: new URL(`${import.meta.env.BASE_URL}mediapipe`, location.href).href, paksa: new URLSearchParams(location.search).get('pelacak') });
    }).catch((e) => { this.pekerja?.terminate(); this.siap = null; throw e; }));
  }

  async nyalakan() {
    // Tanpa HTTPS (selain localhost) atau di browser dalam aplikasi, mediaDevices tidak ada sama sekali.
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('getUserMedia tidak tersedia'), { name: 'NotSupportedError' });
    const minta = (video: MediaTrackConstraints | boolean) => navigator.mediaDevices.getUserMedia({ video, audio: false });
    try { this.arusAktif = await minta({ facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }); }
    catch (e) {
      // Perangkat yang baru tersambung atau belum terdaftar saat halaman dibuka: coba lagi tanpa syarat.
      if (!['NotFoundError', 'OverconstrainedError', 'NotReadableError'].includes((e as Error).name)) throw e;
      await new Promise((r) => setTimeout(r, 700)); this.arusAktif = await minta(true);
    }
    this.video.srcObject = this.arusAktif; await this.video.play();
    this.jalan = true;
    void this.siapkan().then(() => this.jalan && this.ulang());
  }

  matikan() {
    this.jalan = false; this.sibuk = false;
    this.arusAktif?.getTracks().forEach((t) => t.stop());
    this.arusAktif = null; this.video.srcObject = null;
  }

  private ulang = () => {
    if (!this.jalan) return;
    this.video.requestVideoFrameCallback ? this.video.requestVideoFrameCallback(() => void this.bingkai()) : setTimeout(() => void this.bingkai(), 33);
  };

  private async bingkai() {
    if (!this.jalan) return;
    const v = this.video, t = Math.max(performance.now(), this.tLama + 1);
    if (!this.sibuk && v.videoWidth) {
      this.sibuk = true; this.tLama = t;
      // Sisi terpanjang jadi LEBAR piksel, supaya arus tegak dari ponsel (720×1280) tidak tiga kali lebih berat.
      const s = LEBAR / Math.max(v.videoWidth, v.videoHeight), w = Math.round(v.videoWidth * s), h = Math.round(v.videoHeight * s);
      try {
        const g = WEBKIT ? await this.bitmapCadangan(w, h) : await createImageBitmap(v, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' }).catch(() => this.bitmapCadangan(w, h));
        this.pekerja!.postMessage({ jenis: 'bingkai', gambar: g, t }, [g]);
      } catch { this.sibuk = false; }
      if (t - this.cekTerang > 2000) { this.cekTerang = t; this.ukurTerang(); }
    }
    this.ulang();
  }

  /** Lewat kanvas 2D: wajib di WebKit (rotasi kamera), dan cadangan bila createImageBitmap(video, {resize…}) ditolak. */
  private cadangan: HTMLCanvasElement | null = null;
  private bitmapCadangan(w: number, h: number) {
    const k = (this.cadangan ??= document.createElement('canvas')); if (k.width !== w || k.height !== h) { k.width = w; k.height = h; }
    k.getContext('2d')!.drawImage(this.video, 0, 0, w, h); return createImageBitmap(k);
  }

  private ukurTerang() {
    const c = this.kecil.getContext('2d', { willReadFrequently: true })!; c.drawImage(this.video, 0, 0, 16, 9);
    const d = c.getImageData(0, 0, 16, 9).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
    this.o.terang(s / (16 * 9 * 255));
  }

  /** Satu-satunya tempat pencerminan: koordinat gambar → koordinat layar (cover). */
  private keLayar(layar: Titik[][], dunia: Titik[][]): TanganMasuk[] {
    const v = this.video.videoWidth / this.video.videoHeight, l = innerWidth / innerHeight;
    const sx = v > l ? v / l : 1, sy = v > l ? 1 : l / v;
    return layar.map((p, i) => ({ dunia: dunia[i], layar: p.map((q) => ({ x: 0.5 + (0.5 - q.x) * sx, y: 0.5 + (q.y - 0.5) * sy, z: q.z })) }));
  }
}
