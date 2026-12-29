// Années reprises de l'ancienne application (RG-26, RG-38, RG-44) : une inscription d'une année antérieure à
// l'application n'a aucun résultat du moteur ; ses crédits et sa moyenne viennent des acquis repris par import ou
// saisie (origine HISTORIQUE) de la même année académique. Seuls les acquis validés par le responsable des examens
// comptent (RG-26 : « validés par RE avant d'être utilisés ») ; ceux en attente de validation sont traités comme
// manquants et comptés à part, pour que le PV récapitulatif du cycle et le jury de diplomation le signalent.
// La synthèse de l'année (crédits, moyenne) est une fonction pure du moteur (syntheseAnneeReprise, @fseg/calcul).
import { Decimal, syntheseAnneeReprise, type AcquisRepris, type ReglesCalcul } from '@fseg/calcul';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';

type Client = PrismaClient | Prisma.TransactionClient;

export interface InscriptionReprise {
  id: string;
  etudiantId: string;
  anneeLibelle: string;
  formationId: string;
}

export interface AnneeRepriseLue {
  creditsRequis: Decimal | null; // crédits de la maquette de l'année (null : maquette inconnue)
  creditsAcquis: Decimal; // acquis validés seulement
  moyenne: Decimal | null; // null tant que l'année n'est pas entièrement capitalisée par des acquis validés
  valides: number; // acquis validés comptés
  enAttente: number; // acquis non validés par RE : non comptés
}

const dec = (v: Prisma.Decimal | null): Decimal | null => (v === null ? null : new Decimal(v.toString()));

// Crédits requis d'une formation : la somme des crédits de ses UE. Une formation reprise sans maquette (années
// antérieures dont seules les inscriptions ont été importées) prend la maquette la plus récente du même niveau et de
// la même filière, de préférence de la même spécialité. Null si aucune n'existe.
export async function creditsRequisFormation(db: Client, formationId: string): Promise<Decimal | null> {
  const somme = (ues: { credits: Prisma.Decimal }[]) =>
    ues.reduce((s, u) => s.plus(u.credits.toString()), new Decimal(0));
  const f = await db.formation.findUnique({
    where: { id: formationId },
    select: { niveauId: true, filiereId: true, specialiteId: true, ues: { select: { credits: true } } },
  });
  if (!f) return null;
  if (f.ues.length) return somme(f.ues);
  const autres = await db.formation.findMany({
    where: { niveauId: f.niveauId, filiereId: f.filiereId, ues: { some: {} } },
    select: { specialiteId: true, ues: { select: { credits: true } } },
    orderBy: { annee: { dateDebut: 'desc' } },
  });
  const retenue = autres.find((x) => x.specialiteId === f.specialiteId) ?? autres[0];
  return retenue ? somme(retenue.ues) : null;
}

// Synthèse de chaque inscription qui a des acquis HISTORIQUE non annulés dans son année (les autres sont absentes de
// la carte rendue).
export async function anneesReprises(
  db: Client,
  inscriptions: readonly InscriptionReprise[],
  r: Pick<ReglesCalcul, 'arrondi'>,
): Promise<Map<string, AnneeRepriseLue>> {
  const resultat = new Map<string, AnneeRepriseLue>();
  if (!inscriptions.length) return resultat;
  const acquis = await db.acquis.findMany({
    where: {
      origine: 'HISTORIQUE',
      annule: false,
      etudiantId: { in: [...new Set(inscriptions.map((i) => i.etudiantId))] },
      anneeLibelle: { in: [...new Set(inscriptions.map((i) => i.anneeLibelle))] },
    },
    select: {
      etudiantId: true,
      anneeLibelle: true,
      niveau: true,
      code: true,
      noteFinale: true,
      creditsAcquis: true,
      valideParId: true,
      matiere: { select: { ue: { select: { code: true } } } },
    },
  });
  if (!acquis.length) return resultat;
  // UE d'une matière reprise sans référence à la maquette : celle de la maquette la plus récente qui a ce code (RG-20).
  const sansUe = [...new Set(acquis.filter((a) => a.niveau === 'MATIERE' && !a.matiere).map((a) => a.code))];
  const uesDesCodes = new Map<string, string>();
  if (sansUe.length)
    for (const m of await db.matiere.findMany({
      where: { code: { in: sansUe } },
      select: { code: true, ue: { select: { code: true } } },
      orderBy: { ue: { formation: { annee: { dateDebut: 'asc' } } } },
    }))
      uesDesCodes.set(m.code, m.ue.code);
  const requis = new Map<string, Decimal | null>();
  for (const i of inscriptions) {
    const lus = acquis.filter((a) => a.etudiantId === i.etudiantId && a.anneeLibelle === i.anneeLibelle);
    if (!lus.length) continue;
    if (!requis.has(i.formationId)) requis.set(i.formationId, await creditsRequisFormation(db, i.formationId));
    const creditsRequis = requis.get(i.formationId) ?? null;
    const valides: AcquisRepris[] = lus
      .filter((a) => a.valideParId !== null)
      .map((a) => ({
        niveau: a.niveau,
        code: a.code,
        codeUe: a.matiere?.ue.code ?? uesDesCodes.get(a.code) ?? null,
        noteFinale: dec(a.noteFinale),
        creditsAcquis: dec(a.creditsAcquis),
      }));
    const synthese = syntheseAnneeReprise(valides, creditsRequis, r);
    resultat.set(i.id, {
      creditsRequis,
      creditsAcquis: synthese.creditsAcquis,
      moyenne: synthese.moyenne,
      valides: valides.length,
      enAttente: lus.length - valides.length,
    });
  }
  return resultat;
}
