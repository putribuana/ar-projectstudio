import type { Bunga } from '../inti/tipe';
import type { Toko } from '../inti/toko';
import { h, ikon, T } from './h';

/** Daftar objek: jalur pilihan tanpa kamera. Bunga dan karakter dipisah judul kecil. */
export function DaftarBunga(toko: Toko, o: { pilih(id: string): void; berubah(buka: boolean): void }) {
  const kisi = h('ul', { class: 'kisi' });
  const el = h('section', { class: 'daftar panel sudut', id: 'daftar', tLabel: 'daftar', hidden: true }, kisi, h('button', { class: 'tombol kecil silang', tLabel: 'tutup', onclick: () => buka(false) }, ikon('tutup')));
  let pemicu: HTMLElement | null = null, tampil = '';
  const kartu = (c: Bunga, bahasa: 'id' | 'en') => h('li', {},
    h('button', { class: 'kartu', 'data-id': c.id, style: `--energi:${c.energi.utama};--energi2:${c.energi.kedua}`, onclick: () => { o.pilih(c.id); buka(false); } },
      h('span', { class: 'potret' }, c.gambar ? h('img', { src: c.gambar.startsWith('data:') ? c.gambar : import.meta.env.BASE_URL + c.gambar, alt: '', width: 240, height: 300, loading: 'lazy' }) : h('span', { class: 'potret-kosong' }, ikon('bunga'))),
      h('span', { class: 'kartu-nama' }, c.nama), h('span', { class: 'kartu-gelar' }, c.gelar[bahasa])));
  function gambar() {
    const k = toko.get(); tampil = `${k.bahasa}|${k.katalog.map((c) => c.id).join()}`;
    const bunga = k.katalog.filter((c) => !c.video), video = k.katalog.filter((c) => c.video);
    kisi.replaceChildren(
      ...(bunga.length && video.length ? [h('li', { class: 'bagian' }, T('bagianBunga'))] : []), ...bunga.map((c) => kartu(c, k.bahasa)),
      ...(video.length ? [h('li', { class: 'bagian' }, T('bagianAvengers'))] : []), ...video.map((c) => kartu(c, k.bahasa)));
    tandai();
  }
  function tandai() { kisi.querySelectorAll<HTMLElement>('.kartu').forEach((b) => b.setAttribute('aria-current', String(b.dataset.id === toko.get().aktif))); }
  function buka(b: boolean) {
    if (b) { if (el.hidden) pemicu = document.activeElement as HTMLElement; gambar(); }
    el.hidden = !b; o.berubah(b);
    if (b) kisi.querySelector<HTMLElement>('.kartu[aria-current="true"], .kartu')?.focus(); else if (!el.contains(document.activeElement)) pemicu?.focus?.();
  }
  toko.pantau((k) => { if (!el.hidden && tampil !== `${k.bahasa}|${k.katalog.map((c) => c.id).join()}`) gambar(); else tandai(); });
  return { el, buka, get terbuka() { return !el.hidden; } };
}
