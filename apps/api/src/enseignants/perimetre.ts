// Périmètre « matieres » du profil enseignant (habilitations.yaml, RG-40) : les matières où le compte a une
// affectation VALIDEE en cours (sans date de fin). Une seule définition, partagée par les résultats, les étudiants,
// les notes de TD et les éditions.
import type { Prisma } from '../generated/prisma/client.js';
import type { HabilitationsService } from '../comptes/habilitations.service.js';
import type { NiveauDroit } from '../comptes/droits.js';

type Lecteur = Pick<Prisma.TransactionClient, 'affectationEnseignement'>;

// Filtre Prisma d'une affectation en cours de l'enseignant rattaché au compte.
export function affectationEnCours(utilisateurId: string): Prisma.AffectationEnseignementWhereInput {
  return { statut: 'VALIDEE', dateFin: null, enseignant: { utilisateurId } };
}

// Inscriptions « de ses matières » (É-06 critère 3, RG-19, invariant 12) : celles dont le programme porte, sur une
// ligne non annulée et non dispensée, une matière où l'enseignant a une affectation en cours. Une dette d'un niveau
// inférieur (RG-22) en fait partie ; un redoublant dispensé de la matière (acquis, RG-20) n'en fait pas partie. Le
// programme seul compte, jamais la formation : une inscription sans programme généré n'est dans aucun périmètre.
export function inscriptionDesMatieres(utilisateurId: string): Prisma.InscriptionWhereInput {
  return {
    programme: {
      some: {
        annulee: false,
        dispensee: false,
        matiere: { affectations: { some: affectationEnCours(utilisateurId) } },
      },
    },
  };
}

// Matières permises pour une fonction : null = accès complet (un profil accordant le droit n'a pas de périmètre) ;
// sinon les matières affectées si le périmètre est « matieres », aucune pour un autre périmètre.
export async function matieresDuPerimetre(
  db: Lecteur,
  habilitations: HabilitationsService,
  compte: { profils: readonly string[]; utilisateurId: string },
  fonction: string,
  niveau: NiveauDroit = 'L',
): Promise<Set<string> | null> {
  const perimetres = habilitations.perimetres(compte.profils, fonction, niveau);
  if (perimetres === null) return null;
  if (!perimetres.has('matieres')) return new Set();
  return matieresAffectees(db, compte.utilisateurId);
}

// Matières où le compte a une affectation en cours.
export async function matieresAffectees(db: Lecteur, utilisateurId: string): Promise<Set<string>> {
  const affectations = await db.affectationEnseignement.findMany({
    where: affectationEnCours(utilisateurId),
    select: { matiereId: true },
  });
  return new Set(affectations.map((a) => a.matiereId));
}
