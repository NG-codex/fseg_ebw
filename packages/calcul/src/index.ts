// Moteur de calcul (packages/calcul) : fonctions pures, aucun import de Prisma, de NestJS ou du réseau.
// Les règles RG-xx de docs/regles-de-gestion.md y seront implémentées, chacune avec ses tests « RG-xx … ».
// Notes et moyennes en Decimal (decimal.js), jamais en number.
export { Decimal } from 'decimal.js';
