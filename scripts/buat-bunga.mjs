// Membangun GLB lima bunga (versi desktop .d dan ponsel .m).
// Jalankan: npm run bunga              → semua bunga
//           npm run bunga -- teratai   → satu bunga
import { mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ringkas } from './lib/ringkas.mjs';
import { tulisGLB } from './lib/tulis-glb.mjs';

const keluar = fileURLToPath(new URL('../public/model/', import.meta.url));
export const SEMUA = ['teratai', 'mawar', 'anggrek', 'sakura', 'dahlia'];
const diminta = process.argv.slice(2).filter((a) => SEMUA.includes(a));
// detail: pengali jumlah ruas permukaan; maks: jatah segitiga unik di berkas.
const versi = [{ akhiran: 'd', detail: 1, maks: 50000 }, { akhiran: 'm', detail: 0.55, maks: 20000 }];

await mkdir(keluar, { recursive: true });
let gagal = 0;
for (const id of diminta.length ? diminta : SEMUA) {
  let buat;
  try { ({ default: buat } = await import(`./bunga/${id}.mjs`)); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && String(e.message).includes(`${id}.mjs`)) { console.log(`${id}: scripts/bunga/${id}.mjs belum ada, dilewati`); continue; } throw e; }
  for (const v of versi) {
    const k = buat({ detail: v.detail });
    if (!k.rangka?.urutan?.length) throw new Error(`${id}: rangka wajib ada (pakai rangkaBatang)`);
    // Jatah segitiga dibagi sebanding; mesh yang dipakai banyak simpul dihitung sekali.
    const unik = [...new Set([...(k.badan ?? []).map((b) => b.mesh), ...(k.aksesori ?? []).map((a) => a.mesh)].filter(Boolean))];
    const total = unik.reduce((s, m) => s + m.idx.length / 3, 0);
    const faktor = Math.min(1, (v.maks * 0.94) / total);
    const hasil = new Map(unik.map((m) => [m, ringkas(m, (m.idx.length / 3) * faktor)]));
    k.badan = (k.badan ?? []).map((b) => ({ ...b, mesh: hasil.get(b.mesh) }));
    k.aksesori = (k.aksesori ?? []).map((a) => (a.mesh ? { ...a, mesh: hasil.get(a.mesh) } : a));
    k.hakCipta = 'Model bunga orisinal, dibuat untuk Flowgram Project';
    const jalur = `${keluar}${id}.${v.akhiran}.glb`;
    const { segitiga } = await tulisGLB(jalur, k);
    const kb = Math.round((await stat(jalur)).size / 1024), batasKB = v.akhiran === 'd' ? 3072 : 1536;
    const lebih = segitiga > v.maks || kb > batasKB;
    if (lebih) gagal++;
    console.log(`${id}.${v.akhiran}.glb  ${segitiga.toLocaleString('id')} segitiga  ${kb} KB  ${k.aksesori.length} simpul${lebih ? '  ⚠ melebihi batas' : ''}`);
  }
}
if (gagal) process.exitCode = 1;
