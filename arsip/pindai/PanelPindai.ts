import type { KameraTangan } from '../gestur/kamera';
import { isi } from '../inti/teks';
import type { Toko } from '../inti/toko';
import type { Panggung } from '../panggung/Panggung';
import { h, ikon, T } from '../tampilan/h';
import { ambilBingkai, pratinjauVideo, type InfoVideo } from './bingkai';
import { unduhGLB } from './ekspor';
import type { HasilPindai, OpsiPindai } from './pindai.worker';
import type { Titik } from './segmen';
import { bungaDari, hapusPindaian, simpanPindaian, sumberDari, type Pindaian } from './simpanan';

type Keadaan = 'pilih' | 'rekam' | 'atur' | 'proses' | 'hasil';
const keDataURL = (buf: ArrayBuffer) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(new Blob([buf], { type: 'image/webp' })); });

/** Panel pindai 3D: pilih atau rekam video, tandai benda, proses di worker, lalu simpan ke daftar bunga. */
export class PanelPindai {
  readonly el: HTMLElement;
  private isiPanel = h('div', { class: 'isi-pindai' });
  private keadaan: Keadaan = 'pilih';
  private berkas: Blob | null = null; private info: InfoVideo | null = null;
  private titik: Titik = { x: 0.5, y: 0.5 }; private miring = 12; private arah: 1 | -1 = 1;
  private pekerja: Worker | null = null; private tanda = { batal: false };
  private perekam: MediaRecorder | null = null; private jamRekam = 0; private potongan: Blob[] = [];
  private sementara: Pindaian | null = null;
  /** Hasil terakhir, untuk uji otomatis. */
  hasilTerakhir: (HasilPindai & { id: string }) | null = null;
  private galat = '';
  private ponsel = matchMedia('(pointer: coarse) and (max-width: 900px)').matches;

  constructor(private toko: Toko, private panggung: Panggung, readonly o: { kamera: KameraTangan; tutup(): void; panggil(id: string): void }) {
    this.el = h('section', { class: 'pindai panel sudut', id: 'pindai', tLabel: 'pindaiJudul' }, h('h3', { t: 'pindaiJudul' }), this.isiPanel, h('button', { class: 'tombol kecil silang', tLabel: 'tutup', onclick: () => o.tutup() }, ikon('tutup')));
    this.toko.pantau((k, l) => { if (k.bahasa !== l.bahasa || k.kamera !== l.kamera) this.gambar(); });
    this.gambar();
  }

  private ke(k: Keadaan) { this.keadaan = k; this.gambar(); }
  private gambar() {
    const k = this.toko.get(), G = this.galat ? h('p', { class: 'galat-pindai', role: 'alert' }, this.galat) : null;
    const isiBaru: (Node | null | false)[] = [];
    if (this.keadaan === 'pilih') {
      const masuk = h('input', { type: 'file', accept: 'video/*', onchange: () => { const f = masuk.files?.[0]; if (f) void this.pilih(f); masuk.value = ''; } });
      isiBaru.push(h('p', { t: 'pindaiCara' }), G,
        h('div', { class: 'baris-aksi' }, h('label', { class: 'tombol kecil' }, ikon('berkas'), h('span', { t: 'pindaiPilih' }), masuk), k.kamera === 'menyala' && h('button', { class: 'tombol kecil', onclick: () => this.mulaiRekam() }, ikon('rekam'), h('span', { t: 'pindaiRekam' }))),
        h('p', { class: 'kecil', t: 'pindaiCatatan' }));
    } else if (this.keadaan === 'rekam') {
      const detik = h('p', { class: 'merekam' }, isi(T('pindaiMerekam'), { x: '0' }));
      clearInterval(this.jamRekam); const mulai = performance.now(); this.jamRekam = window.setInterval(() => { detik.textContent = isi(T('pindaiMerekam'), { x: String(Math.round((performance.now() - mulai) / 1000)) }); }, 500);
      isiBaru.push(h('p', { t: 'pindaiCara' }), detik, h('div', { class: 'baris-aksi' }, h('button', { class: 'tombol kecil utama', onclick: () => this.berhentiRekam() }, ikon('berhenti'), h('span', { t: 'pindaiBerhenti' })), h('button', { class: 'tombol kecil', t: 'pindaiBatal', onclick: () => { this.berhentiRekam(true); } })));
    } else if (this.keadaan === 'atur' && this.info) {
      const kanvas = h('canvas', { width: this.info.lebar, height: this.info.tinggi }); kanvas.getContext('2d')!.drawImage(this.info.gambar, 0, 0);
      const penanda = h('span', { class: 'titik' }), letak = () => { penanda.style.left = `${this.titik.x * 100}%`; penanda.style.top = `${this.titik.y * 100}%`; }; letak();
      const pratinjau = h('div', { class: 'pratinjau', onclick: (e: MouseEvent) => { const r = pratinjau.getBoundingClientRect(), s = Math.min(r.width / this.info!.lebar, r.height / this.info!.tinggi), w = this.info!.lebar * s, hh = this.info!.tinggi * s; this.titik = { x: Math.min(1, Math.max(0, (e.clientX - r.left - (r.width - w) / 2) / w)), y: Math.min(1, Math.max(0, (e.clientY - r.top - (r.height - hh) / 2) / hh)) }; letak(); } }, kanvas, penanda);
      penanda.style.left = `${this.titik.x * 100}%`;
      const geser = h('input', { type: 'range', min: '0', max: '35', step: '1', value: String(this.miring), oninput: () => { this.miring = Number(geser.value); nilai.textContent = `${this.miring}°`; } }), nilai = h('span', {}, `${this.miring}°`);
      const tArah = (a: 1 | -1, t: 'pindaiKiri' | 'pindaiKanan') => h('button', { class: 'tombol kecil', 'aria-pressed': String(this.arah === a), t, onclick: () => { this.arah = a; this.gambar(); } });
      isiBaru.push(h('p', { class: 'kecil', t: 'pindaiTitik' }), pratinjau, G,
        h('label', { class: 'baris' }, h('span', { t: 'pindaiSudut' }), nilai, geser),
        h('div', { class: 'baris' }, h('span', { t: 'pindaiArah' }), h('div', { class: 'pilihan' }, tArah(1, 'pindaiKiri'), tArah(-1, 'pindaiKanan'))),
        h('p', { class: 'kecil' }, `${T('pindaiModel')}: ${this.adaModel ? T('pindaiModelAI') : T('pindaiModelSederhana')} · ${Math.round(this.info.durasi)} s`),
        h('div', { class: 'baris-aksi' }, h('button', { class: 'tombol kecil utama', t: 'pindaiMulai', onclick: () => void this.mulai() }), h('button', { class: 'tombol kecil', t: 'pindaiBatal', onclick: () => { this.berkas = null; this.info = null; this.galat = ''; this.ke('pilih'); } })));
    } else if (this.keadaan === 'proses') {
      this.maju = h('progress', { max: '1', value: '0' }); this.tahap = h('div', { class: 'tahap' }, h('span', { t: 'pindaiTahapBingkai' }), h('span', {}, '0%'));
      isiBaru.push(this.tahap, this.maju, h('div', { class: 'baris-aksi' }, h('button', { class: 'tombol kecil', t: 'pindaiBatal', onclick: () => this.batalkan() })));
    } else if (this.keadaan === 'hasil' && this.sementara) {
      const p = this.sementara, nama = h('input', { type: 'text', value: p.nama, maxlength: '40', oninput: () => { p.nama = nama.value; } });
      isiBaru.push(h('p', {}, isi(T('pindaiSelesai'), { x: p.segitiga.toLocaleString(k.bahasa), y: String(p.bingkai) })), G,
        h('label', { class: 'baris' }, h('span', { t: 'pindaiNama' }), nama),
        h('div', { class: 'baris-aksi' }, h('button', { class: 'tombol kecil utama', onclick: () => void this.simpan() }, ikon('daftar'), h('span', { t: 'pindaiSimpan' })), h('button', { class: 'tombol kecil', onclick: () => void unduhGLB(p) }, ikon('unduh'), h('span', { t: 'pindaiUnduh' })), h('button', { class: 'tombol kecil bahaya', onclick: () => this.buang() }, ikon('hapus'), h('span', { t: 'pindaiBuang' }))),
        h('p', { class: 'kecil', t: 'pindaiCatatan' }));
    }
    this.isiPanel.replaceChildren(...isiBaru.filter((n): n is Node => !!n));
  }
  private maju: HTMLProgressElement | null = null; private tahap: HTMLElement | null = null;
  private adaModel = true;

  // ---------- memilih atau merekam video ----------
  async pilih(f: Blob) {
    this.galat = '';
    try { this.info = await pratinjauVideo(f, this.ponsel ? 256 : 320); }
    catch (e) { this.galat = isi(T('pindaiGagal'), { x: String((e as Error).message) }); this.ke('pilih'); return; }
    if (this.info.durasi < 4) { this.galat = T('pindaiPendek'); this.info = null; this.ke('pilih'); return; }
    this.berkas = f; this.titik = { x: 0.5, y: 0.5 }; this.ke('atur');
  }
  private mulaiRekam() {
    const arus = this.o.kamera.arus; if (!arus) return;
    const jenis = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m));
    try { this.perekam = new MediaRecorder(arus, jenis ? { mimeType: jenis, videoBitsPerSecond: 4_000_000 } : undefined); }
    catch (e) { this.galat = isi(T('pindaiGagal'), { x: String((e as Error).message) }); this.gambar(); return; }
    this.potongan = []; this.perekam.ondataavailable = (e) => { if (e.data.size) this.potongan.push(e.data); };
    this.perekam.onstop = () => { const b = new Blob(this.potongan, { type: this.perekam?.mimeType || 'video/webm' }); this.perekam = null; if (b.size && !this.dibatalkan) void this.pilih(b); else this.ke('pilih'); };
    this.dibatalkan = false; this.perekam.start(1000); this.galat = ''; this.ke('rekam');
  }
  private dibatalkan = false;
  private berhentiRekam(batal = false) { clearInterval(this.jamRekam); this.dibatalkan = batal; if (this.perekam?.state !== 'inactive') this.perekam?.stop(); else this.ke('pilih'); }

  // ---------- memproses ----------
  async mulai() {
    if (!this.berkas) return;
    this.galat = ''; this.tanda = { batal: false }; this.ke('proses');
    const N = this.ponsel ? 48 : 72, lebar = this.ponsel ? 256 : 320, tanda = this.tanda;
    let bingkai: ImageBitmap[];
    try { ({ bingkai } = await ambilBingkai(this.berkas, N, lebar, (n) => this.lapor('bingkai', n), tanda)); }
    catch (e) { if (!tanda.batal) { this.galat = isi(T('pindaiGagal'), { x: String((e as Error).message) }); this.ke('atur'); } return; }
    if (tanda.batal) { bingkai.forEach((b) => b.close()); return; }
    const opsi: OpsiPindai = { resolusi: this.ponsel ? 96 : 128, miring: (this.miring * Math.PI) / 180, arah: this.arah, toleransi: 2, pemisah: 'ai', segitigaMaks: this.ponsel ? 16000 : 30000 };
    const w = (this.pekerja = new Worker(new URL('./pindai.worker.ts', import.meta.url), { type: 'module' }));
    w.onerror = (e) => this.gagal(e.message || 'worker');
    w.onmessage = ({ data }) => {
      if (data.jenis === 'maju') this.lapor(data.tahap, data.maju);
      else if (data.jenis === 'gagal') this.gagal(data.pesan);
      else if (data.jenis === 'selesai') void this.selesai(data.hasil as HasilPindai);
    };
    w.postMessage({ jenis: 'mulai', bingkai, titik: this.titik, opsi, dasar: new URL(`${import.meta.env.BASE_URL}mediapipe`, location.href).href }, bingkai);
  }
  private lapor(tahap: string, n: number) {
    const urut = ['bingkai', 'segmen', 'ukir', 'warna', 'mesh'], i = Math.max(0, urut.indexOf(tahap)), total = (i + n) / urut.length;
    if (this.maju) this.maju.value = total;
    if (this.tahap) { const kunci = (`pindaiTahap${tahap.charAt(0).toUpperCase()}${tahap.slice(1)}`) as 'pindaiTahapUkir'; this.tahap.replaceChildren(h('span', {}, T(kunci) ?? tahap), h('span', {}, `${Math.round(total * 100)}%`)); }
  }
  private gagal(pesan: string) {
    this.pekerja?.terminate(); this.pekerja = null;
    this.galat = pesan === 'tidakAda' || pesan.includes('siluet') ? T('pindaiTakAda') : isi(T('pindaiGagal'), { x: pesan });
    this.ke('atur');
  }
  private batalkan() { this.tanda.batal = true; this.pekerja?.terminate(); this.pekerja = null; this.ke('atur'); }

  private async selesai(r: HasilPindai) {
    this.pekerja?.terminate(); this.pekerja = null; this.adaModel = r.pemisah === 'ai';
    const id = `pindai-${Date.now().toString(36)}`, n = this.toko.get().katalog.filter((k) => k.pindaian).length + 1;
    const p: Pindaian = { id, nama: `${this.toko.get().bahasa === 'id' ? 'Pindaian' : 'Scan'} ${n}`, dibuat: Date.now(), pos: r.pos, nor: r.nor, col: r.col, idx: r.idx, energi: r.energi, gambar: r.gambar ? await keDataURL(r.gambar) : null, segitiga: r.segitiga, bingkai: r.bingkai };
    this.sementara = p; this.hasilTerakhir = { ...r, id };
    this.panggung.daftarkanSumber(id, async () => sumberDari(p));
    this.toko.set({ katalog: [...this.toko.get().katalog, bungaDari(p)] });
    this.ke('hasil'); this.o.panggil(id);
  }

  // ---------- menyimpan, membuang, menghapus ----------
  private async simpan() {
    const p = this.sementara; if (!p) return; p.nama = p.nama.trim() || p.id;
    try { await simpanPindaian(p); } catch (e) { this.galat = isi(T('pindaiGagal'), { x: String((e as Error).message) }); this.gambar(); return; }
    this.toko.set({ katalog: this.toko.get().katalog.map((k) => (k.id === p.id ? bungaDari(p) : k)) });
    this.sementara = null; this.berkas = null; this.info = null; this.galat = ''; this.ke('pilih'); this.o.tutup();
  }
  private buang() {
    const p = this.sementara; if (!p) return;
    this.panggung.lupakanSumber(p.id); this.toko.set({ katalog: this.toko.get().katalog.filter((k) => k.id !== p.id) });
    this.sementara = null; this.ke('atur');
  }
  async hapus(id: string) {
    await hapusPindaian(id); this.panggung.lupakanSumber(id);
    this.toko.set({ katalog: this.toko.get().katalog.filter((k) => k.id !== id) });
  }
}
