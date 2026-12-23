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
export type PageEtudiants = { elements: LigneEtudiant[]; total: number; page: number; taille: number };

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
};

/** TanStack Query keys of the « etudiants » module (É-06). */
export const etudiantsKeys = {
  all: ['etudiants'] as const,
  liste: (params: RechercheEtudiants) => ['etudiants', 'liste', params] as const,
  detail: (id: string | undefined) => ['etudiants', id] as const,
  requetes: (id: string | undefined) => ['etudiants', id, 'requetes'] as const,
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
