/** Membaca bingkai dari berkas video di utas utama (elemen <video> hanya ada di sini). */

const tunggu = (v: HTMLVideoElement, nama: string[], ms: number) => new Promise<void>((ok, gagal) => {
  const selesai = () => { nama.forEach((n) => v.removeEventListener(n, selesai)); v.removeEventListener('error', salah); clearTimeout(j); ok(); };
  const salah = () => { nama.forEach((n) => v.removeEventListener(n, selesai)); clearTimeout(j); gagal(new Error('video tidak bisa dibaca')); };
  const j = setTimeout(() => { nama.forEach((n) => v.removeEventListener(n, selesai)); gagal(new Error('video tidak bisa dibaca (waktu habis)')); }, ms);
  nama.forEach((n) => v.addEventListener(n, selesai)); v.addEventListener('error', salah);
});
async function cari(v: HTMLVideoElement, t: number) { if (Math.abs(v.currentTime - t) < 1e-3 && v.readyState >= 2) return; const p = tunggu(v, ['seeked'], 10000); v.currentTime = t; await p; }

async function siapkanVideo(berkas: Blob) {
  const url = URL.createObjectURL(berkas), v = document.createElement('video');
  Object.assign(v, { muted: true, playsInline: true, preload: 'auto', src: url });
  const bersih = () => { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); };
  try {
    await tunggu(v, ['loadedmetadata'], 15000);
    // Rekaman MediaRecorder (WebM) tidak menyimpan durasi: lompat ke ujung memaksa browser menghitungnya.
    if (!Number.isFinite(v.duration) || v.duration <= 0) { const p = tunggu(v, ['durationchange', 'seeked'], 15000); v.currentTime = 1e101; await p; await new Promise((r) => setTimeout(r, 50)); }
    if (!Number.isFinite(v.duration) || v.duration <= 0) throw new Error('durasi video tidak diketahui');
    if (!v.videoWidth) await tunggu(v, ['loadeddata', 'resize'], 10000);
    return { v, durasi: v.duration, bersih };
  } catch (e) { bersih(); throw e; }
}

export interface InfoVideo { gambar: ImageBitmap; durasi: number; lebar: number; tinggi: number; asli: [number, number] }
const ukuran = (v: HTMLVideoElement, lebar: number) => { const t = Math.round((lebar * v.videoHeight) / v.videoWidth); return { lebar, tinggi: t - (t % 2) }; };

/** Bingkai pertama untuk pratinjau dan pemilihan titik benda. */
export async function pratinjauVideo(berkas: Blob, lebar: number): Promise<InfoVideo> {
  const { v, durasi, bersih } = await siapkanVideo(berkas);
  try {
    await cari(v, Math.min(0.1, durasi / 2)); const u = ukuran(v, lebar);
    return { gambar: await createImageBitmap(v, { resizeWidth: u.lebar, resizeHeight: u.tinggi, resizeQuality: 'medium' }), durasi, ...u, asli: [v.videoWidth, v.videoHeight] };
  } finally { bersih(); }
}

/** `jumlah` bingkai berjarak waktu sama, diperkecil ke `lebar` piksel. */
export async function ambilBingkai(berkas: Blob, jumlah: number, lebar: number, lapor?: (maju: number) => void, tanda?: { batal: boolean }) {
  const { v, durasi, bersih } = await siapkanVideo(berkas);
  try {
    const u = ukuran(v, lebar), hasil: ImageBitmap[] = [];
    for (let i = 0; i < jumlah; i++) {
      if (tanda?.batal) throw new Error('batal');
      await cari(v, Math.min(durasi * ((i + 0.5) / jumlah), Math.max(0, durasi - 0.08)));
      hasil.push(await createImageBitmap(v, { resizeWidth: u.lebar, resizeHeight: u.tinggi, resizeQuality: 'medium' })); lapor?.((i + 1) / jumlah);
    }
    return { bingkai: hasil, durasi, ...u };
  } finally { bersih(); }
}
