import type {
  ApercuModeleParametrage,
  Annee,
  BilanDuplication,
  Duplication,
  FeuilleParametrage,
  Formation,
  FormationCreation,
  JeuRegles,
  JeuReglesVue,
  LotImportVue,
  Maquette,
  MatiereCreation,
  MatiereModification,
  ResultatTest,
  TestRegle,
  UeCreation,
  UeModification,
  ValidationMaquette,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import { api, saveFile } from './client';
import { referentielKeys } from './referentiel';

/** Query keys of the « parametrage » module (years, rule sets). `['annees']` is shared with the year context. */
export const parametrageKeys = {
  annees: ['annees'] as const,
  jeuxRegles: (anneeId: string | undefined) => ['jeux-regles', anneeId ?? null] as const,
};

/** `GET /annees` (F-01 L): years with their status and counters (É-03, V06). */
export function useAnnees(enabled = true) {
  return useQuery({
    queryKey: parametrageKeys.annees,
    queryFn: () => api.get<Annee[]>('/annees'),
    enabled: actif(enabled),
    staleTime: 5 * 60_000,
  });
}

/** Form of a new year: label « 2027-2028 », dates as « YYYY-MM-DD » (checked by `AnneeCreationSchema`). */
export type SaisieAnnee = { libelle: string; dateDebut: string; dateFin: string };

/** `POST /annees` (F-01 E): new year, « in preparation ». */
export function useCreerAnnee() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SaisieAnnee) => api.post<Annee>('/annees', body),
    onSuccess: () => client.invalidateQueries({ queryKey: parametrageKeys.annees }),
  });
}

/** `POST /annees/{id}/valider` (opening) and `POST /annees/{id}/cloturer` (F-01 V), with the version read. */
export function useActionAnnee(action: 'valider' | 'cloturer') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version, motif }: { id: string; version: number; motif?: string }) =>
      api.post<Annee>(`/annees/${id}/${action}`, { version, ...(motif ? { motif } : {}) }),
    onSuccess: () => client.invalidateQueries({ queryKey: parametrageKeys.annees }),
  });
}

/**
 * `POST /annees/{id}/dupliquer` (F-04 E): copies the maquette of the source year into the year of the path;
 * `apercu: true` only counts what would be copied.
 */
export function useDupliquerMaquette() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ anneeId, ...body }: Partial<Duplication> & { anneeId: string; source: string }) =>
      api.post<BilanDuplication>(`/annees/${anneeId}/dupliquer`, body),
    onSuccess: (bilan, { anneeId }) => {
      if (bilan.apercu) return;
      void client.invalidateQueries({ queryKey: parametrageKeys.annees });
      void client.invalidateQueries({ queryKey: referentielKeys.formations(anneeId) });
    },
  });
}

/** `POST /formations` (F-02 E): level, field and speciality given by their code. */
export function useCreerFormation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: FormationCreation) => api.post<Formation>('/formations', body),
    onSuccess: (_data, body) => {
      void client.invalidateQueries({ queryKey: referentielKeys.formations(body.anneeId) });
      void client.invalidateQueries({ queryKey: parametrageKeys.annees });
    },
  });
}

/**
 * Writes on the UEs and courses of a formation (F-03 E); every answer is the whole maquette, put back in the
 * cache. No deletion route: a UE or a course is never removed (§ 11, invariant 1).
 */
export function useEcrituresMaquette(formationId: string | undefined) {
  const client = useQueryClient();
  const key = referentielKeys.maquette(formationId);
  const remplacer = (maquette: Maquette) => {
    client.setQueryData(key, maquette);
    void client.invalidateQueries({ queryKey: referentielKeys.formations(maquette.formation.anneeId) });
  };
  return {
    creerUe: useMutation({
      mutationFn: (body: UeCreation) => api.post<Maquette>(`/formations/${formationId}/ues`, body),
      onSuccess: remplacer,
    }),
    modifierUe: useMutation({
      mutationFn: ({ id, ...body }: UeModification & { id: string }) => api.patch<Maquette>(`/ues/${id}`, body),
      onSuccess: remplacer,
    }),
    creerMatiere: useMutation({
      mutationFn: ({ ueId, ...body }: MatiereCreation & { ueId: string }) =>
        api.post<Maquette>(`/ues/${ueId}/matieres`, body),
      onSuccess: remplacer,
    }),
    modifierMatiere: useMutation({
      mutationFn: ({ id, ...body }: MatiereModification & { id: string }) =>
        api.patch<Maquette>(`/matieres/${id}`, body),
      onSuccess: remplacer,
    }),
    validerMaquette: useMutation({
      mutationFn: () => api.post<ValidationMaquette>(`/formations/${formationId}/valider-maquette`),
      onSuccess: () => client.invalidateQueries({ queryKey: key }),
    }),
  };
}

/** Downloads a document served by the API (PDF or Excel) under the name it gives, otherwise `fallbackName`. */
export async function telecharger(path: string, fallbackName: string, params?: Record<string, string | undefined>) {
  const { blob, name } = await api.download(path, { params });
  saveFile(blob, name ?? fallbackName);
}

/** `GET /jeux-regles?annee=` (F-05 L): every version of the rule set of a year. */
export function useJeuxRegles(anneeId: string | undefined) {
  return useQuery({
    queryKey: parametrageKeys.jeuxRegles(anneeId),
    queryFn: () => api.get<JeuReglesVue[]>('/jeux-regles', { params: { annee: anneeId } }),
    enabled: actif(!!anneeId),
  });
}

/** Draft (F-05 E), submission (F-05 E) and validation (F-05 V) of a rule-set version. */
export function useEcrituresJeuRegles(anneeId: string | undefined) {
  const client = useQueryClient();
  const reload = () => client.invalidateQueries({ queryKey: parametrageKeys.jeuxRegles(anneeId) });
  return {
    creer: useMutation({
      mutationFn: (parametres?: JeuRegles) => api.post<JeuReglesVue>('/jeux-regles', { anneeId, parametres }),
      onSuccess: reload,
    }),
    modifier: useMutation({
      mutationFn: ({ id, parametres, version }: { id: string; parametres: JeuRegles; version: number }) =>
        api.patch<JeuReglesVue>(`/jeux-regles/${id}`, { parametres, version }),
      onSuccess: reload,
    }),
    soumettre: useMutation({
      mutationFn: ({ id, version }: { id: string; version: number }) =>
        api.post<JeuReglesVue>(`/jeux-regles/${id}/soumettre`, { version }),
      onSuccess: reload,
    }),
    valider: useMutation({
      mutationFn: ({ id, version, motif }: { id: string; version: number; motif?: string }) =>
        api.post<JeuReglesVue>(`/jeux-regles/${id}/valider`, { version, ...(motif ? { motif } : {}) }),
      onSuccess: reload,
    }),
  };
}

/** `POST /jeux-regles/tester` (F-05 L): trial computation by the engine, nothing saved. */
export function useTesterRegle() {
  return useMutation({ mutationFn: (body: TestRegle) => api.post<ResultatTest>('/jeux-regles/tester', body) });
}

// ─────────────────────────── Paramétrage par modèle Excel (É-27, F-71) ───────────────────────────

/** Options of the generated workbook (`GET /parametrage/modele`). */
export type ModeleParametrage = {
  anneeId: string | undefined;
  contenu: 'VIDE' | 'ACTUEL';
  /** Sheets to include; every sheet when the list is complete (server default). */
  feuilles: FeuilleParametrage[];
  toutes: boolean;
  langue: 'FR' | 'EN';
};

/** `GET /parametrage/modele` (F-71 L): workbook generated by the server, empty or pre-filled with the year. */
export async function telechargerModeleParametrage(m: ModeleParametrage) {
  const { blob, name } = await api.download('/parametrage/modele', {
    params: {
      annee: m.anneeId,
      contenu: m.contenu,
      feuilles: m.toutes ? undefined : m.feuilles.join(','),
      langue: m.langue,
    },
  });
  saveFile(blob, name ?? 'modele-parametrage.xlsx');
}

/** `GET /parametrage/modele/apercu` (F-71 L): columns and first real rows of each sheet, before the download. */
export function useApercuModeleParametrage(m: ModeleParametrage) {
  const params = {
    annee: m.anneeId,
    contenu: m.contenu,
    feuilles: m.toutes ? undefined : m.feuilles.join(','),
    langue: m.langue,
  };
  return useQuery({
    queryKey: ['parametrage', 'modele', 'apercu', params],
    queryFn: () => api.get<ApercuModeleParametrage>('/parametrage/modele/apercu', { params }),
    enabled: actif(m.feuilles.length > 0),
    placeholderData: (precedent) => precedent,
  });
}

/** `GET /imports/{id}/rapport`: the workbook loaded, with an « analysis result » column on each sheet. */
export async function telechargerRapportParametrage(lot: Pick<LotImportVue, 'id' | 'nomFichier'>) {
  const { blob, name } = await api.download(`/imports/${lot.id}/rapport`);
  saveFile(blob, name ?? `rapport-${lot.nomFichier.replace(/\.[^.]+$/, '')}.xlsx`);
}
