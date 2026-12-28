import * as THREE from 'three/webgpu';
import type { Bunga } from '../inti/tipe';
import type { Panggung } from '../panggung/Panggung';
import type { Sumber } from '../panggung/TubuhBunga';

/** Satu hasil pindai: mesh mentah plus data kartu. Disimpan utuh di IndexedDB. */
export interface Pindaian {
  id: string; nama: string; dibuat: number;
  pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint32Array;
  energi: { utama: string; kedua: string };
  /** Gambar kartu kecil (data URL WebP/JPEG). */
  gambar: string | null;
  segitiga: number; bingkai: number;
}

const NAMA_DB = 'panggung-objek-3d', TOKO = 'pindaian';
function bukaDB() {
  return new Promise<IDBDatabase>((ok, gagal) => {
    const q = indexedDB.open(NAMA_DB, 1);
    q.onupgradeneeded = () => { q.result.createObjectStore(TOKO, { keyPath: 'id' }); };
    q.onsuccess = () => ok(q.result); q.onerror = () => gagal(q.error);
  });
}
function minta<T>(f: (t: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode = 'readonly') {
  return bukaDB().then((db) => new Promise<T>((ok, gagal) => { const r = f(db.transaction(TOKO, mode).objectStore(TOKO)); r.onsuccess = () => { ok(r.result); db.close(); }; r.onerror = () => { gagal(r.error); db.close(); }; }));
}

export const semuaPindaian = () => minta<Pindaian[]>((t) => t.getAll()).then((d) => d.sort((a, b) => a.dibuat - b.dibuat));
export const simpanPindaian = (p: Pindaian) => minta((t) => t.put(p), 'readwrite');
export const hapusPindaian = (id: string) => minta((t) => t.delete(id), 'readwrite');

/** Mesh pindaian menjadi adegan Three.js dengan warna titik; tanpa animasi. */
export function sumberDari(p: Pindaian): Sumber {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 3)); g.setIndex(new THREE.BufferAttribute(p.idx, 1));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, vertexColors: true }));
  const scene = new THREE.Group(); scene.add(m);
  return { scene, animations: [] };
}

/** Data katalog untuk sebuah pindaian. */
export function bungaDari(p: Pindaian): Bunga {
  return {
    id: p.id, nama: p.nama, gelar: { id: 'Pindaian 3D', en: '3D scan' },
    tentang: { id: `Dibangun dari ${p.bingkai} bingkai video, ${p.segitiga.toLocaleString('id')} segitiga.`, en: `Built from ${p.bingkai} video frames, ${p.segitiga.toLocaleString('en')} triangles.` },
    energi: p.energi, kemunculan: 'gelombang', animasi: { diam: 'Idle' }, model: { desktop: '', ponsel: '' }, gambar: p.gambar,
    lisensi: { pemilik: '', jenis: 'pindaian', sumber: 'kamera pengguna' }, aktif: true, pindaian: true,
  };
}

/** Memuat semua pindaian tersimpan dan mendaftarkannya ke panggung. */
export async function muatPindaian(panggung: Panggung): Promise<Bunga[]> {
  if (!('indexedDB' in globalThis)) return [];
  const semua = await semuaPindaian();
  return semua.map((p) => { panggung.daftarkanSumber(p.id, async () => sumberDari(p)); return bungaDari(p); });
}
