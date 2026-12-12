// Règles du programme de l'inscription (RG-19) partagées par les modules : un programme de REDOUBLANT ou de
// PASSAGE_CONDITIONNEL n'est utilisable qu'après validation par le responsable des examens ; celui d'un nouvel
// étudiant l'est dès sa génération. Les épreuves et les anonymats ne partent que d'un programme utilisable.
import type { Prisma, StatutInscription } from '../generated/prisma/client.js';

export function validationRequise(statut: StatutInscription): boolean {
  return statut !== 'NOUVEAU';
}

export function programmeUtilisable(i: { statut: StatutInscription; programmeValideParId: string | null }): boolean {
  return !validationRequise(i.statut) || i.programmeValideParId !== null;
}

// Filtre Prisma des inscriptions au programme utilisable (même règle que programmeUtilisable).
export const INSCRIPTION_PROGRAMME_UTILISABLE: Prisma.InscriptionWhereInput = {
  OR: [{ statut: 'NOUVEAU' }, { programmeValideParId: { not: null } }],
};

// Lignes de programme qui composent une matière (par son code) au semestre d'une année : non annulées, non
// dispensées, d'un programme utilisable — toutes formations confondues (regles-de-gestion § 5).
export function lignesComposant(
  anneeId: string,
  semestre: number,
  codeMatiere?: string,
  inscription: Prisma.InscriptionWhereInput = {},
): Prisma.LigneProgrammeWhereInput {
  return {
    annulee: false,
    dispensee: false,
    matiere: { ...(codeMatiere ? { code: codeMatiere } : {}), ue: { semestre, formation: { anneeId } } },
    inscription: { formation: { anneeId }, ...INSCRIPTION_PROGRAMME_UTILISABLE, ...inscription },
  };
}

// Libellé court d'une formation : « L1 SEG », « L3 CCA ».
export function libelleFormation(f: {
  niveau: { code: string };
  filiere: { code: string };
  specialite: { code: string } | null;
}): string {
  return `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;
}
