// Pengukir "visual hull": siluet benda diam yang difilmkan sambil dikelilingi 360° mengukir volume voxel,
// permukaannya diwarnai dari bingkai video, lalu dijadikan mesh segitiga halus. Murni: tanpa DOM maupun
// API Node, hanya typed array dan angka, jadi aman dipakai di worker maupun di Node untuk pengujian.
//
// Model kamera: ortografis, mengorbit sumbu Y lewat pusat benda sambil sedikit menunduk (miring).
// Titik benda p pada bingkai ke-i: putar -θ_i mengelilingi Y, putar +miring mengelilingi X, lalu
// u = cx_i + x·k dan v = cy_i - y·k (v tumbuh ke bawah). Arah dari benda ke kamera bingkai ke-i:
// d_i = (cos m·sin θ_i, sin m, cos m·cos θ_i). Kamera θ = 0 berada di +Z, θ = π/2 di +X (arah = 1).

export interface BingkaiPindai { lebar: number; tinggi: number; /** 0 = latar, 255 = benda; panjang lebar*tinggi */ topeng: Uint8Array; /** RGBA sRGB 0..255, panjang lebar*tinggi*4 */ warna: Uint8ClampedArray }
export interface OpsiUkir {
  /** voxel per sisi (default 128) */ resolusi?: number;
  /** kemiringan kamera memandang ke bawah, radian (default 0.2) */ miring?: number;
  /** arah putaran kamera: 1 = berlawanan jarum jam dilihat dari atas, -1 = searah (default 1) */ arah?: number;
  /** berapa bingkai boleh "meleset" sebelum voxel diukir (default 2) */ toleransi?: number;
  /** sudut kamera tiap bingkai (radian); default merata 0..2π (bingkai ke-i = 2π·i/N) */ sudut?: number[];
  /** laporan kemajuan: tahap 'ukir'|'warna'|'mesh', maju 0..1 */ lapor?: (tahap: 'ukir' | 'warna' | 'mesh', maju: number) => void;
}
export interface HasilUkir { pos: Float32Array; nor: Float32Array; /** warna titik LINEAR rgb 0..1 */ col: Float32Array; idx: Uint32Array; /** bagian voxel yang terisi 0..1 */ isi: number; /** kotak pembatas mesh */ batas: { min: [number, number, number]; max: [number, number, number] } }
/** Ringkasan siluet dalam piksel: pusat massa, luas, dan kotak pembatas (x1/y1 eksklusif). */
export interface Siluet { cx: number; cy: number; luas: number; x0: number; y0: number; x1: number; y1: number }

/** Rentang vertikal benda di dalam kubus satuan: ±0.92. */
const RENTANG = 1.84;
/** Bingkai yang luas siluetnya di bawah bagian median ini dianggap gagal dipisahkan dan dilewati. */
const LUAS_MINIMUM = 0.1;
/** Di atas bagian terisi ini voxel dianggap tidak terukir sama sekali. */
const ISI_MAKSIMUM = 0.95;
/** Tabel sRGB 8-bit → linear. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
/** Delapan sudut sel (a + 2b + 4c) dan dua belas rusuknya, seperti di scripts/lib/sdf.mjs. */
const SUDUT = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1];
const RUSUK = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];

/** Pusat massa, luas, dan kotak pembatas topeng dalam piksel (piksel (x,y) menutupi [x,x+1)); null bila kosong. Nilai ≠ 0 dianggap benda. */
export function pusatTopeng(topeng: Uint8Array, lebar: number, tinggi: number): Siluet | null {
  let n = 0, sx = 0, sy = 0, x0 = lebar, y0 = -1, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < tinggi; y++) {
    let nb = 0;
    for (let x = 0; x < lebar; x++, i++) { if (topeng[i] === 0) continue; nb++; sx += x; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    if (!nb) continue; n += nb; sy += y * nb; if (y0 < 0) y0 = y; y1 = y;
  }
  return n ? { cx: sx / n + 0.5, cy: sy / n + 0.5, luas: n, x0, y0, x1: x1 + 1, y1: y1 + 1 } : null;
}

const terurut = (a: number[]) => [...a].sort((p, q) => p - q);
const median = (a: number[]) => terurut(a)[a.length >> 1];
const persentil = (a: number[], p: number) => terurut(a)[Math.floor(p * (a.length - 1))];

/** Urutan bingkai yang menyebar (0, N/2, N/4, 3N/4, …) supaya voxel di luar benda cepat gugur. */
function urutanSebar(n: number) {
  const r = new Int32Array(n), ada = new Uint8Array(n); let m = 0;
  for (let langkah = n; langkah >= 1; langkah = Math.floor(langkah / 2)) for (let i = 0; i < n && m < n; i += langkah) if (!ada[i]) { ada[i] = 1; r[m++] = i; }
  return r;
}

/** Kabur kotak 3 sel sepanjang satu sumbu (0 = x, 1 = y, 2 = z); di luar kisi dianggap kosong (0.5). */
function kabur(F: Float32Array, G: Float32Array, R: number, sumbu: number) {
  const s = sumbu === 0 ? 1 : sumbu === 1 ? R : R * R;
  for (let iz = 0, i = 0; iz < R; iz++) for (let iy = 0; iy < R; iy++) for (let ix = 0; ix < R; ix++, i++) {
    const c = sumbu === 0 ? ix : sumbu === 1 ? iy : iz;
    G[i] = ((c > 0 ? F[i - s] : 0.5) + F[i] + (c < R - 1 ? F[i + s] : 0.5)) / 3;
  }
}

/** Mengukir visual hull dari siluet bingkai yang mengitari benda, lalu mengembalikan mesh berwarna dalam kubus [-1,1]³ (Y ke atas, benda di pusat). */
export function ukir(bingkai: BingkaiPindai[], o: OpsiUkir = {}): HasilUkir {
  const R = Math.max(8, Math.round(o.resolusi ?? 128)), miring = o.miring ?? 0.2, arah = (o.arah ?? 1) < 0 ? -1 : 1, tol = Math.max(0, Math.floor(o.toleransi ?? 2)), lapor = o.lapor;
  const N = bingkai.length, h = 2 / R, R2 = R * R, R3 = R2 * R;

  // 1. Siluet tiap bingkai. Yang kosong atau jauh lebih kecil dari median (pemisahan gagal) dilewati.
  const siluet = bingkai.map((b) => pusatTopeng(b.topeng, b.lebar, b.tinggi));
  const semuaLuas = siluet.flatMap((s) => (s ? [s.luas] : []));
  if (semuaLuas.length < 3) throw new Error('tidak ada siluet');
  const luasMin = median(semuaLuas) * LUAS_MINIMUM, pakai: number[] = [];
  siluet.forEach((s, i) => { if (s && s.luas >= luasMin) pakai.push(i); });
  const M = pakai.length;
  if (M < 3) throw new Error('tidak ada siluet');
  // Siluet yang menyentuh keempat tepi gambar pada mayoritas bingkai berarti topengnya adalah seluruh bingkai, bukan benda.
  const penuh = pakai.filter((i) => { const s = siluet[i]!, b = bingkai[i]; return s.x0 === 0 && s.y0 === 0 && s.x1 === b.lebar && s.y1 === b.tinggi; }).length;
  if (penuh * 2 > M) throw new Error('siluet tidak membentuk benda');
  // Skala: tinggi siluet median dipetakan ke ±0.92 kubus; benda yang melebar (rasio lebar/tinggi persentil-80 > 1)
  // memakai lebarnya supaya tetap muat. Tiap bingkai lalu diskalakan relatif terhadap tinggi mediannya (dijepit)
  // supaya kamera yang mendekat/menjauh tidak mengikis hull.
  const tinggiMed = median(pakai.map((i) => siluet[i]!.y1 - siluet[i]!.y0)), rasio80 = persentil(pakai.map((i) => (siluet[i]!.x1 - siluet[i]!.x0) / (siluet[i]!.y1 - siluet[i]!.y0)), 0.8);
  const kDasar = (tinggiMed * Math.max(1, rasio80)) / RENTANG; // piksel per satuan kubus
  // Kamera tiap bingkai terpakai, disusun dalam urutan menyebar (0, N/2, N/4, …) supaya voxel di luar benda gugur
  // setelah beberapa bingkai saja: putaran (juga dikalikan skala k_i), pusat siluet (x pusat massa, y tengah kotak),
  // ukuran, topeng, warna, arah pandang.
  const kCos = new Float64Array(M), kSin = new Float64Array(M), kK = new Float64Array(M), kCosK = new Float64Array(M), kSinK = new Float64Array(M), kCx = new Float64Array(M), kCy = new Float64Array(M), kLebar = new Int32Array(M), kTinggi = new Int32Array(M);
  const kDx = new Float64Array(M), kDy = new Float64Array(M), kDz = new Float64Array(M), kTopeng: Uint8Array[] = [], kWarna: (Uint8ClampedArray | null)[] = [];
  const cosM = Math.cos(miring), sinM = Math.sin(miring);
  Array.from(urutanSebar(M), (q) => pakai[q]).forEach((i, q) => {
    const t = (o.sudut?.[i] ?? (2 * Math.PI * i) / N) * arah, s = siluet[i]!, b = bingkai[i], k = kDasar * Math.min(2, Math.max(0.5, (s.y1 - s.y0) / tinggiMed));
    kCos[q] = Math.cos(t); kSin[q] = Math.sin(t); kK[q] = k; kCosK[q] = kCos[q] * k; kSinK[q] = kSin[q] * k; kCx[q] = s.cx; kCy[q] = (s.y0 + s.y1) / 2; kLebar[q] = b.lebar; kTinggi[q] = b.tinggi;
    kDx[q] = cosM * Math.sin(t); kDy[q] = sinM; kDz[q] = cosM * Math.cos(t); kTopeng.push(b.topeng); kWarna.push(b.warna.length >= b.lebar * b.tinggi * 4 ? b.warna : null);
  });

  // 2. Ukir: voxel bertahan bila proyeksinya jatuh di dalam topeng pada semua bingkai kecuali paling banyak `tol`.
  //    Bingkai dicoba dalam urutan menyebar supaya voxel di luar benda gugur setelah beberapa bingkai saja.
  const urutan = urutanSebar(M);
  const ukirVoxel = (R: number, maju?: (bagian: number) => void) => {
    const h = 2 / R, isi = new Uint8Array(R * R * R); let terisi = 0, sX = 0, sY = 0, sZ = 0;
    for (let iz = 0, v = 0; iz < R; iz++) {
      const z = -1 + (iz + 0.5) * h;
      for (let iy = 0; iy < R; iy++) {
        const yc = (-1 + (iy + 0.5) * h) * cosM;
        for (let ix = 0; ix < R; ix++, v++) {
          const x = -1 + (ix + 0.5) * h; let meleset = 0;
          for (let q = 0; q < M; q++) {
            const f = urutan[q], u = kCx[f] + x * kCosK[f] - z * kSinK[f], w = kCy[f] - yc * kK[f] + (x * kSinK[f] + z * kCosK[f]) * sinM;
            if (u < 0 || w < 0 || u >= kLebar[f] || w >= kTinggi[f] || kTopeng[f][(w | 0) * kLebar[f] + (u | 0)] === 0) { if (++meleset > tol) break; }
          }
          if (meleset <= tol) { isi[v] = 1; terisi++; sX += ix; sY += iy; sZ += iz; }
        }
      }
      maju?.((iz + 1) / R);
    }
    const pusat = terisi ? [-1 + (sX / terisi + 0.5) * h, -1 + (sY / terisi + 0.5) * h, -1 + (sZ / terisi + 0.5) * h] : [0, 0, 0];
    return { isi, terisi, pusat };
  };
  // Pra-ukir setengah resolusi (biaya ⅛): pusat siluet 2D bergeser menurut sudut pandang pada benda tak simetris,
  // jadi tiap bingkai diselaraskan ulang pada proyeksi pusat massa hull 3D (mendatar penuh; tegak hanya bagian yang
  // bergantung sudut supaya benda tetap terpusat pada tengah kotak pembatasnya). Resolusi kasar yang lebih rendah
  // membuat pusat massa bergeser setengah voxel kasar pada bidang datar yang sejajar kisi.
  const kasar = ukirVoxel(Math.max(16, R >> 1));
  if (kasar.terisi) { const [cX, , cZ] = kasar.pusat; for (let q = 0; q < M; q++) { kCx[q] += cX * kCosK[q] - cZ * kSinK[q]; kCy[q] += (cX * kSinK[q] + cZ * kCosK[q]) * sinM; } }
  const { isi, terisi, pusat: [pX, pY, pZ] } = ukirVoxel(R, (bagian) => lapor?.('ukir', bagian));
  const fraksi = terisi / R3;
  if (terisi === 0 || fraksi > ISI_MAKSIMUM) throw new Error('siluet tidak membentuk benda');

  // 3. Medan skalar f = 0.5 - isi (negatif di dalam), dihaluskan dua lintasan kabur kotak 3³. Benda yang terlalu
  //    tipis lenyap saat dikaburkan; kalau itu terjadi, lintasannya dikurangi.
  let F = new Float32Array(R3), G = new Float32Array(R3);
  for (let lintasan = 2; lintasan >= 0; lintasan--) {
    for (let i = 0; i < R3; i++) F[i] = isi[i] ? -0.5 : 0.5;
    for (let p = 0; p < lintasan; p++) for (let s = 0; s < 3; s++) { kabur(F, G, R, s); const t = F; F = G; G = t; }
    if (lintasan === 0 || F.some((f) => f < 0)) break;
  }
  const medan = (ix: number, iy: number, iz: number) => (ix < 0 || iy < 0 || iz < 0 || ix >= R || iy >= R || iz >= R ? 0.5 : F[ix + R * (iy + R * iz)]);

  // 4. Warna: tiap voxel permukaan (terisi dengan tetangga-6 kosong) mencontoh warna tiga bingkai yang paling
  //    menghadapnya; bobot = max(0, n·d_i)², hanya bila pikselnya di dalam topeng. Hasilnya linear 0..1.
  const petaWarna = new Int32Array(R3).fill(-1), permukaan: number[] = [];
  for (let iz = 0, v = 0; iz < R; iz++) for (let iy = 0; iy < R; iy++) for (let ix = 0; ix < R; ix++, v++) {
    if (!isi[v]) continue;
    if (ix === 0 || iy === 0 || iz === 0 || ix === R - 1 || iy === R - 1 || iz === R - 1 || !isi[v - 1] || !isi[v + 1] || !isi[v - R] || !isi[v + R] || !isi[v - R2] || !isi[v + R2]) { petaWarna[v] = permukaan.length; permukaan.push(v); }
  }
  const P = permukaan.length, warnaP = new Float32Array(P * 3), langkahLapor = Math.max(1, Math.floor(P / 16));
  for (let p = 0; p < P; p++) {
    const v = permukaan[p], ix = v % R, iy = ((v / R) | 0) % R, iz = (v / R2) | 0;
    const x = -1 + (ix + 0.5) * h, y = -1 + (iy + 0.5) * h, z = -1 + (iz + 0.5) * h;
    let nx = medan(ix + 1, iy, iz) - medan(ix - 1, iy, iz), ny = medan(ix, iy + 1, iz) - medan(ix, iy - 1, iz), nz = medan(ix, iy, iz + 1) - medan(ix, iy, iz - 1), l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) { nx = x - pX; ny = y - pY; nz = z - pZ; l = Math.hypot(nx, ny, nz) || 1; }
    nx /= l; ny /= l; nz /= l;
    let w1 = 0, w2 = 0, w3 = 0, o1 = -1, o2 = -1, o3 = -1, f1 = 0, f2 = 0, f3 = 0; // tiga bobot terbaik, ofset piksel, dan bingkainya
    for (let f = 0; f < M; f++) {
      const warna = kWarna[f]; if (!warna) continue;
      const u = kCx[f] + x * kCosK[f] - z * kSinK[f], w = kCy[f] - y * cosM * kK[f] + (x * kSinK[f] + z * kCosK[f]) * sinM;
      if (u < 0 || w < 0 || u >= kLebar[f] || w >= kTinggi[f]) continue;
      const ofs = (w | 0) * kLebar[f] + (u | 0); if (kTopeng[f][ofs] === 0) continue;
      const d = nx * kDx[f] + ny * kDy[f] + nz * kDz[f], bobot = (d > 0 ? d * d : 0) + 1e-4;
      if (bobot > w1) { w3 = w2; o3 = o2; f3 = f2; w2 = w1; o2 = o1; f2 = f1; w1 = bobot; o1 = ofs; f1 = f; }
      else if (bobot > w2) { w3 = w2; o3 = o2; f3 = f2; w2 = bobot; o2 = ofs; f2 = f; }
      else if (bobot > w3) { w3 = bobot; o3 = ofs; f3 = f; }
    }
    let r = 0, g = 0, b = 0, tot = 0;
    if (o1 >= 0) { const c = kWarna[f1]!; r += w1 * LINEAR[c[o1 * 4]]; g += w1 * LINEAR[c[o1 * 4 + 1]]; b += w1 * LINEAR[c[o1 * 4 + 2]]; tot += w1; }
    if (o2 >= 0) { const c = kWarna[f2]!; r += w2 * LINEAR[c[o2 * 4]]; g += w2 * LINEAR[c[o2 * 4 + 1]]; b += w2 * LINEAR[c[o2 * 4 + 2]]; tot += w2; }
    if (o3 >= 0) { const c = kWarna[f3]!; r += w3 * LINEAR[c[o3 * 4]]; g += w3 * LINEAR[c[o3 * 4 + 1]]; b += w3 * LINEAR[c[o3 * 4 + 2]]; tot += w3; }
    if (tot > 0) { warnaP[p * 3] = r / tot; warnaP[p * 3 + 1] = g / tot; warnaP[p * 3 + 2] = b / tot; } else warnaP.fill(0.5, p * 3, p * 3 + 3);
    if (p % langkahLapor === 0) lapor?.('warna', p / P);
  }
  lapor?.('warna', 1);

  // 5. Mesh: surface nets pada medan halus. Satu titik per sel yang berganti tanda, di rata-rata perpotongan rusuk;
  //    normal = gradien trilinear medan (menjauhi isi); warna = voxel permukaan berwarna terdekat.
  const peta = new Int32Array(R3).fill(-1), pos: number[] = [], nor: number[] = [], col: number[] = [], segi4: number[] = [];
  const nilai = new Float32Array(8), ofs8 = [0, 1, R, R + 1, R2, R2 + 1, R2 + R, R2 + R + 1];
  for (let kz = 0; kz < R - 1; kz++) {
    for (let jy = 0; jy < R - 1; jy++) for (let ix = 0; ix < R - 1; ix++) {
      const v = ix + R * (jy + R * kz); let neg = 0;
      for (let c = 0; c < 8; c++) { const f = F[v + ofs8[c]]; nilai[c] = f; if (f < 0) neg++; }
      if (neg === 0 || neg === 8) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let e = 0; e < 24; e += 2) {
        const a = RUSUK[e], b = RUSUK[e + 1], fa = nilai[a], fb = nilai[b]; if (fa < 0 === fb < 0) continue;
        const t = fa / (fa - fb); sx += SUDUT[a * 3] + (SUDUT[b * 3] - SUDUT[a * 3]) * t; sy += SUDUT[a * 3 + 1] + (SUDUT[b * 3 + 1] - SUDUT[a * 3 + 1]) * t; sz += SUDUT[a * 3 + 2] + (SUDUT[b * 3 + 2] - SUDUT[a * 3 + 2]) * t; n++;
      }
      const fx = sx / n, fy = sy / n, fz = sz / n, gx1 = 1 - fx, gy1 = 1 - fy, gz1 = 1 - fz;
      let gx = gy1 * gz1 * (nilai[1] - nilai[0]) + fy * gz1 * (nilai[3] - nilai[2]) + gy1 * fz * (nilai[5] - nilai[4]) + fy * fz * (nilai[7] - nilai[6]);
      let gy = gx1 * gz1 * (nilai[2] - nilai[0]) + fx * gz1 * (nilai[3] - nilai[1]) + gx1 * fz * (nilai[6] - nilai[4]) + fx * fz * (nilai[7] - nilai[5]);
      let gz = gx1 * gy1 * (nilai[4] - nilai[0]) + fx * gy1 * (nilai[5] - nilai[1]) + gx1 * fy * (nilai[6] - nilai[2]) + fx * fy * (nilai[7] - nilai[3]);
      const px = -1 + (ix + 0.5 + fx) * h, py = -1 + (jy + 0.5 + fy) * h, pz = -1 + (kz + 0.5 + fz) * h;
      let l = Math.hypot(gx, gy, gz); if (l < 1e-9) { gx = px - pX; gy = py - pY; gz = pz - pZ; l = Math.hypot(gx, gy, gz) || 1; }
      // Voxel permukaan berwarna terdekat di sekitar 3³ dari voxel yang memuat titik ini.
      const cx = ix + (fx >= 0.5 ? 1 : 0), cy = jy + (fy >= 0.5 ? 1 : 0), cz = kz + (fz >= 0.5 ? 1 : 0); let dekat = -1, jarak = Infinity;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = cx + dx, qy = cy + dy, qz = cz + dz; if (qx < 0 || qy < 0 || qz < 0 || qx >= R || qy >= R || qz >= R) continue;
        const q = petaWarna[qx + R * (qy + R * qz)]; if (q < 0) continue;
        const d2 = (qx - ix - fx) ** 2 + (qy - jy - fy) ** 2 + (qz - kz - fz) ** 2; if (d2 < jarak) { jarak = d2; dekat = q; }
      }
      peta[v] = pos.length / 3; pos.push(px, py, pz); nor.push(gx / l, gy / l, gz / l);
      if (dekat >= 0) col.push(warnaP[dekat * 3], warnaP[dekat * 3 + 1], warnaP[dekat * 3 + 2]); else col.push(0.5, 0.5, 0.5);
    }
    lapor?.('mesh', (0.6 * (kz + 1)) / (R - 1));
  }
  // Segi empat di antara empat sel yang berbagi rusuk berganti tanda; urutan titik berlawanan jarum jam dilihat dari luar.
  const segi = (a: number, b: number, c: number, d: number, balik: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (balik) segi4.push(a, d, c, b); else segi4.push(a, b, c, d); };
  for (let kz = 1; kz < R - 1; kz++) for (let jy = 1; jy < R - 1; jy++) for (let ix = 1; ix < R - 1; ix++) {
    const v = ix + R * (jy + R * kz), s = F[v] < 0;
    if (s !== F[v + 1] < 0) segi(peta[v - R - R2], peta[v - R2], peta[v], peta[v - R], !s);
    if (s !== F[v + R] < 0) segi(peta[v - 1 - R2], peta[v - 1], peta[v], peta[v - R2], !s);
    if (s !== F[v + R2] < 0) segi(peta[v - 1 - R], peta[v - R], peta[v], peta[v - 1], !s);
  }
  const nV = pos.length / 3, nQ = segi4.length / 4;
  if (nV === 0 || nQ === 0) throw new Error('siluet tidak membentuk benda');
  const idx = new Uint32Array(nQ * 6);
  for (let q = 0; q < nQ; q++) { const a = segi4[q * 4], b = segi4[q * 4 + 1], c = segi4[q * 4 + 2], d = segi4[q * 4 + 3]; idx.set([a, b, c, a, c, d], q * 6); }

  // 6. Dua iterasi pelicinan Laplace (λ 0,5) lewat rusuk segi empat, lalu normal muka berbobot luas dipadukan dengan normal gradien.
  const derajat = new Int32Array(nV + 1);
  for (let q = 0; q < nQ; q++) for (let e = 0; e < 4; e++) { derajat[segi4[q * 4 + e] + 1]++; derajat[segi4[q * 4 + ((e + 1) & 3)] + 1]++; }
  for (let i = 0; i < nV; i++) derajat[i + 1] += derajat[i];
  const tetangga = new Int32Array(derajat[nV]), isiT = derajat.slice(0, nV);
  for (let q = 0; q < nQ; q++) for (let e = 0; e < 4; e++) { const a = segi4[q * 4 + e], b = segi4[q * 4 + ((e + 1) & 3)]; tetangga[isiT[a]++] = b; tetangga[isiT[b]++] = a; }
  let A = Float32Array.from(pos), B = new Float32Array(nV * 3);
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < nV; i++) {
      const s = derajat[i], e = derajat[i + 1], i3 = i * 3;
      if (e === s) { B[i3] = A[i3]; B[i3 + 1] = A[i3 + 1]; B[i3 + 2] = A[i3 + 2]; continue; }
      let mx = 0, my = 0, mz = 0; for (let j = s; j < e; j++) { const t = tetangga[j] * 3; mx += A[t]; my += A[t + 1]; mz += A[t + 2]; }
      const inv = 1 / (e - s); B[i3] = A[i3] + 0.5 * (mx * inv - A[i3]); B[i3 + 1] = A[i3 + 1] + 0.5 * (my * inv - A[i3 + 1]); B[i3 + 2] = A[i3 + 2] + 0.5 * (mz * inv - A[i3 + 2]);
    }
    const t = A; A = B; B = t;
  }
  const normalMuka = new Float32Array(nV * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[c] - A[a], vy = A[c + 1] - A[a + 1], vz = A[c + 2] - A[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    normalMuka[a] += nx; normalMuka[a + 1] += ny; normalMuka[a + 2] += nz; normalMuka[b] += nx; normalMuka[b + 1] += ny; normalMuka[b + 2] += nz; normalMuka[c] += nx; normalMuka[c + 1] += ny; normalMuka[c + 2] += nz;
  }
  const norAkhir = new Float32Array(nV * 3), min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3, lm = Math.hypot(normalMuka[i3], normalMuka[i3 + 1], normalMuka[i3 + 2]), bm = lm > 1e-12 ? 1 / lm : 0;
    let nx = nor[i3] + normalMuka[i3] * bm, ny = nor[i3 + 1] + normalMuka[i3 + 1] * bm, nz = nor[i3 + 2] + normalMuka[i3 + 2] * bm, l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { nx = nor[i3]; ny = nor[i3 + 1]; nz = nor[i3 + 2]; l = 1; }
    norAkhir[i3] = nx / l; norAkhir[i3 + 1] = ny / l; norAkhir[i3 + 2] = nz / l;
    for (let c = 0; c < 3; c++) { const p = A[i3 + c]; if (p < min[c]) min[c] = p; if (p > max[c]) max[c] = p; }
  }
  lapor?.('mesh', 1);
  return { pos: A, nor: norAkhir, col: Float32Array.from(col), idx, isi: fraksi, batas: { min, max } };
}
