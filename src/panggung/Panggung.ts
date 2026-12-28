import * as THREE from 'three/webgpu';
import { Fn, float, mix, pass, screenUV, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WEBKIT } from '../inti/peramban';
import type { Bunga, Fase } from '../inti/tipe';
import { AwanPartikel } from './AwanPartikel';
import { GudangBunga } from './GudangBunga';
import { KubusObjek } from './KubusObjek';
import { PengawasKualitas, TINGKAT, type Tingkat } from './kualitas';
import { U } from './seragam';
import type { Tubuh } from './Tubuh';

const TINGGI = 3.25; // tinggi pandang di bidang kubus
const SUDUT = 40, JAUH = TINGGI / 2 / Math.tan((SUDUT * Math.PI) / 360);
const PUTAR_DIAM = (12 * Math.PI) / 180, PUTAR_CEPAT = (48 * Math.PI) / 180;
const MIRING_MAKS = Math.PI / 3;
class Batal extends Error {}
const halus = (t: number) => t * t * (3 - 2 * t);
const jepit = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

interface Opsi { ponsel: boolean; paksaWebGL?: boolean; fase(f: Fase, id: string | null): void; gagalMuat(k: Bunga): void }

/** Panggung Three.js. Setiap urutan animasi bisa dipotong oleh perintah baru. */
export class Panggung {
  readonly perender: THREE.WebGPURenderer;
  private adegan = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(SUDUT, 1, 0.1, 30);
  private kubus = new KubusObjek();
  private partikel: AwanPartikel;
  private gudang: GudangBunga;
  private jalur!: THREE.RenderPipeline;
  private keluaran!: { biasa: any; pendar: any };
  private kualitas: PengawasKualitas;
  private tubuh: Tubuh | null = null;
  private tokenUrutan = 0;
  private jam = new THREE.Timer();
  private lampuTepi = [new THREE.DirectionalLight(0xffffff, 2.2), new THREE.DirectionalLight(0xffffff, 1.6)];

  // Latar
  private adaVideo = uniform(0); private cakup = uniform(new THREE.Vector2(1, 1)); private pusat = uniform(new THREE.Vector2(0.5, 0.5)); private rasio = uniform(1);
  private kanvasKosong = new THREE.DataTexture(new Uint8Array([7, 11, 20, 255]), 1, 1);
  private simpulVideo: any; private teksturVideo: THREE.Texture | null = null; private video: HTMLVideoElement | null = null;
  /** Di WebKit, frame kamera disalin ke kanvas 2D tiap bingkai supaya rotasinya benar (lihat inti/peramban.ts). */
  private kanvasVideo: HTMLCanvasElement | null = null;

  // Sasaran yang dikejar dengan halus
  private S = { yaw: 0.5, miring: 0, skala: 1, x: 0, y: 0, buka: 0 };
  private N = { yaw: 0.5, miring: 0, skala: 1, x: 0, y: 0, buka: 0 };
  private putarOtomatis = true; private cepat = false; private jeda = 0;
  gerakSedikit = false;
  fase: Fase = 'kosong';

  constructor(private wadah: HTMLElement, private o: Opsi) {
    this.perender = new THREE.WebGPURenderer({ antialias: true, forceWebGL: o.paksaWebGL, powerPreference: 'high-performance' });
    const awal = o.ponsel ? 2 : 0;
    this.kualitas = new PengawasKualitas(awal, o.ponsel ? 24 : 45, (t, n) => this.terapkan(t, n));
    this.partikel = new AwanPartikel(TINGKAT[awal].partikel);
    this.gudang = new GudangBunga(o.ponsel);
  }

  async siapkan() {
    const r = this.perender; await r.init();
    r.toneMapping = THREE.NoToneMapping; r.domElement.className = 'kanvas'; r.domElement.setAttribute('aria-hidden', 'true'); this.wadah.append(r.domElement);
    document.documentElement.dataset.perender = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2';

    const pm = new THREE.PMREMGenerator(r), ruang = new RoomEnvironment(); this.adegan.environment = pm.fromScene(ruang, 0.04).texture; this.adegan.environmentIntensity = 0.42; ruang.dispose(); pm.dispose();
    const kunci = new THREE.DirectionalLight(0xfff4e6, 1.7); kunci.position.set(-2.5, 3, 4);
    this.lampuTepi[0].position.set(3, 1.5, -3); this.lampuTepi[1].position.set(-3, -0.5, -2.5);
    this.adegan.add(kunci, ...this.lampuTepi, this.kubus); this.kubus.isi.add(this.partikel.objek); this.kubus.visible = false;
    this.kamera.position.z = JAUH;
    this.latar();

    const lintas = pass(this.adegan, this.kamera), warna = lintas.getTextureNode('output') as any;
    this.keluaran = { biasa: warna, pendar: warna.add(bloom(warna, 0.42, 0.55, 0.62) as any) };
    this.jalur = new THREE.RenderPipeline(r); this.terapkan(TINGKAT[this.kualitas.tingkat], this.kualitas.tingkat);
    this.ukur(); new ResizeObserver(() => this.ukur()).observe(this.wadah);
    r.setAnimationLoop((t) => this.bingkai(t));
  }

  private latar() {
    this.kanvasKosong.needsUpdate = true; this.simpulVideo = texture(this.kanvasKosong);
    this.adegan.backgroundNode = Fn(() => {
      const u = screenUV as any;
      const v = vec2(float(1).sub(u.x), float(1).sub(u.y)).sub(0.5).mul(this.cakup).add(0.5);
      const g = this.simpulVideo.sample(v).rgb;
      // Kamera tampil hampir penuh: sedikit diredupkan dan dibirukan supaya objek tetap menonjol.
      const jarak = u.sub(this.pusat).mul(vec2(this.rasio, 1)).length();
      const kamera = g.mul(vec3(0.5, 0.54, 0.62)).mul(mix(float(1.08), float(0.66), smoothstep(0.3, 1.2, jarak)));
      const dasar = vec3(0.0021, 0.0033, 0.007);
      const cahaya = smoothstep(0.95, 0, jarak).pow(2.2).mul(U.kabut);
      const lab = dasar.add(mix(U.utama, U.kedua, smoothstep(0.1, 0.6, jarak)).mul(vec3(0.7, 0.8, 1.25)).mul(cahaya).mul(0.042)).add(vec3(0.004, 0.007, 0.016).mul(smoothstep(0.2, 1, u.y)));
      return mix(lab, kamera.add(U.utama.mul(cahaya).mul(0.03)), this.adaVideo);
    })() as any;
  }

  /** Ukuran arus kamera bisa berubah belakangan, misalnya saat ponsel diputar: cakupan latar diukur ulang. */
  private ukurVideo = () => this.ukur();
  pasangVideo(v: HTMLVideoElement | null) {
    this.video?.removeEventListener('resize', this.ukurVideo);
    this.video = v; this.teksturVideo?.dispose(); this.teksturVideo = null;
    if (v) {
      let t: THREE.Texture;
      if (WEBKIT) { const k = (this.kanvasVideo ??= document.createElement('canvas')); this.salinVideo(k, v); t = new THREE.CanvasTexture(k); }
      else t = new THREE.VideoTexture(v);
      t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; this.teksturVideo = t; v.addEventListener('resize', this.ukurVideo);
    }
    this.simpulVideo.value = this.teksturVideo ?? this.kanvasKosong; this.adaVideo.value = v ? 1 : 0; this.ukur();
  }
  /** Menyalin frame video ke kanvas, sisi terpanjang paling banyak 960 piksel. Mengembalikan true bila ada gambar. */
  private salinVideo(k: HTMLCanvasElement, v: HTMLVideoElement) {
    if (!v.videoWidth) return false;
    const s = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * s), h = Math.round(v.videoHeight * s);
    if (k.width !== w || k.height !== h) { k.width = w; k.height = h; }
    k.getContext('2d')!.drawImage(v, 0, 0, w, h); return true;
  }

  private terapkan(t: Tingkat, n: number) {
    this.perender.setPixelRatio(Math.min(devicePixelRatio, t.dpr)); this.partikel.jumlah = t.partikel;
    if (this.jalur) { this.jalur.outputNode = t.pendar ? this.keluaran.pendar : this.keluaran.biasa; this.jalur.needsUpdate = true; }
    document.documentElement.dataset.kualitas = String(n);
  }

  private ukur() {
    const w = this.wadah.clientWidth || 1, h = this.wadah.clientHeight || 1; this.perender.setSize(w, h); this.kamera.aspect = w / h;
    // Layar tegak: mundurkan kamera supaya kubus tetap muat.
    this.kamera.position.z = JAUH * Math.max(1, 1.02 / (w / h)); this.kamera.updateProjectionMatrix(); this.rasio.value = w / h;
    if (this.video?.videoWidth) { const v = this.video.videoWidth / this.video.videoHeight, l = w / h; this.cakup.value.set(v > l ? l / v : 1, v > l ? 1 : v / l); }
  }
  private get pandang() { const h = 2 * this.kamera.position.z * Math.tan((SUDUT * Math.PI) / 360); return { w: h * this.kamera.aspect, h }; }

  // ---------- perintah gerak ----------
  putar(dx: number, dy: number) { this.S.yaw += dx * Math.PI * 2; this.S.miring = jepit(this.S.miring + dy * Math.PI, -MIRING_MAKS, MIRING_MAKS); this.jeda = 1.2; }
  skala(f: number) { this.S.skala = jepit(this.S.skala * f, 0.5, 3); }
  geser(dx: number, dy: number) { const p = this.pandang; this.letakkan(this.S.x + dx * p.w, this.S.y - dy * p.h); }
  private letakkan(x: number, y: number, pinggir = 0.55) { const p = this.pandang, mx = Math.max(0, p.w / 2 - pinggir), my = Math.max(0, p.h / 2 - pinggir); this.S.x = jepit(x, -mx, mx); this.S.y = jepit(y, -my, my); }
  putarTerus(nyala: boolean) { this.putarOtomatis = nyala; this.cepat = nyala; this.jeda = 0; }
  ulang(x = 0, y = 0) { const putaran = Math.round((this.S.yaw - 0.5) / (Math.PI * 2)) * Math.PI * 2; Object.assign(this.S, { yaw: putaran + 0.5, miring: 0, skala: 1 }); this.letakkan(x, y); this.putarOtomatis = true; this.cepat = false; }
  sentak() { this.kubus.sentak(); }
  /** Menaruh kubus di samping telapak, ke arah tengah layar, seperti di video. */
  taruhDekat(x: number, y: number) { const p = this.pandang, wx = (x - 0.5) * p.w; this.letakkan(wx - Math.sign(wx || 1) * Math.min(0.75, Math.abs(wx)), (0.5 - y) * p.h * 0.6, 1.36); if (this.fase === 'kosong') { this.N.x = this.S.x; this.N.y = this.S.y; } }
  kenaBunga(x: number, y: number) { const p = this.pandang; return Math.hypot((x - 0.5) * p.w - this.N.x, (0.5 - y) * p.h - this.N.y) < 1.15 * this.N.skala; }

  // ---------- urutan sinematik ----------
  private ganti(f: Fase) { this.fase = f; this.o.fase(f, this.tubuh?.data.id ?? null); }
  private tween(token: number, ms: number, f: (t: number) => void) {
    return new Promise<void>((ok, batal) => {
      let lalu = 0; const langkah = (dt: number) => {
        if (token !== this.tokenUrutan) { batal(new Batal()); return true; }
        lalu += dt * 1000; const t = Math.min(1, lalu / ms); f(t); if (t >= 1) ok(); return t >= 1;
      }; this.langkah.add(langkah);
    });
  }
  private langkah = new Set<(dt: number) => boolean>();
  private async urutan(f: (token: number) => Promise<void>) { const t = ++this.tokenUrutan; try { await f(t); } catch (e) { if (!(e instanceof Batal)) throw e; } }

  /** Memunculkan bunga. Bunga lama tetap tampil sampai yang baru siap. */
  async panggil(k: Bunga, berikut?: Bunga) {
    await this.urutan(async (token) => {
      const sebelum = this.fase === 'memuat' ? 'tampil' : this.fase; let baru: Tubuh;
      const lambat = setTimeout(() => { if (token === this.tokenUrutan && this.fase !== 'terurai') this.ganti('memuat'); }, 120);
      try { baru = await this.gudang.ambil(k); }
      catch { if (token === this.tokenUrutan) { this.ganti(this.tubuh || sebelum === 'terurai' ? sebelum : 'kosong'); this.o.gagalMuat(k); } return; }
      finally { clearTimeout(lambat); }
      if (token !== this.tokenUrutan) return;

      const P = this.partikel, terlihat = this.tubuh && this.kubus.visible && sebelum !== 'terurai' && sebelum !== 'menutup';
      if (terlihat) await (this.gerakSedikit ? this.pudar(token, 0, 150) : this.pecah(token, 480));
      if (this.tubuh && this.tubuh !== baru) this.tubuh.akar.removeFromParent();
      this.tubuh = baru; baru.poseAwal(); baru.akar.rotation.y = this.hadapDepan(); baru.padat.value = -1.2; baru.tampak.value = 1; this.kubus.isi.add(baru.akar);
      this.ganti('merakit');
      this.warnaDari = [U.utama.value.clone(), U.kedua.value.clone()]; const tuju = [new THREE.Color(k.energi.utama), new THREE.Color(k.energi.kedua)];
      const warnai = (t: number) => { U.utama.value.lerpColors(this.warnaDari[0], tuju[0], t); U.kedua.value.lerpColors(this.warnaDari[1], tuju[1], t); this.lampuTepi[0].color.copy(U.utama.value); this.lampuTepi[1].color.copy(U.kedua.value); };
      this.gudang.sisakan([k.id, berikut?.id]); if (berikut) void this.gudang.ambil(berikut).catch(() => {});

      if (this.gerakSedikit) {
        warnai(1); baru.padat.value = baru.padatPenuh; P.objek.visible = false; P.pekat.value = 0; this.kubus.visible = true; this.S.buka = this.N.buka = 1; U.kabut.value = 1;
        await this.pudar(token, 1, 300); this.ganti('tampil'); return;
      }
      baru.ambilTitik(P.maks, P.posisi, P.warna); P.kirim(); P.tetapkan(k.kemunculan);
      const awalPekat = P.pekat.value, kabut0 = U.kabut.value, tutup = !this.kubus.visible || this.N.buka < 0.5;
      if (tutup) { P.urai.value = 1; P.acakAliran(); }
      this.kubus.visible = true; P.objek.visible = true; this.S.buka = 1;
      await this.tween(token, tutup ? 300 : 120, (t) => { warnai(t); P.pekat.value = awalPekat + (1 - awalPekat) * t; U.kabut.value = kabut0 + (1 - kabut0) * t; });
      const u0 = P.urai.value;
      await this.tween(token, 620, (t) => { P.urai.value = u0 * (1 - halus(t)); this.kubus.aturPindai(-1 + 2 * halus(t), Math.sin(Math.PI * t) * 0.8); });
      await this.tween(token, 680, (t) => { baru.padat.value = -1.05 + 2.2 * halus(t); P.pekat.value = 1 - halus(Math.max(0, (t - 0.25) / 0.75)); this.kubus.aturPindai(baru.padat.value, 0.5 * (1 - t)); U.kilat.value = Math.sin(Math.PI * Math.max(0, (t - 0.55) / 0.45)); });
      baru.padat.value = baru.padatPenuh; P.objek.visible = false; this.kubus.aturPindai(0, 0); U.kilat.value = 0;
      this.ganti('tampil');
    });
  }
  private warnaDari: THREE.Color[] = [];
  /** Kubus simetris tiap 90 derajat, jadi isinya bisa diputar kelipatan itu tanpa terlihat. */
  private hadapDepan() { const s = Math.PI / 2; return -Math.ceil((this.N.yaw - 0.35) / s) * s; }

  private async pecah(token: number, ms: number) {
    const b = this.tubuh!, P = this.partikel, p0 = b.padat.value;
    if (p0 >= 1) { b.ambilTitik(P.maks, P.posisi, P.warna); P.kirim(); P.tetapkan(b.data.kemunculan); P.urai.value = 0; P.pekat.value = 0; P.acakAliran(); }
    P.objek.visible = true; this.kubus.aturPindai(0, 0); U.kilat.value = 0; const u0 = P.urai.value, k0 = P.pekat.value, atas = Math.min(p0, 1.1);
    await this.tween(token, ms, (t) => { P.urai.value = u0 + (1 - u0) * halus(t); P.pekat.value = k0 + (1 - k0) * Math.min(1, t * 5); b.padat.value = atas - (atas + 1.2) * Math.min(1, t * 2.6); });
    b.akar.removeFromParent();
  }
  private pudar(token: number, ke: number, ms: number) { const b = this.tubuh!, a = b.tampak.value === 1 && ke === 1 ? 0 : b.tampak.value; return this.tween(token, ms, (t) => { b.tampak.value = a + (ke - a) * t; }); }

  /** Mengurai bunga menjadi asap yang memenuhi kubus. */
  urai() {
    if (!this.tubuh || (this.fase !== 'tampil' && this.fase !== 'merakit')) return;
    this.sentak(); const cepat = this.gerakSedikit;
    this.ganti('terurai'); void this.urutan((t) => (cepat ? this.pudar(t, 0, 300) : this.pecah(t, 950)));
  }

  tutup() {
    if (this.fase === 'kosong' || this.fase === 'menutup') return;
    this.ganti('menutup');
    void this.urutan(async (token) => {
      const k0 = U.kabut.value, p0 = this.partikel.pekat.value; this.S.buka = 0;
      await this.tween(token, 420, (t) => { U.kabut.value = k0 * (1 - t); this.partikel.pekat.value = p0 * (1 - t); });
      this.kubus.visible = false; this.partikel.objek.visible = false; this.tubuh?.akar.removeFromParent(); this.tubuh = null; this.kubus.aturPindai(0, 0); U.kilat.value = 0; this.S.skala = this.N.skala = 1; this.S.miring = 0;
      this.ganti('kosong');
    });
  }
  mekar() { if (this.fase !== 'tampil' || !this.tubuh || this.gerakSedikit) return; if (this.tubuh.mainkanMekar()) this.sentak(); }
  get aktif() { return this.tubuh?.data.id ?? null; }

  dipegang = false;
  private bingkai(t: number) {
    this.jam.update(t); const mentah = this.jam.getDelta(), dt = Math.min(mentah, 0.05); this.kualitas.catat(mentah);
    U.waktu.value += this.gerakSedikit ? 0 : dt;
    for (const f of [...this.langkah]) if (f(dt)) this.langkah.delete(f);
    this.jeda = this.dipegang ? 1.2 : Math.max(0, this.jeda - dt);
    if (this.putarOtomatis && !this.gerakSedikit && this.jeda <= 0) this.S.yaw += dt * (this.cepat ? PUTAR_CEPAT : PUTAR_DIAM);
    const c = 1 - Math.exp(-dt * 20), cb = 1 - Math.exp(-dt * 13);
    for (const q of ['yaw', 'miring', 'skala', 'x', 'y'] as const) this.N[q] += (this.S[q] - this.N[q]) * c;
    this.N.buka += (this.S.buka - this.N.buka) * cb;
    const K = this.kubus; K.position.set(this.N.x, this.N.y, 0); K.rotation.set(this.N.miring, this.N.yaw, 0, 'XYZ'); K.scale.setScalar(Math.max(0.0001, this.N.skala * this.N.buka));
    K.perbarui(dt, this.dipegang); K.updateMatrixWorld(true); U.balikIsi.value.copy(K.isi.matrixWorld).invert();
    this.tubuh?.hadapKamera?.();
    const p = this.pandang; this.pusat.value.set(0.5 + this.N.x / p.w, 0.5 - this.N.y / p.h);
    if (this.fase === 'tampil' || this.tubuh?.padat.value! > 1) this.tubuh?.perbarui(this.gerakSedikit ? 0 : dt);
    if (this.video?.videoWidth && this.cakup.value.x === 1 && this.cakup.value.y === 1) this.ukurCakup();
    if (this.kanvasVideo && this.video && this.teksturVideo && this.salinVideo(this.kanvasVideo, this.video)) this.teksturVideo.needsUpdate = true;
    this.jalur.render();
  }
  private ukurCakup() { const v = this.video!.videoWidth / this.video!.videoHeight, l = this.kamera.aspect; this.cakup.value.set(v > l ? l / v : 1, v > l ? 1 : v / l); }
  get fps() { return this.kualitas.fps; }
  turunkanKualitas() { this.kualitas.turunkan(); }
}
