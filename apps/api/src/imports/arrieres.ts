// Import ARRIERES (É-05, É-07, F-07, RG-42) : droits universitaires impayés d'une année antérieure à l'application, une
// ligne par étudiant et par année due. Un arriéré n'est pas un montant libre : c'est le solde d'une inscription passée.
// La ligne crée donc l'inscription de cette année-là et, s'il y en a un, le reçu de la première tranche ; le solde,
// l'historique et l'encaissement suivent les règles habituelles (RG-08, RG-42), sans calcul particulier.
// RESTE DÛ est un contrôle : il doit égaler les droits de l'année moins le reçu, sinon la ligne est rejetée.
import { montantsRecuDroits } from '@fseg/calcul';
import type { JeuRegles } from '@fseg/contrats';
import { estNouvelEtudiant } from '../inscriptions/autorisations.service.js';
import type { ChampAttendu, Correspondance } from './correspondance.js';
import { normaliser } from './correspondance.js';
import { BANQUE_PAR_DEFAUT, cleFormation, type Difference, type Message, type PaiementImporte } from './etudiants.js';
import { type Cellule, lireDate, lireMontant, texte } from './lecture-fichier.js';

const a = (...entetes: string[]) => entetes.map(normaliser);

export const CHAMPS_ARRIERES: ChampAttendu[] = [
  { champ: 'matricule', obligatoire: true, alias: a('MATRICULE', 'MAT', 'N MATRICULE') },
  {
    champ: 'nomsPrenoms',
    obligatoire: false,
    alias: a('NOMS ET PRÉNOMS', 'NOM(S) ET PRÉNOM(S)', 'NOMS', 'NOM'),
  },
  {
    champ: 'anneeLibelle',
    obligatoire: true,
    alias: a('ANNÉE DUE', 'ANNÉE', 'ANNÉE ACADÉMIQUE'),
  },
  { champ: 'niveau', obligatoire: true, alias: a('NIVEAU', 'CLASSE') },
  { champ: 'specialite', obligatoire: true, alias: a('SPÉCIALITÉ', 'FILIÈRE', 'OPTION', 'PARCOURS') },
  {
    champ: 'montantDu',
    obligatoire: true,
    alias: a('RESTE DÛ', 'RESTE A PAYER', 'MONTANT DÛ', 'SOLDE', 'ARRIÉRÉ'),
  },
  { champ: 'banque', obligatoire: false, alias: a('BANQUE') },
  {
    champ: 'du1',
    obligatoire: false,
    alias: a('MONTANT PAYÉ', 'DÉJÀ PAYÉ', 'D.U1', 'DU1', 'D.U'),
  },
  { champ: 'recuDu1', obligatoire: false, alias: a('N° DU REÇU', 'N° REÇU', 'REÇU', 'REÇU DU1') },
  {
    champ: 'dateDu1',
    obligatoire: false,
    alias: a('DATE DU REÇU', 'DATE DE PAIEMENT', 'DATE DU1'),
    dateDe: 'recuDu1',
  },
];

export interface LigneArriere {
  ligne: number;
  statut: 'ACCEPTEE' | 'REJETEE';
  apercu: {
    matricule: string | null;
    noms: string | null;
    prenoms: string | null;
    dateNaissance: null;
    niveau: string | null;
    specialite: string | null;
    arriere: { anneeLibelle: string | null; paye: number | null; montantDu: number | null };
  };
  motifs: Message[];
  avertissements: Message[];
  differences: Difference[];
  signature: string; // comparée à l'exécution : la base ne doit pas avoir changé depuis l'aperçu
  // Présents si la ligne est acceptée :
  etudiantId?: string;
  anneeLibelle?: string;
  formationId?: string;
  paiement?: PaiementImporte | null;
}

// État de la base utile à l'analyse, chargé une fois par lot.
export interface ContexteArrieres {
  annee: { libelle: string }; // année du lot : les années dues commencent avant elle
  annees: Map<
    string,
    { droits: JeuRegles['droitsUniversitaires']; formations: Map<string, { id: string; libelle: string }> } | null
  >; // null : année connue, mais pas antérieure
  etudiants: Map<string, { id: string; noms: string; prenoms: string; annees: Set<string> }>; // années déjà inscrites
  recus: Set<string>; // « banque|numéro » déjà en base (RG-18)
}

export function analyserLigneArriere(
  numero: number,
  cellules: Cellule[],
  correspondance: Correspondance,
  ctx: ContexteArrieres,
  dejaVus: { annees: Map<string, number>; recus: Map<string, number> },
): LigneArriere {
  const v: Record<string, Cellule> = {};
  for (const [i, champ] of Object.entries(correspondance)) v[champ] = cellules[Number(i)] ?? null;
  const motifs: Message[] = [];
  const err = (cle: string, params?: Record<string, unknown>) =>
    motifs.push({ cle: `erreurs.imports.ligne.${cle}`, ...(params ? { params } : {}) });

  const matricule = texte(v.matricule)?.toUpperCase().replace(/\s/g, '') ?? null;
  const etudiant = matricule ? ctx.etudiants.get(matricule) : undefined;
  if (!matricule) err('matriculeVide');
  else if (!etudiant) err('matriculeInconnu', { matricule });

  const anneeLibelle = texte(v.anneeLibelle)?.replace(/\s*[-/]\s*/, '-') ?? null;
  const annee = anneeLibelle ? ctx.annees.get(anneeLibelle) : undefined;
  if (!anneeLibelle) err('champObligatoire', { champ: 'anneeLibelle' });
  else if (annee === undefined) err('anneeInconnue', { annee: anneeLibelle });
  else if (annee === null) err('anneeNonAnterieure', { annee: anneeLibelle, courante: ctx.annee.libelle });
  else if (matricule && etudiant) {
    const cle = `${matricule}|${anneeLibelle}`;
    const premiere = dejaVus.annees.get(cle);
    // Entré à la faculté cette année : il ne peut rien devoir d'une année antérieure.
    if (estNouvelEtudiant(matricule, ctx.annee.libelle)) err('arriereNouvelEtudiant', { matricule });
    else if (etudiant.annees.has(anneeLibelle)) err('arriereDejaInscrit', { matricule, annee: anneeLibelle });
    else if (premiere !== undefined) err('arriereDouble', { matricule, annee: anneeLibelle, premiere });
    else dejaVus.annees.set(cle, numero);
  }

  const niveau = texte(v.niveau);
  const specialite = texte(v.specialite);
  if (!niveau) err('champObligatoire', { champ: 'niveau' });
  if (!specialite) err('champObligatoire', { champ: 'specialite' });
  const formation = niveau && specialite ? annee?.formations.get(cleFormation(niveau, specialite)) : undefined;
  if (annee && niveau && specialite && !formation)
    err('formationInconnue', { niveau, specialite, annee: anneeLibelle });

  // Reçu de la première tranche, s'il y en a un (RG-08, RG-18).
  let paiement: PaiementImporte | null = null;
  const montant = lireMontant(v.du1);
  if (montant === undefined) err('montantIllisible', { champ: 'du1', valeur: texte(v.du1) });
  else if (montant) {
    const numeroRecu = texte(v.recuDu1);
    const date = lireDate(v.dateDu1);
    if (!numeroRecu) err('recuManquant', { champ: 'recuDu1' });
    if (date === null) err('datePaiementManquante', { champ: 'dateDu1' });
    else if (date === undefined) err('dateIllisible', { champ: 'dateDu1', valeur: texte(v.dateDu1) });
    if (numeroRecu && date) {
      const banque = texte(v.banque) ?? BANQUE_PAR_DEFAUT;
      const cle = `${banque}|${numeroRecu}`.toUpperCase();
      const premiere = dejaVus.recus.get(cle);
      if (premiere !== undefined) err('recuDouble', { recu: numeroRecu, premiere });
      else if (ctx.recus.has(cle)) err('recuDejaUtilise', { recu: numeroRecu });
      else dejaVus.recus.set(cle, numero);
      const attendus = annee ? montantsRecuDroits(annee.droits, 0) : [montant];
      if (!attendus.includes(montant))
        err('montantDroits', { recu: numeroRecu, montant, attendus: attendus.join(' / ') });
      paiement = { nature: 'DROITS_UNIVERSITAIRES', tranche: 1, montant, numeroRecu, banque, datePaiement: date };
    }
  }

  const montantDu = lireMontant(v.montantDu);
  if (montantDu === null) err('champObligatoire', { champ: 'montantDu' });
  else if (montantDu === undefined) err('montantIllisible', { champ: 'montantDu', valeur: texte(v.montantDu) });
  else if (annee && !motifs.length) {
    const solde = annee.droits.total - (paiement?.montant ?? 0);
    if (montantDu === 0 || solde <= 0) err('arriereSolde', { annee: anneeLibelle });
    else if (montantDu !== solde)
      err('arriereIncoherent', { montant: montantDu, total: annee.droits.total, paye: paiement?.montant ?? 0, solde });
  }

  const accepte = !motifs.length;
  return {
    ligne: numero,
    statut: accepte ? 'ACCEPTEE' : 'REJETEE',
    apercu: {
      matricule,
      noms: etudiant?.noms ?? texte(v.nomsPrenoms),
      prenoms: etudiant?.prenoms ?? null,
      dateNaissance: null,
      niveau,
      specialite,
      arriere: { anneeLibelle, paye: montant ?? null, montantDu: montantDu ?? null },
    },
    motifs,
    avertissements: [],
    differences: [],
    signature: accepte ? `${etudiant!.id}|${formation!.id}|${montantDu}` : 'REJETEE',
    ...(accepte ? { etudiantId: etudiant!.id, anneeLibelle: anneeLibelle!, formationId: formation!.id, paiement } : {}),
  };
}
