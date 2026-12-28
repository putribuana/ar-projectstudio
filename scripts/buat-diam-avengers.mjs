// Membuat gambar diam (pose berdiri) tiap karakter dari klipnya: public/gambar/<video.gambar>,
// diambil pada detik `video.detikDiam` (bawaan 0). Gambar ini yang ditampilkan saat karakter diam,
// karena tekstur video yang dijeda tidak selalu terkirim ke GPU (Safari iOS menampilkan hitam).
// ffmpeg: dari env FFMPEG, atau `ffmpeg` di PATH.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const akar = process.cwd(), folder = join(akar, 'konten/avengers'), ffmpeg = process.env.FFMPEG || 'ffmpeg';
const hanya = process.argv.slice(2);
let n = 0;
for (const f of readdirSync(folder).filter((f) => f.endsWith('.json'))) {
  const k = JSON.parse(readFileSync(join(folder, f), 'utf8'));
  if (!k.video?.gambar || (hanya.length && !hanya.includes(k.id))) continue;
  const sumber = join(akar, 'public/video', k.video.berkas), tujuan = join(akar, 'public/gambar', k.video.gambar);
  if (!existsSync(sumber)) { console.error(`${k.id}: klip ${k.video.berkas} tidak ada`); process.exitCode = 1; continue; }
  mkdirSync(dirname(tujuan), { recursive: true });
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-ss', String(k.video.detikDiam ?? 0), '-i', sumber, '-frames:v', '1', '-q:v', '2', tujuan], { stdio: 'inherit' });
  console.log(`${k.id}: ${k.video.gambar} (detik ${k.video.detikDiam ?? 0})`); n++;
}
console.log(`${n} gambar diam dibuat`);
