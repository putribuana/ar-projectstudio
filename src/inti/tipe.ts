export type Bahasa = 'id' | 'en';
export type Dwibahasa = Record<Bahasa, string>;
/** Pola partikel saat objek dirakit dari asap. */
export type Kemunculan = 'sapuan' | 'pasir' | 'gelombang' | 'lipatan' | 'tunas';

/** Satu objek: bunga (model GLB) atau karakter (klip video berlatar hitam). Nama tipe tetap "Bunga" demi kode lama. */
export interface Bunga {
  id: string;
  nama: string;
  /** Nama ilmiah, nama asli tokoh, atau julukan singkat. */
  gelar: Dwibahasa;
  tentang: Dwibahasa;
  energi: { utama: string; kedua: string };
  kemunculan: Kemunculan;
  /** Hanya untuk model GLB. */
  animasi?: { diam: string; mekar?: { klip: string; nama: Dwibahasa } };
  model: { desktop: string; ponsel: string; /** Putaran awal dalam derajat, untuk model dari luar. */ putar?: [number, number, number] };
  /** Klip video berlatar hitam yang ditampilkan sebagai bidang 2D; menggantikan model. */
  video?: {
    berkas: string; lebar: number; tinggi: number;
    /** Klip dan gambar diam bertumpuk: separuh atas warna, separuh bawah masker siluet tubuh. */
    masker?: boolean;
    /** Gambar diam (pose berdiri) di public/gambar, ditampilkan selama karakter diam: bingkai video yang dijeda tidak selalu sampai ke GPU (Safari iOS menampilkan hitam). */
    gambar: string;
    /** Detik dalam klip tempat gambar diam diambil oleh scripts/buat-diam-avengers.mjs. */
    detikDiam?: number;
  };
  gambar: string | null;
  lisensi: { pemilik: string; jenis: string; sumber: string; pemakaianAI?: string };
  aktif: boolean;
  /** Hanya untuk percobaan di localhost; tidak pernah ikut build. */
  lokal?: boolean;
}

/** Satu bahasa perintah untuk gestur, tetikus, sentuhan, dan papan tik. */
export type Perintah =
  | { jenis: 'panggil'; id: string }
  | { jenis: 'muncul'; x: number; y: number }
  | { jenis: 'berikutnya' }
  | { jenis: 'urai' }
  | { jenis: 'rakit' }
  | { jenis: 'mekar' }
  | { jenis: 'putar'; dx: number; dy: number }
  | { jenis: 'putarTerus'; nyala: boolean }
  | { jenis: 'skala'; faktor: number }
  | { jenis: 'geser'; dx: number; dy: number }
  | { jenis: 'ulang' }
  | { jenis: 'tutup' }
  | { jenis: 'bantuan' }
  | { jenis: 'daftar' };

export type Fase = 'kosong' | 'memuat' | 'merakit' | 'tampil' | 'terurai' | 'menutup';
