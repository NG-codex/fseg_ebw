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
