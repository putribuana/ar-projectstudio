import { h, T } from './h';

/** Bawah layar: petunjuk tetap dan pesan sesaat, dengan tombol opsional. */
export function Pesan() {
  const petunjuk = h('p', { class: 'petunjuk', role: 'status' }), aksi = h('div', { class: 'baris-aksi' });
  let jamPesan = 0, dasar = '';
  const tampil = (t: string) => { petunjuk.textContent = t; petunjuk.hidden = !t; };
  tampil('');
  return {
    el: h('section', { class: 'bar' }, petunjuk, aksi),
    /** Petunjuk tetap, tampil bila tidak ada pesan sesaat. */
    petunjuk(t: string) { dasar = t; if (!jamPesan) tampil(t); },
    pesan(t: string, lama = 4500, tombol?: { teks: string; klik(): void }) {
      clearTimeout(jamPesan); tampil(t); const bersih = () => { jamPesan = 0; aksi.replaceChildren(); tampil(dasar); };
      aksi.replaceChildren(...(tombol ? [h('button', { class: 'tombol kecil', onclick: () => { clearTimeout(jamPesan); bersih(); tombol.klik(); } }, tombol.teks)] : []));
      jamPesan = window.setTimeout(bersih, lama);
    },
    T,
  };
}
