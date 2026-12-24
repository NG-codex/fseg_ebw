// Règles de lint du code de l'application (GUIDE-DEVELOPPEMENT.md, dossier de conception § 12.1).
// Chaque paquet lance `eslint .` depuis son dossier ; ce fichier, à la racine, s'applique à tous.
// Les règles propres à l'interface (React, apps/web) sont ajoutées par l'équipe de l'interface.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '**/generated/**', 'docs/**', 'scripts/**', 'gabarits/**', '*.html'] },
  {
    files: ['apps/**/*.{ts,tsx}', 'packages/**/*.ts', 'e2e/**/*.{ts,mjs}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['apps/api/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  { files: ['e2e/**/*.{ts,mjs}'], languageOptions: { globals: globals.node } },
  prettier,
);
