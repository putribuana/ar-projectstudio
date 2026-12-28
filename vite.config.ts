import { defineConfig } from 'vitest/config';
import { katalog } from './alat/katalog.ts';

const izin = 'camera=(self), microphone=(), geolocation=()';
const csp = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "connect-src 'self' blob: data:", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'",
].join('; ');

export default defineConfig({
  plugins: [katalog()],
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
  server: { host: 'localhost', port: 5173, headers: { 'Permissions-Policy': izin } },
  preview: { host: 'localhost', port: 4173, headers: { 'Permissions-Policy': izin, 'Content-Security-Policy': csp } },
  // Kode yang diarsipkan (arsip/) tidak ikut diuji.
  test: { include: ['tests/**/*.test.ts'] },
});
