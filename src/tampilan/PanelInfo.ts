import type { Toko } from '../inti/toko';
import { h } from './h';

/** Kiri atas: nama bunga dan nama ilmiahnya saja. Animasi mekar dipicu gestur huruf L, tombol M, atau panel kendali. */
export function PanelInfo(toko: Toko) {
  const nama = h('h2', { class: 'nama' }), gelar = h('p', { class: 'gelar' });
  const el = h('section', { class: 'identitas redup', 'aria-live': 'polite' }, nama, gelar);
  toko.pantau((k) => {
    const c = k.katalog.find((q) => q.id === k.aktif), ada = !!c && (k.fase === 'tampil' || k.fase === 'memuat');
    el.classList.toggle('ada', ada); el.inert = !ada; if (!c) return;
    nama.textContent = c.nama; gelar.textContent = c.gelar[k.bahasa];
  });
  return el;
}
