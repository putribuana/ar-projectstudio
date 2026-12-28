import '@fontsource-variable/jost';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './gaya/dasar.css';
import './gaya/panggung.css';
import './gaya/komponen.css';
import { KameraTangan } from './gestur/kamera';
import { MesinGestur, type Tangan } from './gestur/mesin';
import { muatKatalog } from './inti/katalog';
import { pasangMasukan } from './inti/masukan';
import { isi } from './inti/teks';
import type { Bahasa, Bunga, Perintah } from './inti/tipe';
import { buatToko } from './inti/toko';
import { Panggung } from './panggung/Panggung';
import { DaftarBunga } from './tampilan/DaftarBunga';
import { Bantuan } from './tampilan/Dialog';
import { h, ikon, T, terapkanBahasa } from './tampilan/h';
import { Kendali } from './tampilan/Kendali';
import { LapisanTangan } from './tampilan/LapisanTangan';
import { PanelInfo } from './tampilan/PanelInfo';
import { Pesan } from './tampilan/Pesan';
import { StatusAlat } from './tampilan/StatusAlat';

const app = document.getElementById('app')!;
const simpan = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* mode privat */ } return null; };
const gerak = matchMedia('(prefers-reduced-motion: reduce)');
const toko = buatToko({ bahasa: (simpan('bahasa') as Bahasa) ?? 'id', katalog: [], fase: 'kosong', aktif: null, kamera: 'mati', tangan: 0, gelap: false, geraksedikit: gerak.matches, pintasanHuruf: simpan('pintasan') !== 'mati' });
terapkanBahasa(toko.get().bahasa);

function adaWebGL2() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }

async function jalankan() {
  if (!adaWebGL2()) { app.append(h('main', { class: 'tanpa-webgl' }, h('p', { t: 'tanpaWebgl' }))); return; }

  const ponsel = matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
  const area = h('div', { class: 'panggung', tabindex: '-1' }); app.append(area);
  const kunciWarna = (k?: Bunga) => { document.documentElement.style.setProperty('--energi', k?.energi.utama ?? '#EAF2FF'); document.documentElement.style.setProperty('--energi2', k?.energi.kedua ?? '#7A5CFF'); };

  const panggung = new Panggung(area, {
    ponsel, paksaWebGL: new URLSearchParams(location.search).has('webgl'),
    fase: (fase, aktif) => { toko.set({ fase, aktif }); document.documentElement.dataset.fase = fase; kunciWarna(toko.get().katalog.find((k) => k.id === aktif)); },
    gagalMuat: (k) => pesan.pesan(isi(T('gagalMuat'), { x: k.nama }), 12000, { teks: T('cobaLagi'), klik: () => perintah({ jenis: 'panggil', id: k.id }) }),
  });
  panggung.gerakSedikit = gerak.matches;
  gerak.addEventListener('change', () => { panggung.gerakSedikit = gerak.matches; toko.set({ geraksedikit: gerak.matches }); });

  // ---------- satu pintu untuk semua perintah ----------
  let terakhir: string | null = null;
  const cari = (id: string | null) => toko.get().katalog.findIndex((k) => k.id === id);
  function panggil(id: string) {
    const K = toko.get().katalog, i = cari(id); if (i < 0) return; terakhir = id;
    return panggung.panggil(K[i], K[(i + 1) % K.length]);
  }
  function perintah(p: Perintah) {
    const k = toko.get(), K = k.katalog; if (!K.length) return;
    switch (p.jenis) {
      case 'panggil': if (p.id === k.aktif && k.fase === 'tampil') panggung.sentak(); else void panggil(p.id); break;
      case 'muncul': panggung.taruhDekat(p.x, p.y); void panggil(terakhir ?? K[0].id); break;
      case 'berikutnya': void panggil(K[(cari(terakhir) + 1) % K.length].id); break;
      case 'rakit': void panggil(terakhir ?? K[0].id); break;
      case 'urai': panggung.urai(); break;
      case 'mekar': panggung.mekar(); break;
      case 'putar': panggung.putar(p.dx, p.dy); break;
      case 'putarTerus': panggung.putarTerus(p.nyala); break;
      case 'skala': panggung.skala(p.faktor); break;
      case 'geser': panggung.geser(p.dx, p.dy); break;
      case 'ulang': panggung.ulang(); break;
      case 'tutup': panggung.tutup(); break;
      case 'bantuan': if (!bantuan.open) bantuan.showModal(); break;
      case 'daftar': bukaPanel(daftar.terbuka ? null : 'daftar'); break;
    }
  }

  // ---------- kamera dan gestur ----------
  const mesin = new MesinGestur((p) => { if (p.jenis !== 'putar' && p.jenis !== 'geser' && p.jenis !== 'skala') panggung.sentak(); ajar(p); perintah(p); });
  let hilangSejak = 0, lambatSejak = 0;
  const kamera = new KameraTangan({
    hasil(t, waktu) {
      const j: readonly Tangan[] = mesin.proses(t, waktu, { fase: panggung.fase, kenaBunga: (x, y) => panggung.kenaBunga(x, y) });
      lapisan.gambar(j); panggung.dipegang = j.some((q) => q.peran === 'putar' || q.peran === 'skala' || q.peran === 'genggam');
      if (j.length) hilangSejak = 0; else hilangSejak ||= waktu;
      // Pelacak di atas 70 ms selama 2 detik berarti GPU terlalu sibuk: kurangi efek.
      if (kamera.ms > 70) { lambatSejak ||= waktu; if (waktu - lambatSejak > 2000) { lambatSejak = 0; panggung.turunkanKualitas(); } } else lambatSejak = 0;
      if (toko.get().tangan !== j.length) toko.set({ tangan: j.length });
      segarkanPetunjuk();
    },
    terang: (n) => toko.set({ gelap: toko.get().gelap ? n < 0.16 : n < 0.11 }),
  });
  /** Menyalakan kamera. `janji` dipakai bila izin sudah diminta lebih awal. */
  async function nyalakanKamera(janji: Promise<void> = kamera.nyalakan()) {
    toko.set({ kamera: 'meminta' });
    try { await janji; panggung.pasangVideo(kamera.video); toko.set({ kamera: 'menyala' }); hilangSejak = 0; kamera.siapkan().catch(() => pesan.pesan(T('tanganGagal'), 8000)); return true; }
    catch (e) { const n = (e as Error).name; console.warn('kamera:', e); kamera.matikan(); toko.set({ kamera: n === 'NotSupportedError' ? 'tidak-ada' : 'gagal' }); pesan.pesan(T(n === 'NotAllowedError' ? 'izinDitolak' : n === 'NotSupportedError' ? 'kameraTakDidukung' : 'kameraGagal'), 12000); return false; }
  }
  function matikanKamera() { kamera.matikan(); panggung.pasangVideo(null); panggung.dipegang = false; lapisan.gambar([]); toko.set({ kamera: 'mati', tangan: 0, gelap: false }); segarkanPetunjuk(); }

  // Gestur diajarkan satu per satu, setelah yang sebelumnya berhasil.
  const bisa = new Set<string>();
  function ajar(p: Perintah) { if (!bisa.has(p.jenis)) { bisa.add(p.jenis); segarkanPetunjuk(); } }
  function segarkanPetunjuk() {
    const k = toko.get(); let t = '';
    if (k.kamera === 'menyala' && document.documentElement.dataset.pelacak) {
      if (k.gelap) t = T('gelap');
      else if (k.fase === 'kosong') t = T('angkat');
      else if (hilangSejak && performance.now() - hilangSejak > 2000 && !bisa.has('putar')) t = T('hilang');
      else if (!bisa.has('urai') && k.tangan === 1 && !bisa.has('putar')) t = T('ajarCubit');
      else if (!bisa.has('skala') && bisa.has('putar')) t = T('ajarDua');
      else if (!bisa.has('geser') && bisa.has('skala')) t = T('ajarGenggam');
      else if (!bisa.has('urai') && bisa.has('geser')) t = T('ajarUrai');
      else if (!bisa.has('mekar') && bisa.has('urai') && k.fase === 'tampil') t = T('ajarMekar');
    }
    pesan.petunjuk(t);
  }

  // ---------- tampilan ----------
  const lapisan = LapisanTangan(), pesan = Pesan(), bantuan = Bantuan(toko), kendali = Kendali(perintah);
  const daftar = DaftarBunga(toko, { pilih: (id) => perintah({ jenis: 'panggil', id }), berubah: (b) => tDaftar.setAttribute('aria-expanded', String(b)) });
  const tDaftar = h('button', { class: 'tombol kecil', 'aria-expanded': 'false', 'aria-controls': 'daftar', onclick: () => perintah({ jenis: 'daftar' }) }, ikon('daftar'), h('span', { t: 'daftar' }));
  const tKendali = h('button', { class: 'tombol kecil', 'aria-expanded': 'false', 'aria-controls': 'kendali', onclick: () => bukaPanel(panelTerbuka === 'kendali' ? null : 'kendali') }, ikon('kendali'), h('span', { t: 'kendali' }));
  const tTutup = h('button', { class: 'tombol kecil', onclick: () => perintah({ jenis: 'tutup' }) }, ikon('tutup'), h('span', { t: 'tutup' }));
  let panelTerbuka: 'daftar' | 'kendali' | null = null;
  function bukaPanel(p: typeof panelTerbuka) {
    panelTerbuka = p; daftar.buka(p === 'daftar'); kendali.hidden = p !== 'kendali'; tKendali.setAttribute('aria-expanded', String(p === 'kendali'));
  }
  const status = StatusAlat(toko, { kamera: () => (kamera.video.srcObject ? matikanKamera() : void nyalakanKamera()), bahasa: () => { const b: Bahasa = toko.get().bahasa === 'id' ? 'en' : 'id'; simpan('bahasa', b); terapkanBahasa(b); toko.set({ bahasa: b }); segarkanPetunjuk(); } });
  const hud = h('div', { class: 'hud' }, PanelInfo(toko), pesan.el, kendali, daftar.el, h('nav', { class: 'aksi redup' }, tDaftar, tKendali, h('button', { class: 'tombol kecil', onclick: () => perintah({ jenis: 'bantuan' }) }, ikon('bantuan'), h('span', { t: 'bantuan' })), tTutup));
  app.append(lapisan.el, hud, status, bantuan);
  toko.pantau((k, l) => { document.documentElement.dataset.tangan = String(k.tangan); tTutup.disabled = k.fase === 'kosong' || k.fase === 'menutup'; if (k.fase !== l.fase || k.kamera !== l.kamera) segarkanPetunjuk(); if (k.pintasanHuruf !== l.pintasanHuruf) simpan('pintasan', k.pintasanHuruf ? 'nyala' : 'mati'); });
  pasangMasukan(area, toko, perintah, { pegang: (b) => { panggung.dipegang = b; }, esc: () => { if (panelTerbuka) { bukaPanel(null); return true; } return false; } });

  // Kamera mati saat tab ditinggalkan, menyala lagi saat kembali.
  let kameraTadi = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { kameraTadi = toko.get().kamera === 'menyala'; if (kameraTadi) matikanKamera(); }
    else if (kameraTadi) void nyalakanKamera();
  });

  // Izin kamera diminta sejak awal, sejajar dengan pemuatan panggung.
  const tanpaKamera = new URLSearchParams(location.search).has('tanpakamera');
  const janjiKamera = tanpaKamera ? Promise.reject(Object.assign(new Error('dimatikan'), { name: 'NotAllowedError' })) : kamera.nyalakan();
  janjiKamera.catch(() => {});
  void kamera.siapkan().catch(() => {});
  const [katalog] = await Promise.all([muatKatalog(), panggung.siapkan()]);
  toko.set({ katalog }); if (!katalog.length) return;
  app.dataset.siap = 'true'; area.focus({ preventScroll: true });
  const ada = await nyalakanKamera(janjiKamera);
  // Dengan kamera, panggung kosong sampai telapak diangkat; tanpa kamera, bunga pertama langsung tampil.
  if (!ada) void panggil(toko.get().katalog[0].id);
  segarkanPetunjuk();
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('uji')) (window as any).__uji = { toko, panggung, mesin, kamera, perintah, bukaPanel };
}
jalankan().catch((e) => { console.error(e); app.append(h('p', { class: 'galat', role: 'alert' }, String((e as Error).message ?? e))); });
