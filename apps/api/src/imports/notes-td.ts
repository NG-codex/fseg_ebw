// Import NOTES_TD (É-05, F-17, RG-51) : fichier d'une matière, sur le modèle proposé par la FSEG le 06/12/2026 (N°,
// MATRICULE, NOMS ET PRÉNOMS, NIVEAU, SPÉCIALITÉ, INTITULÉ DE LA MATIÈRE, NOTE PP/8, NOTE CC/12, NOTE TD/20), complété
// par l'application (code de la matière, année, CONTRÔLE). Seuls le matricule et les notes sont lus ; les autres
// colonnes servent à la lecture humaine. Mêmes contrôles qu'à la saisie (bornes RG-01, programme RG-19, acquis
// RG-20) ; NOTE TD/20 = PP + CC pour une matière PRESENCE_ET_CC (recalculée si vide, rejet si différente) ; en
// CC_SEUL, seule NOTE TD/20 (ou CC) est remplie. Tout ou rien (RG-51) : un fichier qui a une ligne rejetée n'est
// pas importé. Une ligne sans aucune note ne change rien (avertissement).
import { Prisma } from '../generated/prisma/client.js';
import type { NoteTd } from '../generated/prisma/client.js';
import type { BornesTd } from '../notes-td/notes-td.service.js';
import { lireNote } from '../notes-td/notes-td.regles.js';
import type { ChampAttendu, Correspondance } from './correspondance.js';
import { normaliser } from './correspondance.js';
import type { Difference, Message } from './etudiants.js';
import { type Cellule, texte } from './lecture-fichier.js';

const a = (...entetes: string[]) => entetes.map(normaliser);

export const CHAMPS_NOTES_TD: ChampAttendu[] = [
  { champ: 'matricule', obligatoire: true, alias: a('MATRICULE', 'MAT', 'N MATRICULE') },
  { champ: 'nomsPrenoms', obligatoire: false, alias: a('NOMS ET PRÉNOMS', 'NOM(S) ET PRÉNOM(S)', 'NOMS', 'NOM') },
  {
    champ: 'presenceParticipation',
    obligatoire: false,
    alias: a(
      'NOTE PP/8',
      'NOTE PP',
      'PP/8',
      'PP',
      'PRÉSENCE ET PARTICIPATION',
      'PRESENCE_PARTICIPATION',
      'PRÉSENCE',
      'NOTE PP SUR 8',
    ),
  },
  {
    champ: 'controleContinu',
    obligatoire: false,
    alias: a('NOTE CC/12', 'NOTE CC', 'CC/12', 'CC', 'CONTRÔLE CONTINU', 'CONTROLE_CONTINU', 'NOTE CC/20', 'CC/20'),
  },
  { champ: 'total', obligatoire: false, alias: a('NOTE TD/20', 'NOTE TD', 'TD/20', 'TD', 'NOTE DE TD', 'TOTAL') },
];

// Au moins une colonne de note : CC (avec ou sans PP) ou NOTE TD/20 (CC_SEUL).
export const ALTERNATIVES_NOTES_TD = [['controleContinu'], ['total']];

export interface LigneNotesTd {
  ligne: number;
  statut: 'ACCEPTEE' | 'REJETEE';
  apercu: {
    matricule: string | null;
    noms: string | null;
    prenoms: string | null;
    dateNaissance: null;
    niveau: string | null;
    specialite: string | null;
    notesTd: { presenceParticipation: string | null; controleContinu: string | null; total: string | null } | null;
  };
  motifs: Message[];
  avertissements: Message[];
  differences: Difference[];
  signature: string; // résultat comparé à l'exécution (la base ne doit pas avoir changé depuis l'aperçu)
  // Présents si la ligne est acceptée et change la note :
  inscriptionId?: string;
  version?: number;
  presenceParticipation?: string | null;
  controleContinu?: string | null;
}

export interface EtudiantTd {
  inscriptionId: string;
  noms: string;
  prenoms: string;
  niveau: string;
  specialite: string;
}

// État de la base utile à l'analyse, chargé une fois par lot.
export interface ContexteNotesTd {
  modeTd: 'PRESENCE_ET_CC' | 'CC_SEUL';
  bornes: BornesTd;
  inscrits: Map<string, EtudiantTd>; // matricule → étudiant de la grille
  acquis: Set<string>; // matricules qui ont acquis la matière (RG-20)
  inscritsAnnee: Set<string>; // matricules inscrits dans l'année
  courantes: Map<string, NoteTd>; // inscription → version courante
  // Contrôle partagé avec la saisie à l'écran (bornes, motif, note de TD) : lève une ErreurApi.
  controler: (
    courante: NoteTd | undefined,
    d: { presenceParticipation?: string | null; controleContinu?: string | null; motif?: string | null },
  ) => { total: Prisma.Decimal | null; changement: boolean };
}

const egaux = (x: string, y: string) => new Prisma.Decimal(x).eq(new Prisma.Decimal(y));

export function analyserLigneNotesTd(
  numero: number,
  cellules: Cellule[],
  correspondance: Correspondance,
  ctx: ContexteNotesTd,
  dejaVus: Map<string, number>,
): LigneNotesTd {
  const valeur = (champ: string): Cellule | undefined => {
    const i = Object.entries(correspondance).find(([, c]) => c === champ)?.[0];
    return i === undefined ? undefined : cellules[Number(i)];
  };
  const motifs: Message[] = [];
  const avertissements: Message[] = [];
  const matricule = texte(valeur('matricule'))?.toUpperCase() ?? null;
  const etudiant = matricule ? ctx.inscrits.get(matricule) : undefined;
  const lues: Record<'presenceParticipation' | 'controleContinu' | 'total', string | null> = {
    presenceParticipation: null,
    controleContinu: null,
    total: null,
  };
  for (const champ of ['presenceParticipation', 'controleContinu', 'total'] as const) {
    const v = lireNote(valeur(champ));
    if (v === undefined)
      motifs.push({ cle: 'erreurs.imports.ligne.noteIllisible', params: { valeur: texte(valeur(champ)), champ } });
    else lues[champ] = v;
  }
  const apercu: LigneNotesTd['apercu'] = {
    matricule,
    noms: etudiant?.noms ?? texte(valeur('nomsPrenoms')),
    prenoms: etudiant?.prenoms ?? null,
    dateNaissance: null,
    niveau: etudiant?.niveau ?? null,
    specialite: etudiant?.specialite ?? null,
    notesTd: null,
  };
  const rejet = (): LigneNotesTd => ({
    ligne: numero,
    statut: 'REJETEE',
    apercu: { ...apercu, notesTd: { ...lues } },
    motifs,
    avertissements,
    differences: [],
    signature: 'REJETEE',
  });

  if (!matricule) motifs.push({ cle: 'erreurs.imports.ligne.matriculeVide' });
  else if (dejaVus.has(matricule))
    motifs.push({
      cle: 'erreurs.imports.ligne.matriculeDouble',
      params: { matricule, premiere: dejaVus.get(matricule) },
    });
  else {
    dejaVus.set(matricule, numero);
    if (ctx.acquis.has(matricule)) motifs.push({ cle: 'erreurs.imports.ligne.matiereAcquise', params: { matricule } });
    else if (!etudiant)
      motifs.push({
        cle: ctx.inscritsAnnee.has(matricule)
          ? 'erreurs.imports.ligne.horsProgrammeTd'
          : 'erreurs.imports.ligne.matriculeNonInscrit',
        params: { matricule },
      });
  }
  if (motifs.length) return rejet();

  // Valeurs à écrire (RG-01, RG-51).
  let presence: string | null;
  let cc: string | null;
  if (ctx.modeTd === 'CC_SEUL') {
    if (lues.presenceParticipation !== null) motifs.push({ cle: 'erreurs.imports.ligne.presenceCcSeul' });
    if (lues.total !== null && lues.controleContinu !== null && !egaux(lues.total, lues.controleContinu))
      motifs.push({
        cle: 'erreurs.imports.ligne.totalDifferent',
        params: { total: lues.total, somme: lues.controleContinu },
      });
    presence = null;
    cc = lues.total ?? lues.controleContinu;
  } else {
    presence = lues.presenceParticipation;
    cc = lues.controleContinu;
    if (lues.total !== null && (presence === null || cc === null))
      motifs.push({ cle: 'erreurs.imports.ligne.detailTdExige' });
    else if (lues.total !== null && presence !== null && cc !== null) {
      const somme = new Prisma.Decimal(presence).plus(cc);
      if (!somme.eq(lues.total))
        motifs.push({
          cle: 'erreurs.imports.ligne.totalDifferent',
          params: { total: lues.total, somme: somme.toFixed() },
        });
    }
  }
  const max = ctx.modeTd === 'CC_SEUL' ? ctx.bornes.ccSeulMax : ctx.bornes.controleContinuMax;
  if (presence !== null && new Prisma.Decimal(presence).gt(ctx.bornes.presenceMax))
    motifs.push({
      cle: 'erreurs.imports.ligne.noteMaximum',
      params: { champ: 'presenceParticipation', valeur: presence, max: ctx.bornes.presenceMax },
    });
  if (cc !== null && new Prisma.Decimal(cc).gt(max))
    motifs.push({ cle: 'erreurs.imports.ligne.noteMaximum', params: { champ: 'controleContinu', valeur: cc, max } });
  if (motifs.length) return rejet();

  const courante = ctx.courantes.get(etudiant!.inscriptionId);
  const version = courante?.version ?? 0;
  if (presence === null && cc === null) {
    avertissements.push({ cle: 'erreurs.imports.ligne.sansNote' });
    return {
      ligne: numero,
      statut: 'ACCEPTEE',
      apercu: { ...apercu, notesTd: null },
      motifs,
      avertissements,
      differences: [],
      signature: `${version}:vide`,
    };
  }
  // Une cellule vide du fichier ne change rien (comme à l'écran) ; une valeur différente de la note saisie est une
  // correction, motivée par l'import (motif écrit à l'exécution).
  const d = {
    ...(presence !== null ? { presenceParticipation: presence } : {}),
    ...(cc !== null ? { controleContinu: cc } : {}),
    motif: 'import',
  };
  const { total, changement } = ctx.controler(courante, d);
  const avant = (x: Prisma.Decimal | null | undefined) => x?.toFixed(2) ?? null;
  const differences: Difference[] = [];
  if (courante) {
    if (d.presenceParticipation !== undefined && !egalOuNul(courante.presenceParticipation, presence))
      differences.push({
        champ: 'presenceParticipation',
        ancienne: avant(courante.presenceParticipation),
        nouvelle: presence,
        appliquee: true,
      });
    if (d.controleContinu !== undefined && !egalOuNul(courante.controleContinu, cc))
      differences.push({
        champ: 'controleContinu',
        ancienne: avant(courante.controleContinu),
        nouvelle: cc,
        appliquee: true,
      });
  }
  if (!changement) avertissements.push({ cle: 'erreurs.imports.ligne.notesInchangees' });
  else if (total === null) avertissements.push({ cle: 'erreurs.imports.ligne.noteIncomplete' });
  return {
    ligne: numero,
    statut: 'ACCEPTEE',
    apercu: {
      ...apercu,
      notesTd: { presenceParticipation: presence, controleContinu: cc, total: total?.toFixed(2) ?? null },
    },
    motifs,
    avertissements,
    differences,
    signature: `${version}:${presence}:${cc}:${changement}`,
    ...(changement
      ? {
          inscriptionId: etudiant!.inscriptionId,
          version,
          ...(d.presenceParticipation !== undefined ? { presenceParticipation: presence } : {}),
          ...(d.controleContinu !== undefined ? { controleContinu: cc } : {}),
        }
      : {}),
  };
}

function egalOuNul(a: Prisma.Decimal | null, b: string | null): boolean {
  return a === null ? b === null : b !== null && a.eq(b);
}
