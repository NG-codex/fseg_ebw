// Import ETUDIANTS (É-05, F-07, reprise des données ; partie 90-reprise, R2) : registre de la faculté, une ligne par
// étudiant, avec ses paiements. Chaque ligne est acceptée en entier ou rejetée en entier, avec ses motifs.
//
// Colonnes reconnues : celles du « MODÈLE FICHIER PRÉINSCRIPTION » (É-05) et du modèle d'inscription v1.3 (RG-08 :
// D.U, Reçu DU, DATE, PRÉINSC. / F. MÉD., Reçu PI / FM, MORATOIRE), sous plusieurs graphies, ainsi que les
// en-têtes du modèle téléchargeable dans les deux langues. Le modèle v1.3 n'ayant pas été transmis, la liste des
// graphies se complète ici, sans autre changement, quand il le sera.
//
// Choix (journal du 11/12/2026) :
// - Identité d'un étudiant déjà en base : une différence est signalée, jamais appliquée ; elle se corrige par une
//   correction d'identité validée (É-24, RG-35, invariant 13). Les autres champs (téléphone, région…) sont mis à jour.
// - Colonne MORATOIRE : rien n'est créé (la décision du Doyen, son échéance et la validation du responsable de la
//   faculté sont nécessaires, RG-29) ; l'étudiant est signalé « moratoire à saisir dans É-25 ».
// - Colonne STATUT (facultative, RG-19) : nouveau, redoublant ou passage conditionnel. Vide : une nouvelle inscription
//   est « nouveau », avec un signalement pour un ancien matricule ; une inscription existante garde son statut. Le
//   statut d'une inscription existante ne change que si son programme n'est pas encore généré.
// - Fichier d'une année antérieure à la dernière inscription de l'étudiant (reprise après coup) : les autres champs
//   ne remplissent que les cases vides de la fiche ; une valeur plus récente n'est jamais remplacée.
// - Un reçu exige un montant, un numéro et une date ; aucune date n'est inventée.
import type { JeuRegles } from '@fseg/contrats';
import type { StatutInscription } from '../generated/prisma/client.js';
import { montantsRecuDroits } from '@fseg/calcul';
import type { ChampAttendu, Correspondance } from './correspondance.js';
import { normaliser } from './correspondance.js';
import { type Cellule, lireDate, lireMontant, texte } from './lecture-fichier.js';
import { estNouvelEtudiant } from '../inscriptions/autorisations.service.js';

const a = (...entetes: string[]) => entetes.map(normaliser);

export const CHAMPS_ETUDIANTS: ChampAttendu[] = [
  { champ: 'matricule', obligatoire: true, alias: a('MATRICULE', 'MAT', 'N MATRICULE') },
  {
    champ: 'nomsPrenoms',
    obligatoire: false,
    alias: a(
      'NOM(S) ET PRÉNOM(S)',
      'NOMS ET PRENOMS',
      'NOM ET PRENOM',
      'NOM ET PRENOMS',
      'NOM COMPLET',
      'NOM_COMPLET',
      'NOMS PRENOMS',
    ),
  },
  { champ: 'noms', obligatoire: false, alias: a('NOM', 'NOMS', 'NOM(S)') },
  { champ: 'prenoms', obligatoire: false, alias: a('PRENOM', 'PRÉNOMS', 'PRENOM(S)') },
  {
    champ: 'dateNaissance',
    obligatoire: true,
    alias: a('DATE DE NAISSANCE', 'DATE NAISSANCE', 'DATE_NAISS', 'NE LE', 'NÉ(E) LE'),
  },
  { champ: 'lieuNaissance', obligatoire: true, alias: a('LIEU DE NAISSANCE', 'LIEU NAISSANCE', 'LIEU_NAISS', 'A') },
  { champ: 'sexe', obligatoire: true, alias: a('SEXE', 'GENRE') },
  { champ: 'nationalite', obligatoire: true, alias: a('NATIONALITÉ') },
  { champ: 'region', obligatoire: false, alias: a("RÉGION D'ORIGINE", 'REGION') },
  { champ: 'departement', obligatoire: false, alias: a("DÉPARTEMENT D'ORIGINE", 'DEPARTEMENT') },
  { champ: 'natureBac', obligatoire: false, alias: a('DIPLÔME', 'NATURE DU BAC', 'BAC', 'SERIE') },
  { champ: 'anneeBac', obligatoire: false, alias: a('ANNÉE', 'ANNEE DU BAC', 'ANNEE BAC', "ANNEE D'OBTENTION") },
  { champ: 'mentionBac', obligatoire: false, alias: a('MENTION', 'MENTION DU BAC') },
  { champ: 'telephone', obligatoire: false, alias: a('TÉLÉPHONE', 'TEL', 'CONTACT') },
  { champ: 'niveau', obligatoire: true, alias: a('NIVEAU', 'CLASSE') },
  { champ: 'specialite', obligatoire: true, alias: a('SPÉCIALITÉ', 'FILIÈRE', 'OPTION', 'PARCOURS') },
  {
    champ: 'statut',
    obligatoire: false,
    alias: a('STATUT', "STATUT D'INSCRIPTION", "STATUT DE L'ÉTUDIANT", 'STATUT ACADÉMIQUE', 'STATUS'),
  },
  { champ: 'banque', obligatoire: false, alias: a('BANQUE') },
  { champ: 'du1', obligatoire: false, alias: a('D.U1', 'DU1', 'D.U 1', 'D.U', 'DU', 'DROITS UNIVERSITAIRES') },
  { champ: 'recuDu1', obligatoire: false, alias: a('REÇU DU1', 'RECU DU 1', 'REÇU DU', 'N° REÇU DU') },
  { champ: 'dateDu1', obligatoire: false, alias: a('DATE DU1', 'DATE DU 1', 'DATE DU'), dateDe: 'recuDu1' },
  { champ: 'du2', obligatoire: false, alias: a('D.U2', 'DU2', 'D.U 2') },
  { champ: 'recuDu2', obligatoire: false, alias: a('REÇU DU2', 'RECU DU 2') },
  { champ: 'dateDu2', obligatoire: false, alias: a('DATE DU2', 'DATE DU 2'), dateDe: 'recuDu2' },
  { champ: 'totalDu', obligatoire: false, alias: a('TOTAL D.U', 'TOTAL DU') },
  {
    champ: 'frais',
    obligatoire: false,
    alias: a('PRÉINSC. / F. MÉD.', 'PRÉINSC.', 'PREINSCRIPTION', 'F. MÉD.', 'FRAIS MEDICAUX', 'FRAIS'),
  },
  { champ: 'recuFrais', obligatoire: false, alias: a('REÇU PI / FM', 'REÇU PI', 'REÇU FM', 'REÇU FRAIS') },
  { champ: 'dateFrais', obligatoire: false, alias: a('DATE FRAIS', 'DATE PI', 'DATE FM'), dateDe: 'recuFrais' },
  { champ: 'moratoire', obligatoire: false, alias: a('MORATOIRE') },
  { champ: 'observations', obligatoire: false, alias: a('OBSERVATIONS', 'OBSERVATION', 'OBS') },
];

// Noms et prénoms dans une seule colonne : séparation par la casse (É-05, R2).
export const ALTERNATIVES_NOMS = [['nomsPrenoms'], ['noms', 'prenoms']];

const CHAMPS_IDENTITE = ['noms', 'prenoms', 'dateNaissance', 'lieuNaissance', 'sexe', 'nationalite'] as const; // RG-35
const CHAMPS_COMPLEMENTAIRES = ['region', 'departement', 'natureBac', 'anneeBac', 'mentionBac', 'telephone'] as const;
const FORMAT_MATRICULE = /^\d{2}EM\d{4}[A-Z]$/; // RG-34, ex. 26EM0001A
export const BANQUE_PAR_DEFAUT = 'CCA Bank'; // reçus observés (RG-37) ; colonne BANQUE prioritaire

export interface Message {
  cle: string;
  params?: Record<string, unknown>;
}

export interface DonneesEtudiant {
  noms: string;
  prenoms: string;
  dateNaissance: Date;
  lieuNaissance: string;
  sexe: 'M' | 'F';
  nationalite: string;
  region: string | null;
  departement: string | null;
  natureBac: string | null;
  anneeBac: number | null;
  mentionBac: string | null;
  telephone: string | null;
}

export interface PaiementImporte {
  nature: 'DROITS_UNIVERSITAIRES' | 'FRAIS_MEDICAUX';
  tranche: number;
  montant: number;
  numeroRecu: string;
  banque: string;
  datePaiement: Date;
}

export interface Difference {
  champ: string;
  ancienne: unknown;
  nouvelle: unknown;
  appliquee: boolean; // false : identité, à corriger par É-24
}

export interface LigneAnalysee {
  ligne: number;
  statut: 'ACCEPTEE' | 'REJETEE';
  apercu: {
    matricule: string | null;
    noms: string | null;
    prenoms: string | null;
    dateNaissance: string | null;
    niveau: string | null;
    specialite: string | null;
    statutInscription: StatutInscription | null;
  };
  motifs: Message[];
  avertissements: Message[];
  differences: Difference[];
  // Présents si la ligne est acceptée :
  matricule?: string;
  etudiant?: DonneesEtudiant;
  etudiantId?: string | null;
  formationId?: string;
  inscriptionId?: string | null;
  statutInscription?: StatutInscription; // d'une nouvelle inscription, ou nouveau statut si changementStatut
  changementStatut?: boolean; // inscription existante au programme non généré
  fraisAnnee?: 'PAYES_PREINSCRIPTION' | 'PAYES' | null;
  paiements?: PaiementImporte[];
}

// État de la base utile à l'analyse, chargé une fois par lot.
export interface ContexteEtudiants {
  annee: { id: string; libelle: string };
  regles: Pick<JeuRegles, 'droitsUniversitaires' | 'fraisPreinscription' | 'fraisMedicaux'>;
  // clé « NIVEAU|SPÉCIALITÉ » (spécialité ou, pour le tronc commun, filière) → formation
  formations: Map<string, { id: string; libelle: string }>;
  etudiants: Map<
    string,
    { id: string } & DonneesEtudiant & {
        anneePosterieure?: boolean; // déjà inscrit dans une année plus récente que celle de l'import
        inscription: {
          id: string;
          formationId: string;
          droitsPayes: number;
          statut: StatutInscription;
          programmeGenere: boolean;
        } | null;
      }
  >;
  // reçus déjà en base : « banque|numéro » → inscription
  recus: Map<string, string>;
}

export function cleFormation(niveau: string, specialite: string): string {
  return `${normaliser(niveau)
    .replace(/^LICENCE /, 'L')
    .replace(/^MASTER /, 'M')
    .replace(/\s/g, '')}|${normaliser(specialite)}`;
}

// Noms en capitales, prénoms en minuscules : « ESSOMBA NGONO Claire Marie » → noms « ESSOMBA NGONO », prénoms « Claire Marie ».
export function separerNomsPrenoms(complet: string): { noms: string; prenoms: string } {
  const mots = complet.split(/\s+/).filter(Boolean);
  const estNom = (m: string) => /\p{Lu}/u.test(m) && m === m.toLocaleUpperCase('fr');
  return { noms: mots.filter(estNom).join(' '), prenoms: mots.filter((m) => !estNom(m)).join(' ') };
}

function lireSexe(c: Cellule | undefined): 'M' | 'F' | null | undefined {
  const t = texte(c);
  if (!t) return null;
  const n = normaliser(t);
  if (['M', 'MASCULIN', 'H', 'HOMME', 'MALE'].includes(n)) return 'M';
  if (['F', 'FEMININ', 'FEMME', 'FEMALE'].includes(n)) return 'F';
  return undefined;
}

const STATUTS: Record<StatutInscription, string[]> = {
  NOUVEAU: a('NOUVEAU', 'NOUVELLE', 'NOUVEL', 'NEW', 'N', 'ADMIS', 'ADMISE', 'PASSANT', 'PASSANTE'),
  REDOUBLANT: a('REDOUBLANT', 'REDOUBLANTE', 'REPEATING', 'REPEATER', 'R'),
  PASSAGE_CONDITIONNEL: a(
    'PASSAGE CONDITIONNEL',
    'PASSAGE AVEC DETTES',
    'AVEC DETTES',
    'DETTES',
    'CONDITIONAL PROGRESSION',
    'PC',
  ),
};

// Statut d'inscription : null si la cellule est vide, undefined si la valeur n'est pas reconnue.
export function lireStatut(c: Cellule | undefined): StatutInscription | null | undefined {
  const t = texte(c);
  if (!t) return null;
  const n = normaliser(t);
  return (Object.keys(STATUTS) as StatutInscription[]).find((s) => STATUTS[s].includes(n));
}

export function analyserLigne(
  numero: number,
  cellules: Cellule[],
  correspondance: Correspondance,
  ctx: ContexteEtudiants,
  dejaVus: { matricules: Map<string, number>; recus: Map<string, number> },
): LigneAnalysee {
  const v: Record<string, Cellule> = {};
  for (const [i, champ] of Object.entries(correspondance)) v[champ] = cellules[Number(i)] ?? null;
  const motifs: Message[] = [];
  const avertissements: Message[] = [];
  const err = (cle: string, params?: Record<string, unknown>) =>
    motifs.push({ cle: `erreurs.imports.ligne.${cle}`, params });
  const avert = (cle: string, params?: Record<string, unknown>) =>
    avertissements.push({ cle: `erreurs.imports.ligne.${cle}`, params });

  // Identité
  const matricule = texte(v.matricule)?.toUpperCase().replace(/\s/g, '') ?? null;
  if (!matricule) err('matriculeVide');
  else if (!FORMAT_MATRICULE.test(matricule)) err('matriculeFormat', { valeur: matricule });
  else if (dejaVus.matricules.has(matricule))
    err('matriculeDouble', { matricule, premiere: dejaVus.matricules.get(matricule) });

  let noms = texte(v.noms);
  let prenoms = texte(v.prenoms);
  const complet = texte(v.nomsPrenoms);
  if (complet && !noms && !prenoms) {
    ({ noms, prenoms } = separerNomsPrenoms(complet));
    if (!prenoms) avert('nomsAmbigus', { valeur: complet });
  }
  if (!noms) err('champObligatoire', { champ: 'noms' });

  const dateNaissance = lireDate(v.dateNaissance);
  if (dateNaissance === null) err('champObligatoire', { champ: 'dateNaissance' });
  else if (dateNaissance === undefined)
    err('dateIllisible', { champ: 'dateNaissance', valeur: texte(v.dateNaissance) });
  const lieuNaissance = texte(v.lieuNaissance);
  if (!lieuNaissance) err('champObligatoire', { champ: 'lieuNaissance' });
  const sexe = lireSexe(v.sexe);
  if (sexe === null) err('champObligatoire', { champ: 'sexe' });
  else if (sexe === undefined) err('sexeInvalide', { valeur: texte(v.sexe) });
  const nationalite = texte(v.nationalite);
  if (!nationalite) err('champObligatoire', { champ: 'nationalite' });
  const anneeBacTexte = texte(v.anneeBac);
  const anneeBac = anneeBacTexte && /^\d{4}$/.test(anneeBacTexte) ? Number(anneeBacTexte) : null;
  if (anneeBacTexte && anneeBac === null) avert('anneeBacIgnoree', { valeur: anneeBacTexte });

  // Formation de l'année
  const niveau = texte(v.niveau);
  const specialite = texte(v.specialite);
  const formation = niveau && specialite ? ctx.formations.get(cleFormation(niveau, specialite)) : undefined;
  if (!niveau) err('champObligatoire', { champ: 'niveau' });
  if (!specialite) err('champObligatoire', { champ: 'specialite' });
  if (niveau && specialite && !formation) err('formationInconnue', { niveau, specialite, annee: ctx.annee.libelle });

  // Paiements des droits universitaires (RG-08) et frais de l'année (RG-52)
  const banque = texte(v.banque) ?? BANQUE_PAR_DEFAUT;
  const paiements: PaiementImporte[] = [];
  const lireRecu = (
    champMontant: string,
    champRecu: string,
    champDate: string,
    nature: PaiementImporte['nature'],
    tranche: number,
  ) => {
    const montant = lireMontant(v[champMontant]);
    if (montant === undefined) return err('montantIllisible', { champ: champMontant, valeur: texte(v[champMontant]) });
    if (!montant) return;
    const numeroRecu = texte(v[champRecu]);
    const date = lireDate(v[champDate]);
    if (!numeroRecu) return err('recuManquant', { champ: champRecu });
    if (date === null) return err('datePaiementManquante', { champ: champDate });
    if (date === undefined) return err('dateIllisible', { champ: champDate, valeur: texte(v[champDate]) });
    paiements.push({ nature, tranche, montant, numeroRecu, banque, datePaiement: date });
  };
  lireRecu('du1', 'recuDu1', 'dateDu1', 'DROITS_UNIVERSITAIRES', 1);
  lireRecu('du2', 'recuDu2', 'dateDu2', 'DROITS_UNIVERSITAIRES', 2);
  const totalDroits = paiements.reduce((s, p) => s + p.montant, 0);
  const totalDeclare = lireMontant(v.totalDu);
  if (totalDeclare && totalDeclare !== totalDroits) err('totalIncoherent', { total: totalDeclare, somme: totalDroits });

  const nouvel = matricule ? estNouvelEtudiant(matricule, ctx.annee.libelle) : false;
  const montantFrais = lireMontant(v.frais);
  let fraisAnnee: LigneAnalysee['fraisAnnee'] = null;
  if (montantFrais === undefined) err('montantIllisible', { champ: 'frais', valeur: texte(v.frais) });
  else if (montantFrais) {
    const attendu = nouvel ? ctx.regles.fraisPreinscription.bordereau : ctx.regles.fraisMedicaux.ancien;
    if (montantFrais !== attendu) err('montantFraisInattendu', { montant: montantFrais, attendu });
    if (nouvel)
      fraisAnnee = 'PAYES_PREINSCRIPTION'; // bordereau de préinscription : pièce du dossier, pas un paiement (RG-37)
    else {
      fraisAnnee = 'PAYES';
      lireRecu('frais', 'recuFrais', 'dateFrais', 'FRAIS_MEDICAUX', 1);
    }
  }

  // Reçus : uniques dans le fichier et en base (RG-18) ; un reçu déjà importé pour la même inscription est ignoré.
  const existant = matricule ? ctx.etudiants.get(matricule) : undefined;
  const nouveauxPaiements = paiements.filter((p) => {
    const cle = `${p.banque}|${p.numeroRecu}`;
    if (dejaVus.recus.has(cle)) {
      err('recuDouble', { recu: p.numeroRecu, premiere: dejaVus.recus.get(cle) });
      return false;
    }
    const inscriptionDuRecu = ctx.recus.get(cle);
    if (inscriptionDuRecu && inscriptionDuRecu !== existant?.inscription?.id)
      err('recuDejaUtilise', { recu: p.numeroRecu });
    return !inscriptionDuRecu;
  });

  // RG-08 : chaque nouveau reçu de droits paie exactement une tranche ou la totalité, compte tenu des reçus en base.
  const droits = ctx.regles.droitsUniversitaires;
  let paye = existant?.inscription?.droitsPayes ?? 0;
  for (const p of nouveauxPaiements.filter((x) => x.nature === 'DROITS_UNIVERSITAIRES')) {
    const attendus = montantsRecuDroits(droits, paye);
    if (!attendus.includes(p.montant)) {
      if (attendus.length)
        err('montantDroits', { recu: p.numeroRecu, montant: p.montant, attendus: attendus.join(' / ') });
      else err(paye >= droits.total ? 'droitsSoldes' : 'droitsIrreguliers', { recu: p.numeroRecu, paye });
      break;
    }
    paye += p.montant;
  }

  const moratoire = texte(v.moratoire);
  if (moratoire && !['NON', 'N', '0', '-'].includes(normaliser(moratoire)))
    avert('moratoireASaisir', { valeur: moratoire });

  // Statut de l'inscription (RG-19) : il décide du programme (reprises, dispenses, dettes).
  const inscription = existant?.inscription ?? null;
  const statutLu = lireStatut(v.statut);
  if (statutLu === undefined) err('statutInconnu', { valeur: texte(v.statut) });
  else if (statutLu && statutLu !== 'NOUVEAU' && nouvel) err('statutNouvelEtudiant', { matricule });
  else if (statutLu === null && !inscription && matricule && !nouvel) avert('statutNonPrecise');
  const changementStatut = Boolean(inscription && statutLu && statutLu !== inscription.statut);
  if (changementStatut && inscription!.programmeGenere) err('statutProgrammeGenere');
  if (statutLu === 'PASSAGE_CONDITIONNEL' && (!inscription || changementStatut)) avert('dettesASaisir');
  const statutInscription = statutLu ?? inscription?.statut ?? 'NOUVEAU';

  // Étudiant déjà en base : différences (identité signalée, non appliquée)
  const differences: Difference[] = [];
  if (existant && !motifs.length) {
    const nouveau: Record<string, unknown> = {
      noms,
      prenoms,
      dateNaissance: dateNaissance?.toISOString().slice(0, 10),
      lieuNaissance,
      sexe,
      nationalite,
    };
    const ancien: Record<string, unknown> = {
      ...existant,
      dateNaissance: existant.dateNaissance.toISOString().slice(0, 10),
    };
    for (const c of CHAMPS_IDENTITE) {
      if (nouveau[c] && nouveau[c] !== ancien[c])
        differences.push({ champ: c, ancienne: ancien[c], nouvelle: nouveau[c], appliquee: false });
    }
    const complements: Record<string, unknown> = {
      region: texte(v.region),
      departement: texte(v.departement),
      natureBac: texte(v.natureBac),
      anneeBac,
      mentionBac: texte(v.mentionBac),
      telephone: texte(v.telephone)?.replace(/\s/g, '') ?? null,
    };
    for (const c of CHAMPS_COMPLEMENTAIRES) {
      // Une cellule vide ne change rien (É-05). Fichier d'une année antérieure : il complète la fiche sans remplacer
      // une valeur plus récente.
      if (existant.anneePosterieure && existant[c] !== null) continue;
      if (complements[c] !== null && complements[c] !== existant[c])
        differences.push({ champ: c, ancienne: existant[c], nouvelle: complements[c], appliquee: true });
    }
    if (changementStatut)
      differences.push({ champ: 'statut', ancienne: inscription!.statut, nouvelle: statutLu, appliquee: true });
    if (differences.some((d) => !d.appliquee)) avert('identiteACorriger');
    if (existant.inscription && formation && existant.inscription.formationId !== formation.id)
      err('inscriptionAutreFormation');
    // Ligne déjà en base à l'identique (réimport) : l'aperçu le dit, rien ne sera écrit pour elle (rapport de test
    // 4.14-a).
    if (existant.inscription && !differences.length && !nouveauxPaiements.length && !motifs.length)
      avert('dejaPresent', { matricule });
  }

  if (matricule && !dejaVus.matricules.has(matricule)) dejaVus.matricules.set(matricule, numero);
  for (const p of paiements)
    if (!dejaVus.recus.has(`${p.banque}|${p.numeroRecu}`)) dejaVus.recus.set(`${p.banque}|${p.numeroRecu}`, numero);

  const apercu = {
    matricule,
    noms,
    prenoms,
    dateNaissance: dateNaissance ? dateNaissance.toISOString().slice(0, 10) : null,
    niveau,
    specialite,
    statutInscription: statutLu === undefined ? null : statutInscription,
  };
  if (motifs.length) return { ligne: numero, statut: 'REJETEE', apercu, motifs, avertissements, differences };
  return {
    ligne: numero,
    statut: 'ACCEPTEE',
    apercu,
    motifs,
    avertissements,
    differences,
    matricule: matricule!,
    etudiant: {
      noms: noms!,
      prenoms: prenoms ?? '',
      dateNaissance: dateNaissance!,
      lieuNaissance: lieuNaissance!,
      sexe: sexe!,
      nationalite: nationalite!,
      region: texte(v.region),
      departement: texte(v.departement),
      natureBac: texte(v.natureBac),
      anneeBac,
      mentionBac: texte(v.mentionBac),
      telephone: texte(v.telephone)?.replace(/\s/g, '') ?? null,
    },
    etudiantId: existant?.id ?? null,
    formationId: formation!.id,
    inscriptionId: inscription?.id ?? null,
    statutInscription,
    changementStatut,
    fraisAnnee,
    paiements: nouveauxPaiements,
  };
}
