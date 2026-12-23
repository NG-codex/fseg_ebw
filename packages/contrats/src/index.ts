// Contrats partagés entre apps/api et apps/web : schémas Zod et types.
// Les catalogues de textes sont dans src/i18n/fr.json et src/i18n/en.json (clés hiérarchiques par écran).
export { z } from 'zod';
export * from './commun.js';
export * from './auth.js';
export * from './inscriptions.js';
export * from './imports.js';
export * from './etudiants.js';
export * from './parametrage.js';
export * from './enseignants.js';
export * from './programme.js';
export * from './evaluations.js';
export * from './deliberation.js';
export * from './notes-td.js';
export * from './demandes-correction.js';
export * from './taches.js';
export * from './notifications.js';
export * from './editions.js';
export * from './resultats.js';
export { JeuReglesSchema, type JeuRegles, type TrancheGrille } from './jeu-regles.js';
export * from './comptes.js';
export * from './etablissement.js';
export * from './tableau.js';
export * from './referentiel.js';
export * from './parametrage-fichier.js';
export * from './requetes.js';
export * from './jurys.js';
