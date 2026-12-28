import type { Perintah } from './tipe';
import type { Toko } from './toko';

/** Tetikus, sentuhan, dan papan tik: kendali penuh tanpa kamera. */
export function pasangMasukan(area: HTMLElement, toko: Toko, kirim: (p: Perintah) => void, o: { pegang(b: boolean): void; esc(): boolean }) {
  const jari = new Map<number, { x: number; y: number }>();
  const jarak = () => { const [a, b] = [...jari.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  area.addEventListener('contextmenu', (e) => e.preventDefault());
  area.addEventListener('pointerdown', (e) => { area.setPointerCapture(e.pointerId); jari.set(e.pointerId, { x: e.clientX, y: e.clientY }); area.focus({ preventScroll: true }); o.pegang(true); });
  area.addEventListener('pointermove', (e) => {
    const l = jari.get(e.pointerId); if (!l) return; const dx = (e.clientX - l.x) / innerWidth, dy = (e.clientY - l.y) / innerHeight;
    if (jari.size === 2) { const d0 = jarak(); jari.set(e.pointerId, { x: e.clientX, y: e.clientY }); const d1 = jarak(); if (d0 > 8) kirim({ jenis: 'skala', faktor: d1 / d0 }); kirim({ jenis: 'geser', dx: dx / 2, dy: dy / 2 }); return; }
    jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
    kirim(e.shiftKey || (e.buttons & 6) > 0 ? { jenis: 'geser', dx, dy } : { jenis: 'putar', dx, dy });
  });
  const lepas = (e: PointerEvent) => { jari.delete(e.pointerId); if (!jari.size) o.pegang(false); };
  area.addEventListener('pointerup', lepas); area.addEventListener('pointercancel', lepas);
  area.addEventListener('wheel', (e) => { e.preventDefault(); kirim({ jenis: 'skala', faktor: Math.exp(-e.deltaY * 0.0012) }); }, { passive: false });

  const PANAH: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    const k = toko.get(), s = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { if (s.matches('input, textarea, select')) s.blur(); else if (!o.esc()) kirim({ jenis: 'tutup' }); return; }
    if (s.matches('input, textarea, select')) return;
    const p = PANAH[e.key];
    if (p) { e.preventDefault(); kirim(e.shiftKey ? { jenis: 'geser', dx: p[0] * 0.03, dy: p[1] * 0.03 } : { jenis: 'putar', dx: p[0] * 0.04, dy: p[1] * 0.05 }); return; }
    if (!k.pintasanHuruf) return;
    const n = Number(e.key), t = e.key.toLowerCase();
    if (n >= 1 && k.katalog[n - 1]) kirim({ jenis: 'panggil', id: k.katalog[n - 1].id });
    else if (t === '+' || t === '=') kirim({ jenis: 'skala', faktor: 1.1 }); else if (t === '-') kirim({ jenis: 'skala', faktor: 1 / 1.1 });
    else if (t === 'n') kirim({ jenis: 'berikutnya' }); else if (t === 'u') kirim({ jenis: k.fase === 'terurai' ? 'rakit' : 'urai' }); else if (t === 'm') kirim({ jenis: 'mekar' }); else if (t === 'r') kirim({ jenis: 'ulang' });
    else if (t === 'k') kirim({ jenis: 'daftar' }); else if (t === 'h' || t === '?') kirim({ jenis: 'bantuan' }); else return;
    e.preventDefault();
  });
}
