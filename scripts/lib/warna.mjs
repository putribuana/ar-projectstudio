/** Heksadesimal sRGB ke RGB linear, sesuai aturan warna titik glTF. */
export const heks = (h) => [1, 3, 5].map((i) => {
  const c = parseInt(h.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
export const campur = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
