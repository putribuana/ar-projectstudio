import type { StatusAlat as S, Toko } from '../inti/toko';
import { h, ikon, T } from './h';

/** Kanan atas: kamera dan bahasa. Status selalu tertulis, bukan hanya warna. */
export function StatusAlat(toko: Toko, o: { kamera(): void; bahasa(): void }) {
  const status = h('span', { class: 'status' });
  const kam = h('button', { class: 'alat', onclick: o.kamera }, h('span', { class: 'gambar' }, ikon('kamera', 'coret')), h('span', { class: 'teks-alat' }, h('span', { t: 'kamera' }), status));
  const atur = (s: S) => { kam.dataset.status = s; kam.setAttribute('aria-pressed', String(s === 'menyala')); status.textContent = T(s); };
  const bhs = h('button', { class: 'alat bahasa', onclick: o.bahasa });
  toko.pantau((k) => { atur(k.kamera); bhs.textContent = k.bahasa === 'id' ? 'ID' : 'EN'; bhs.setAttribute('aria-label', k.bahasa === 'id' ? 'Bahasa Indonesia. Switch to English' : 'English. Ganti ke bahasa Indonesia'); });
  return h('div', { class: 'status-alat' }, kam, bhs);
}
