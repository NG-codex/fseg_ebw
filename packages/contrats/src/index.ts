// Contrats partagés entre apps/api et apps/web : schémas Zod et types.
// Les catalogues de textes sont dans src/i18n/fr.json et src/i18n/en.json (clés hiérarchiques par écran).
export { z } from 'zod';
export { JeuReglesSchema, type JeuRegles, type TrancheGrille } from './jeu-regles.js';
