// Plugin Vite: membaca konten/<bagian>/*.json (bunga: model GLB; avengers: klip video),
// menjalankan gerbang lisensi, lalu menyajikan semuanya sebagai /katalog.json.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export const JENIS_DITOLAK = ['editorial', 'non-commercial', 'cc-by-nc', 'personal'];
const BATAS = { desktop: 3 * 1024 * 1024, ponsel: 1.5 * 1024 * 1024, video: 2.5 * 1024 * 1024 };
const sidik = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 10);

/** Mengembalikan daftar masalah lisensi; kosong berarti lolos. */
export function periksaLisensi(k: any): string[] {
  const l = k?.lisensi ?? {};
  const masalah = ['pemilik', 'jenis', 'sumber', 'bukti', 'diperiksa'].filter((f) => !String(l[f] ?? '').trim()).map((f) => `lisensi.${f} kosong`);
  if (l.diperiksa && Number.isNaN(Date.parse(l.diperiksa))) masalah.push('lisensi.diperiksa bukan tanggal');
  if (JENIS_DITOLAK.some((j) => String(l.jenis ?? '').toLowerCase().includes(j))) masalah.push(`jenis lisensi "${l.jenis}" tidak boleh dipakai`);
  return masalah;
}

/** Folder bagian di konten/: semua subfolder kecuali `lokal`. */
export function bagianKonten(akar: string) {
  const dasar = join(akar, 'konten');
  return readdirSync(dasar).filter((d) => d !== 'lokal' && statSync(join(dasar, d)).isDirectory());
}

export function bacaKatalog(akar: string) {
  const galat: string[] = [];
  const bunga = bagianKonten(akar).flatMap((bagian) => {
    const folder = join(akar, 'konten', bagian);
    return readdirSync(folder).filter((f) => f.endsWith('.json')).map((f) => {
      const nama = `${bagian}/${f}`, k = JSON.parse(readFileSync(join(folder, f), 'utf8'));
      galat.push(...periksaLisensi(k).map((m) => `${nama}: ${m}`));
      for (const w of ['id', 'nama', 'gelar', 'tentang', 'energi', 'kemunculan']) if (k[w] == null) galat.push(`${nama}: kolom "${w}" kosong`);
      const model: Record<string, string> = {}; let video: Record<string, unknown> | undefined;
      if (k.video) {
        // Karakter dari klip video berlatar hitam: satu berkas untuk desktop dan ponsel.
        const p = join(akar, 'public/video', k.video.berkas ?? '');
        if (!k.video.berkas || !existsSync(p)) galat.push(`${nama}: video tidak ditemukan`);
        else {
          if (statSync(p).size > BATAS.video) galat.push(`${nama}: video melebihi ${BATAS.video / 1048576} MB`);
          // Gambar diam wajib: inilah yang tampil selama karakter tidak beraksi.
          const g = join(akar, 'public/gambar', k.video.gambar ?? '');
          if (!k.video.gambar || !existsSync(g)) galat.push(`${nama}: gambar diam video tidak ditemukan`);
          video = { ...k.video, berkas: `video/${k.video.berkas}?v=${sidik(p)}`, gambar: k.video.gambar && existsSync(g) ? `gambar/${k.video.gambar}?v=${sidik(g)}` : '' };
        }
        model.desktop = model.ponsel = '';
      } else {
        if (k.animasi == null) galat.push(`${nama}: kolom "animasi" kosong`);
        for (const v of ['desktop', 'ponsel'] as const) {
          const p = join(akar, 'public/model', k.model?.[v] ?? '');
          if (!k.model?.[v] || !existsSync(p)) { galat.push(`${nama}: model ${v} tidak ditemukan`); continue; }
          if (statSync(p).size > BATAS[v]) galat.push(`${nama}: model ${v} melebihi ${BATAS[v] / 1048576} MB`);
          model[v] = `model/${k.model[v]}?v=${sidik(p)}`;
        }
      }
      const gambar = k.gambar && existsSync(join(akar, 'public/gambar', k.gambar)) ? `gambar/${k.gambar}` : null;
      return { ...k, model, video, gambar };
    });
  }).sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99));
  return { galat, bunga };
}

/**
 * Model percobaan dari konten/lokal (misalnya GLB dari aplikasi lain).
 * Hanya disajikan server dev dan hanya bila GLB-nya ada, jadi tidak pernah
 * masuk ke hasil build.
 */
export function bacaLokal(akar: string) {
  const folder = join(akar, 'konten/lokal');
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((f) => f.endsWith('.json')).flatMap((f) => {
    const k = JSON.parse(readFileSync(join(folder, f), 'utf8')), p = join(folder, k.model.berkas);
    if (!existsSync(p)) return [];
    const url = `lokal/${k.model.berkas}?v=${Math.round(statSync(p).mtimeMs)}`;
    return [{ kemunculan: 'gelombang', animasi: { diam: 'Idle' }, ...k, lokal: true, gambar: null, model: { desktop: url, ponsel: url, putar: k.model.putar }, lisensi: { pemilik: '', jenis: 'uji-lokal', sumber: k.sumber ?? '' }, aktif: true }];
  }).sort((a, b) => (a.urutan ?? 99) - (b.urutan ?? 99));
}

export function katalog(): Plugin {
  let akar = '';
  return {
    name: 'katalog-bunga',
    configResolved(c) { akar = c.root; },
    configureServer(s) {
      s.watcher.add(join(akar, 'konten'));
      s.middlewares.use((q, r, next) => {
        const lokal = q.url?.match(/^\/lokal\/([\w-]+\.glb)(?:\?|$)/)?.[1];
        if (lokal && existsSync(join(akar, 'konten/lokal', lokal))) { r.setHeader('content-type', 'model/gltf-binary'); return void r.end(readFileSync(join(akar, 'konten/lokal', lokal))); }
        if (q.url?.split('?')[0] !== '/katalog.json') return next();
        const { bunga, galat } = bacaKatalog(akar);
        galat.forEach((g) => s.config.logger.error(`[katalog] ${g}`));
        r.setHeader('content-type', 'application/json'); r.setHeader('cache-control', 'no-store');
        r.end(JSON.stringify({ bunga: [...bunga, ...bacaLokal(akar)] }));
      });
    },
    generateBundle() {
      const { galat, bunga } = bacaKatalog(akar);
      if (galat.length) this.error(`Gerbang lisensi menolak build:\n- ${galat.join('\n- ')}`);
      this.emitFile({ type: 'asset', fileName: 'katalog.json', source: JSON.stringify({ bunga }) });
    },
  };
}
