// Menyalin berkas WASM MediaPipe ke public/ dan memastikan model-modelnya ada,
// supaya semuanya disajikan dari domain sendiri.
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const akar = fileURLToPath(new URL('../', import.meta.url));
const tujuan = `${akar}public/mediapipe/`;
const ukuran = (p) => stat(p).then((s) => s.size, () => 0);
await mkdir(tujuan, { recursive: true });
for (const f of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  const asal = `${akar}node_modules/@mediapipe/tasks-vision/wasm/${f}`;
  if ((await ukuran(asal)) !== (await ukuran(tujuan + f))) { await copyFile(asal, tujuan + f); console.log(`disalin: ${f}`); }
}

const MODEL = [
  { berkas: 'hand_landmarker.task', minimal: 7_000_000, label: 'model tangan (7,8 MB)', wajib: true, url: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' },
];
for (const m of MODEL) {
  const jalur = tujuan + m.berkas;
  if (m.opsional || (await ukuran(jalur)) >= m.minimal) continue;
  console.log(`mengunduh ${m.label}…`);
  try {
    const r = await fetch(m.url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    await writeFile(jalur, Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    if (m.wajib) throw new Error(`${m.label} gagal diunduh: ${e.message}`);
  }
}
