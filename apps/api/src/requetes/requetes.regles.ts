// Délai des requêtes d'une session (É-16, RG-15, W-08), partagé par le service des requêtes (enregistrement, vues) et
// par le verrouillage de la session (É-13), refusé tant que le délai court ou qu'une requête reste à traiter.
// Date limite : `Session.dateLimiteRequetes` si elle est fixée, sinon date de publication + `delaiRequetesJours` du
// jeu de règles en vigueur (invariant 7) ; sans l'une ni l'autre, le délai n'est pas fixé (null).
import type { Prisma, Session, StatutRequete } from '../generated/prisma/client.js';
import type { AnneesService } from '../parametrage/annees.service.js';

type Db = Prisma.TransactionClient;

const JOUR = 86_400_000;

// Requêtes qui attendent encore leur décision (F-38 V).
export const STATUTS_A_TRAITER: StatutRequete[] = ['RECUE', 'EN_COURS'];

// Dates JJ/MM/AAAA dans les deux langues (conventions du guide).
export const jjMmAaaa = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;

export async function dateLimiteRequetes(db: Db, annees: AnneesService, session: Session): Promise<Date | null> {
  if (session.dateLimiteRequetes) return session.dateLimiteRequetes;
  const publication = await db.historiqueEtatSession.findFirst({
    where: { sessionId: session.id, etat: 'PUBLIEE' },
    orderBy: { le: 'desc' },
    select: { le: true },
  });
  const jeu = await annees.jeuReglesEnVigueur(session.anneeId);
  if (!publication || !jeu) return null;
  return new Date(publication.le.getTime() + jeu.parametres.delaiRequetesJours * JOUR);
}

// Motif de la nouvelle version de la note : référence de la requête (RG-15), puis le motif de la décision.
export const motifNoteRequete = (numero: string | null, motif: string) => `Requête ${numero ?? ''} : ${motif}`;
