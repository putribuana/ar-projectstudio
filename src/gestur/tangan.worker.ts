/// <reference lib="webworker" />
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

// MediaPipe mengirim metrik pemakaian ke server Google. Produk ini berjanji
// tidak ada permintaan keluar dari pelacak tangan, jadi semua fetch ke luar
// domain sendiri ditolak di sini (NFR-18). CSP menjadi lapis kedua.
const fetchAsli = self.fetch.bind(self);
self.fetch = (masuk, opsi) => {
  const url = new URL(masuk instanceof Request ? masuk.url : String(masuk), self.location.href);
  if (url.origin !== self.location.origin && url.protocol !== 'blob:' && url.protocol !== 'data:') return Promise.resolve(new Response(null, { status: 204 }));
  return fetchAsli(masuk, opsi);
};
// Pemuat WASM memakai kait ini; tanpa kait, server dev Vite menolak berkas di public/.
(self as any).import = (u: string) => import(/* @vite-ignore */ u);

let pelacak: HandLandmarker | null = null;

let ganti: ((d: 'CPU') => Promise<HandLandmarker>) | null = null;
const lama: number[] = [];
let tAkhir = 0;

async function siapkan(dasar: string, paksa: string | null) {
  const berkas = await FilesetResolver.forVisionTasks(dasar, true);
  const buat = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(berkas, {
    baseOptions: { modelAssetPath: `${dasar}/hand_landmarker.task`, delegate }, runningMode: 'VIDEO', numHands: 2,
    minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5,
  });
  const pilih = async () => {
    if (paksa === 'cpu') { pelacak = await buat('CPU'); return 'CPU'; }
    try { pelacak = await buat('GPU'); ganti = buat; return 'GPU'; } catch { pelacak = await buat('CPU'); return 'CPU'; }
  };
  const d = await pilih();
  // Pemanasan: deteksi pertama menyusun shader dan bisa memakan beberapa detik.
  const k = new OffscreenCanvas(480, 270); k.getContext('2d')!.fillRect(0, 0, 480, 270);
  for (let i = 0; i < 2; i++) pelacak!.detectForVideo(k as any, ++tAkhir);
  return d;
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.jenis === 'siap') {
    try { self.postMessage({ jenis: 'siap', delegasi: await siapkan(m.dasar, m.paksa) }); } catch (g) { self.postMessage({ jenis: 'gagal', pesan: String(g) }); }
  } else if (m.jenis === 'bingkai') {
    const g: ImageBitmap = m.gambar;
    try {
      const t0 = performance.now(); tAkhir = Math.max(tAkhir + 1, m.t);
      const h = pelacak!.detectForVideo(g, tAkhir);
      lama.push(performance.now() - t0); if (lama.length > 24) lama.shift();
      // GPU yang sudah sibuk merender bisa lebih lambat daripada CPU: pindah sekali saja.
      const tengah = [...lama].sort((a, b) => a - b)[lama.length >> 1];
      if (ganti && lama.length === 24 && tengah > 40) { const b = ganti; ganti = null; const baru = await b('CPU'); pelacak!.close(); pelacak = baru; lama.length = 0; self.postMessage({ jenis: 'delegasi', delegasi: 'CPU' }); }
      self.postMessage({ jenis: 'hasil', t: m.t, ms: tengah, layar: h.landmarks, dunia: h.worldLandmarks });
    } catch (x) { self.postMessage({ jenis: 'hasil', t: m.t, layar: [], dunia: [], galat: String(x) }); } finally { g.close(); }
  }
};
