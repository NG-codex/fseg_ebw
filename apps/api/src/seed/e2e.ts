// Données propres aux parcours de bout en bout (e2e/, DA-81), FICTIVES, en plus du jeu de développement.
import type { PrismaClient } from '../generated/prisma/client.js';
import type { Habilitations } from './habilitations.js';

// Second opérateur des en-têtes : le pointage des associations se fait par un autre que l'auteur des en-têtes (F-25).
export const COMPTE_COMMISSION = 'commission.e2e';

export async function semerE2e(prisma: PrismaClient, h: Habilitations): Promise<void> {
  // Ancien étudiant pas encore inscrit pour l'année ouverte, que le parcours « inscription et paiement » inscrit à
  // l'écran. Aucune route ne crée un étudiant sans inscription.
  await prisma.etudiant.upsert({
    where: { matricule: '24EM0900R' },
    update: {},
    create: {
      matricule: '24EM0900R',
      noms: 'REVENANT ESSAI',
      prenoms: 'Parcours',
      sexe: 'F',
      dateNaissance: new Date('2004-03-12'),
      lieuNaissance: 'Ebolowa',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
    },
  });

  const profil = h.profilAyantDroit('F-20', 'E');
  const modele = await prisma.utilisateur.findUniqueOrThrow({
    where: { identifiant: `${profil.toLowerCase()}.dev` },
    include: { roles: { where: { profil } } },
  });
  const role = modele.roles[0]!;
  await prisma.utilisateur.upsert({
    where: { identifiant: COMPTE_COMMISSION },
    update: {},
    create: {
      identifiant: COMPTE_COMMISSION,
      nom: 'COMMISSION DE CONTRÔLE',
      prenoms: 'Compte des parcours',
      motDePasseHash: modele.motDePasseHash,
      doitChangerMotDePasse: false,
      roles: { create: { profil, valideDu: role.valideDu, valideParId: role.valideParId } },
    },
  });
}
