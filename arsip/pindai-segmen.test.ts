import { describe, expect, it } from 'vitest';
import { bersihkanTopeng, energiDari, pusatTopengNormal, segmenWarna, warnaRata } from '../src/pindai/segmen';

const L = 256, T = 192;
type Rgb = [number, number, number];
/** Derau deterministik ±6 per kanal (LCG) supaya gambar uji sama di tiap mesin. */
function pembuatDerau(benih: number) { let a = benih >>> 0; return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return (a / 4294967296) * 12 - 6; }; }
/** Latar gradien krem (kiri-atas terang → kanan-bawah gelap) plus derau; 'isi' memberi warna benda per piksel atau null untuk latar. Mengembalikan RGBA dan topeng kebenaran. */
function gambar(isi: (x: number, y: number) => { warna: Rgb | null; benda: boolean }) {
  const d = new Uint8ClampedArray(L * T * 4), benda = new Uint8Array(L * T), derau = pembuatDerau(12345);
  for (let y = 0; y < T; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, g = (x / L + y / T) / 2, { warna, benda: b } = isi(x + 0.5, y + 0.5), w: Rgb = warna ?? [235 - 45 * g, 232 - 45 * g, 225 - 45 * g];
    if (b) benda[i] = 255;
    d[i * 4] = w[0] + derau(); d[i * 4 + 1] = w[1] + derau(); d[i * 4 + 2] = w[2] + derau(); d[i * 4 + 3] = 255;
  }
  return { d, benda };
}
const CX = 0.4 * L, CY = 0.5 * T, R = 0.2 * T, PX = 0.85 * L, PY = 0.2 * T, R_LUBANG = 5, R_PENGECOH = 8;
/** Lingkaran biru dengan lubang berwarna latar di tengah, dan gumpalan merah pengecoh jauh di pojok kanan-atas. */
const gambarUji = () => gambar((x, y) => {
  const dBenda = Math.hypot(x - CX, y - CY);
  if (dBenda < R) return { warna: dBenda > R_LUBANG ? [40, 110, 210] : null, benda: true };
  return { warna: Math.hypot(x - PX, y - PY) < R_PENGECOH ? [220, 60, 50] : null, benda: false };
});
/** Cangkir merah yang menyentuh tepi bawah gambar. */
const gambarCangkir = () => gambar((x, y) => (x >= 0.4 * L && x < 0.6 * L && y >= 0.45 * T ? { warna: [210, 60, 50], benda: true } : { warna: null, benda: false }));
const iou = (a: Uint8Array, b: Uint8Array) => { let irisan = 0, gabungan = 0; for (let i = 0; i < a.length; i++) { if (a[i] && b[i]) irisan++; if (a[i] || b[i]) gabungan++; } return irisan / gabungan; };
const semuaDalam = (t: Uint8Array, lebar: number, nilai: number, cocok: (x: number, y: number) => boolean) => { for (let i = 0; i < t.length; i++) { const x = i % lebar, y = (i - x) / lebar; if (cocok(x + 0.5, y + 0.5) && t[i] !== nilai) return false; } return true; };
const kotak = (t: Uint8Array, lebar: number, x0: number, y0: number, x1: number, y1: number, nilai = 255) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) t[y * lebar + x] = nilai; return t; };
const hsl = (hex: string) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(...v), mn = Math.min(...v), d = mx - mn, l = (mx + mn) / 2; const h = !d ? 0 : mx === v[0] ? ((v[1] - v[2]) / d) % 6 : mx === v[1] ? (v[2] - v[0]) / d + 2 : (v[0] - v[1]) / d + 4; return { h: (((h * 60) % 360) + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }; };
const bedaRona = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const tercepat = (f: () => void, ulang = 3) => { let terbaik = Infinity; for (let i = 0; i < ulang; i++) { const t0 = performance.now(); f(); terbaik = Math.min(terbaik, performance.now() - t0); } return terbaik; };

describe('segmenWarna', () => {
  const { d, benda } = gambarUji(), h = segmenWarna(d, L, T, { x: 0.5, y: 0.5 });
  it('mengembalikan topeng 0/255 seukuran gambar', () => { expect(h).toHaveLength(L * T); expect(h.every((v) => v === 0 || v === 255)).toBe(true); });
  it('mempertahankan benda dengan IoU tinggi', () => expect(iou(h, benda)).toBeGreaterThan(0.9));
  it('mengisi lubang di dalam benda', () => expect(semuaDalam(h, L, 255, (x, y) => Math.hypot(x - CX, y - CY) <= R_LUBANG)).toBe(true));
  it('membuang gumpalan pengecoh yang jauh', () => expect(semuaDalam(h, L, 0, (x, y) => Math.hypot(x - PX, y - PY) < R_PENGECOH + 2)).toBe(true));
  it('tidak bocor ke latar', () => expect(semuaDalam(h, L, 0, (x, y) => Math.hypot(x - CX, y - CY) > R + 2.5 && Math.hypot(x - PX, y - PY) > R_PENGECOH + 2)).toBe(true));
  it('titik di lubang atau di latar memakai komponen terbesar', () => { for (const t of [{ x: 0.4, y: 0.5 }, { x: 0.1, y: 0.9 }]) expect(iou(segmenWarna(d, L, T, t), benda)).toBeGreaterThan(0.9); });
  it('ambang yang dipaksa sangat tinggi mengosongkan topeng', () => expect(segmenWarna(d, L, T, { x: 0.5, y: 0.5 }, { ambang: 1000 }).some(Boolean)).toBe(false));
  it('benda yang menyentuh tepi bawah tetap terdeteksi', () => {
    const c = gambarCangkir(), hc = segmenWarna(c.d, L, T, { x: 0.5, y: 0.7 });
    expect(iou(hc, c.benda)).toBeGreaterThan(0.85); expect(semuaDalam(hc, L, 255, (x, y) => y > T - 1 && x >= 0.4 * L + 1 && x < 0.6 * L - 1)).toBe(true);
  });
  it('gambar kosong atau data kurang aman', () => { expect(segmenWarna(new Uint8ClampedArray(0), 0, 0, { x: 0.5, y: 0.5 })).toHaveLength(0); expect(segmenWarna(new Uint8ClampedArray(8), 4, 4, { x: 0.5, y: 0.5 }).some(Boolean)).toBe(false); });
});

describe('bersihkanTopeng', () => {
  const LB = 64, TB = 48, titikKotak = { x: 12.5 / LB, y: 12.5 / TB }, titikGumpal = { x: 52.5 / LB, y: 7.5 / TB }, titikLatar = { x: 0.9, y: 0.9 };
  /** Kotak 20×20 berlubang 4×4 plus gumpalan 6×6 terpisah. */
  const masukan = () => { const t = kotak(new Uint8Array(LB * TB), LB, 10, 10, 30, 30); kotak(t, LB, 18, 18, 22, 22, 0); return kotak(t, LB, 50, 5, 56, 11); };
  it('menyimpan komponen titik, mengisi lubang, melebarkan tepat 1 px', () => expect(bersihkanTopeng(masukan(), LB, TB, titikKotak)).toEqual(kotak(new Uint8Array(LB * TB), LB, 9, 9, 31, 31)));
  it('lebarkan 0 menyisakan kotak asli berisi penuh', () => expect(bersihkanTopeng(masukan(), LB, TB, titikKotak, { lebarkan: 0 })).toEqual(kotak(new Uint8Array(LB * TB), LB, 10, 10, 30, 30)));
  it('lebarkan 2 menambah 2 px tiap sisi', () => expect(bersihkanTopeng(masukan(), LB, TB, titikKotak, { lebarkan: 2 })).toEqual(kotak(new Uint8Array(LB * TB), LB, 8, 8, 32, 32)));
  it('titik di latar memilih komponen terbesar', () => expect(bersihkanTopeng(masukan(), LB, TB, titikLatar)).toEqual(kotak(new Uint8Array(LB * TB), LB, 9, 9, 31, 31)));
  it('titik di luar gambar juga memilih komponen terbesar', () => expect(bersihkanTopeng(masukan(), LB, TB, { x: 1.5, y: -0.2 })).toEqual(kotak(new Uint8Array(LB * TB), LB, 9, 9, 31, 31)));
  it('titik di gumpalan kecil mengalahkan ukuran', () => expect(bersihkanTopeng(masukan(), LB, TB, titikGumpal)).toEqual(kotak(new Uint8Array(LB * TB), LB, 49, 4, 57, 12)));
  it('lubang yang terbuka ke tepi bukan lubang (celah lebih lebar dari penutup celah)', () => { const t = kotak(new Uint8Array(LB * TB), LB, 10, 10, 30, 30); kotak(t, LB, 17, 0, 23, 22, 0); const h = bersihkanTopeng(t, LB, TB, titikKotak, { lebarkan: 0 }); expect(h[20 * LB + 20]).toBe(0); expect(h[25 * LB + 20]).toBe(255); });
  it('celah tipis antarwarna benda ditutup supaya benda tidak terputus; tutup: 0 mematikannya', () => {
    const t = kotak(new Uint8Array(LB * TB), LB, 10, 10, 30, 40); kotak(t, LB, 10, 24, 30, 26, 0); // garis latar 2 px memotong benda
    const h = bersihkanTopeng(t, LB, TB, titikKotak, { lebarkan: 0 }); expect(h[25 * LB + 20]).toBe(255); expect(h[35 * LB + 20]).toBe(255);
    const h0 = bersihkanTopeng(t, LB, TB, titikKotak, { lebarkan: 0, tutup: 0 }); expect(h0[35 * LB + 20]).toBe(0);
  });
  it('tidak mengubah masukan dan menerima nilai bukan 255', () => { const t = masukan(); for (let i = 0; i < t.length; i++) if (t[i]) t[i] = 1; const salinan = t.slice(); const h = bersihkanTopeng(t, LB, TB, titikKotak); expect(t).toEqual(salinan); expect(h).not.toBe(t); expect(h[12 * LB + 12]).toBe(255); });
  it('topeng kosong menghasilkan topeng kosong baru', () => { const t = new Uint8Array(LB * TB), h = bersihkanTopeng(t, LB, TB, titikKotak); expect(h.some(Boolean)).toBe(false); expect(h).not.toBe(t); });
});

describe('pusatTopengNormal dan warnaRata', () => {
  it('pusat persegi panjang di tengah pikselnya', () => { const p = pusatTopengNormal(kotak(new Uint8Array(100 * 100), 100, 20, 30, 60, 50), 100, 100); expect(p?.x).toBeCloseTo(0.4, 9); expect(p?.y).toBeCloseTo(0.4, 9); });
  it('topeng kosong tidak punya pusat', () => expect(pusatTopengNormal(new Uint8Array(16), 4, 4)).toBeNull());
  it('warna rata-rata hanya dari piksel bertopeng', () => {
    const w = new Uint8ClampedArray(4 * 4), t = new Uint8Array(4); for (let i = 0; i < 4; i++) w.set(i < 2 ? [10, 200, 30, 255] : [250, 0, 0, 255], i * 4); t[0] = t[1] = 255;
    expect(warnaRata(w, t)).toEqual([10, 200, 30]); t[2] = 255; expect(warnaRata(w, t)).toEqual([90, 133, 20]); expect(warnaRata(w, new Uint8Array(4))).toEqual([0, 0, 0]);
  });
});

describe('energiDari', () => {
  const HEX = /^#[0-9A-F]{6}$/;
  it.each<Rgb>([[200, 30, 30], [40, 110, 210], [240, 200, 210], [10, 20, 90], [128, 128, 128], [0, 0, 0]])('(%d,%d,%d) menghasilkan hex sah', (r, g, b) => { const e = energiDari([r, g, b]); expect(e.utama).toMatch(HEX); expect(e.kedua).toMatch(HEX); expect(e.utama).not.toBe(e.kedua); });
  it.each<Rgb>([[10, 10, 10], [128, 128, 128], [250, 250, 250], [50, 45, 40]])('(%d,%d,%d) gelap/abu menjadi biru-ungu', (r, g, b) => expect(energiDari([r, g, b])).toEqual({ utama: '#9FB4FF', kedua: '#7A5CFF' }));
  it('warna jenuh tidak memakai cadangan', () => { for (const rgb of [[200, 30, 30], [40, 110, 210], [240, 200, 210]] as Rgb[]) expect(energiDari(rgb).utama).not.toBe('#9FB4FF'); });
  it('utama lebih terang dan jenuh dengan rona sama', () => { const masuk = hsl('#A02828'), u = hsl(energiDari([160, 40, 40]).utama); expect(u.l).toBeGreaterThan(masuk.l); expect(u.s).toBeGreaterThan(masuk.s); expect(bedaRona(u.h, masuk.h)).toBeLessThan(3); });
  it('kedua bergeser +45 derajat', () => { for (const rgb of [[160, 40, 40], [40, 110, 210], [60, 160, 70], [240, 220, 60]] as Rgb[]) { const e = energiDari(rgb); expect(bedaRona(hsl(e.kedua).h, (hsl(e.utama).h + 45) % 360)).toBeLessThan(4); } });
  it('biru tua yang jenuh tetap biru, bukan cadangan', () => { const e = energiDari([10, 20, 90]); expect(e.utama).not.toBe('#9FB4FF'); expect(bedaRona(hsl(e.utama).h, 232)).toBeLessThan(6); });
});

describe('kecepatan 256×192', () => {
  const { d, benda } = gambarUji(), titik = { x: 0.5, y: 0.5 };
  segmenWarna(d, L, T, titik); bersihkanTopeng(benda, L, T, titik);
  it('segmenWarna < 50 ms', () => expect(tercepat(() => segmenWarna(d, L, T, titik))).toBeLessThan(50));
  it('bersihkanTopeng < 50 ms', () => expect(tercepat(() => bersihkanTopeng(benda, L, T, { x: 0.1, y: 0.9 }))).toBeLessThan(50));
});
