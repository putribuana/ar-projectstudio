# Arsip

Kode fitur "pindai 3D dari video" yang dicabut dari aplikasi pada 2026-12-27 (keputusan pemilik: hanya bunga dan Avengers). Tidak ikut dikompilasi, diuji, maupun dibangun. Untuk menghidupkan kembali: kembalikan `pindai/` ke `src/pindai/`, dua berkas tes ke `tests/`, lalu pasang lagi tombol, teks, dan jalur IndexedDB di `src/main.ts` (lihat riwayat README lama).

## Karakter Avengers yang dicabut (2026-12-27)

`avengers/`: Nick Fury, Winter Soldier, dan Hawkeye dikeluarkan dari katalog atas permintaan pemilik (JSON, klip, poster, dan gambar diam). Untuk mengembalikan salah satunya, pindahkan `<id>.json` ke `konten/avengers/`, `<id>.mp4` ke `public/video/avengers/`, serta `<id>.jpg` dan `<id>-diam.jpg` ke `public/gambar/avengers/`.

## Pembuat masker siluet Avengers (2026-12-28)

`masker-avengers/`: skrip yang membuat masker tubuh agar baju hitam tidak tembus. Urutannya: klip sumber mutu tinggi di `kerja/<id>.mp4`, `cpu.mjs` (masker tiap 12 bingkai dengan BiRefNet dari rilis rembg, sekitar 15 detik per bingkai), `gabung.mjs <id>` (mengisi bingkai di antaranya dan menumpuk warna + masker), lalu `pasang.mjs <id>`. Butuh `onnxruntime-node` dan ffmpeg; jalur berkas di dalamnya perlu disesuaikan.
