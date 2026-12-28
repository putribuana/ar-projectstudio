# Uti's AR Project

AR Project adalah personal experimental project yang aku buat untuk explore bagaimana hand gestures bisa mengubah cara kita berinteraksi dengan 3D objects secara real-time.

Berawal dari curiosity terhadap Augmented Reality dan 3D interaction, aku mengembangkan browser-based AR experience yang menghadirkan **5 bunga 3D dan 14 karakter Avengers**. Mulai dari menampilkan objek, memutar, memperbesar, hingga menjalankan animasi tertentu, semuanya bisa dilakukan hanya dengan gerakan tangan di depan kamera.

No controller, no touch. Just your hands, a camera, and a little bit of magic!

[**Try Uti's AR Project**](https://ar-projectstudio.vercel.app/) melalui Chrome atau Safari (iOS 16.4+), tersedia untuk desktop maupun mobile. Untuk camera access, hindari in-app browser WhatsApp dan Instagram.

## Getting Started

**Requirements:** Node.js 22 atau lebih baru dan Google Chrome versi terbaru.

```bash
npm install     # install dependencies (cukup sekali)
npm run dev     # jalankan development server
```

Kemudian buka [http://localhost:5173](http://localhost:5173).

Gunakan `localhost`, bukan alamat IP, karena camera access hanya tersedia melalui HTTPS atau localhost.

| **Command**       | **Kegunaan**                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `npm run dev`     | Menjalankan development server dengan hot reload.                            |
| `npm run build`   | Menjalankan type check, license validation, dan production build ke `dist/`. |
| `npm run preview` | Menampilkan production build di `http://localhost:4173`.                     |
| `npm test`        | Menjalankan gesture engine tests dan license validation.                     |
| `npm run bunga`   | Generate ulang semua model bunga.                                            |

## Gesture-Based Interaction

Salah satu hal yang aku explore adalah bagaimana natural hand movements bisa diterjemahkan menjadi berbagai interaksi 3D secara real-time.

| **Gesture**                                   | **Interaction**                                                    |
| --------------------------------------------- | ------------------------------------------------------------------ |
| Telapak tangan terbuka dan tahan              | Memunculkan objek 3D.                                              |
| Gesture huruf L (telunjuk dan jempol terbuka) | Memicu animasi bunga mekar atau karakter mengeluarkan kekuatannya. |
| Cubit lalu geser                              | Memutar objek.                                                     |
| Dua telapak tangan menjauh atau mendekat      | Zoom in atau zoom out.                                             |
| Kepalkan tangan di atas objek                 | Memindahkan objek. Buka tangan untuk melepasnya.                   |
| Buka tangan kedua                             | Mengurai objek menjadi partikel seperti asap.                      |
| Kepalkan tangan kedua                         | Merakit objek berikutnya.                                          |
| Dua kepalan tangan dan tahan                  | Menutup objek.                                                     |

**No camera? No problem!** Interaksi juga bisa dilakukan menggunakan mouse dan keyboard:

- Drag untuk rotate.
- Mouse wheel untuk zoom.
- Shift + drag untuk move.
- `1–9` untuk memilih objek.
- `M` untuk memicu animasi mekar.
- `Esc` untuk menutup objek.

Panduan lengkap tersedia melalui tombol **Bantuan**.

## 3D Flower Experiments

Aku membuat lima model bunga dengan bentuk, karakteristik, warna energi, dan blooming animation yang berbeda.

| **Bunga**     | **Nama Ilmiah**         | **Animasi Mekar** |
| ------------- | ----------------------- | ----------------- |
| Teratai       | *Nelumbo nucifera*      | Mekar Fajar       |
| Mawar         | *Rosa × hybrida*        | Mekar Merah       |
| Anggrek Bulan | *Phalaenopsis amabilis* | Kepak Kupu        |
| Sakura        | *Prunus serrulata*      | Hujan Kelopak     |
| Dahlia        | *Dahlia pinnata*        | Pusaran           |

Instead of relying entirely on ready-made 3D assets, aku mengembangkan model bunga secara procedural menggunakan custom scripts di `scripts/bunga/`.

Setiap model memiliki:

- Custom 3D geometry.
- Idle animation.
- Unique blooming animation.
- Custom energy colors dan particle effects.

## Avengers Character Experiments

Selain bunga, aku juga explore bagaimana video karakter bisa diintegrasikan ke dalam interactive AR experience.

Ada **14 karakter Avengers**, mulai dari Iron Man sampai Ant-Man, yang ditampilkan menggunakan referensi video dengan background hitam.

Beberapa proses yang aku kerjakan:

- Memotong setiap karakter menjadi individual video clips berdurasi sekitar 6 detik menggunakan FFmpeg.
- Menggunakan silhouette mask dari model BiRefNet untuk mempertahankan bentuk tubuh karakter, termasuk saat mengenakan kostum hitam.
- Mengolah brightness dan transparency agar efek visual seperti petir, asap, dan cahaya bisa muncul di luar batas objek.
- Menggabungkan video, still images, dan particle effects untuk menciptakan tampilan visual yang lebih immersive.

## Tech Stack

| **Bagian**            | **Teknologi**                                            |
| --------------------- | -------------------------------------------------------- |
| Aplikasi              | TypeScript dan Vite                                      |
| 3D & Visual Effects   | Three.js dengan WebGPU dan automatic fallback ke WebGL 2 |
| Hand Tracking         | MediaPipe Hand Landmarker                                |
| Video Processing      | FFmpeg                                                   |
| AI-based Segmentation | BiRefNet                                                 |
| Testing               | Vitest                                                   |
