import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Port 5173 (I0-01) ; /api est relayé vers l'API NestJS du poste (port 3000), comme Nginx en production.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:3000', changeOrigin: false } },
  },
  build: { outDir: 'dist', sourcemap: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Keyboard input simulated under jsdom with Mantine: well above 5 s when the whole suite runs in parallel.
    testTimeout: 15_000,
    // Coverage floor (dossier § 12.2): the level reached when the floor was set, to be raised, never lowered.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/apercu/**', 'src/main.tsx', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: { lines: 68, statements: 68, functions: 70, branches: 80 },
    },
  },
});
