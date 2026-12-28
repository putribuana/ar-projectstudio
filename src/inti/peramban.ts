/**
 * WebKit (Safari, dan semua browser di iOS) mengabaikan rotasi kamera saat frame diambil langsung lewat
 * createImageBitmap(video) atau unggahan tekstur GPU: arus tegak dari ponsel tampil miring 90°.
 * Menggambar ke kanvas 2D dulu (drawImage) menghormati rotasinya, jadi di WebKit semua frame lewat kanvas.
 */
export const WEBKIT = typeof navigator !== 'undefined' && (/Apple/.test(navigator.vendor) || new URLSearchParams(location.search).has('kanvas'));
