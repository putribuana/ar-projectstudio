import type { Tangan } from '../gestur/mesin';
import { h } from './h';

/** Lingkaran tipis di telapak: menandai bentuk yang terbaca dan kemajuan tahan. */
export function LapisanTangan() {
  const el = h('div', { class: 'lapisan-tangan', 'aria-hidden': 'true' });
  const buat = () => { const w = document.createElement('div'); w.className = 'penanda'; w.innerHTML = '<svg viewBox="0 0 64 64"><circle class="dasar" cx="32" cy="32" r="28"/><circle class="maju" cx="32" cy="32" r="28" pathLength="100"/></svg>'; el.append(w); return w; };
  const p = [buat(), buat()];
  return { el, gambar(t: readonly Tangan[]) {
    p.forEach((w, i) => {
      const j = t[i]; w.classList.toggle('ada', !!j); if (!j) return;
      w.style.transform = `translate(${j.x * innerWidth}px, ${j.y * innerHeight}px)`; w.dataset.bentuk = j.bentuk; w.dataset.peran = j.peran ?? ''; w.style.setProperty('--maju', String(100 - j.kemajuan * 100));
    });
  } };
}
