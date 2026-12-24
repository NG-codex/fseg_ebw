import { defineConfig } from '@playwright/test';

// Lancé par scripts/ci/bout-en-bout.sh, qui prépare la base jetable, construit l'application et fixe ces ports.
const PORT_API = process.env.PORT ?? '3100';
const PORT_WEB = process.env.E2E_PORT_WEB ?? '5273';
const web = `http://127.0.0.1:${PORT_WEB}`;

export default defineConfig({
  testDir: './parcours',
  // Une seule base pour tous : les parcours se suivent, dans l'ordre alphabétique.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0, // un parcours change la base : le rejouer donnerait un autre résultat
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: web,
    actionTimeout: 15_000,
    locale: 'fr-FR',
    timezoneId: 'Africa/Douala',
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node dist/main.js',
      cwd: '../apps/api',
      url: `http://127.0.0.1:${PORT_API}/api/v1/sante`,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `pnpm exec vite preview --host 127.0.0.1 --port ${PORT_WEB} --strictPort`,
      cwd: '../apps/web',
      url: web,
      env: { API_URL: `http://127.0.0.1:${PORT_API}` },
      reuseExistingServer: false,
    },
  ],
});
