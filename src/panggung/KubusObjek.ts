import * as THREE from 'three/webgpu';
import { attribute, float, mix, positionLocal, uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from './seragam';

/** Kubus rangka putih dengan titik bulat di delapan sudut, seperti di video referensi. */
export class KubusObjek extends THREE.Group {
  /** Isi yang ikut berputar bersama kubus. */
  readonly isi = new THREE.Group();
  private tebal = uniform(1);
  private terang = uniform(1);
  private pindai: THREE.Mesh;
  private pindaiKuat = uniform(0);
  private respon = 0;

  constructor() {
    super();
    const bagian: THREE.BufferGeometry[] = [];
    const tambah = (g: THREE.BufferGeometry, inti: (x: number, y: number, z: number) => [number, number, number]) => {
      g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.deleteAttribute('normal');
      const p = g.attributes.position, a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const c = inti(p.getX(i), p.getY(i), p.getZ(i)); a.set(c, i * 3); b.set([p.getX(i) - c[0], p.getY(i) - c[1], p.getZ(i) - c[2]], i * 3); }
      g.setAttribute('inti', new THREE.BufferAttribute(a, 3)); g.setAttribute('luar', new THREE.BufferAttribute(b, 3)); bagian.push(g);
    };
    for (const s of [0, 1, 2]) for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const g = new THREE.CylinderGeometry(0.0038, 0.0038, 2, 6);
      if (s === 0) g.rotateZ(Math.PI / 2); if (s === 2) g.rotateX(Math.PI / 2);
      const t = s === 0 ? [0, u, v] : s === 1 ? [u, 0, v] : [u, v, 0]; g.translate(t[0], t[1], t[2]);
      tambah(g, (x, y, z) => (s === 0 ? [x, u, v] : s === 1 ? [u, y, v] : [u, v, z]));
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const g = new THREE.SphereGeometry(0.023, 14, 10); g.translate(x, y, z); tambah(g, () => [x, y, z]); }
    const m = new THREE.MeshBasicNodeMaterial();
    m.positionNode = attribute<'vec3'>('inti', 'vec3').add(attribute<'vec3'>('luar', 'vec3').mul(this.tebal));
    m.colorNode = mix(vec3(1), U.utama, 0.12).mul(this.terang);
    const rangka = new THREE.Mesh(mergeGeometries(bagian), m); rangka.frustumCulled = false;

    // Bidang garis pindai yang naik saat karakter dirakit.
    const p = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const r = positionLocal.xz.abs(), tepi = r.x.max(r.y);
    p.colorNode = U.utama.mul(float(0.12).add(tepi.smoothstep(0.93, 1).mul(1.6)));
    p.opacityNode = this.pindaiKuat;
    const g = new THREE.PlaneGeometry(1.98, 1.98); g.rotateX(-Math.PI / 2);
    this.pindai = new THREE.Mesh(g, p); this.pindai.visible = false;
    this.add(rangka, this.pindai, this.isi);
  }

  /** Umpan balik singkat ketika gestur dikenali. */
  sentak() { this.respon = 1; }
  aturPindai(y: number, kuat: number) { this.pindai.visible = kuat > 0.01; this.pindai.position.y = y; this.pindaiKuat.value = kuat; }

  perbarui(dt: number, dipegang: boolean) {
    this.respon = Math.max(0, this.respon - dt * 2.6);
    const sasaran = 1 + (dipegang ? 0.7 : 0) + this.respon * 0.9;
    this.tebal.value += (sasaran - this.tebal.value) * Math.min(1, dt * 14);
    this.terang.value = 0.8 + 0.4 * (this.tebal.value - 1);
  }
}
