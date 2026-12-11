// Tests et couverture (GUIDE-DEVELOPPEMENT.md, « Intégration continue » ; dossier § 12.2) : le paquet échoue
// sous 100 % de couverture de ses sources.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts'],
      thresholds: { lines: 100, statements: 100, functions: 100, branches: 100 },
      reporter: ['text-summary', 'lcov'],
    },
  },
});
