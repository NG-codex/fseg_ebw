import type {
  CoordonneesEtudiant,
  EtudiantsRequete,
  LigneAutorisation,
  LigneEtudiant,
  RequeteEtudiant,
  SaisieSecours,
  ValidationVersionnee,
} from '@fseg/contrats';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api } from './client';

/** Query of `GET /etudiants`: every criterion is optional (page 1, 50 per page and sort by name by default). */
export type RechercheEtudiants = Partial<EtudiantsRequete>;

/** Page of `GET /etudiants`. */
/** `inscrits`: students of the page's filters who have a registration in the chosen year (header, 10.8-c). */
export type PageEtudiants = {
  elements: LigneEtudiant[];
  total: number;
  inscrits: number;
  page: number;
  taille: number;
};

export type OrigineEtudiant = 'PREINSCRIPTION' | 'IMPORT' | 'SECOURS';
export type StatutInscription = 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';

/**
 * Record served by `GET /etudiants/{id}` (EtudiantsService.fiche). The contracts have no schema for it yet: this
 * type follows the server. `paiements` and `autorisation` are null without F-14 L, `resultats` null without F-60 L.
 */
export type FicheEtudiant = {
  id: string;
  matricule: string;
  version: number;
  origine: OrigineEtudiant;
  identite: {
    noms: string;
    prenoms: string;
    dateNaissance: string;
    age: number;
    lieuNaissance: string;
    sexe: 'M' | 'F';
    nationalite: string;
    region: string | null;
    departement: string | null;
    natureBac: string | null;
    anneeBac: number | null;
    mentionBac: string | null;
  };
  coordonnees: {
    telephone: string | null;
    email: string | null;
    adresse: string | null;
    personneAPrevenir: string | null;
    telephonePrevenir: string | null;
  };
  secours: { motif: string | null; confirmeParImport: boolean; valideLe: string | null } | null;
  secoursNonConfirme: boolean;
  inscriptions: {
    id: string;
    annee: string;
    formation: string;
    statut: StatutInscription;
    date: string;
    fraisAnnee?: 'PAYES_PREINSCRIPTION' | 'PAYES' | 'NON_PAYES';
  }[];
  paiements:
    | {
        id: string;
        annee: string;
        tranche: number;
        nature: 'DROITS_UNIVERSITAIRES' | 'FRAIS_MEDICAUX';
        montant: number;
        numeroRecu: string;
        banque: string;
        datePaiement: string;
        statut: 'VALIDE' | 'ANNULE';
      }[]
    | null;
  autorisation: { semestre1: LigneAutorisation | null; semestre2: LigneAutorisation | null } | null;
  resultats: unknown[] | null;
  /** Blockings of the registration number (F-69 L, RG-43), null without the right; most recent first. */
  blocages: BlocageFiche[] | null;
  /** Identity corrections (F-65 L, RG-35), null without the right; most recent first. */
  corrections: CorrectionFiche[] | null;
};

export type BlocageFiche = {
  id: string;
  motif: string;
  referenceDecision: string | null;
  bloqueLe: string;
  bloquePar: string | null;
  validePar: string | null;
  levee: boolean;
  motifLevee: string | null;
  leveLe: string | null;
  levePar: string | null;
};

export type CorrectionFiche = {
  id: string;
  champ: string;
  ancienneValeur: string;
  nouvelleValeur: string;
  motif: string;
  statut: 'DEMANDEE' | 'VALIDEE' | 'REJETEE';
  demandeLe: string;
  demandePar: string | null;
  traiteLe: string | null;
  traitePar: string | null;
  motifRejet: string | null;
};

/** Line of a calculated result (latest calculation run of the session); marks are decimal strings. */
export type LigneResultatFiche = {
  niveau: 'MATIERE' | 'UE' | 'SEMESTRE' | 'ANNEE';
  referenceId: string;
  code: string | null;
  intitule: string | null;
  intituleEn: string | null;
  noteTd: string | null;
  noteExamen: string | null;
  noteCalculee: string | null;
  noteDeliberee: string | null;
  statut: 'VALIDE' | 'NON_VALIDE' | 'ABSENT' | 'INCOMPLET' | null;
  credits: string | null;
  creditsAcquis: string | null;
  mention: string | null;
};

export type NoteFiche = {
  matiereId: string;
  code: string;
  intitule: string;
  intituleEn: string | null;
  note: string | null;
  presence?: string;
};

/** `GET /etudiants/{id}/resultats` (F-60 L): marks and results by year and by session (DA-68). */
export type AnneeResultatsFiche = {
  annee: string;
  inscriptionId: string;
  formation: string;
  notesTd: NoteFiche[];
  sessions: {
    sessionId: string;
    semestre: number;
    type: 'NORMALE' | 'RATTRAPAGE';
    etat: string;
    execution: { reference: string; le: string } | null;
    retenue: { motif: 'NON_PAYE' | 'MORATOIRE'; montantDu: number | null } | null;
    masque: boolean;
    resultats: LigneResultatFiche[];
    notesExamen: NoteFiche[];
  }[];
};

/** TanStack Query keys of the « etudiants » module (É-06). */
export const etudiantsKeys = {
  all: ['etudiants'] as const,
  liste: (params: RechercheEtudiants) => ['etudiants', 'liste', params] as const,
  detail: (id: string | undefined) => ['etudiants', id] as const,
  requetes: (id: string | undefined) => ['etudiants', id, 'requetes'] as const,
  resultats: (id: string | undefined) => ['etudiants', id, 'resultats'] as const,
};

/** `GET /etudiants?q=&annee=&niveau=&specialite=&statut=&sexe=&page=` (F-09 L), 50 per page. */
export function useEtudiants(params: RechercheEtudiants, enabled = true) {
  return useQuery({
    queryKey: etudiantsKeys.liste(params),
    queryFn: () => api.get<PageEtudiants>('/etudiants', { params }),
    placeholderData: keepPreviousData,
    enabled: actif(enabled),
  });
}

/** `GET /etudiants/{id}` (F-09 L): student record. */
export function useEtudiant(id: string | undefined) {
  return useQuery({
    queryKey: etudiantsKeys.detail(id),
    queryFn: () => api.get<FicheEtudiant>(`/etudiants/${id}`),
    enabled: actif(!!id),
  });
}

/** `POST /etudiants/secours` (F-08bis E): emergency entry of a former student missing from the migration. */
export function useSaisieSecours() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SaisieSecours) => api.post<FicheEtudiant>('/etudiants/secours', body),
    onSuccess: () => client.invalidateQueries({ queryKey: etudiantsKeys.all }),
  });
}

/**
 * `POST /etudiants/{id}/valider-secours` (F-08bis V): the head of exams validates an emergency entry, with the
 * version of the record read (409 VERSION_PERIMEE if it changed meanwhile).
 */
export function useValiderSecours(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (corps: ValidationVersionnee) => api.post<FicheEtudiant>(`/etudiants/${id}/valider-secours`, corps),
    onSuccess: (fiche) => {
      if (fiche) client.setQueryData(etudiantsKeys.detail(id), fiche);
      return client.invalidateQueries({ queryKey: etudiantsKeys.all });
    },
  });
}

/** `PATCH /etudiants/{id}` (F-08 E): contact details, with the version (409 VERSION_PERIMEE). */
export function useModifierCoordonnees(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CoordonneesEtudiant) => api.patch<FicheEtudiant>(`/etudiants/${id}`, body),
    onSuccess: (fiche) => {
      if (fiche) client.setQueryData(etudiantsKeys.detail(id), fiche);
      return client.invalidateQueries({ queryKey: etudiantsKeys.all });
    },
  });
}

/** `GET /etudiants/{id}/requetes` (F-39 L): requests of the student, every session (record tab, DA-55). */
export function useRequetesEtudiant(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: etudiantsKeys.requetes(id),
    queryFn: () => api.get<RequeteEtudiant[]>(`/etudiants/${id}/requetes`),
    enabled: actif(!!id && enabled),
  });
}

/** `GET /etudiants/{id}/resultats` (F-60 L): marks and results of the record tab, by year and session (DA-68). */
export function useResultatsEtudiant(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: etudiantsKeys.resultats(id),
    queryFn: () => api.get<AnneeResultatsFiche[]>(`/etudiants/${id}/resultats`),
    enabled: actif(!!id && enabled),
  });
}
