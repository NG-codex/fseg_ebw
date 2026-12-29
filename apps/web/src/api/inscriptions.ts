import type {
  AnnulationEnAttente,
  Autorisations,
  AutorisationsRequete,
  DecisionMotiveeVersionnee,
  InscriptionCreation,
  Moratoire,
  MoratoireCreation,
  Paiement,
  PaiementCreation,
  PieceMoratoire,
  PieceMoratoireModification,
  PieceMoratoireSaisie,
  RappelReinscription,
  Retenue,
  RetenuesRequete,
  SituationFinanciere,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { API_PREFIX, api, saveFile } from './client';

export type StatutMoratoire = Moratoire['statut'];

/** Body of `POST /inscriptions/{id}/paiements` as sent: the payment date stays an ISO day (AAAA-MM-JJ). */
export type PaiementSaisi = Omit<PaiementCreation, 'datePaiement'> & { datePaiement: string };

/** TanStack Query keys of the « inscriptions » module (É-07, É-08, É-25). */
export const inscriptionsKeys = {
  all: ['inscriptions'] as const,
  situation: (id: string | undefined) => ['inscriptions', 'situation', id] as const,
  autorisations: (params: Partial<AutorisationsRequete>) => ['inscriptions', 'autorisations', params] as const,
  moratoires: (anneeId: string | undefined, statut: StatutMoratoire | undefined) =>
    ['inscriptions', 'moratoires', anneeId, statut] as const,
  pieces: ['inscriptions', 'pieces-moratoire'] as const,
  annulations: ['inscriptions', 'annulations'] as const,
  rappel: (etudiantId: string) => ['inscriptions', 'rappel', etudiantId] as const,
};

/** `GET /paiements/annulations` (F-13 V): receipts whose cancellation waits for a decision, oldest first (5.7-a). */
export function useAnnulationsEnAttente(enabled = true) {
  return useQuery({
    queryKey: inscriptionsKeys.annulations,
    queryFn: () => api.get<AnnulationEnAttente[]>('/paiements/annulations'),
    enabled: actif(enabled),
  });
}

/**
 * `GET /inscriptions/rappel/{etudiantId}` (F-11 E): reminder of the registration dialog (8.9-a), last year's
 * formation and results, signed list of admitted students, arrears. Read only: the choice stays free.
 */
export function useRappelReinscription(etudiantId: string) {
  return useQuery({
    queryKey: inscriptionsKeys.rappel(etudiantId),
    queryFn: () => api.get<RappelReinscription>(`/inscriptions/rappel/${etudiantId}`),
    enabled: actif(!!etudiantId),
  });
}

/** `GET /inscriptions/{id}` (F-14 L): financial situation of the inscription, every year included (RG-42). */
export function useInscription(id: string | undefined) {
  return useQuery({
    queryKey: inscriptionsKeys.situation(id),
    queryFn: () => api.get<SituationFinanciere>(`/inscriptions/${id}`),
    enabled: actif(!!id),
  });
}

/** `POST /inscriptions` (F-11 E): registers an existing student in a formation of the open year. */
export function useInscrire() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: InscriptionCreation) => api.post<SituationFinanciere>('/inscriptions', body),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
        client.invalidateQueries({ queryKey: ['etudiants'] }),
      ]),
  });
}

/** `POST /inscriptions/{id}/paiements` (F-12 E): bank receipt; returns the recomputed situation. */
export function useEnregistrerPaiement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ inscriptionId, body }: { inscriptionId: string; body: PaiementSaisi }) =>
      api.post<SituationFinanciere>(`/inscriptions/${inscriptionId}/paiements`, body),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /paiements/{id}/annuler` (F-13 E): cancellation request with its motif; the payment still counts. */
export function useDemanderAnnulationPaiement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, motif, version }: { id: string; motif: string; version?: number }) =>
      api.post<Paiement>(`/paiements/${id}/annuler`, { motif, version }),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /paiements/{id}/valider-annulation` (F-13 V): validates the cancellation (another person). */
export function useValiderAnnulationPaiement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version?: number }) =>
      api.post<Paiement>(`/paiements/${id}/valider-annulation`, { version }),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /paiements/{id}/refuser-annulation` (F-13 V): refuses the cancellation, with a motif. */
export function useRefuserAnnulationPaiement() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, motif, version }: { id: string; motif: string; version?: number }) =>
      api.post<Paiement>(`/paiements/${id}/refuser-annulation`, { motif, version }),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `GET /autorisations?annee=&semestre=&formation=|niveau=&specialite=` (F-15 L): lists of RG-08 / RG-09. */
export function useAutorisations(params: Partial<AutorisationsRequete>, enabled = true) {
  return useQuery({
    queryKey: inscriptionsKeys.autorisations(params),
    queryFn: () => api.get<Autorisations>('/autorisations', { params }),
    enabled: actif(enabled && !!params.semestre),
  });
}

/** `GET /moratoires?annee=&statut=` (F-61 L). */
export function useMoratoires(anneeId: string | undefined, statut?: StatutMoratoire) {
  return useQuery({
    queryKey: inscriptionsKeys.moratoires(anneeId, statut),
    queryFn: () => api.get<Moratoire[]>('/moratoires', { params: { annee: anneeId, statut } }),
    enabled: actif(!!anneeId),
  });
}

/** `GET /moratoires?etudiant=` (F-61 L): moratoria of one student, every year (record tab, DA-55). */
export function useMoratoiresEtudiant(etudiantId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...inscriptionsKeys.all, 'moratoires-etudiant', etudiantId] as const,
    queryFn: () => api.get<Moratoire[]>('/moratoires', { params: { etudiant: etudiantId } }),
    enabled: actif(!!etudiantId && enabled),
  });
}

/** `POST /inscriptions/{id}/moratoires` (F-61 E): request created by the registry (RG-61), reference given by the server. */
export function useEnregistrerMoratoire() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ inscriptionId, body }: { inscriptionId: string; body: MoratoireCreation }) =>
      api.post<Moratoire>(`/inscriptions/${inscriptionId}/moratoires`, body),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /moratoires/{id}/valider` (F-61 V), with a motif and the version read (409 VERSION_PERIMEE). */
export function useValiderMoratoire() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corps }: { id: string } & DecisionMotiveeVersionnee) =>
      api.post<Moratoire>(`/moratoires/${id}/valider`, corps),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /moratoires/{id}/refuser` (F-61 V): refusal of a moratorium awaiting validation, with a motif and the version. */
export function useRefuserMoratoire() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corps }: { id: string } & DecisionMotiveeVersionnee) =>
      api.post<Moratoire>(`/moratoires/${id}/refuser`, corps),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /moratoires/{id}/annuler` (F-61 V): cancellation of a moratorium, with a motif and the version. */
export function useAnnulerMoratoire() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corps }: { id: string } & DecisionMotiveeVersionnee) =>
      api.post<Moratoire>(`/moratoires/${id}/annuler`, corps),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** `POST /moratoires/{id}/pieces-jointes` (F-61 E): PDF or image of the paper file, never deleted (É-25). */
export function useDeposerPieceJointe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, fichier }: { id: string; fichier: File }) => {
      const form = new FormData();
      form.append('fichier', fichier, fichier.name);
      return api.post<Moratoire>(`/moratoires/${id}/pieces-jointes`, form);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}

/** Address of an attached document (`GET /moratoires/{id}/pieces-jointes/{pieceId}`, F-61 L), opened in a new tab. */
export const urlPieceJointe = (moratoireId: string, pieceId: string) =>
  `${API_PREFIX}/moratoires/${moratoireId}/pieces-jointes/${pieceId}`;

/** `GET /moratoires/pieces` (F-61 L): documents of the moratorium file, set by the registry (RG-61). */
export function usePiecesMoratoire(enabled = true) {
  return useQuery({
    queryKey: inscriptionsKeys.pieces,
    queryFn: () => api.get<PieceMoratoire[]>('/moratoires/pieces'),
    enabled: actif(enabled),
  });
}

/** `POST /moratoires/pieces` or `PATCH /moratoires/pieces/{id}` (F-80 E): add or change a document of the list. */
export function useEnregistrerPiece() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: PieceMoratoireSaisie | PieceMoratoireModification }) =>
      id
        ? api.patch<PieceMoratoire>(`/moratoires/pieces/${id}`, body)
        : api.post<PieceMoratoire>('/moratoires/pieces', body),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.pieces }),
  });
}

/** `GET /autorisations/export.xlsx` (F-15 L): Excel list of the authorised and not authorised students. */
export async function exportAutorisations(params: AutorisationsRequete) {
  const { blob, name } = await api.download('/autorisations/export.xlsx', { params });
  saveFile(blob, name ?? `autorisations-s${params.semestre}.xlsx`);
}

/** Mutation wrapper of an export: pending state on the button, error shown by the page. */
export function useExport<A extends unknown[]>(run: (...args: A) => Promise<void>) {
  return useMutation({ mutationFn: (args: A) => run(...args) });
}

/** `GET /retenues?annee=&session=&statut=` (F-62 L): withheld results, active or lifted (RG-30, É-25). */
export function useRetenues(params: RetenuesRequete, enabled = true) {
  return useQuery({
    queryKey: [...inscriptionsKeys.all, 'retenues', params] as const,
    queryFn: () => api.get<Retenue[]>('/retenues', { params }),
    enabled: actif(enabled),
  });
}

/** `POST /retenues/{id}/lever` (F-62 V): manual lifting with a motif (409 ETAT_INVALIDE if already lifted). */
export function useLeverRetenue() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, motif }: { id: string; motif: string }) => api.post<Retenue>(`/retenues/${id}/lever`, { motif }),
    onSuccess: () => client.invalidateQueries({ queryKey: inscriptionsKeys.all }),
  });
}
