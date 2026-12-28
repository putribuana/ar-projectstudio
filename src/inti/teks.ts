import type { Bahasa } from './tipe';

const id = {
  kamera: 'Kamera', mati: 'mati', meminta: 'meminta izin', menyala: 'menyala', gagal: 'gagal', 'tidak-ada': 'tidak tersedia',
  daftar: 'Objek', tutup: 'Tutup', bantuan: 'Bantuan', kendali: 'Kendali', info: 'Info', mekar: 'Mekar', cobaLagi: 'Coba lagi',
  angkat: 'Angkat telapak tangan ke kamera.', gelap: 'Ruangan agak gelap. Coba menghadap lampu.', hilang: 'Tangan tidak terlihat. Angkat lagi ke tengah gambar.',
  izinDitolak: 'Kamera tidak diizinkan. Pakai sentuhan, tetikus, atau daftar objek; kamera bisa dinyalakan lewat tombol di kanan atas.', kameraGagal: 'Kamera tidak bisa dibuka. Pakai sentuhan, tetikus, atau daftar objek.',
  kameraTakDidukung: 'Browser ini tidak memberi akses kamera (biasanya browser di dalam aplikasi, atau alamat tanpa HTTPS). Buka di Chrome atau Safari; sentuhan dan daftar objek tetap berfungsi.',
  gagalMuat: '{x} gagal dimuat.', tanganGagal: 'Pelacak tangan gagal dimuat. Tetikus dan daftar objek tetap berfungsi.',
  ajarCubit: 'Cubit lalu geser untuk memutar.', ajarDua: 'Buka kedua telapak lalu jauhkan untuk memperbesar, dekatkan untuk mengecilkan.', ajarGenggam: 'Kepalkan tangan di atas objek untuk memindahkannya.', ajarUrai: 'Buka tangan kedua untuk mengurai, kepalkan untuk objek berikutnya.', ajarMekar: 'Rentangkan telunjuk dan jempol membentuk huruf L: bunga mekar, karakter mengeluarkan kekuatannya.',
  putarKiri: 'Putar kiri', putarKanan: 'Putar kanan', miringAtas: 'Miring ke atas', miringBawah: 'Miring ke bawah', perbesar: 'Perbesar', perkecil: 'Perkecil', geserKiri: 'Geser kiri', geserKanan: 'Geser kanan', geserAtas: 'Geser atas', geserBawah: 'Geser bawah', ulang: 'Ulang posisi', berikutnya: 'Berikutnya', urai: 'Urai', rakit: 'Rakit',
  putar: 'Putar', pindah: 'Pindah', ukuran: 'Ukuran',
  bantuanTangan: 'Dengan tangan', bantuanTik: 'Dengan papan tik dan tetikus', pintasan: 'Aktifkan pintasan huruf dan angka',
  tanpaWebgl: 'Browser ini belum mendukung WebGL 2, jadi panggung 3D tidak bisa tampil. Coba Chrome, Edge, Safari, atau Firefox versi terbaru.',
  tentang: 'Tentang', aset: 'Aset', asetIsi: 'Model orisinal, milik {x}.', asetLokal: 'Model percobaan. Hanya tampil di localhost dan tidak ikut diterbitkan.', dipanggil: 'Sedang tampil',
  bagianBunga: 'Bunga', bagianAvengers: 'Avengers',
};
type Kamus = typeof id;
const en: Kamus = {
  kamera: 'Camera', mati: 'off', meminta: 'asking permission', menyala: 'on', gagal: 'failed', 'tidak-ada': 'unavailable',
  daftar: 'Objects', tutup: 'Close', bantuan: 'Help', kendali: 'Controls', info: 'Info', mekar: 'Bloom', cobaLagi: 'Try again',
  angkat: 'Raise your open palm to the camera.', gelap: 'The room is a bit dark. Try facing a light.', hilang: 'No hand in view. Raise it to the middle of the picture.',
  izinDitolak: 'Camera not allowed. Use touch, the mouse or the object list; the camera can be turned on with the button at the top right.', kameraGagal: 'The camera could not be opened. Use touch, the mouse or the object list.',
  kameraTakDidukung: 'This browser gives no camera access (usually an in-app browser, or an address without HTTPS). Open it in Chrome or Safari; touch and the object list still work.',
  gagalMuat: '{x} failed to load.', tanganGagal: 'Hand tracking failed to load. Mouse and the object list still work.',
  ajarCubit: 'Pinch and drag to turn.', ajarDua: 'Open both palms, then move them apart to enlarge or together to shrink.', ajarGenggam: 'Make a fist over the object to move it.', ajarUrai: 'Open your other hand to dissolve, close it for the next object.', ajarMekar: 'Spread your index finger and thumb into an L: a flower blooms, a character unleashes its power.',
  putarKiri: 'Turn left', putarKanan: 'Turn right', miringAtas: 'Tilt up', miringBawah: 'Tilt down', perbesar: 'Bigger', perkecil: 'Smaller', geserKiri: 'Move left', geserKanan: 'Move right', geserAtas: 'Move up', geserBawah: 'Move down', ulang: 'Reset position', berikutnya: 'Next', urai: 'Dissolve', rakit: 'Assemble',
  putar: 'Turn', pindah: 'Move', ukuran: 'Size',
  bantuanTangan: 'With your hands', bantuanTik: 'With keyboard and mouse', pintasan: 'Enable letter and number shortcuts',
  tanpaWebgl: 'This browser does not support WebGL 2, so the 3D stage cannot run. Try a recent Chrome, Edge, Safari or Firefox.',
  tentang: 'About', aset: 'Asset', asetIsi: 'Original model, owned by {x}.', asetLokal: 'Test model. Shown on localhost only and never published.', dipanggil: 'On stage',
  bagianBunga: 'Flowers', bagianAvengers: 'Avengers',
};
export type KunciTeks = keyof Kamus;
export const kamus: Record<Bahasa, Kamus> = { id, en };
export const isi = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, q) => v[q] ?? '');
