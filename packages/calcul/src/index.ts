// Moteur de calcul (packages/calcul) : fonctions pures, aucun import de Prisma, de NestJS ou du réseau.
// Les règles RG-xx de docs/regles-de-gestion.md y sont implémentées, chacune avec ses tests « RG-xx … ».
// Notes et moyennes en Decimal (decimal.js), jamais en number ; montants en FCFA entiers.
export { Decimal } from 'decimal.js';
export * from './autorisation.js';
export * from './types.js';
export * from './notes.js';
export * from './grille.js';
export * from './classement.js';
export * from './statistiques.js';
export * from './programme.js';
export * from './empreinte.js';
export * from './session.js';
export * from './jury.js';
export * from './synthese.js';
