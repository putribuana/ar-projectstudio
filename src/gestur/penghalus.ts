/** One Euro Filter: halus saat diam, cepat saat bergerak. */
export class SatuEuro {
  private x: number | null = null; private dx = 0; private t = 0;
  constructor(private potong = 1.6, private beta = 8, private potongD = 1) {}
  private static a(potong: number, dt: number) { const tau = 1 / (2 * Math.PI * potong); return 1 / (1 + tau / dt); }
  saring(x: number, tMs: number) {
    if (this.x === null) { this.x = x; this.t = tMs; return x; }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000); this.t = tMs;
    const d = (x - this.x) / dt; this.dx += SatuEuro.a(this.potongD, dt) * (d - this.dx);
    this.x += SatuEuro.a(this.potong + this.beta * Math.abs(this.dx), dt) * (x - this.x);
    return this.x;
  }
}
