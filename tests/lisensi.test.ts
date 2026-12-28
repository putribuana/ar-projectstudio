import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bacaKatalog, bagianKonten, periksaLisensi } from '../alat/katalog';

const baik = { lisensi: { pemilik: 'A', jenis: 'milik-sendiri', sumber: 'x', bukti: 'y', diperiksa: '2026-12-26' } };
describe('gerbang lisensi', () => {
  it('meloloskan data lengkap', () => expect(periksaLisensi(baik)).toEqual([]));
  it.each(['pemilik', 'jenis', 'sumber', 'bukti', 'diperiksa'])('menolak %s kosong', (f) => expect(periksaLisensi({ lisensi: { ...baik.lisensi, [f]: '' } })).not.toEqual([]));
  it('menolak lisensi editorial', () => expect(periksaLisensi({ lisensi: { ...baik.lisensi, jenis: 'Editorial Uses Only' } })).not.toEqual([]));
  it('katalog proyek lolos: bunga punya model dalam batas, karakter punya klip video dalam batas dan gambar diam', () => {
    const akar = process.cwd(), k = bacaKatalog(akar);
    const n = bagianKonten(akar).reduce((s, d) => s + readdirSync(join(akar, 'konten', d)).filter((f) => f.endsWith('.json')).length, 0);
    expect(k.galat).toEqual([]); expect(k.bunga).toHaveLength(n); expect(n).toBeGreaterThan(0);
    for (const b of k.bunga) {
      if (b.video) { expect(b.video.berkas).toMatch(/^video\/.+\.mp4\?v=/); expect(b.video.gambar).toMatch(/^gambar\/.+-diam\.jpg\?v=/); expect(b.video.masker).toBe(true); expect(b.model).toEqual({ desktop: '', ponsel: '' }); }
      else { expect(b.model.desktop).toMatch(/^model\/.+\.glb\?v=/); expect(b.animasi.diam).toBe('Idle'); }
    }
    expect(k.bunga.filter((b) => !b.video)).toHaveLength(5); expect(k.bunga.filter((b) => b.video)).toHaveLength(14);
    // Bunga tampil dulu, baru karakter.
    expect(k.bunga.findIndex((b) => b.video)).toBe(5);
  });
});
