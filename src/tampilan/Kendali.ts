import type { KunciTeks } from '../inti/teks';
import type { Perintah } from '../inti/tipe';
import { h, ikon } from './h';

/** Padanan tombol untuk setiap gestur. Tombol bisa ditahan. */
export function Kendali(kirim: (p: Perintah) => void) {
  const tahan = (label: KunciTeks, gambar: Parameters<typeof ikon>[0], p: Perintah) => {
    let jam = 0; const stop = () => { clearInterval(jam); jam = 0; };
    return h('button', { class: 'tombol kotak', tLabel: label, onclick: () => kirim(p), onpointerdown: () => { stop(); jam = window.setInterval(() => kirim(p), 110); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop }, ikon(gambar));
  };
  const grup = (t: KunciTeks, kelas: string, ...b: HTMLElement[]) => h('fieldset', { class: kelas }, h('legend', { t }), ...b);
  return h('section', { class: 'kendali panel sudut', id: 'kendali', tLabel: 'kendali', hidden: true },
    grup('putar', 'silang4', tahan('miringAtas', 'atas', { jenis: 'putar', dx: 0, dy: -0.05 }), tahan('putarKiri', 'kiri', { jenis: 'putar', dx: -0.04, dy: 0 }), tahan('putarKanan', 'kanan', { jenis: 'putar', dx: 0.04, dy: 0 }), tahan('miringBawah', 'bawah', { jenis: 'putar', dx: 0, dy: 0.05 })),
    grup('pindah', 'silang4', tahan('geserAtas', 'atas', { jenis: 'geser', dx: 0, dy: -0.03 }), tahan('geserKiri', 'kiri', { jenis: 'geser', dx: -0.03, dy: 0 }), tahan('geserKanan', 'kanan', { jenis: 'geser', dx: 0.03, dy: 0 }), tahan('geserBawah', 'bawah', { jenis: 'geser', dx: 0, dy: 0.03 })),
    grup('ukuran', 'tumpuk', tahan('perbesar', 'tambah', { jenis: 'skala', faktor: 1.08 }), tahan('perkecil', 'kurang', { jenis: 'skala', faktor: 1 / 1.08 }), tahan('ulang', 'ulang', { jenis: 'ulang' })),
    h('div', { class: 'baris-aksi' }, h('button', { class: 'tombol kecil', t: 'urai', onclick: () => kirim({ jenis: 'urai' }) }), h('button', { class: 'tombol kecil', t: 'berikutnya', onclick: () => kirim({ jenis: 'berikutnya' }) }), h('button', { class: 'tombol kecil', t: 'mekar', onclick: () => kirim({ jenis: 'mekar' }) })));
}
