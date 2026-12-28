import * as THREE from 'three/webgpu';
import { abs, attribute, dot, float, hash, mix, normalView, positionViewDirection, positionWorld, screenCoordinate, sin, smoothstep, texture, uniform, varying, vec3, vec4, vertexColor } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Bunga } from '../inti/tipe';
import { U } from './seragam';

/** Apa pun yang punya adegan dan klip: hasil GLTFLoader atau mesh buatan sendiri (pindaian). */
export interface Sumber { scene: THREE.Object3D; animations: THREE.AnimationClip[] }

const pemuat = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** Satu bunga siap tampil: mesh, material bercahaya, dan animasinya. */
export class TubuhBunga {
  readonly akar = new THREE.Group();
  /** Ketinggian tubuh yang sudah padat, dalam koordinat kubus (-1..1). */
  readonly padat = uniform(-1.2);
  readonly tampak = uniform(1);
  private pencampur: THREE.AnimationMixer;
  private klip = new Map<string, THREE.AnimationAction>();
  private mesh: THREE.Mesh[] = [];
  private petaWarna: (ImageData | null)[] = [];
  private tekstur: THREE.Texture[] = [];
  private diam: THREE.AnimationAction | null;

  constructor(readonly data: Bunga, sumber: Sumber) {
    const isi = sumber.scene;
    isi.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      m.frustumCulled = false; const lama = m.material as THREE.MeshStandardMaterial; if (!m.geometry.index) m.geometry.setIndex(Array.from({ length: m.geometry.attributes.position.count }, (_, i) => i));
      if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
      this.petaWarna.push(this.bacaPeta(lama)); m.material = this.material(lama, m.geometry); lama.dispose(); this.mesh.push(m);
    });
    this.pencampur = new THREE.AnimationMixer(isi);
    for (const c of sumber.animations) this.klip.set(c.name, this.pencampur.clipAction(c));
    this.diam = this.klip.get(data.animasi?.diam ?? '') ?? (data.lokal ? [...this.klip.values()][0] : null) ?? null; this.diam?.play(); this.pencampur.update(0);
    this.pencampur.addEventListener('finished', () => this.kembaliDiam());
    this.paskan(isi);
  }

  static async muat(k: Bunga, ponsel: boolean) {
    return new TubuhBunga(k, await pemuat.loadAsync(import.meta.env.BASE_URL + (ponsel ? k.model.ponsel : k.model.desktop)));
  }

  /** Model dipaskan ke dalam kubus: alasnya di lantai, tengahnya di sumbu. */
  private paskan(isi: THREE.Object3D) {
    const p = this.data.model.putar ?? [0, 0, 0], d = Math.PI / 180, bungkus = new THREE.Group(); bungkus.rotation.set(p[0] * d, p[1] * d, p[2] * d); this.akar.add(bungkus); bungkus.add(isi); this.akar.updateMatrixWorld(true);
    const b = new THREE.Box3(); for (const m of this.mesh) b.union(this.kotak(m)); const u = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const s = Math.min(1.84 / Math.max(u.y, 0.05), 1.76 / Math.max(u.x, u.z, 0.05)); this.akar.scale.setScalar(s);
    // Benda pipih dan lebar ditaruh di tengah, bukan di lantai.
    const lantai = u.y * s > 0.55 * Math.max(u.x, u.z) * s;
    bungkus.position.set(-c.x, lantai ? -b.min.y : -c.y, -c.z); this.akar.position.y = lantai ? -0.92 : -0.12;
  }

  /** Warna tekstur versi kecil, dipakai untuk mewarnai partikel. */
  private bacaPeta(a: THREE.MeshStandardMaterial): ImageData | null {
    const g = a.map?.image as CanvasImageSource | undefined; if (!g) return null;
    try { const c = new OffscreenCanvas(256, 256).getContext('2d')!; c.drawImage(g, 0, 0, 256, 256); return c.getImageData(0, 0, 256, 256); } catch { return null; }
  }
  private warnaTitik(q: number, i: number, k: number) {
    const g = this.mesh[q].geometry, C = g.attributes.color, t = this.petaWarna[q], uv = g.attributes.uv; let w = C ? C.getComponent(i, k) : 1;
    if (t && uv) { const f = (v: number) => Math.min(255, Math.floor((v - Math.floor(v)) * 256)); w *= linear(t.data[(f(uv.getY(i)) * 256 + f(uv.getX(i))) * 4 + k] / 255); }
    return w;
  }

  private kotak(m: THREE.Mesh) { const b = new THREE.Box3(), v = new THREE.Vector3(); const n = m.geometry.attributes.position.count, l = Math.max(1, Math.floor(n / 1500)); for (let i = 0; i < n; i += l) b.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)); return b; }

  private material(a: THREE.MeshStandardMaterial, g: THREE.BufferGeometry) {
    const bening = a.transparent, m = new THREE.MeshStandardNodeMaterial({ roughness: a.roughness ?? 0.8, metalness: a.metalness ?? 0, normalMap: a.normalMap ?? null, roughnessMap: a.roughnessMap ?? null, metalnessMap: a.metalnessMap ?? null, side: a.side, transparent: bening, depthWrite: !bening });
    for (const t of [a.map, a.normalMap, a.roughnessMap, a.metalnessMap]) if (t) this.tekstur.push(t);
    let warna = vec3(a.color.r, a.color.g, a.color.b) as any;
    if (a.map) warna = warna.mul(texture(a.map).rgb);
    if (g.attributes.color) warna = warna.mul(vertexColor().rgb);
    const pijar = (g.attributes._pijar ? varying(attribute('_pijar', 'float') as any) : float(0)) as any;
    const p = U.balikIsi.mul(vec4(positionWorld, 1)).xyz as any;
    const batas = this.padat.add(sin(p.x.mul(23)).mul(sin(p.z.mul(19))).mul(0.018)) as any;
    const tepi = float(1).sub(abs(dot(normalView, positionViewDirection))).clamp(0, 1).pow(2.4) as any;
    const garis = sin(p.y.mul(210).sub(U.waktu.mul(5))).mul(0.5).add(0.5) as any;
    const sapuan = smoothstep(0.94, 1, p.y.mul(0.28).sub(U.waktu.mul(0.16)).fract()) as any;
    const bara = smoothstep(0.16, 0, batas.sub(p.y)) as any;
    m.colorNode = warna.mul(mix(float(0.86), float(1), garis)) as any;
    m.emissiveNode = U.utama.mul(tepi.mul(0.85).add(sapuan.mul(0.16)).add(bara.mul(2.2)).add(U.kilat.mul(0.55)))
      .add(mix(warna, U.utama, 0.3).mul(pijar).mul(sin(U.waktu.mul(2.2)).mul(0.16).add(1.15)))
      .add(warna.mul(garis.mul(0.05).add(0.05))) as any;
    // Pudar memakai titik acak (dither) supaya material tetap padat dan urutannya benar.
    m.maskNode = p.y.lessThan(batas).and(hash(screenCoordinate.x.add(screenCoordinate.y.mul(4096))).lessThan(this.tampak)) as any;
    if (bening) m.opacityNode = float(a.opacity).add(tepi.mul(0.5)).add(pijar.mul(0.25)).clamp(0, 1) as any;
    return m;
  }

  perbarui(dt: number) { this.pencampur.update(dt); }
  get padatPenuh() { return 1.3; }

  /** Memainkan animasi mekar sekali, lalu kembali ke gerak diam. */
  mainkanMekar() {
    const j = this.data.animasi?.mekar, a = j && this.klip.get(j.klip); if (!a || a.isRunning()) return false;
    a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); this.diam ? this.diam.crossFadeTo(a, 0.25, false) : a.fadeIn(0.25);
    return true;
  }
  private kembaliDiam() { for (const [n, a] of this.klip) if (n !== this.data.animasi?.diam && a.isScheduled()) { this.diam?.reset().play(); if (this.diam) a.crossFadeTo(this.diam, 0.3, false); } }
  /** Kembali ke pose awal sebelum dirakit. */
  poseAwal() { this.pencampur.stopAllAction(); this.diam?.reset().play(); this.pencampur.update(0); }

  /** Mengambil n titik acak di permukaan pose saat ini, dalam koordinat isi kubus. */
  ambilTitik(n: number, pos: Float32Array, warna: Float32Array) {
    this.akar.updateMatrixWorld(true);
    const keIsi = new THREE.Matrix4().copy(this.akar.parent?.matrixWorld ?? new THREE.Matrix4()).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
    const luas: number[] = [], rujuk: [number, number][] = [], titik: Float32Array[] = []; let total = 0;
    this.mesh.forEach((m, q) => {
      const g = m.geometry, N = g.attributes.position.count, P = new Float32Array(N * 3); M.multiplyMatrices(keIsi, m.matrixWorld);
      for (let i = 0; i < N; i++) { m.getVertexPosition(i, v).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      titik.push(P); const I = g.index!;
      for (let t = 0; t < I.count; t += 3) {
        const a = I.getX(t) * 3, b = I.getX(t + 1) * 3, c = I.getX(t + 2) * 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        const L = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); if (L < 1e-9) continue;
        total += L; luas.push(total); rujuk.push([q, t]);
      }
    });
    if (!total) return;
    // Titik berjarak luas sama lalu diacak: lebih rata daripada acak murni.
    const urut = Uint32Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [urut[i], urut[j]] = [urut[j], urut[i]]; }
    let s = 0;
    for (let i = 0; i < n; i++) {
      const cari = ((i + Math.random()) / n) * total; while (s < luas.length - 1 && luas[s] < cari) s++;
      const [q, t] = rujuk[s], P = titik[q], I = this.mesh[q].geometry.index!, a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
      let x = Math.random(), y = Math.random(); if (x + y > 1) { x = 1 - x; y = 1 - y; } const z = 1 - x - y, o = urut[i] * 3;
      for (let k = 0; k < 3; k++) { pos[o + k] = P[a * 3 + k] * z + P[b * 3 + k] * x + P[c * 3 + k] * y; warna[o + k] = this.warnaTitik(q, a, k); }
    }
  }

  buang() {
    this.tekstur.forEach((t) => t.dispose()); this.akar.removeFromParent(); this.pencampur.stopAllAction(); this.pencampur.uncacheRoot(this.pencampur.getRoot() as THREE.Object3D);
    this.mesh.forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).skeleton.dispose(); });
  }
}
