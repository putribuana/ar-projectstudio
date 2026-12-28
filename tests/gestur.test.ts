import { beforeEach, describe, expect, it } from 'vitest';
import { bacaBentuk } from '../src/gestur/ciri';
import { MesinGestur, type TanganMasuk } from '../src/gestur/mesin';
import type { Fase, Perintah } from '../src/inti/tipe';
import { tanganPalsu as T } from './tangan-palsu';

let kirim: Perintah[], m: MesinGestur, t: number, fase: Fase;
const main = (ms: number, f: (p: number) => TanganMasuk[]) => { const n = Math.round(ms / 33); for (let i = 0; i < n; i++) { t += 33; m.proses(f(i / n), t, { fase, kenaBunga: () => true }); } };
const jenis = () => kirim.map((p) => p.jenis);
beforeEach(() => { kirim = []; t = 1000; fase = 'tampil'; m = new MesinGestur((p) => { kirim.push(p); if (p.jenis === 'urai') fase = 'terurai'; if (p.jenis === 'berikutnya' || p.jenis === 'muncul') fase = 'merakit'; if (p.jenis === 'tutup') fase = 'menutup'; }); });

describe('bentuk tangan', () => { it.each(['buka', 'kepal', 'cubit', 'huruf-l', 'lain'] as const)('%s', (b) => expect(bacaBentuk(T(b).dunia)).toBe(b)); });

describe('mesin gestur', () => {
  it('FR-13 telapak ditahan memunculkan kubus sekali', () => { fase = 'kosong'; main(900, () => [T('buka', 0.3)]); expect(jenis()).toEqual(['muncul']); });
  it('FR-13 tangan yang melintas diabaikan', () => { fase = 'kosong'; main(500, (p) => [T('buka', 0.1 + p * 0.8)]); expect(jenis()).toEqual([]); });
  it('FR-14 dan FR-15 buka lalu kepal tepat satu pergantian', () => {
    main(600, () => [T('buka', 0.2)]); main(300, () => [T('buka', 0.2), T('kepal', 0.8)]); main(500, () => [T('buka', 0.2), T('buka', 0.8)]); main(600, () => [T('buka', 0.2), T('kepal', 0.8)]);
    expect(jenis()).toEqual(['urai', 'berikutnya']);
  });
  it('dua tangan yang sama-sama terbuka tidak langsung mengurai', () => { main(900, () => [T('buka', 0.2), T('buka', 0.8)]); expect(jenis()).toEqual([]); });
  it('dua telapak merenggang membesarkan, merapat mengecilkan, tanpa mengurai', () => {
    main(600, () => [T('buka', 0.3), T('buka', 0.7)]);
    main(600, (p) => [T('buka', 0.3 - p * 0.1), T('buka', 0.7 + p * 0.1)]); main(300, () => [T('buka', 0.2), T('buka', 0.8)]);
    const s1 = kirim.reduce((a, p) => a * (p.jenis === 'skala' ? p.faktor : 1), 1); expect(s1).toBeGreaterThan(1.3); expect(s1).toBeLessThan(1.6);
    main(600, (p) => [T('buka', 0.2 + p * 0.1), T('buka', 0.8 - p * 0.1)]); main(300, () => [T('buka', 0.3), T('buka', 0.7)]);
    const s2 = kirim.reduce((a, p) => a * (p.jenis === 'skala' ? p.faktor : 1), 1); expect(s2).toBeGreaterThan(0.9); expect(s2).toBeLessThan(1.1);
    expect(jenis()).not.toContain('urai');
  });
  it('telapak kedua yang dibuka sambil merenggang mengubah ukuran, bukan mengurai', () => {
    main(300, () => [T('buka', 0.4), T('kepal', 0.6)]); main(600, (p) => [T('buka', 0.4 - p * 0.15), T('buka', 0.6 + p * 0.15)]);
    expect(jenis()).toContain('skala'); expect(jenis()).not.toContain('urai');
  });
  it('FR-16 cubit lalu geser memutar', () => { main(200, () => [T('cubit', 0.3)]); main(600, (p) => [T('cubit', 0.3 + p * 0.4)]); main(300, () => [T('cubit', 0.7)]); const dx = kirim.reduce((s, p) => s + (p.jenis === 'putar' ? p.dx : 0), 0); expect(dx).toBeGreaterThan(0.36); expect(dx).toBeLessThan(0.42); });
  it('FR-17 rentang dua cubitan memperbesar tanpa lompatan saat satu tangan hilang', () => {
    main(200, () => [T('cubit', 0.4), T('cubit', 0.6)]); main(600, (p) => [T('cubit', 0.4 - p * 0.1), T('cubit', 0.6 + p * 0.1)]); main(300, () => [T('cubit', 0.3), T('cubit', 0.7)]);
    const s = kirim.reduce((a, p) => a * (p.jenis === 'skala' ? p.faktor : 1), 1); expect(s).toBeGreaterThan(1.8); expect(s).toBeLessThan(2.1);
    const n = kirim.length; main(200, () => [T('cubit', 0.3)]); expect(kirim.slice(n).some((p) => p.jenis === 'skala')).toBe(false);
  });
  it('FR-18 dan FR-19 genggam memindahkan, melepas tidak menggeser', () => {
    main(200, () => [T('kepal', 0.4)]); main(600, (p) => [T('kepal', 0.4 + p * 0.2)]); main(400, () => [T('kepal', 0.6)]);
    const n = kirim.length; expect(jenis()).toContain('geser'); main(700, () => [T('buka', 0.6)]); expect(kirim.slice(n).reduce((s, p) => s + (p.jenis === 'geser' ? Math.abs(p.dx) : 0), 0)).toBeLessThan(0.02);
  });
  it('FR-20 dua kepalan menutup, satu kepalan tidak', () => { main(900, () => [T('kepal', 0.4)]); expect(jenis()).not.toContain('tutup'); main(900, () => [T('kepal', 0.4), T('kepal', 0.7)]); expect(jenis().filter((j) => j === 'tutup')).toHaveLength(1); });
  it('huruf L memekarkan sekali per bentukan, juga saat telapak lain ditahan, tidak saat panggung kosong', () => {
    main(600, () => [T('huruf-l', 0.4)]); expect(jenis().filter((j) => j === 'mekar')).toHaveLength(1);
    main(300, () => [T('lain', 0.4)]); main(600, () => [T('huruf-l', 0.4)]); expect(jenis().filter((j) => j === 'mekar')).toHaveLength(2);
    main(600, () => [T('buka', 0.2)]); main(600, () => [T('buka', 0.2), T('huruf-l', 0.8)]); expect(jenis().filter((j) => j === 'mekar')).toHaveLength(3); expect(jenis()).not.toContain('urai');
    fase = 'kosong'; main(600, () => [T('huruf-l', 0.4)]); expect(jenis().filter((j) => j === 'mekar')).toHaveLength(3);
  });
  it('FR-22 tangan hilang tidak mengirim apa pun', () => { main(300, () => [T('cubit', 0.4)]); const n = kirim.length; main(1000, () => []); expect(kirim.length).toBe(n); });
});
