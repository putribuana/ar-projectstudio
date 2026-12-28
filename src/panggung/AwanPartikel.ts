import * as THREE from 'three/webgpu';
import { float, Fn, instancedBufferAttribute, mix, sin, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl';
import type { Kemunculan } from '../inti/tipe';
import { U } from './seragam';

const acak = (n: number, f: () => number) => Float32Array.from({ length: n }, f);

/**
 * Benih asap tidak disebar merata: sebagian besar ditaruh di lembaran tipis dan
 * sisanya di sepanjang helai. Setelah dilipat gelombang, lembaran terlihat
 * sebagai selubung dan helai sebagai serat, seperti asap di video referensi.
 */
function benihAsap(n: number) {
  const o = new Float32Array(n * 4), g = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
  const arah = () => { const v = [g(), g(), g()], l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  const lembar = Array.from({ length: 7 }, () => ({ c: [g() * 0.7, g() * 0.7, g() * 0.7], u: arah(), v: arah() }));
  const helai = Array.from({ length: 170 }, () => ({ c: [g() * 0.95, g() * 0.95, g() * 0.95], u: arah(), p: 0.5 + Math.random() }));
  for (let i = 0; i < n; i++) {
    const j = Math.random(); let p: number[];
    if (j < 0.62) { const L = lembar[i % lembar.length], a = Math.random() * 2.2 - 1.1, b = (Math.random() ** 1.5) * 2 - 1; p = L.c.map((c, q) => c + L.u[q] * a + L.v[q] * b * 0.9); }
    else if (j < 0.94) { const H = helai[Math.floor(Math.random() * helai.length)], a = (Math.random() - 0.5) * H.p * 1.5; p = H.c.map((c, q) => c + H.u[q] * a + g() * 0.004); }
    else p = [g(), g(), g()];
    o.set([p[0], p[1], p[2], Math.random()], i * 4);
  }
  return o;
}

/** Partikel yang berubah antara permukaan karakter dan asap yang memenuhi kubus. */
export class AwanPartikel {
  readonly objek: THREE.Sprite;
  readonly posisi: Float32Array; readonly warna: Float32Array;
  private aPosisi: THREE.InstancedBufferAttribute; private aWarna: THREE.InstancedBufferAttribute; private aTunda: THREE.InstancedBufferAttribute;
  /** 0 = membentuk karakter, 1 = asap penuh. */
  readonly urai = uniform(1);
  readonly pekat = uniform(0);
  private benih = uniform(0);

  constructor(readonly maks: number) {
    this.posisi = new Float32Array(maks * 3); this.warna = new Float32Array(maks * 3).fill(1);
    this.aPosisi = new THREE.InstancedBufferAttribute(this.posisi, 3); this.aWarna = new THREE.InstancedBufferAttribute(this.warna, 3);
    this.aTunda = new THREE.InstancedBufferAttribute(acak(maks, Math.random), 1);
    const aBenih = new THREE.InstancedBufferAttribute(benihAsap(maks), 4);

    const target = instancedBufferAttribute(this.aPosisi) as any, warna = instancedBufferAttribute(this.aWarna) as any;
    const tunda = instancedBufferAttribute(this.aTunda) as any, r = instancedBufferAttribute(aBenih) as any;

    // Tiap partikel berangkat pada saat yang sedikit berbeda.
    const maju = smoothstep(tunda.mul(0.55), tunda.mul(0.55).add(0.45), this.urai) as any;

    // Asap: posisi acak dilipat berulang dengan gelombang sinus sehingga
    // berkumpul menjadi helai dan lembaran tipis, lalu menempel di dinding kubus.
    const asap = Fn(() => {
      const t = U.waktu.mul(0.16), p = vec3(r.xyz).toVar();
      const g = this.benih;
      p.addAssign(sin(p.yzx.mul(2.1).add(vec3(0, 1.7, 3.1)).add(t).add(g)).mul(0.4));
      p.addAssign(sin(p.zxy.mul(3.7).add(vec3(2.3, 0.4, 5.2)).sub(t.mul(1.3)).add(g.mul(1.7))).mul(0.25));
      p.addAssign(sin(p.yzx.mul(6.9).add(vec3(4.1, 2.2, 0.9)).add(t.mul(1.7))).mul(0.12));
      p.addAssign(sin(p.zxy.mul(13.1).add(vec3(1.1, 6.2, 3.3)).sub(t.mul(2.1)).add(g)).mul(0.045));
      p.addAssign(sin(p.yzx.mul(25).add(t.mul(2.6))).mul(0.014));
      return p.mul(0.93).clamp(-0.985, 0.985);
    })() as any;

    // Pusaran di tengah perjalanan supaya partikel tidak bergerak lurus.
    const tengah = maju.mul(float(1).sub(maju)).mul(4);
    const pusar = sin(asap.zxy.mul(5).add(r.w.mul(6.28)).add(U.waktu.mul(1.4))).mul(tengah.mul(0.16));
    const letak = mix(target, asap, maju).add(pusar).clamp(-0.99, 0.99);

    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    m.positionNode = letak;
    m.scaleNode = mix(float(0.0085), float(0.0135).add(r.w.pow(14).mul(0.03)), maju) as any;
    const energi = mix(U.utama, U.kedua, smoothstep(0.35, 0.95, r.w.mul(0.55).add(asap.y.mul(0.25)).add(0.25))) as any;
    const pucat = mix(energi, vec3(1), 0.18) as any;
    const w = varying(mix(warna.mul(0.65).add(U.utama.mul(0.45)), pucat, maju.mul(0.9)) as any) as any;
    const bulat = smoothstep(0.5, 0.05, uv().sub(0.5).length()) as any;
    m.colorNode = w;
    m.opacityNode = bulat.mul(this.pekat).mul(varying(mix(float(0.3), float(0.3), maju) as any));

    this.objek = new THREE.Sprite(m as any); this.objek.count = maks; this.objek.frustumCulled = false; this.objek.visible = false; this.objek.renderOrder = 5;
  }

  set jumlah(n: number) { this.objek.count = Math.min(n, this.maks); }
  get jumlah() { return this.objek.count; }
  acakAliran() { this.benih.value = Math.random() * 40; }

  /** Urutan berangkat mengikuti efek kemunculan khas karakter (PRD 8.5). */
  tetapkan(jenis: Kemunculan) {
    const d = this.aTunda.array as Float32Array, p = this.posisi;
    for (let i = 0; i < this.maks; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = Math.random() * 0.18;
      // Saat merakit, urai turun dari 1 ke 0: nilai tunda besar berarti menyatu lebih dulu.
      let u: number;
      if (jenis === 'sapuan') u = 0.5 - x * 0.75;
      else if (jenis === 'pasir') u = 0.5 - y * 0.55;
      else if (jenis === 'gelombang') u = 1 - Math.hypot(x, y, z) * 0.95 + 0.12 * Math.sin(Math.hypot(x, y, z) * 28);
      else if (jenis === 'lipatan') u = Math.floor((0.5 + (x + y) * 0.35) * 5) / 5;
      else u = 1 - Math.hypot(x, (y + 0.9) * 0.6, z);
      d[i] = Math.min(1, Math.max(0, u * 0.82 + a));
    }
    this.aTunda.needsUpdate = true;
  }
  kirim() { this.aPosisi.needsUpdate = true; this.aWarna.needsUpdate = true; }
}
