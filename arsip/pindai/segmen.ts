/** Pemisah benda dari latar untuk pindai 3D. Murni (tanpa DOM, tanpa API Node): dipakai sebagai cadangan MediaPipe dan sebagai pembersih topeng hasil keduanya. Indeks piksel = y * lebar + x. */

/** Titik acuan benda dalam koordinat ternormalisasi 0..1 (x ke kanan, y ke bawah). */
export interface Titik { x: number; y: number }

const BOBOT_LUMA = 0.6, AMBANG_BAKU = 24, KLASTER_MAKS = 4, ITERASI = 6, PITA_TEPI = 0.06, KLASTER_MINIMUM = 0.03, KLASTER_DOMINAN = 0.35;
/** Warna energi cadangan untuk benda yang sangat gelap atau abu-abu. */
const ENERGI_BAKU = { utama: '#9FB4FF', kedua: '#7A5CFF' };

/** YCbCr dengan luma diperingan: bayangan di permukaan yang sama tetap terhitung latar, beda rona tetap tajam. */
function ciri(r: number, g: number, b: number, ke: Float64Array) {
  ke[0] = BOBOT_LUMA * (0.299 * r + 0.587 * g + 0.114 * b); ke[1] = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b; ke[2] = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
}

/** Beberapa iterasi Lloyd (k-means) pada 'm' contoh berdimensi 3; 'pusat' adalah tebakan awal dan diperbarui di tempat. Mengembalikan bobot tiap klaster (0..1) dan sisa jarak tiap contoh ke pusatnya. */
function kelompokkan(contoh: Float32Array, m: number, pusat: Float64Array, k: number) {
  const anggota = new Int32Array(m), jumlah = new Float64Array(k * 3), hitung = new Int32Array(k);
  for (let it = 0; it < ITERASI; it++) {
    jumlah.fill(0); hitung.fill(0);
    for (let i = 0; i < m; i++) {
      const a = contoh[i * 3], b = contoh[i * 3 + 1], c = contoh[i * 3 + 2]; let dekat = 0, dMin = Infinity;
      for (let j = 0; j < k; j++) { const d0 = a - pusat[j * 3], d1 = b - pusat[j * 3 + 1], d2 = c - pusat[j * 3 + 2], d = d0 * d0 + d1 * d1 + d2 * d2; if (d < dMin) { dMin = d; dekat = j; } }
      anggota[i] = dekat; hitung[dekat]++; jumlah[dekat * 3] += a; jumlah[dekat * 3 + 1] += b; jumlah[dekat * 3 + 2] += c;
    }
    for (let j = 0; j < k; j++) if (hitung[j]) for (let c = 0; c < 3; c++) pusat[j * 3 + c] = jumlah[j * 3 + c] / hitung[j];
  }
  const sisa = new Float32Array(m);
  for (let i = 0; i < m; i++) { const j = anggota[i]; sisa[i] = Math.hypot(contoh[i * 3] - pusat[j * 3], contoh[i * 3 + 1] - pusat[j * 3 + 1], contoh[i * 3 + 2] - pusat[j * 3 + 2]); }
  return { bobot: Array.from(hitung, (h) => h / m), sisa };
}

/** Persentil 'p' (0..1) lewat histogram 1 satuan; cukup teliti untuk ambang. */
function persentil(nilai: Float32Array, p: number) {
  const h = new Int32Array(512); for (let i = 0; i < nilai.length; i++) h[Math.min(511, nilai[i] | 0)]++;
  const target = p * nilai.length; let s = 0; for (let b = 0; b < 512; b++) { s += h[b]; if (s >= target) return b + 1; }
  return 512;
}

/** Pemisah warna sederhana: latar dipelajari dari tepi gambar, benda = piksel yang berbeda dari latar dan tersambung ke titik acuan. Mengembalikan topeng 0/255 panjang lebar*tinggi.
 * Latar = ≤ 4 klaster warna dari pita tepi (~6% lebar/tinggi; pusat awal = rata-rata tiap sisi). Klaster yang terlalu kecil, atau yang mirip warna di titik acuan (dan tidak dominan), dibuang agar benda yang menyentuh tepi bawah tidak ikut dianggap latar.
 * o.ambang memaksa jarak pemisah tetap; tanpa itu ambang = maks(24, 1.6 × persentil-90 sisa klaster) supaya latar berderau tidak bocor. */
export function segmenWarna(warna: Uint8ClampedArray, lebar: number, tinggi: number, titik: Titik, o?: { ambang?: number }): Uint8Array {
  const n = lebar * tinggi, topeng = new Uint8Array(Math.max(0, n | 0));
  if (n <= 0 || warna.length < n * 4) return topeng;
  const tx = Math.max(1, Math.round(lebar * PITA_TEPI)), ty = Math.max(1, Math.round(tinggi * PITA_TEPI)), langkah = Math.max(1, Math.round(Math.sqrt(n / 50000)));
  const sisi = (x: number, y: number) => (y < ty ? 0 : y >= tinggi - ty ? 1 : x < tx ? 2 : x >= lebar - tx ? 3 : -1);
  let m = 0; for (let y = 0; y < tinggi; y += langkah) for (let x = 0; x < lebar; x += langkah) if (sisi(x, y) >= 0) m++;
  if (!m) return topeng;
  const contoh = new Float32Array(m * 3), pusat = new Float64Array(KLASTER_MAKS * 3), perSisi = new Int32Array(KLASTER_MAKS), f = new Float64Array(3), rata = [0, 0, 0];
  for (let y = 0, i = 0; y < tinggi; y += langkah) for (let x = 0; x < lebar; x += langkah) {
    const s = sisi(x, y); if (s < 0) continue;
    const p = (y * lebar + x) * 4; ciri(warna[p], warna[p + 1], warna[p + 2], f);
    for (let c = 0; c < 3; c++) { contoh[i * 3 + c] = f[c]; pusat[s * 3 + c] += f[c]; rata[c] += f[c]; }
    perSisi[s]++; i++;
  }
  for (let j = 0; j < KLASTER_MAKS; j++) for (let c = 0; c < 3; c++) pusat[j * 3 + c] = perSisi[j] ? pusat[j * 3 + c] / perSisi[j] : rata[c] / m;
  const { bobot, sisa } = kelompokkan(contoh, m, pusat, KLASTER_MAKS);
  const ambang = o?.ambang ?? Math.max(AMBANG_BAKU, 1.6 * persentil(sisa, 0.9));
  // Warna rata-rata tambalan 5×5 di titik acuan: klaster latar yang semirip itu hampir pasti bagian benda yang menyentuh tepi.
  const px = Math.floor(titik.x * lebar), py = Math.floor(titik.y * tinggi); let acuan: Float64Array | null = null;
  if (px >= 0 && px < lebar && py >= 0 && py < tinggi) {
    let r = 0, g = 0, b = 0, c = 0;
    for (let y = Math.max(0, py - 2); y <= Math.min(tinggi - 1, py + 2); y++) for (let x = Math.max(0, px - 2); x <= Math.min(lebar - 1, px + 2); x++) { const p = (y * lebar + x) * 4; r += warna[p]; g += warna[p + 1]; b += warna[p + 2]; c++; }
    acuan = new Float64Array(3); ciri(r / c, g / c, b / c, acuan);
  }
  const pakai: number[] = []; let terbesar = 0;
  for (let j = 0; j < KLASTER_MAKS; j++) {
    if (bobot[j] > bobot[terbesar]) terbesar = j;
    if (bobot[j] < KLASTER_MINIMUM) continue;
    if (acuan && bobot[j] < KLASTER_DOMINAN && Math.hypot(pusat[j * 3] - acuan[0], pusat[j * 3 + 1] - acuan[1], pusat[j * 3 + 2] - acuan[2]) < ambang) continue;
    pakai.push(j);
  }
  if (!pakai.length) pakai.push(terbesar);
  const jk = pakai.length, pk = new Float64Array(jk * 3), a2 = ambang * ambang;
  pakai.forEach((j, q) => { for (let c = 0; c < 3; c++) pk[q * 3 + c] = pusat[j * 3 + c]; });
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    ciri(warna[p], warna[p + 1], warna[p + 2], f); let latar = false;
    for (let q = 0; q < jk; q++) { const d0 = f[0] - pk[q * 3], d1 = f[1] - pk[q * 3 + 1], d2 = f[2] - pk[q * 3 + 2]; if (d0 * d0 + d1 * d1 + d2 * d2 <= a2) { latar = true; break; } }
    if (!latar) topeng[i] = 255;
  }
  return bersihkanTopeng(topeng, lebar, tinggi, titik);
}

/** Mengisi komponen 4-tersambung yang memuat 'mulai' (piksel ≠ 0 dan belum berlabel) dengan 'nomor'; iteratif lewat tumpukan. Mengembalikan ukurannya. */
function isiKomponen(t: Uint8Array, label: Int32Array, mulai: number, nomor: number, lebar: number, tinggi: number, tumpukan: Int32Array) {
  let atas = 0, ukuran = 0; tumpukan[atas++] = mulai; label[mulai] = nomor;
  while (atas) {
    const i = tumpukan[--atas], x = i % lebar, y = (i - x) / lebar; ukuran++;
    if (x > 0 && t[i - 1] && !label[i - 1]) { label[i - 1] = nomor; tumpukan[atas++] = i - 1; }
    if (x < lebar - 1 && t[i + 1] && !label[i + 1]) { label[i + 1] = nomor; tumpukan[atas++] = i + 1; }
    if (y > 0 && t[i - lebar] && !label[i - lebar]) { label[i - lebar] = nomor; tumpukan[atas++] = i - lebar; }
    if (y < tinggi - 1 && t[i + lebar] && !label[i + lebar]) { label[i + lebar] = nomor; tumpukan[atas++] = i + lebar; }
  }
  return ukuran;
}

/** Menandai piksel latar (0) yang 8-tersambung ke tepi gambar; latar 8-tersambung adalah pasangan topologis benda 4-tersambung, jadi hanya kantong yang benar-benar tertutup yang dianggap lubang. */
function tandaiLuar(t: Uint8Array, luar: Uint8Array, lebar: number, tinggi: number, tumpukan: Int32Array) {
  let atas = 0;
  const benih = (i: number) => { if (!t[i] && !luar[i]) { luar[i] = 1; tumpukan[atas++] = i; } };
  for (let x = 0; x < lebar; x++) { benih(x); benih((tinggi - 1) * lebar + x); }
  for (let y = 1; y < tinggi - 1; y++) { benih(y * lebar); benih(y * lebar + lebar - 1); }
  while (atas) {
    const i = tumpukan[--atas], x = i % lebar, y = (i - x) / lebar;
    const x0 = x > 0 ? -1 : 0, x1 = x < lebar - 1 ? 1 : 0, y0 = y > 0 ? -1 : 0, y1 = y < tinggi - 1 ? 1 : 0;
    for (let dy = y0; dy <= y1; dy++) for (let dx = x0; dx <= x1; dx++) { const j = i + dy * lebar + dx; if (!t[j] && !luar[j]) { luar[j] = 1; tumpukan[atas++] = j; } }
  }
}

/** Dilasi dengan kotak (2r+1)×(2r+1), dipisah mendatar lalu menurun dengan jendela geser: O(n) berapa pun r. */
function dilasi(t: Uint8Array, lebar: number, tinggi: number, r: number) {
  const s = new Uint8Array(t.length), hasil = new Uint8Array(t.length);
  for (let y = 0; y < tinggi; y++) {
    const b = y * lebar; let c = 0; for (let x = 0; x < Math.min(r, lebar); x++) c += t[b + x] ? 1 : 0;
    for (let x = 0; x < lebar; x++) { if (x + r < lebar) c += t[b + x + r] ? 1 : 0; if (x - r - 1 >= 0) c -= t[b + x - r - 1] ? 1 : 0; s[b + x] = c ? 255 : 0; }
  }
  for (let x = 0; x < lebar; x++) {
    let c = 0; for (let y = 0; y < Math.min(r, tinggi); y++) c += s[y * lebar + x] ? 1 : 0;
    for (let y = 0; y < tinggi; y++) { if (y + r < tinggi) c += s[(y + r) * lebar + x] ? 1 : 0; if (y - r - 1 >= 0) c -= s[(y - r - 1) * lebar + x] ? 1 : 0; hasil[y * lebar + x] = c ? 255 : 0; }
  }
  return hasil;
}

/** Erosi kotak (2r+1)²: dilasi pada komplemennya. */
function erosi(t: Uint8Array, lebar: number, tinggi: number, r: number) {
  const k = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) k[i] = t[i] ? 0 : 255;
  const d = dilasi(k, lebar, tinggi, r); for (let i = 0; i < d.length; i++) d[i] = d[i] ? 0 : 255;
  return d;
}

/** Membersihkan topeng apa pun: celah tipis ditutup (dilasi lalu erosi 'tutup' piksel, default 2, supaya garis tepi antarwarna benda yang terbaca sebagai latar tidak memutus benda), hanya komponen tersambung yang memuat titik (atau komponen terbesar bila titik di luar), lubang diisi, lalu dilebarkan 'lebarkan' piksel (default 1). Mengubah salinan, bukan masukan. */
export function bersihkanTopeng(topeng: Uint8Array, lebar: number, tinggi: number, titik: Titik, o?: { lebarkan?: number; tutup?: number }): Uint8Array {
  const n = lebar * tinggi, t = new Uint8Array(Math.max(0, n | 0));
  if (n <= 0 || topeng.length < n) return t;
  const rt = Math.floor(o?.tutup ?? 2);
  if (rt > 0) topeng = erosi(dilasi(topeng, lebar, tinggi, rt), lebar, tinggi, rt);
  const label = new Int32Array(n), tumpukan = new Int32Array(n);
  const px = Math.floor(titik.x * lebar), py = Math.floor(titik.y * tinggi), awal = px >= 0 && px < lebar && py >= 0 && py < tinggi ? py * lebar + px : -1;
  let pilih = 0;
  if (awal >= 0 && topeng[awal]) { isiKomponen(topeng, label, awal, 1, lebar, tinggi, tumpukan); pilih = 1; }
  else { let nomor = 0, terbesar = 0; for (let i = 0; i < n; i++) if (topeng[i] && !label[i]) { const u = isiKomponen(topeng, label, i, ++nomor, lebar, tinggi, tumpukan); if (u > terbesar) { terbesar = u; pilih = nomor; } } }
  if (!pilih) return t;
  for (let i = 0; i < n; i++) t[i] = label[i] === pilih ? 255 : 0;
  const luar = new Uint8Array(n); tandaiLuar(t, luar, lebar, tinggi, tumpukan);
  for (let i = 0; i < n; i++) if (!t[i] && !luar[i]) t[i] = 255;
  const r = Math.floor(o?.lebarkan ?? 1);
  return r > 0 ? dilasi(t, lebar, tinggi, r) : t;
}

/** Pusat massa topeng (ternormalisasi 0..1) atau null bila kosong. */
export function pusatTopengNormal(topeng: Uint8Array, lebar: number, tinggi: number): Titik | null {
  let sx = 0, sy = 0, c = 0;
  for (let y = 0, i = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++, i++) if (topeng[i]) { sx += x; sy += y; c++; }
  return c ? { x: (sx / c + 0.5) / lebar, y: (sy / c + 0.5) / tinggi } : null;
}

/** Warna rata-rata (sRGB 0..255) piksel di dalam topeng, untuk warna energi objek. Topeng kosong → hitam (energiDari lalu memakai warna cadangan). */
export function warnaRata(warna: Uint8ClampedArray, topeng: Uint8Array): [number, number, number] {
  let r = 0, g = 0, b = 0, c = 0;
  for (let i = 0, p = 0; i < topeng.length && p + 2 < warna.length; i++, p += 4) if (topeng[i]) { r += warna[p]; g += warna[p + 1]; b += warna[p + 2]; c++; }
  return c ? [Math.round(r / c), Math.round(g / c), Math.round(b / c)] : [0, 0, 0];
}

/** sRGB 0..255 → [rona derajat 0..360, saturasi 0..1, terang 0..1]. */
function keHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const maks = Math.max(r, g, b), min = Math.min(r, g, b), l = (maks + min) / 2, d = maks - min;
  if (d < 1e-6) return [0, 0, l];
  const h = maks === r ? ((g - b) / d) % 6 : maks === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(((h * 60) % 360) + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l];
}
/** HSL → hex #RRGGBB huruf besar. */
function hexDariHsl(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s, hp = (((h % 360) + 360) % 360) / 60, x = c * (1 - Math.abs((hp % 2) - 1)), m = l - c / 2;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(hp) % 6];
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v + m)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Dua warna aksen hex (#RRGGBB) dari warna rata-rata: 'utama' = versi lebih terang dan jenuh, 'kedua' = rona digeser +45°. Warna sangat gelap/abu dipetakan ke biru-ungu (#9FB4FF / #7A5CFF). */
export function energiDari(rgb: [number, number, number]): { utama: string; kedua: string } {
  const [h, s, l] = keHsl(rgb[0], rgb[1], rgb[2]), kroma = (Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2])) / 255;
  if (!(l >= 0.14) || !(kroma >= 0.1)) return { ...ENERGI_BAKU };
  const s2 = Math.min(1, Math.max(0.65, s + 0.2)), l2 = Math.min(0.78, Math.max(0.6, l + 0.12));
  return { utama: hexDariHsl(h, s2, l2), kedua: hexDariHsl(h + 45, s2, l2) };
}
