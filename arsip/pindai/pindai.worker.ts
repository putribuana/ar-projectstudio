/// <reference lib="webworker" />
// Worker pindai 3D: memisahkan benda dari latar di tiap bingkai, mengukir
// voxel dari siluetnya, mewarnai, menyusun mesh, lalu meringkasnya.
import { FilesetResolver, InteractiveSegmenter, type BrushMode } from '@mediapipe/tasks-vision';
// BrushMode hanya ada di berkas tipe, tidak diekspor bundel saat berjalan: 1 = POSITIVE.
const KUAS_POSITIF = 1 as BrushMode;
import { MeshoptSimplifier } from 'meshoptimizer';
import { bersihkanTopeng, energiDari, pusatTopengNormal, segmenWarna, warnaRata, type Titik } from './segmen';
import { ukir, type BingkaiPindai } from './ukir';

// Tidak ada permintaan keluar dari worker ini: fetch ke luar domain ditolak (sama seperti pelacak tangan).
const fetchAsli = self.fetch.bind(self);
self.fetch = (masuk, opsi) => {
  const url = new URL(masuk instanceof Request ? masuk.url : String(masuk), self.location.href);
  if (url.origin !== self.location.origin && url.protocol !== 'blob:' && url.protocol !== 'data:') return Promise.resolve(new Response(null, { status: 204 }));
  return fetchAsli(masuk, opsi);
};
(self as any).import = (u: string) => import(/* @vite-ignore */ u);

export interface OpsiPindai { resolusi: number; miring: number; arah: number; toleransi: number; pemisah: 'ai' | 'warna'; segitigaMaks: number }
export interface PesanMulai { jenis: 'mulai'; bingkai: ImageBitmap[]; titik: Titik; opsi: OpsiPindai; dasar: string }
export interface HasilPindai {
  pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint32Array; segitiga: number; bingkai: number; isi: number;
  energi: { utama: string; kedua: string }; pemisah: 'ai' | 'warna'; gambar: ArrayBuffer | null;
}

const kirim = (m: unknown, pindah: Transferable[] = []) => (self as any).postMessage(m, pindah);
const maju = (tahap: string, n: number) => kirim({ jenis: 'maju', tahap, maju: Math.min(1, Math.max(0, n)) });

async function muatPemisah(dasar: string) {
  const url = `${dasar}/interactive_segmentation.task`;
  const cek = await fetchAsli(url, { method: 'HEAD' }).catch(() => null); if (!cek?.ok) return null;
  const berkas = await FilesetResolver.forVisionTasks(dasar, true);
  const opsi = (delegate: 'GPU' | 'CPU') => ({ baseOptions: { modelAssetPath: url, delegate } });
  try { return await InteractiveSegmenter.createFromOptions(berkas, opsi('GPU')); } catch { return InteractiveSegmenter.createFromOptions(berkas, opsi('CPU')).catch(() => null); }
}

/** Topeng dari model: nilai pada titik acuan menentukan label "benda". */
function topengModel(p: InteractiveSegmenter, g: ImageBitmap, titik: Titik, lebar: number, tinggi: number): Uint8Array | null {
  p.setImage(g);
  const m = p.segment([{ brushMode: KUAS_POSITIF, point: [{ x: titik.x, y: titik.y }], isCompleted: true }]);
  try {
    const mw = m.width, mh = m.height, px = Math.min(mw - 1, Math.floor(titik.x * mw)), py = Math.min(mh - 1, Math.floor(titik.y * mh));
    let benda: (i: number) => boolean;
    if (m.hasFloat32Array()) { const f = m.getAsFloat32Array(), ada = f[py * mw + px] > 0.5; benda = (i) => (f[i] > 0.5) === ada; }
    else { const u = m.getAsUint8Array(), label = u[py * mw + px]; benda = (i) => u[i] === label; }
    const t = new Uint8Array(lebar * tinggi);
    for (let y = 0; y < tinggi; y++) { const sy = Math.min(mh - 1, Math.floor((y * mh) / tinggi)); for (let x = 0; x < lebar; x++) t[y * lebar + x] = benda(sy * mw + Math.min(mw - 1, Math.floor((x * mw) / lebar))) ? 255 : 0; }
    return t;
  } catch { return null; } finally { m.close(); }
}

function luas(t: Uint8Array) { let n = 0; for (let i = 0; i < t.length; i++) if (t[i]) n++; return n; }

/** Gambar kartu: benda dipotong dari bingkai pertama di atas latar gelap. */
async function gambarKartu(w: Uint8ClampedArray, topeng: Uint8Array, lebar: number, tinggi: number) {
  let x0 = lebar, y0 = tinggi, x1 = 0, y1 = 0;
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) if (topeng[y * lebar + x]) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const d = new ImageData(lebar, tinggi);
  for (let i = 0; i < lebar * tinggi; i++) { const b = topeng[i] ? 1 : 0.22; d.data[i * 4] = w[i * 4] * b * (topeng[i] ? 1 : 0.8); d.data[i * 4 + 1] = w[i * 4 + 1] * b * (topeng[i] ? 1 : 0.85); d.data[i * 4 + 2] = w[i * 4 + 2] * b; d.data[i * 4 + 3] = 255; }
  const asal = new OffscreenCanvas(lebar, tinggi); asal.getContext('2d')!.putImageData(d, 0, 0);
  const W = 240, H = 300, m = 0.18, bw = (x1 - x0 + 1) * (1 + 2 * m), bh = (y1 - y0 + 1) * (1 + 2 * m), s = Math.max(W / bw, H / bh);
  const k = new OffscreenCanvas(W, H), c = k.getContext('2d')!; c.fillStyle = '#070b14'; c.fillRect(0, 0, W, H);
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2; c.drawImage(asal, cx - W / 2 / s, cy - H / 2 / s, W / s, H / s, 0, 0, W, H);
  return (await k.convertToBlob({ type: 'image/webp', quality: 0.82 })).arrayBuffer();
}

async function jalankan(m: PesanMulai) {
  const { bingkai, opsi } = m, N = bingkai.length, lebar = bingkai[0].width, tinggi = bingkai[0].height;
  const kanvas = new OffscreenCanvas(lebar, tinggi), ctx = kanvas.getContext('2d', { willReadFrequently: true })!;
  let pemisah: InteractiveSegmenter | null = null, jenis: 'ai' | 'warna' = 'warna';
  if (opsi.pemisah === 'ai') { maju('segmen', 0); pemisah = await muatPemisah(m.dasar).catch(() => null); if (pemisah) jenis = 'ai'; }

  const hasil: BingkaiPindai[] = []; let titik = m.titik, terakhirBaik: Titik = m.titik;
  const minimal = lebar * tinggi * 0.006, maksimal = lebar * tinggi * 0.8;
  for (let i = 0; i < N; i++) {
    const g = bingkai[i]; ctx.drawImage(g, 0, 0); const warna = ctx.getImageData(0, 0, lebar, tinggi).data;
    let topeng: Uint8Array | null = null;
    if (pemisah) {
      // Model yang jatuh ke CPU bisa butuh beberapa detik per bingkai, atau mengembalikan topeng kosong:
      // diuji pada bingkai pertama; bila lambat atau tidak masuk akal, sisa bingkai memakai pemisah warna.
      const t0 = performance.now(); topeng = topengModel(pemisah, g, titik, lebar, tinggi); const lama = performance.now() - t0;
      if (topeng) topeng = bersihkanTopeng(topeng, lebar, tinggi, titik, { lebarkan: 1 });
      const masuk = topeng ? luas(topeng) : 0;
      if (lama > 700 || masuk < minimal || masuk > maksimal) { pemisah.close(); pemisah = null; jenis = 'warna'; topeng = null; }
    }
    if (!topeng || luas(topeng) < minimal) topeng = segmenWarna(warna, lebar, tinggi, titik);
    hasil.push({ lebar, tinggi, topeng, warna });
    // Titik acuan mengikuti pusat benda bingkai sebelumnya, supaya benda tetap terkunci saat kamera berkeliling.
    const pusat = luas(topeng) >= lebar * tinggi * 0.006 ? pusatTopengNormal(topeng, lebar, tinggi) : null;
    if (pusat) { terakhirBaik = { x: 0.6 * pusat.x + 0.4 * m.titik.x, y: 0.6 * pusat.y + 0.4 * m.titik.y }; } titik = terakhirBaik;
    g.close(); maju('segmen', (i + 1) / N);
  }
  pemisah?.close();
  const terisi = hasil.filter((b) => luas(b.topeng) >= lebar * tinggi * 0.006);
  if (terisi.length < 3) throw new Error('tidakAda');

  const u = ukir(hasil, { resolusi: opsi.resolusi, miring: opsi.miring, arah: opsi.arah, toleransi: opsi.toleransi, lapor: (tahap, n) => maju(tahap, n) });

  // Ringkas mesh supaya ringan di panggung dan di IndexedDB.
  let { pos, nor, col, idx } = u;
  if (idx.length / 3 > opsi.segitigaMaks) {
    await MeshoptSimplifier.ready;
    const n = pos.length / 3, A = 6, sifat = new Float32Array(n * A);
    for (let i = 0; i < n; i++) { sifat.set(nor.subarray(i * 3, i * 3 + 3), i * A); sifat.set(col.subarray(i * 3, i * 3 + 3), i * A + 3); }
    const [baru] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, sifat, A, [0.3, 0.3, 0.3, 0.7, 0.7, 0.7], null, opsi.segitigaMaks * 3, 0.03, []);
    const peta = new Int32Array(n).fill(-1), pakai: number[] = [];
    const idx2 = new Uint32Array(baru.length); for (let i = 0; i < baru.length; i++) { const v = baru[i]; if (peta[v] < 0) { peta[v] = pakai.length; pakai.push(v); } idx2[i] = peta[v]; }
    const ambil = (a: Float32Array) => { const o = new Float32Array(pakai.length * 3); pakai.forEach((v, i) => o.set(a.subarray(v * 3, v * 3 + 3), i * 3)); return o; };
    pos = ambil(pos); nor = ambil(nor); col = ambil(col); idx = idx2;
  }
  const pertama = terisi[0], rata = warnaRata(pertama.warna, pertama.topeng);
  const gambar = await gambarKartu(pertama.warna, pertama.topeng, lebar, tinggi).catch(() => null);
  const h: HasilPindai = { pos, nor, col, idx, segitiga: idx.length / 3, bingkai: terisi.length, isi: u.isi, energi: energiDari(rata), pemisah: jenis, gambar };
  kirim({ jenis: 'selesai', hasil: h }, [pos.buffer, nor.buffer, col.buffer, idx.buffer, ...(gambar ? [gambar] : [])]);
}

self.onmessage = (e: MessageEvent<PesanMulai>) => {
  if (e.data.jenis !== 'mulai') return;
  jalankan(e.data).catch((x) => kirim({ jenis: 'gagal', pesan: String((x as Error)?.message ?? x) }));
};
