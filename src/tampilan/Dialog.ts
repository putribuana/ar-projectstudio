import type { KunciTeks } from '../inti/teks';
import type { Toko } from '../inti/toko';
import { h, ikon, T } from './h';

export function Bantuan(toko: Toko) {
  const isi = h('div', { class: 'isi-bantuan' });
  const saklar = h('input', { type: 'checkbox', onchange: () => toko.set({ pintasanHuruf: saklar.checked }) });
  const el = h('dialog', { class: 'panel sudut bantuan', tLabel: 'bantuan', onclick: (e: MouseEvent) => { if (e.target === el) el.close(); } }, h('form', { method: 'dialog' }, h('button', { class: 'tombol kecil silang', tLabel: 'tutup' }, ikon('tutup'))), isi, h('label', { class: 'saklar' }, saklar, h('span', { t: 'pintasan' })));
  const tabel = (j: KunciTeks, b: [string, string][]) => h('section', {}, h('h3', {}, T(j)), h('dl', {}, ...b.map(([a, c]) => h('div', {}, h('dt', {}, a), h('dd', {}, c)))));
  toko.pantau((k) => {
    saklar.checked = k.pintasanHuruf; const id = k.bahasa === 'id';
    isi.replaceChildren(
      tabel('bantuanTangan', id
        ? [['Telapak terbuka, tahan', 'Memunculkan kubus dan objek'], ['Buka tangan kedua, diam sejenak', 'Mengurai objek menjadi asap'], ['Kepalkan tangan kedua', 'Merakit objek berikutnya'], ['Cubit lalu geser', 'Memutar'], ['Dua telapak, jauhkan atau dekatkan', 'Memperbesar atau mengecilkan'], ['Dua cubitan, rentangkan', 'Memperbesar atau mengecilkan'], ['Kepal di atas objek', 'Memindahkan, buka untuk melepas'], ['Telunjuk dan jempol membentuk L', 'Bunga mekar, karakter mengeluarkan kekuatannya'], ['Dua kepalan, tahan', 'Menutup objek AR']]
        : [['Open palm, hold', 'Brings up the cube and an object'], ['Open your other hand, hold still', 'Dissolves the object into smoke'], ['Close your other hand', 'Assembles the next object'], ['Pinch and drag', 'Turns'], ['Two palms, move apart or together', 'Scales'], ['Two pinches, spread', 'Scales'], ['Fist over the object', 'Moves it, open to let go'], ['Index finger and thumb in an L', 'A flower blooms, a character unleashes its power'], ['Two fists, hold', 'Closes the AR object']]),
      tabel('bantuanTik', id
        ? [['Seret, atau tombol panah', 'Memutar'], ['Roda tetikus, atau + dan −', 'Mengubah ukuran'], ['Shift + seret, atau Shift + panah', 'Memindahkan'], ['1 sampai 9', 'Memilih objek'], ['U, N, M, R', 'Urai, berikutnya, mekar, ulang posisi'], ['K, H', 'Daftar objek, bantuan'], ['Esc', 'Menutup panel, lalu objek AR']]
        : [['Drag, or arrow keys', 'Turns'], ['Mouse wheel, or + and −', 'Changes size'], ['Shift + drag, or Shift + arrows', 'Moves'], ['1 to 9', 'Picks an object'], ['U, N, M, R', 'Dissolve, next, bloom, reset'], ['K, H', 'Object list, help'], ['Esc', 'Closes panels, then the AR object']]));
  });
  return el;
}
