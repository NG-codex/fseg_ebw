// Reprise des affectations d'une année sur l'autre (RG-40, É-19 « Reprendre les affectations de l'année
// précédente ») : chaque affectation VALIDEE en cours de l'année source est proposée (PROPOSEE, à valider par le
// responsable de la faculté) sur la matière de même code, dans l'UE de même code de la formation équivalente
// (même niveau, filière et spécialité) de l'année cible. Utilisée aussi par la duplication de la maquette (F-04).
// Idempotente : une affectation déjà proposée ou validée (même matière, enseignant, rôle, groupe) n'est pas recréée.
import type { Prisma } from '../generated/prisma/client.js';
import type { AuditService } from '../audit/audit.service.js';

type Tx = Prisma.TransactionClient;

const cleFormation = (f: { niveauId: string; filiereId: string; specialiteId: string | null }) =>
  `${f.niveauId}|${f.filiereId}|${f.specialiteId ?? '-'}`;

export async function reprendreAffectations(
  tx: Tx,
  audit: AuditService,
  source: { id: string },
  cible: { id: string; dateDebut: Date },
  auteur: string,
): Promise<{ creees: number; ignorees: number }> {
  const enCours = await tx.affectationEnseignement.findMany({
    where: { statut: 'VALIDEE', dateFin: null, matiere: { ue: { formation: { anneeId: source.id } } } },
    include: { matiere: { include: { ue: { include: { formation: true } } } } },
    orderBy: { creeLe: 'asc' },
  });
  const matieresCibles = await tx.matiere.findMany({
    where: { ue: { formation: { anneeId: cible.id } } },
    include: { ue: { include: { formation: true } } },
  });
  const parCode = new Map(matieresCibles.map((m) => [`${cleFormation(m.ue.formation)}|${m.ue.code}|${m.code}`, m.id]));
  const existantes = await tx.affectationEnseignement.findMany({
    where: { statut: { in: ['PROPOSEE', 'VALIDEE'] }, matiere: { ue: { formation: { anneeId: cible.id } } } },
  });
  const deja = new Set(existantes.map((a) => `${a.matiereId}|${a.enseignantId}|${a.role}|${a.groupeTd ?? ''}`));

  const creees: string[] = [];
  let ignorees = 0;
  for (const a of enCours) {
    const matiereId = parCode.get(`${cleFormation(a.matiere.ue.formation)}|${a.matiere.ue.code}|${a.matiere.code}`);
    const cle = `${matiereId}|${a.enseignantId}|${a.role}|${a.groupeTd ?? ''}`;
    if (!matiereId || deja.has(cle)) {
      ignorees += 1;
      continue;
    }
    deja.add(cle);
    const nouvelle = await tx.affectationEnseignement.create({
      data: {
        matiereId,
        enseignantId: a.enseignantId,
        role: a.role,
        groupeTd: a.groupeTd,
        volumeHoraire: a.volumeHoraire,
        dateDebut: cible.dateDebut,
        creeParId: auteur,
      },
    });
    creees.push(nouvelle.id);
  }
  if (creees.length) {
    await audit.ecrire(tx, {
      action: 'AFFECTATIONS_REPRISES',
      objet: 'AnneeAcademique',
      objetId: cible.id,
      nouvelleValeur: { anneeSource: source.id, affectations: creees },
    });
  }
  return { creees: creees.length, ignorees };
}
