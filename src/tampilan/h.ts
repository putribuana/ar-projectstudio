import { kamus, type KunciTeks } from '../inti/teks';
import type { Bahasa } from '../inti/tipe';

type Anak = Node | string | null | false | undefined;
type Sifat = Record<string, unknown> & { t?: KunciTeks; tLabel?: KunciTeks; tPetunjuk?: KunciTeks };
let bahasa: Bahasa = 'id';
export const T = (k: KunciTeks) => kamus[bahasa][k];

/** Pembuat elemen kecil. `t`, `tLabel`, `tPetunjuk` ikut berganti saat bahasa diganti. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, s: Sifat = {}, ...anak: Anak[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(s)) {
    if (v == null || v === false) continue;
    if (k === 't') { e.dataset.t = v as string; e.textContent = T(v as KunciTeks); }
    else if (k === 'tLabel') { e.dataset.tLabel = v as string; e.setAttribute('aria-label', T(v as KunciTeks)); }
    else if (k === 'tPetunjuk') { e.dataset.tPetunjuk = v as string; e.setAttribute('placeholder', T(v as KunciTeks)); }
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...anak.filter((a): a is Node | string => a != null && a !== false));
  return e;
}
export function terapkanBahasa(b: Bahasa) {
  bahasa = b; document.documentElement.lang = b;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => { e.textContent = T(e.dataset.t as KunciTeks); });
  document.querySelectorAll<HTMLElement>('[data-t-label]').forEach((e) => e.setAttribute('aria-label', T(e.dataset.tLabel as KunciTeks)));
  document.querySelectorAll<HTMLElement>('[data-t-petunjuk]').forEach((e) => e.setAttribute('placeholder', T(e.dataset.tPetunjuk as KunciTeks)));
}

const GAMBAR = {
  kamera: '<path d="M3 7h11v10H3zM14 10.5 21 7v10l-7-3.5"/>',
  coret: '<path d="M4 4l16 16"/>', tutup: '<path d="M5 5l14 14M19 5 5 19"/>', daftar: '<path d="M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z"/>',
  kendali: '<path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>',
  bantuan: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.6v.2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.4v.2"/>',
  mekar: '<circle cx="12" cy="12" r="2.6"/><path d="M12 3.5c1.8 2.2 1.8 4.4 0 6.6-1.8-2.2-1.8-4.4 0-6.6zM12 20.5c-1.8-2.2-1.8-4.4 0-6.6 1.8 2.2 1.8 4.4 0 6.6zM3.5 12c2.2-1.8 4.4-1.8 6.6 0-2.2 1.8-4.4 1.8-6.6 0zM20.5 12c-2.2 1.8-4.4 1.8-6.6 0 2.2-1.8 4.4-1.8 6.6 0z"/>',
  bunga: '<circle cx="12" cy="10" r="2.2"/><path d="M12 3.2c1.5 1.9 1.5 3.7 0 5.6-1.5-1.9-1.5-3.7 0-5.6zM5.2 7.6c2.4-.3 3.9.6 4.7 2.9-2.4.3-3.9-.6-4.7-2.9zM18.8 7.6c-.8 2.3-2.3 3.2-4.7 2.9.8-2.3 2.3-3.2 4.7-2.9zM7.2 15.3c.6-2.3 2.2-3.3 4.6-3.1-.6 2.3-2.2 3.3-4.6 3.1zM16.8 15.3c-2.4.2-4-.8-4.6-3.1 2.4-.2 4 .8 4.6 3.1zM12 13v8"/>',
  pindai: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M12 7.5 16 9.7v4.6L12 16.5l-4-2.2V9.7z"/><path d="M12 12v4.5M8 9.7l4 2.3 4-2.3"/>',
  unduh: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>', rekam: '<circle cx="12" cy="12" r="5.5"/>', berhenti: '<rect x="7" y="7" width="10" height="10" rx="1"/>',
  hapus: '<path d="M5 7h14M9 7V4h6v3M8 7l.8 12h6.4L16 7"/>', berkas: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
  kiri: '<path d="M15 5l-7 7 7 7"/>', kanan: '<path d="M9 5l7 7-7 7"/>', atas: '<path d="M5 15l7-7 7 7"/>', bawah: '<path d="M5 9l7 7 7-7"/>', tambah: '<path d="M12 5v14M5 12h14"/>', kurang: '<path d="M5 12h14"/>', ulang: '<path d="M4 4v6h6M4.5 10a8 8 0 1 1-.6 5"/>',
};
export function ikon(...n: (keyof typeof GAMBAR)[]) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ikon'); s.innerHTML = n.map((q) => GAMBAR[q]).join(''); return s;
}
