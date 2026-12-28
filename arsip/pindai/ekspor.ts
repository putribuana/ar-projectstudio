import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { sumberDari, type Pindaian } from './simpanan';

/** Mengunduh pindaian sebagai GLB berwarna titik, bisa dibuka di Blender atau dipakai lagi lewat konten/lokal. */
export async function glbDari(p: Pindaian): Promise<ArrayBuffer> {
  const { scene } = sumberDari(p);
  const hasil = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: false });
  return hasil as ArrayBuffer;
}
export async function unduhGLB(p: Pindaian) {
  const buf = await glbDari(p), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' })); a.download = `${p.nama.trim().replace(/[^\w-]+/g, '_') || 'pindaian'}.glb`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
