// Menulis karakter menjadi satu berkas GLB: badan ber-rangka, aksesori, animasi.
import { Document, NodeIO } from '@gltf-transform/core';
import { Euler, Quaternion } from 'three';

const FPS = 15;
const kuat = (r) => new Quaternion().setFromEuler(new Euler(...r, 'YXZ'));

export async function tulisGLB(jalur, k) {
  const doc = new Document(); const buf = doc.createBuffer(); const adegan = doc.createScene(k.nama);
  doc.getRoot().getAsset().generator = 'panggung-objek-3d/scripts/buat-karakter.mjs';
  doc.getRoot().getAsset().copyright = k.hakCipta;
  const acc = (tipe, arr, norm = false) => doc.createAccessor().setType(tipe).setArray(arr).setNormalized(norm).setBuffer(buf);

  const simpul = {}, dunia = {};
  for (const n of k.rangka.urutan) {
    const { induk, pos } = k.rangka.sendi[n]; const pi = induk ? dunia[induk] : [0, 0, 0];
    dunia[n] = pos; simpul[n] = doc.createNode(n).setTranslation(pos.map((v, i) => v - pi[i]));
    (induk ? simpul[induk] : adegan).addChild(simpul[n]);
  }
  const material = {};
  for (const [n, m] of Object.entries(k.material)) {
    material[n] = doc.createMaterial(n).setBaseColorFactor([1, 1, 1, m.opasitas ?? 1]).setMetallicFactor(m.logam ?? 0).setRoughnessFactor(m.kasar ?? 0.6)
      .setAlphaMode((m.opasitas ?? 1) < 1 ? 'BLEND' : 'OPAQUE').setDoubleSided(!!m.duaSisi);
  }
  let segitiga = 0;
  const prim = (m, mat) => {
    segitiga += m.idx.length / 3;
    const n = m.pos.length / 3;
    const p = doc.createPrimitive().setMaterial(material[mat])
      .setIndices(acc('SCALAR', n < 65535 ? new Uint16Array(m.idx) : m.idx))
      .setAttribute('POSITION', acc('VEC3', m.pos))
      .setAttribute('NORMAL', acc('VEC3', m.nor))
      .setAttribute('COLOR_0', acc('VEC4', warna8(m.col), true))
      .setAttribute('_PIJAR', acc('SCALAR', m.pijar));
    if (m.joints) p.setAttribute('JOINTS_0', acc('VEC4', m.joints)).setAttribute('WEIGHTS_0', acc('VEC4', m.weights));
    return p;
  };
  if (k.badan?.length) {
    const ibm = new Float32Array(k.rangka.urutan.length * 16);
    k.rangka.urutan.forEach((n, i) => { const p = dunia[n]; ibm.set([1,0,0,0, 0,1,0,0, 0,0,1,0, -p[0], -p[1], -p[2], 1], i * 16); });
    const kulit = doc.createSkin('rangka').setInverseBindMatrices(acc('MAT4', ibm)).setSkeleton(simpul.akar);
    k.rangka.urutan.forEach((n) => kulit.addJoint(simpul[n]));
    const mesh = doc.createMesh('badan'); k.badan.forEach((b) => mesh.addPrimitive(prim(b.mesh, b.material)));
    adegan.addChild(doc.createNode('badan').setMesh(mesh).setSkin(kulit));
  }
  const diam = {}, meshJadi = new Map();
  for (const a of k.aksesori ?? []) {
    const p = a.pos ?? [0, 0, 0], q = kuat(a.r ?? [0, 0, 0]);
    const n = doc.createNode(a.nama).setTranslation(a.lokal || !a.induk ? p : p.map((v, i) => v - (dunia[a.induk]?.[i] ?? 0))).setRotation([q.x, q.y, q.z, q.w]).setScale(a.s ?? [1, 1, 1]);
    if (a.mesh) { if (!meshJadi.has(a.mesh)) meshJadi.set(a.mesh, doc.createMesh(a.nama).addPrimitive(prim(a.mesh, a.material))); n.setMesh(meshJadi.get(a.mesh)); }
    simpul[a.nama] = n; diam[a.nama] = { r: a.r ?? [0, 0, 0], s: a.s ?? [1, 1, 1] };
    simpul[a.induk ?? 'akar'].addChild(n);
  }
  for (const an of k.animasi) {
    const N = Math.round(an.detik * FPS), waktu = Float32Array.from({ length: N + 1 }, (_, i) => (i / N) * an.detik);
    const input = acc('SCALAR', waktu); const klip = doc.createAnimation(an.nama);
    const pose = Array.from({ length: N + 1 }, (_, i) => an.pose(i / N));
    for (const nama of new Set(pose.flatMap((p) => Object.keys(p)))) {
      const s = simpul[nama]; if (!s) throw new Error(`Simpul animasi tidak ada: ${nama}`);
      const T0 = s.getTranslation(), R0 = diam[nama]?.r ?? [0, 0, 0], S0 = diam[nama]?.s ?? [1, 1, 1];
      const saluran = (jalurnya, tipe, ukuran, f) => {
        const d = new Float32Array((N + 1) * ukuran); pose.forEach((p, i) => d.set(f(p[nama] ?? {}), i * ukuran));
        const sm = doc.createAnimationSampler().setInput(input).setOutput(acc(tipe, d)).setInterpolation('LINEAR');
        klip.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(s).setTargetPath(jalurnya).setSampler(sm));
      };
      if (pose.some((p) => p[nama]?.r)) saluran('rotation', 'VEC4', 4, (p) => { const r = p.r ?? [0, 0, 0]; const q = kuat(R0.map((v, i) => v + r[i])); return [q.x, q.y, q.z, q.w]; });
      if (pose.some((p) => p[nama]?.t)) saluran('translation', 'VEC3', 3, (p) => T0.map((v, i) => v + (p.t?.[i] ?? 0)));
      if (pose.some((p) => p[nama]?.s)) saluran('scale', 'VEC3', 3, (p) => (p.s ?? S0).map((v) => Math.max(v, 0.001)));
    }
  }
  await new NodeIO().write(jalur, doc);
  return { segitiga };
}
function warna8(c) {
  const n = c.length / 3, o = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) o[i * 4 + q] = Math.round(Math.min(1, Math.max(0, c[i * 3 + q])) * 65535); o[i * 4 + 3] = 65535; }
  return o;
}
