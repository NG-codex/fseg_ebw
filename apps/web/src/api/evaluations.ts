import {
  CoherenceEpreuveSchema,
  EtudiantSansEnTeteSchema,
  VueNotesSchema,
  type Autorisations,
  type CopieAnonyme,
  type CopieDetaillee,
  type CopieMasquee,
  type CorrectionNoteTd,
  type Edition,
  type EditionCreee,
  type EnTeteSaisi,
  type EnTeteSaisie,
  type Epreuve,
  type GrilleNotesTd,
  type InscritEpreuve,
  type Intervalle,
  type LeveeAnonymatResultat,
  type LigneLotNotesTd,
  type LigneNoteTd,
  type ListeMatieresTdRequete,
  type MatiereTd,
  type SaisieNote,
  type Session,
  type TypeEditionDisponible,
  type VersionNoteTd,
} from '@fseg/contrats';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { actif } from '../apercu/apercu';
import i18n from '../i18n';
import { api, saveFile } from './client';

/**
 * Client of the evaluations (docs/conception/parties/70-api.md, « Évaluations et sessions »): TD marks (É-09),
 * copy headers (É-10), exam marks by anonymity number (É-11), control and lifting of anonymity (É-12), coherence of
 * the numbers of an épreuve (RG-58). Every query is disabled in the screen preview (`actif`).
 */
export const evaluationsKeys = {
  matieresTd: (filtres: ListeMatieresTdRequete) => ['notes-td', filtres] as const,
  notesTd: (matiereId: string | undefined) => ['matieres', matiereId ?? null, 'notes-td'] as const,
  historiqueTd: (matiereId: string | undefined, inscriptionId: string | undefined) =>
    ['matieres', matiereId ?? null, 'notes-td', inscriptionId ?? null, 'historique'] as const,
  session: (sessionId: string | undefined) => ['sessions', sessionId ?? null] as const,
  epreuves: (sessionId: string | undefined) => ['sessions', sessionId ?? null, 'epreuves'] as const,
  epreuve: (epreuveId: string | undefined) => ['epreuves', epreuveId ?? null] as const,
  copies: (epreuveId: string | undefined) => ['epreuves', epreuveId ?? null, 'copies'] as const,
  notes: (epreuveId: string | undefined) => ['epreuves', epreuveId ?? null, 'notes'] as const,
  inscrits: (epreuveId: string | undefined, matricule: string) =>
    ['epreuves', epreuveId ?? null, 'inscrits', matricule] as const,
  // Under the keys of the épreuve and of the session: reloaded with them after any write (useInvalidateEpreuve).
  coherence: (epreuveId: string | undefined) => ['epreuves', epreuveId ?? null, 'coherence'] as const,
  sansEnTete: (epreuveId: string | undefined) => ['epreuves', epreuveId ?? null, 'sans-en-tete'] as const,
  coherenceSession: (sessionId: string | undefined) => ['sessions', sessionId ?? null, 'coherence'] as const,
};

// ─────────────────────────── Printed lists (RG-53) ───────────────────────────

const ATTENTE_MS = 1_000;
const ESSAIS = 20;

/** Downloads a produced document (`GET /editions/{id}/fichier`) and saves it on the workstation. */
export async function telechargerEdition(editionId: string, nomParDefaut: string) {
  const { blob, name } = await api.download(`/editions/${editionId}/fichier`);
  saveFile(blob, name ?? nomParDefaut);
}

/**
 * Waits for a document produced by a deferred task (`GET /editions/{id}`), then downloads it. Returns false if it
 * is not ready after about twenty seconds: it stays available in the editions centre (É-17).
 */
async function attendreEtTelecharger(editionId: string, nom: string): Promise<boolean> {
  for (let essai = 0; essai < ESSAIS; essai++) {
    const edition = await api.get<Edition>(`/editions/${editionId}`);
    if (edition.fichierDisponible) {
      await telechargerEdition(editionId, nom);
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, ATTENTE_MS));
  }
  return false;
}

/**
 * `POST /editions` for a control list (F-19 NOTES_TD, F-22 LISTE_ANONYMATS, F-24 LISTE_NOTES_ANONYMAT), always
 * final (reference, numbered reprints), then download. Resolves to false if the document is still being produced.
 */
export function useCommanderListe() {
  return useMutation({
    mutationFn: async ({ type, parametres }: { type: TypeEditionDisponible; parametres: Record<string, string> }) => {
      const langue = i18n.language === 'en' ? 'en' : 'fr';
      const { editionId } = await api.post<EditionCreee>('/editions', { type, parametres, langue });
      return attendreEtTelecharger(editionId, `${type.toLowerCase()}.pdf`);
    },
  });
}

/**
 * `POST /editions` FEUILLE_PRESENCE (attendance sheet of an épreuve, decision of 18/12/2026): PDF in the language of
 * the screen, not final, then download as for the control lists. Produced only by the accounts whose catalogue
 * (`GET /editions/catalogue`) offers it.
 */
export function useImprimerFeuillePresence() {
  return useMutation({
    mutationFn: async ({
      epreuve,
      salle,
    }: {
      epreuve: Pick<Epreuve, 'id' | 'sessionId' | 'codeMatiere'>;
      salle?: string;
    }) => {
      const langue = i18n.language === 'en' ? 'en' : 'fr';
      const parametres = { session: epreuve.sessionId, epreuve: epreuve.id, ...(salle ? { salle } : {}) };
      const { editionId } = await api.post<EditionCreee>('/editions', {
        type: 'FEUILLE_PRESENCE',
        parametres,
        format: 'pdf',
        langue,
        definitive: false,
      });
      return attendreEtTelecharger(editionId, `feuille-presence-${epreuve.codeMatiere}.pdf`);
    },
  });
}

/** Downloads the control list ordered by "Terminer la saisie" of an épreuve, once produced. */
export function useTelechargerListeEpreuve() {
  return useMutation({
    mutationFn: ({ editionId, nom }: { editionId: string; nom: string }) => attendreEtTelecharger(editionId, nom),
  });
}

// ─────────────────────────── É-09 Notes de TD ───────────────────────────

/** `GET /notes-td?annee=&semestre=&formation=` (F-16 L): matières with TD and their counters (ENS: its own). */
export function useMatieresTd(filtres: ListeMatieresTdRequete, enabled = true) {
  return useQuery({
    queryKey: evaluationsKeys.matieresTd(filtres),
    queryFn: () => api.get<MatiereTd[]>('/notes-td', { params: filtres }),
    enabled: actif(enabled && !!filtres.annee),
  });
}

/** `GET /matieres/{id}/notes-td` (F-16 L): nominative grid, state of the entry and what the account may do. */
export function useNotesTd(matiereId: string | undefined) {
  return useQuery({
    queryKey: evaluationsKeys.notesTd(matiereId),
    queryFn: () => api.get<GrilleNotesTd>(`/matieres/${matiereId}/notes-td`),
    enabled: actif(!!matiereId),
  });
}

/** `GET /matieres/{id}/notes-td/{inscriptionId}/historique`: versions, authors and motifs of a row. */
export function useHistoriqueNoteTd(matiereId: string | undefined, inscriptionId: string | undefined) {
  return useQuery({
    queryKey: evaluationsKeys.historiqueTd(matiereId, inscriptionId),
    queryFn: () => api.get<VersionNoteTd[]>(`/matieres/${matiereId}/notes-td/${inscriptionId}/historique`),
    enabled: actif(!!matiereId && !!inscriptionId),
  });
}

/** `GET /matieres/{id}/notes-td/fiche` (F-19 L): blank marking sheet (PDF) the lecturer fills in by hand. */
export async function imprimerFicheNotation(matiereId: string, code: string) {
  const langue = i18n.language.startsWith('en') ? 'en' : 'fr';
  const { blob, name } = await api.download(`/matieres/${matiereId}/notes-td/fiche`, { params: { langue } });
  saveFile(blob, name ?? `fiche-notation-td-${code}.pdf`);
}

/**
 * `PUT /matieres/{id}/notes-td` (F-16 E): several rows in one transaction, all or nothing; each row carries the
 * version of its mark (a row changed meanwhile by someone else gives 409 VERSION_PERIMEE naming its matricule).
 */
export function enregistrerNotesTd(matiereId: string, lignes: LigneLotNotesTd[]) {
  return api.put<LigneNoteTd[]>(`/matieres/${matiereId}/notes-td`, { lignes });
}

/** `POST /matieres/{id}/notes-td/{inscriptionId}/corriger` (F-18 V): correction after validation, with a motif. */
export function corrigerNoteTd(matiereId: string, inscriptionId: string, body: CorrectionNoteTd) {
  return api.post<LigneNoteTd>(`/matieres/${matiereId}/notes-td/${inscriptionId}/corriger`, body);
}

function useActionNotesTd(matiereId: string | undefined, action: 'terminer' | 'valider') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (version: number | undefined) =>
      api.post<GrilleNotesTd>(`/matieres/${matiereId}/notes-td/${action}`, version ? { version } : {}),
    onSuccess: (grille) => client.setQueryData(evaluationsKeys.notesTd(matiereId), grille),
    onSettled: () => client.invalidateQueries({ queryKey: ['notes-td'] }),
  });
}

/** `POST /matieres/{id}/notes-td/terminer` (F-16 E, RG-53): end of the entry, before the printed list. */
export function useTerminerNotesTd(matiereId: string | undefined) {
  return useActionNotesTd(matiereId, 'terminer');
}

/** `POST /matieres/{id}/notes-td/valider` (F-18 V): every mark entered, entry finished. */
export function useValiderNotesTd(matiereId: string | undefined) {
  return useActionNotesTd(matiereId, 'valider');
}

// ─────────────────────────── Sessions and épreuves ───────────────────────────

/** `GET /sessions/{id}` (F-28 L): state, version and actions permitted in that state. */
export function useSessionExamen(sessionId: string | undefined) {
  return useQuery({
    queryKey: evaluationsKeys.session(sessionId),
    queryFn: () => api.get<Session>(`/sessions/${sessionId}`),
    enabled: actif(!!sessionId),
  });
}

/** `GET /sessions/{id}/epreuves` (F-28 L) */
export function useEpreuves(sessionId: string | undefined) {
  return useQuery({
    queryKey: evaluationsKeys.epreuves(sessionId),
    queryFn: () => api.get<Epreuve[]>(`/sessions/${sessionId}/epreuves`),
    enabled: actif(!!sessionId),
  });
}

/** `GET /epreuves/{id}` (F-28 L) */
export function useEpreuve(epreuveId: string | undefined) {
  return useQuery({
    queryKey: evaluationsKeys.epreuve(epreuveId),
    queryFn: () => api.get<Epreuve>(`/epreuves/${epreuveId}`),
    enabled: actif(!!epreuveId),
  });
}

/**
 * Reloads everything a write on an épreuve can change: the épreuve, its copies and marks, the session. The keys are
 * prefixes: the coherence of the numbers and the students without a header (RG-58) are reloaded with them.
 */
function useInvalidateEpreuve() {
  const client = useQueryClient();
  return (epreuve: Pick<Epreuve, 'id' | 'sessionId'> | undefined) =>
    Promise.all([
      client.invalidateQueries({ queryKey: evaluationsKeys.epreuve(epreuve?.id) }),
      client.invalidateQueries({ queryKey: evaluationsKeys.epreuves(epreuve?.sessionId) }),
      client.invalidateQueries({ queryKey: evaluationsKeys.session(epreuve?.sessionId) }),
    ]);
}

/** `PUT /epreuves/{id}/intervalle` (F-20 E): range of numbers stamped on the answer books, general or per formation. */
export function useFixerIntervalle(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  return useMutation({
    mutationFn: (body: Intervalle) => api.put<Epreuve>(`/epreuves/${epreuve?.id}/intervalle`, body),
    onSuccess: () => invalidate(epreuve),
  });
}

/**
 * `PUT /epreuves/{id}/presents` (F-20 E, RG-56): number of students present, read on the attendance sheet, with its
 * optional reference. Compared with the copies and the students allowed to compose (RG-58).
 */
export function useSaisirPresents(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  return useMutation({
    mutationFn: (body: { nombre: number; reference?: string }) =>
      api.put<Epreuve>(`/epreuves/${epreuve?.id}/presents`, { ...body, version: epreuve?.version }),
    onSuccess: () => invalidate(epreuve),
  });
}

// ─────────────────────────── Coherence of the numbers (RG-58) ───────────────────────────

/**
 * `GET /epreuves/{id}/coherence` (F-28 L): registered, allowed to compose, present, copies and linked headers of the
 * épreuve, the four checks and what to do with a copy whose student is unknown. Checked with the strict schema: the
 * answer carries no identity and no anonymity number (invariant 3). `enabled` false: not asked for.
 */
export function useCoherenceEpreuve(epreuveId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: evaluationsKeys.coherence(epreuveId),
    queryFn: async () => CoherenceEpreuveSchema.parse(await api.get<unknown>(`/epreuves/${epreuveId}/coherence`)),
    enabled: actif(!!epreuveId && enabled),
  });
}

/** `GET /sessions/{id}/coherence` (F-28 L): the same numbers and checks for every épreuve of the session (É-12). */
export function useCoherenceSession(sessionId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: evaluationsKeys.coherenceSession(sessionId),
    queryFn: async () =>
      CoherenceEpreuveSchema.array().parse(await api.get<unknown>(`/sessions/${sessionId}/coherence`)),
    enabled: actif(!!sessionId && enabled),
  });
}

/**
 * `GET /epreuves/{id}/sans-en-tete` (F-20 L): students expected at the épreuve who have no linked header, with their
 * inscription for the link. Never an anonymity number (strict schema); refused by the server, before the anonymity is
 * lifted, to whoever entered marks of the épreuve (RG-39). Asked for on demand only.
 */
export function useEtudiantsSansEnTete(epreuveId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: evaluationsKeys.sansEnTete(epreuveId),
    queryFn: async () =>
      EtudiantSansEnTeteSchema.array().parse(await api.get<unknown>(`/epreuves/${epreuveId}/sans-en-tete`)),
    enabled: actif(!!epreuveId && enabled),
  });
}

// ─────────────────────────── É-10 En-têtes de copies ───────────────────────────

/**
 * `GET /epreuves/{id}/copies` (F-20 L): numbers and "has a mark" only for the header operator; the full
 * correspondence is served by the server to the control right (F-20 V) alone.
 */
export function useCopies(epreuveId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: evaluationsKeys.copies(epreuveId),
    queryFn: () => api.get<CopieDetaillee[] | CopieMasquee[]>(`/epreuves/${epreuveId}/copies`),
    enabled: actif(!!epreuveId && enabled),
  });
}

/** True if the copies served are the full correspondence (control right). */
export const estDetaillee = (copie: CopieDetaillee | CopieMasquee): copie is CopieDetaillee => 'id' in copie;

/** `GET /epreuves/{id}/inscrits?matricule=` (F-20 E): students of the matière matching the typed matricule. */
export function useInscritsEpreuve(epreuveId: string | undefined, matricule: string) {
  return useQuery({
    queryKey: evaluationsKeys.inscrits(epreuveId, matricule),
    queryFn: () => api.get<InscritEpreuve[]>(`/epreuves/${epreuveId}/inscrits`, { params: { matricule } }),
    enabled: actif(!!epreuveId && matricule.trim().length >= 3),
    staleTime: 60_000,
  });
}

/** `POST /epreuves/{id}/copies` (F-20 E): one copy header; the answer shows only that header (RG-39). */
export function useSaisirEnTete(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: EnTeteSaisie) => api.post<EnTeteSaisi>(`/epreuves/${epreuve?.id}/copies`, body),
    onSuccess: () =>
      Promise.all([invalidate(epreuve), client.invalidateQueries({ queryKey: evaluationsKeys.copies(epreuve?.id) })]),
  });
}

/** `POST /copies/{id}/annuler` (F-20 V): cancels a wrong association, with a motif; nothing is deleted. */
export function useAnnulerCopie(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ copie, motif }: { copie: CopieDetaillee; motif: string }) =>
      api.post<CopieDetaillee>(`/copies/${copie.id}/annuler`, { motif, version: copie.version }),
    onSuccess: () =>
      Promise.all([invalidate(epreuve), client.invalidateQueries({ queryKey: evaluationsKeys.copies(epreuve?.id) })]),
  });
}

/** Error raised when the matricule typed for a link is not among the students of the semester. */
export class MatriculeIntrouvable extends Error {}

/**
 * `POST /copies/{id}/rattacher` (F-20 V): links a header with an unknown matricule to a student, with a motif. The
 * route expects the inscription: it is the one of the student chosen among those without a header (`inscriptionId`,
 * RG-58), or it is looked up by matricule in the students of the semester (`GET /autorisations`, F-15 L).
 */
export function useRattacherCopie(epreuve: Epreuve | undefined, anneeId: string | undefined) {
  const invalidate = useInvalidateEpreuve();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      copie,
      inscriptionId,
      matricule = '',
      motif,
    }: {
      copie: CopieDetaillee;
      inscriptionId?: string;
      matricule?: string;
      motif: string;
    }) => {
      let cible = inscriptionId;
      if (!cible) {
        const { elements } = await api.get<Autorisations>('/autorisations', {
          params: { annee: anneeId, semestre: epreuve?.semestre },
        });
        const inscription = elements.find((e) => e.matricule.toUpperCase() === matricule.trim().toUpperCase());
        if (!inscription) throw new MatriculeIntrouvable(matricule);
        cible = inscription.inscriptionId;
      }
      return api.post<CopieDetaillee>(`/copies/${copie.id}/rattacher`, {
        inscriptionId: cible,
        motif,
        version: copie.version,
      });
    },
    onSuccess: () =>
      Promise.all([invalidate(epreuve), client.invalidateQueries({ queryKey: evaluationsKeys.copies(epreuve?.id) })]),
  });
}

/** `POST /epreuves/{id}/terminer-en-tetes` (F-20 E, RG-53): orders the anonymity – matricule – name list. */
export function useTerminerEnTetes(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  return useMutation({
    mutationFn: () => api.post<Epreuve>(`/epreuves/${epreuve?.id}/terminer-en-tetes`, { version: epreuve?.version }),
    onSuccess: () => invalidate(epreuve),
  });
}

/**
 * `POST /epreuves/{id}/renvoyer-saisie` (F-25 V, RG-60): the head of examinations sends the header entry or the
 * marks entry back to its operator, with a reason; the other operator keeps their validation.
 */
export function useRenvoyerOperateur(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  return useMutation({
    mutationFn: (d: { cible: 'EN_TETES' | 'NOTES'; motif: string }) =>
      api.post<Epreuve>(`/epreuves/${epreuve?.id}/renvoyer-saisie`, { ...d, version: epreuve?.version }),
    onSuccess: () => invalidate(epreuve),
  });
}

/** `POST /epreuves/{id}/pointage-associations` (F-25 E): associations checked against the printed list (RG-31). */
export function usePointageAssociations(epreuve: Epreuve | undefined) {
  const invalidate = useInvalidateEpreuve();
  return useMutation({
    mutationFn: (reference?: string) =>
      api.post<Epreuve>(`/epreuves/${epreuve?.id}/pointage-associations`, {
        ...(reference ? { reference } : {}),
        version: epreuve?.version,
      }),
    onSuccess: () => invalidate(epreuve),
  });
}

// ─────────────────────────── É-11 Notes d'examen ───────────────────────────

/**
 * `GET /epreuves/{id}/notes` (F-23 L): grid by anonymity number. The answer is checked with the strict
 * `VueNotesSchema`: an identity field sent by mistake makes it fail, so this screen never holds one (invariant 3).
 * `enabled` false: not asked for (account without F-23).
 */
export function useNotesEpreuve(epreuveId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: evaluationsKeys.notes(epreuveId),
    queryFn: async () => {
      const vue = VueNotesSchema.parse(await api.get<unknown>(`/epreuves/${epreuveId}/notes`));
      return {
        ...vue,
        copies: [...vue.copies].sort((a, b) =>
          a.numeroAnonymat.localeCompare(b.numeroAnonymat, undefined, { numeric: true }),
        ),
      };
    },
    enabled: actif(!!epreuveId && enabled),
  });
}

/** `PUT /copies/{id}/note` (F-23 E): enters or corrects an exam mark (new version, motif from version 1 on). */
export function enregistrerNoteExamen(copieId: string, body: SaisieNote) {
  return api.put<CopieAnonyme>(`/copies/${copieId}/note`, body);
}

/** Reloads the grid and counters of an épreuve after marks were saved. */
export function useRechargerNotes() {
  const client = useQueryClient();
  return (epreuveId: string | undefined) => client.invalidateQueries({ queryKey: evaluationsKeys.notes(epreuveId) });
}

/** `POST /epreuves/{id}/terminer-notes` (F-23 E, RG-53): orders the anonymity – mark list. */
export function useTerminerNotes(epreuveId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (version?: number) =>
      api.post<Epreuve>(`/epreuves/${epreuveId}/terminer-notes`, version ? { version } : {}),
    onSuccess: (epreuve) => {
      client.setQueryData(evaluationsKeys.epreuve(epreuveId), epreuve);
      return client.invalidateQueries({ queryKey: evaluationsKeys.notes(epreuveId) });
    },
  });
}

// ─────────────────────────── É-12 Contrôle et levée d'anonymat ───────────────────────────

/** `POST /epreuves/{id}/pointage-notes` (F-25 V): marks checked against the teacher's report sheet (RG-31). */
export function usePointageNotes() {
  const invalidate = useInvalidateEpreuve();
  return useMutation({
    mutationFn: ({ epreuve, referenceFicheReport }: { epreuve: Epreuve; referenceFicheReport: string }) =>
      api.post<Epreuve>(`/epreuves/${epreuve.id}/pointage-notes`, { referenceFicheReport, version: epreuve.version }),
    onSuccess: (_, { epreuve }) => invalidate(epreuve),
  });
}

/**
 * `POST /epreuves/{id}/lever-anonymat` (F-26 E): lifts the anonymity of one checked épreuve with both checks done,
 * with a motif and the confirmation "LEVER" (always this word, whatever the language of the screen); the session
 * goes to ANONYMAT_LEVE with its last épreuve. Returns the session and, per épreuve, the copies linked or not.
 */
export function useLeverAnonymatEpreuve() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ epreuve, motif }: { epreuve: Epreuve; motif: string }) =>
      api.post<LeveeAnonymatResultat>(`/epreuves/${epreuve.id}/lever-anonymat`, {
        motif,
        confirmation: 'LEVER',
        version: epreuve.version,
      }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['sessions'] }),
        client.invalidateQueries({ queryKey: ['epreuves'] }),
        // The header shows the session state from the dashboard (test report 6.33-b).
        client.invalidateQueries({ queryKey: ['tableau-de-bord'] }),
      ]),
  });
}

/**
 * Session transitions of É-12: mark one épreuve (or all) checked, send it back to entry with a motif (F-25 V),
 * lift the anonymity of the session (F-26 E, typed confirmation "LEVER").
 */
export function useTransitionsSession(sessionId: string | undefined) {
  const client = useQueryClient();
  const onSuccess = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['sessions'] }),
      client.invalidateQueries({ queryKey: ['epreuves'] }),
      client.invalidateQueries({ queryKey: ['tableau-de-bord'] }),
    ]);
  return {
    controler: useMutation({
      mutationFn: (body: { epreuveId?: string; version?: number }) =>
        api.post<Session>(`/sessions/${sessionId}/controler`, body),
      onSuccess,
    }),
    renvoyer: useMutation({
      mutationFn: (body: { epreuveId?: string; motif: string; version?: number }) =>
        api.post<Session>(`/sessions/${sessionId}/renvoyer-saisie`, body),
      onSuccess,
    }),
    lever: useMutation({
      mutationFn: (body: { motif: string; version?: number }) =>
        api.post<LeveeAnonymatResultat>(`/sessions/${sessionId}/lever-anonymat`, { ...body, confirmation: 'LEVER' }),
      onSuccess,
    }),
  };
}
