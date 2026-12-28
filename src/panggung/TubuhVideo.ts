import * as THREE from 'three/webgpu';
import { dot, float, max, mix, positionWorld, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { Bunga } from '../inti/tipe';
import { U } from './seragam';
import type { Tubuh } from './Tubuh';

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Bidang setinggi kubus (karakter memenuhi tinggi bingkai); lebarnya mengikuti rasio klip dan boleh melebihi kubus: efek kekuatan keluar kotak. */
const TINGGI = 1.84, LANTAI = -0.92;
/** Lama silang-pudar antara gambar diam dan klip, detik. */
const SILANG = 0.3;

/**
 * Karakter Avengers dari klip video berlatar hitam, sebagai bidang 2D di dalam kubus.
 * Selama diam, yang tampil adalah gambar diam (JPG pose berdiri), bukan bingkai video yang dijeda:
 * Safari iOS tidak mengirim bingkai video yang dijeda ke GPU, sehingga karakter tampak hilang.
 * Huruf L (padanan "mekar" pada bunga) memutar klipnya sekali dengan silang-pudar ke video,
 * karakter mengeluarkan kekuatannya, lalu kembali ke gambar diam.
 * Klipnya bertumpuk: separuh atas warna, separuh bawah masker siluet (putih = tubuh). Tubuh selalu padat
 * walau bajunya hitam; efek di luar tubuh (petir, asap, cahaya) tembus menurut terangnya. Bagian gelap
 * diangkat supaya lipatan baju hitam terbaca di atas kamera. Garis pindai dan sapuan sama seperti bunga, dan bidang selalu menghadap penonton.
 */
export class TubuhVideo implements Tubuh {
  readonly akar = new THREE.Group();
  readonly padat = uniform(-1.2);
  readonly tampak = uniform(1);
  private denyut = uniform(0);
  /** 0 = gambar diam, 1 = klip; bergerak ke `tujuCampur` dalam SILANG detik. */
  private campur = uniform(0);
  private tujuCampur = 0;
  private tekstur: THREE.VideoTexture;
  private teksturDiam: THREE.Texture | null;
  private bidang: THREE.Mesh;
  private lebar: number; private tinggi: number;
  private kecil: OffscreenCanvas | HTMLCanvasElement | null = null;
  private q = new THREE.Quaternion();
  private beraksi = false;

  constructor(readonly data: Bunga, private video: HTMLVideoElement, private gambar: HTMLImageElement | null) {
    const rasio = (video.videoWidth || gambar?.naturalWidth || data.video?.lebar || 1) / (video.videoHeight || gambar?.naturalHeight || data.video?.tinggi || 1);
    // Klip bermasker dua kali lebih tinggi daripada gambar yang tampil.
    this.tinggi = TINGGI; this.lebar = TINGGI * rasio * (this.bermasker ? 2 : 1);
    const t = new THREE.VideoTexture(video); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.tekstur = t;
    this.teksturDiam = gambar ? new THREE.Texture(gambar) : null;
    if (this.teksturDiam) { this.teksturDiam.colorSpace = THREE.SRGBColorSpace; this.teksturDiam.needsUpdate = true; }
    // Tanpa gambar diam (gagal dimuat): terpaksa memakai bingkai video.
    if (!this.teksturDiam) this.campur.value = this.tujuCampur = 1;
    this.bidang = new THREE.Mesh(new THREE.PlaneGeometry(this.lebar, this.tinggi), this.material());
    this.bidang.frustumCulled = false; this.bidang.renderOrder = 2;
    this.akar.add(this.bidang); this.akar.position.y = LANTAI + this.tinggi / 2;
    // Aksi selesai: silang-pudar kembali ke gambar diam, dengan kilatan kecil supaya loncatannya tidak kentara.
    video.addEventListener('ended', () => { this.beraksi = false; this.denyut.value = 0.6; this.diam(); });
    this.diam();
  }

  private get bermasker() { return !!this.data.video?.masker; }

  /** Memuat gambar diam dan klip bersamaan. Gambar diam yang gagal tidak menggagalkan karakter (jatuh ke bingkai video). */
  static async muat(k: Bunga) {
    const [v, g] = await Promise.all([TubuhVideo.muatVideo(k), TubuhVideo.muatGambar(k)]);
    return new TubuhVideo(k, v, g);
  }
  private static muatGambar(k: Bunga) {
    return new Promise<HTMLImageElement | null>((ok) => {
      if (!k.video?.gambar) return ok(null);
      const g = new Image(); g.onload = () => ok(g); g.onerror = () => ok(null); g.src = import.meta.env.BASE_URL + k.video.gambar;
    });
  }
  /**
   * Memuat klip; selesai begitu bingkai pertama tersedia (atau 2,5 detik, supaya iOS yang menunda buffer
   * tidak menggantung). play() sejenak diperlukan di iOS agar bingkai pertama benar-benar diuraikan.
   */
  private static muatVideo(k: Bunga) {
    return new Promise<HTMLVideoElement>((ok, gagal) => {
      const v = Object.assign(document.createElement('video'), { muted: true, loop: false, playsInline: true, preload: 'auto' });
      v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
      let selesai = false, jam = 0;
      const beres = () => { if (selesai) return; selesai = true; clearTimeout(jam); ok(v); };
      const salah = () => { if (selesai) return; selesai = true; clearTimeout(jam); gagal(new Error(`klip ${k.id} gagal dimuat`)); };
      v.addEventListener('loadeddata', beres, { once: true }); v.addEventListener('error', salah, { once: true });
      v.addEventListener('loadedmetadata', () => { void v.play().catch(() => {}); jam = window.setTimeout(beres, 2500); }, { once: true });
      v.src = import.meta.env.BASE_URL + k.video!.berkas; v.load();
    });
  }

  private material() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const p = U.balikIsi.mul(vec4(positionWorld, 1)).xyz as any;
    const batas = this.padat.add(sin(p.x.mul(23)).mul(0.018)) as any;
    const garis = sin(p.y.mul(210).sub(U.waktu.mul(5))).mul(0.5).add(0.5) as any;
    const sapuan = smoothstep(0.94, 1, p.y.mul(0.28).sub(U.waktu.mul(0.16)).fract()) as any;
    const bara = smoothstep(0.16, 0, batas.sub(p.y)) as any;
    const k = uv() as any;
    // Warna klip (atau gambar diam) pada koordinat k; keduanya punya susunan yang sama.
    const ambil = (q: any) => { const klip = texture(this.tekstur, q).rgb as any; return (this.teksturDiam ? mix(texture(this.teksturDiam, q).rgb, klip, this.campur) : klip) as any; };
    const mentah = this.bermasker ? ambil(vec2(k.x, k.y.mul(0.5).add(0.5))) : ambil(k);
    const tubuh = (this.bermasker ? smoothstep(0.08, 0.8, ambil(vec2(k.x, k.y.mul(0.5))).g) : float(0)) as any;
    const terang = dot(mentah, vec3(0.2126, 0.7152, 0.0722)) as any;
    // Tepi bidang dilembutkan supaya batas potongan klip tidak tampak saat efeknya memenuhi bingkai.
    const tepi = smoothstep(0, 0.07, k.x).mul(smoothstep(1, 0.93, k.x)).mul(smoothstep(0, 0.06, k.y)).mul(smoothstep(1, 0.94, k.y)) as any;
    // Alpha: tubuh padat dari masker, efek di luarnya dari kunci terang.
    const efek = (this.bermasker ? smoothstep(0.008, 0.12, terang) : smoothstep(0.003, 0.035, terang)) as any;
    const kunci = max(tubuh, efek).mul(tepi) as any;
    // Terangnya yang diangkat, bukan tiap kanal, supaya warna baju tidak memudar; dasar tipis membuat hitam pekat tetap berbentuk.
    const angkat = terang.max(0.0015).pow(-0.4).min(7).mul(1.08) as any;
    const cerah = mix(mentah.pow(0.75).mul(1.18), mentah.mul(angkat).add(vec3(0.012, 0.013, 0.016)), tubuh) as any;
    m.colorNode = cerah.mul(mix(float(0.88), float(1), garis)).mul(float(1).add(this.denyut.mul(0.9)))
      .add(U.utama.mul(sapuan.mul(0.22).add(bara.mul(1.8)).add(U.kilat.mul(0.5)))) as any;
    m.opacityNode = this.tampak.mul(kunci) as any;
    m.maskNode = p.y.lessThan(batas) as any;
    return m;
  }

  /** Diam: klip dijeda, yang tampil gambar diam. Klip tidak digulung ke 0 di sini (bingkai terakhirnya ikut silang-pudar); mainkanMekar yang menggulung. */
  private diam() { this.video.pause(); this.tujuCampur = this.teksturDiam ? 0 : 1; }

  perbarui(dt: number) {
    this.denyut.value = Math.max(0, this.denyut.value - dt * 1.3);
    const c = this.campur.value, langkah = dt / SILANG;
    this.campur.value = c < this.tujuCampur ? Math.min(this.tujuCampur, c + langkah) : Math.max(this.tujuCampur, c - langkah);
  }
  /**
   * Membatalkan putaran kubus supaya bidang tetap tegak menghadap penonton: cubit-geser memutar kubusnya,
   * karakter tidak ikut berputar (klip 2D tidak punya sisi lain).
   */
  hadapKamera() {
    const induk = this.akar.parent; if (!induk) return;
    induk.getWorldQuaternion(this.q); this.akar.quaternion.copy(this.q).invert();
  }
  get padatPenuh() { return 1.3; }
  /** Huruf L / tombol M: klip diputar sekali dari awal, karakter mengeluarkan kekuatannya. Silang-pudar ke video baru mulai begitu bingkai pertamanya sampai. */
  mainkanMekar() {
    if (this.beraksi && !this.video.paused && !this.video.ended) return false;
    const v = this.video; this.beraksi = true; this.denyut.value = 1; try { v.currentTime = 0; } catch { /* belum siap */ }
    const mulai = () => { if (this.beraksi) this.tujuCampur = 1; };
    void v.play().then(() => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(mulai) : mulai())).catch(() => { this.beraksi = false; this.diam(); });
    return true;
  }
  poseAwal() { this.beraksi = false; this.denyut.value = 0; this.diam(); this.campur.value = this.tujuCampur; }

  /** Titik partikel diambil dari piksel terang gambar diam (atau bingkai video bila gambarnya tidak ada), lebih rapat di bagian yang lebih terang. */
  ambilTitik(n: number, pos: Float32Array, warna: Float32Array) {
    const W = 96, H = Math.max(8, Math.round((96 * this.tinggi) / this.lebar));
    let data: Uint8ClampedArray | null = null, masker: Uint8ClampedArray | null = null;
    const sumber: CanvasImageSource | null = this.gambar ?? (this.video.readyState >= 2 ? this.video : null);
    if (sumber) {
      try {
        this.kecil ??= typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
        const c = (this.kecil as HTMLCanvasElement).getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null;
        if (c && this.bermasker) {
          const w = this.gambar?.naturalWidth || this.video.videoWidth, h = (this.gambar?.naturalHeight || this.video.videoHeight) / 2;
          c.drawImage(sumber, 0, h, w, h, 0, 0, W, H); masker = c.getImageData(0, 0, W, H).data;
          c.drawImage(sumber, 0, 0, w, h, 0, 0, W, H); data = c.getImageData(0, 0, W, H).data;
        } else if (c) { c.drawImage(sumber, 0, 0, W, H); data = c.getImageData(0, 0, W, H).data; }
      } catch { data = null; }
    }
    const kum = new Float32Array(W * H); let total = 0;
    for (let i = 0; i < W * H; i++) { const l = data ? (data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722) / 255 : 1, b = masker && masker[i * 4 + 1] > 128 ? Math.max(l, 0.3) : l; total += b > 0.09 ? b : 0; kum[i] = total; }
    if (!total) { for (let i = 0; i < W * H; i++) kum[i] = i + 1; total = W * H; data = null; }
    this.akar.updateMatrixWorld(true);
    const M = new THREE.Matrix4().copy(this.akar.parent?.matrixWorld ?? new THREE.Matrix4()).invert().multiply(this.bidang.matrixWorld), v = new THREE.Vector3();
    const urut = Uint32Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [urut[i], urut[j]] = [urut[j], urut[i]]; }
    let s = 0;
    for (let i = 0; i < n; i++) {
      const cari = ((i + Math.random()) / n) * total; while (s < kum.length - 1 && kum[s] < cari) s++;
      const px = s % W, py = Math.floor(s / W), o = urut[i] * 3;
      v.set(((px + Math.random()) / W - 0.5) * this.lebar, (0.5 - (py + Math.random()) / H) * this.tinggi, (Math.random() - 0.5) * 0.07).applyMatrix4(M);
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      for (let k = 0; k < 3; k++) warna[o + k] = data ? Math.min(1, linear(data[s * 4 + k] / 255) * 1.3 + 0.04) : 1;
    }
  }

  buang() {
    this.video.pause(); this.video.removeAttribute('src'); this.video.load();
    this.tekstur.dispose(); this.teksturDiam?.dispose(); this.bidang.geometry.dispose(); (this.bidang.material as THREE.Material).dispose(); this.akar.removeFromParent();
  }
}
