import { describe, expect, it } from 'vitest';
import { pusatTopeng, ukir, type BingkaiPindai, type HasilUkir, type OpsiUkir } from '../src/pindai/ukir';

// Bingkai sintetis: siluet analitik (bola dan kotak) dilihat kamera ortografis yang mengorbit sumbu Y
// dengan model proyeksi yang sama seperti ukir, lengkap dengan goyangan tangan dan kemiringan kamera.
type Bola = { jenis: 'bola'; c: [number, number, number]; r: number };
type Kotak = { jenis: 'kotak'; c: [number, number, number]; h: [number, number, number]; putar?: number };
type Benda = (Bola | Kotak)[];
type Rgb = [number, number, number];
interface OpsiGambar { lebar?: number; tinggi?: number; k?: number; miring?: number; /** goyangan tangan: pusat bergeser tiap bingkai */ goyang?: boolean; /** kamera mendekat/menjauh: skala ±15% tiap bingkai */ zoom?: boolean; warna?: (theta: number) => Rgb }
const TAU = Math.PI * 2, SKALA = 1.84 / 1.2; // benda setinggi 1,2 dipetakan ke ±0,92 kubus
const BOLA: Benda = [{ jenis: 'bola', c: [0, 0, 0], r: 0.6 }];
const KOTAK: Benda = [{ jenis: 'kotak', c: [0, 0, 0], h: [0.4, 0.6, 0.25], putar: Math.PI / 6 }];
/** Kotak dengan tonjolan di sisi +Z: arah putaran yang salah mencerminkan hull pada sumbu Z, jadi ketahuan. */
const BERTONJOL: Benda = [{ jenis: 'kotak', c: [0, 0, 0], h: [0.3, 0.6, 0.25] }, { jenis: 'kotak', c: [0, 0.2, 0.37], h: [0.12, 0.12, 0.12] }];
/** Pusat massa BERTONJOL pada sumbu Z (hasil ukir berpusat pada pusat massa hull secara mendatar). */
const PUSAT_Z = (0.24 ** 3 * 0.37) / (0.6 * 1.2 * 0.5 + 0.24 ** 3);

/** Apakah garis o + t·d (t bebas) menembus salah satu benda. */
function kena(benda: Benda, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number) {
  for (const b of benda) {
    if (b.jenis === 'bola') {
      const px = ox - b.c[0], py = oy - b.c[1], pz = oz - b.c[2], t = px * dx + py * dy + pz * dz;
      if ((px - t * dx) ** 2 + (py - t * dy) ** 2 + (pz - t * dz) ** 2 <= b.r * b.r) return true; continue;
    }
    const cs = Math.cos(b.putar ?? 0), sn = Math.sin(b.putar ?? 0), qx = ox - b.c[0], qy = oy - b.c[1], qz = oz - b.c[2];
    const o = [qx * cs - qz * sn, qy, qx * sn + qz * cs], d = [dx * cs - dz * sn, dy, dx * sn + dz * cs];
    let t0 = -Infinity, t1 = Infinity, lolos = true;
    for (let a = 0; a < 3 && lolos; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (Math.abs(o[a]) > b.h[a]) lolos = false; continue; }
      const ta = (-b.h[a] - o[a]) / d[a], tb = (b.h[a] - o[a]) / d[a]; t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (lolos && t0 <= t1) return true;
  }
  return false;
}

/** Satu bingkai dari sudut theta; i hanya untuk goyangan deterministik. */
function gambar(benda: Benda, theta: number, i: number, o: OpsiGambar = {}): BingkaiPindai {
  const lebar = o.lebar ?? 256, tinggi = o.tinggi ?? 256, k = (o.k ?? 160) * (o.zoom ? 1 + 0.15 * Math.sin(i * 3.7) : 1), m = o.miring ?? 0;
  const cx = lebar / 2 + (o.goyang ? 12 * Math.sin(i * 7.3) : 0), cy = tinggi / 2 + (o.goyang ? 9 * Math.cos(i * 5.1) : 0);
  const cosT = Math.cos(theta), sinT = Math.sin(theta), cosM = Math.cos(m), sinM = Math.sin(m), dx = cosM * sinT, dy = sinM, dz = cosM * cosT;
  const [r, g, b] = o.warna ? o.warna(theta) : [200, 200, 200];
  const topeng = new Uint8Array(lebar * tinggi), warna = new Uint8ClampedArray(lebar * tinggi * 4);
  for (let py = 0, p = 0; py < tinggi; py++) for (let px = 0; px < lebar; px++, p++) {
    const xi = (px + 0.5 - cx) / k, yi = (cy - (py + 0.5)) / k;
    if (!kena(benda, xi * cosT - yi * sinM * sinT, yi * cosM, -xi * sinT - yi * sinM * cosT, dx, dy, dz)) continue;
    topeng[p] = 255; warna[p * 4] = r; warna[p * 4 + 1] = g; warna[p * 4 + 2] = b; warna[p * 4 + 3] = 255;
  }
  return { lebar, tinggi, topeng, warna };
}
const putaran = (benda: Benda, n: number, o: OpsiGambar = {}, sudut = (i: number) => (TAU * i) / n) => Array.from({ length: n }, (_, i) => gambar(benda, sudut(i), i, o));
const volumeBola = (r: number) => (4 / 3) * Math.PI * r ** 3;
/** Volume bertanda lewat teorema divergensi: positif bila segitiga berlawanan jarum jam dilihat dari luar. */
function volumeMesh({ pos: p, idx }: HasilUkir) {
  let v = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v / 6;
}
/** Rata-rata warna titik yang lolos saringan posisi. */
function rataWarna(h: HasilUkir, pilih: (x: number, y: number, z: number) => boolean): Rgb {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < h.pos.length; i += 3) if (pilih(h.pos[i], h.pos[i + 1], h.pos[i + 2])) { r += h.col[i]; g += h.col[i + 1]; b += h.col[i + 2]; n++; }
  expect(n).toBeGreaterThan(20);
  return [r / n, g / n, b / n];
}
function periksaSehat(h: HasilUkir) {
  const n = h.pos.length / 3;
  expect(n).toBeGreaterThan(100); expect(h.nor.length).toBe(n * 3); expect(h.col.length).toBe(n * 3); expect(h.idx.length % 3).toBe(0);
  for (const a of [h.pos, h.nor, h.col]) for (let i = 0; i < a.length; i++) if (Number.isNaN(a[i])) throw new Error(`NaN di indeks ${i}`);
  for (let i = 0; i < h.idx.length; i++) if (h.idx[i] >= n) throw new Error(`indeks ${h.idx[i]} di luar ${n} titik`);
  for (let i = 0; i < n; i++) { const l = Math.hypot(h.nor[i * 3], h.nor[i * 3 + 1], h.nor[i * 3 + 2]); if (Math.abs(l - 1) > 1e-3) throw new Error(`normal ${i} panjangnya ${l}`); }
  for (let i = 0; i < h.col.length; i++) if (h.col[i] < 0 || h.col[i] > 1) throw new Error(`warna ${i} = ${h.col[i]} di luar 0..1`);
}
const dekat = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);
/** Toleransi 0 supaya hull persis irisan semua siluet; toleransi baku (2) sengaja memaafkan dua bingkai paling ketat. */
const baku: OpsiUkir = { resolusi: 64, miring: 0, toleransi: 0 };

describe('pusatTopeng', () => {
  it('persegi panjang yang diketahui', () => {
    const lebar = 64, tinggi = 80, t = new Uint8Array(lebar * tinggi);
    for (let y = 20; y < 60; y++) for (let x = 10; x < 30; x++) t[y * lebar + x] = 255;
    expect(pusatTopeng(t, lebar, tinggi)).toEqual({ cx: 20, cy: 40, luas: 800, x0: 10, y0: 20, x1: 30, y1: 60 });
  });
  it('topeng kosong → null', () => expect(pusatTopeng(new Uint8Array(16), 4, 4)).toBeNull());
});

describe('ukir', () => {
  const R = 0.6 * SKALA, voxel = 2 / 64;
  it.each([0, 0.2])('bola jari-jari 0,6 (miring %s): isi, kotak pembatas, normal, volume', (miring) => {
    const h = ukir(putaran(BOLA, 36, { miring, goyang: true }), { ...baku, miring });
    periksaSehat(h);
    dekat(h.isi, volumeBola(R) / 8, 0.15 * (volumeBola(R) / 8));
    for (let c = 0; c < 3; c++) { dekat(h.batas.min[c], -R, 0.08); dekat(h.batas.max[c], R, 0.08); }
    const v = volumeMesh(h); expect(v).toBeGreaterThan(0); dekat(v, volumeBola(R), 0.25 * volumeBola(R));
  });
  it('kotak 0,8×1,2×0,5 diputar 30°: kotak pembatas tepat dalam 1,5 voxel', () => {
    const h = ukir(putaran(KOTAK, 36, { goyang: true }), baku);
    periksaSehat(h); expect(volumeMesh(h)).toBeGreaterThan(0);
    const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6), hx = (0.4 * c + 0.25 * s) * SKALA, hz = (0.4 * s + 0.25 * c) * SKALA, hy = 0.6 * SKALA;
    dekat(h.batas.min[0], -hx, 1.5 * voxel); dekat(h.batas.max[0], hx, 1.5 * voxel); dekat(h.batas.min[1], -hy, 1.5 * voxel); dekat(h.batas.max[1], hy, 1.5 * voxel); dekat(h.batas.min[2], -hz, 1.5 * voxel); dekat(h.batas.max[2], hz, 1.5 * voxel);
    dekat(volumeMesh(h), 0.8 * 1.2 * 0.5 * SKALA ** 3, 0.2 * 0.8 * 1.2 * 0.5 * SKALA ** 3);
  });
  it('kamera yang mendekat dan menjauh (skala ±15%) tidak mengikis hull', () => {
    const acuan = ukir(putaran(KOTAK, 36), baku), h = ukir(putaran(KOTAK, 36, { zoom: true, goyang: true }), baku);
    dekat(h.isi, acuan.isi, 0.05 * acuan.isi);
    for (let c = 0; c < 3; c++) { dekat(h.batas.min[c], acuan.batas.min[c], 1.5 * voxel); dekat(h.batas.max[c], acuan.batas.max[c], 1.5 * voxel); }
    const bola = ukir(putaran(BOLA, 36, { zoom: true, miring: 0.2 }), { ...baku, miring: 0.2 }); dekat(bola.isi, volumeBola(R) / 8, 0.1 * (volumeBola(R) / 8));
  });
  it('warna titik mengikuti bingkai yang menghadapnya', () => {
    const warna = (t: number): Rgb => (Math.abs(Math.sin(t)) > Math.abs(Math.cos(t)) ? (Math.sin(t) > 0 ? [255, 0, 0] : [0, 0, 255]) : Math.cos(t) > 0 ? [0, 255, 0] : [255, 255, 0]);
    const h = ukir(putaran(BOLA, 36, { miring: 0.2, warna }), { ...baku, miring: 0.2 });
    const b = 0.85 * R, [rx, gx, bx] = rataWarna(h, (x) => x > b), [rX, gX, bX] = rataWarna(h, (x) => x < -b), [rz, gz, bz] = rataWarna(h, (_x, _y, z) => z > b), [rZ, gZ, bZ] = rataWarna(h, (_x, _y, z) => z < -b);
    expect(rx).toBeGreaterThan(0.6); expect(gx).toBeLessThan(0.3); expect(bx).toBeLessThan(0.3);
    expect(bX).toBeGreaterThan(0.6); expect(rX).toBeLessThan(0.3); expect(gX).toBeLessThan(0.3);
    expect(gz).toBeGreaterThan(0.6); expect(rz).toBeLessThan(0.3); expect(bz).toBeLessThan(0.3);
    expect(rZ).toBeGreaterThan(0.6); expect(gZ).toBeGreaterThan(0.6); expect(bZ).toBeLessThan(0.3);
  });
  it('toleransi: dua bingkai rusak dimaafkan dengan toleransi 2, mematikan dengan toleransi 0', () => {
    const bersih = putaran(BOLA, 36), rusak = bersih.map((b) => ({ ...b }));
    // Topeng rusak: hanya pita tegak sempit di tengah siluet (luasnya masih > 10% median, jadi tidak dilewati).
    for (const i of [5, 14]) { const b = rusak[i], t = new Uint8Array(b.topeng.length), s = pusatTopeng(b.topeng, b.lebar, b.tinggi)!; for (let y = s.y0; y < s.y1; y++) for (let x = Math.round(s.cx - 12); x < Math.round(s.cx + 13); x++) t[y * b.lebar + x] = 255; rusak[i] = { ...b, topeng: t }; }
    const acuan = ukir(bersih, baku), dimaafkan = ukir(rusak, { ...baku, toleransi: 2 });
    dekat(dimaafkan.isi, acuan.isi, 0.05 * acuan.isi); dekat(volumeMesh(dimaafkan), volumeMesh(acuan), 0.05 * volumeMesh(acuan));
    let isiKetat = 0; try { isiKetat = ukir(rusak, { ...baku, toleransi: 0 }).isi; } catch (e) { expect((e as Error).message).toBe('siluet tidak membentuk benda'); }
    expect(isiKetat).toBeLessThan(0.1 * acuan.isi);
  });
  it('bingkai bertopeng kosong dilewati, bukan ikut mengukir', () => {
    const bersih = putaran(BOLA, 36), kosong = bersih.map((b, i) => (i === 3 || i === 20 ? { ...b, topeng: new Uint8Array(b.topeng.length) } : b));
    const acuan = ukir(bersih, { ...baku, toleransi: 0 }), h = ukir(kosong, { ...baku, toleransi: 0 });
    dekat(h.isi, acuan.isi, 0.02 * acuan.isi);
  });
  it('kurang dari 3 bingkai bersiluet → galat', () => {
    expect(() => ukir(putaran(BOLA, 2), baku)).toThrow('tidak ada siluet');
    expect(() => ukir([], baku)).toThrow('tidak ada siluet');
    const campur = putaran(BOLA, 12).map((b, i) => (i < 10 ? { ...b, topeng: new Uint8Array(b.topeng.length) } : b));
    expect(() => ukir(campur, baku)).toThrow('tidak ada siluet');
  });
  it('siluet yang memenuhi seluruh gambar → galat', () => {
    const penuh = putaran(BOLA, 6).map((b) => ({ ...b, topeng: new Uint8Array(b.topeng.length).fill(255) }));
    expect(() => ukir(penuh, baku)).toThrow('siluet tidak membentuk benda');
  });
  it('arah -1 dan daftar sudut khusus memberi bola yang sama', () => {
    const acuan = ukir(putaran(BOLA, 36), baku);
    const searah = ukir(putaran(BOLA, 36, {}, (i) => (-TAU * i) / 36), { ...baku, arah: -1 });
    const sudut = Array.from({ length: 36 }, (_, i) => ((i * 7) % 36) * (TAU / 36) + 0.05);
    const khusus = ukir(putaran(BOLA, 36, {}, (i) => sudut[i]), { ...baku, sudut });
    for (const h of [searah, khusus]) { dekat(h.isi, acuan.isi, 0.02 * acuan.isi); for (let c = 0; c < 3; c++) { dekat(h.batas.min[c], acuan.batas.min[c], voxel); dekat(h.batas.max[c], acuan.batas.max[c], voxel); } }
  });
  it('arah -1 pada benda tak simetris mengembalikan tonjolan di sisi yang benar', () => {
    const searah = putaran(BERTONJOL, 36, { goyang: true }, (i) => (-TAU * i) / 36);
    const h = ukir(searah, { ...baku, arah: -1 }), salah = ukir(searah, { ...baku, arah: 1 });
    const ujung = (0.49 - PUSAT_Z) * SKALA, punggung = (0.25 + PUSAT_Z) * SKALA;
    dekat(h.batas.max[2], ujung, 2 * voxel); dekat(h.batas.min[2], -punggung, 2 * voxel); dekat(h.batas.max[0], 0.3 * SKALA, 2 * voxel); dekat(h.batas.min[0], -0.3 * SKALA, 2 * voxel);
    dekat(salah.batas.min[2], -ujung, 2 * voxel); dekat(salah.batas.max[2], punggung, 2 * voxel);
  });
  it('melaporkan kemajuan tiap tahap sampai 1', () => {
    const catatan: Record<string, number[]> = { ukir: [], warna: [], mesh: [] };
    ukir(putaran(BOLA, 12), { ...baku, resolusi: 32, lapor: (tahap, maju) => catatan[tahap].push(maju) });
    for (const tahap of ['ukir', 'warna', 'mesh']) { const m = catatan[tahap]; expect(m.length).toBeGreaterThan(1); expect(m.at(-1)).toBe(1); for (let i = 0; i < m.length; i++) { expect(m[i]).toBeGreaterThanOrEqual(0); expect(m[i]).toBeLessThanOrEqual(1); if (i) expect(m[i]).toBeGreaterThanOrEqual(m[i - 1]); } }
  });
  it('128³ voxel × 64 bingkai selesai di bawah 8 detik', () => {
    const bingkai = putaran(BOLA, 64, { miring: 0.2, goyang: true });
    const mulai = performance.now(), h = ukir(bingkai, { resolusi: 128, miring: 0.2 }), lama = performance.now() - mulai;
    console.log(`ukir 128³ × 64 bingkai: ${lama.toFixed(0)} ms, ${h.pos.length / 3} titik, ${h.idx.length / 3} segitiga`);
    expect(lama).toBeLessThan(8000); periksaSehat(h); dekat(h.isi, volumeBola(R) / 8, 0.1 * (volumeBola(R) / 8));
  }, 60_000);
});
