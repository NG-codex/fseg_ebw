import type { Epreuve, InscritEpreuve } from '@fseg/contrats';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { useInscritsEpreuve, useSaisirEnTete } from '../../api/evaluations';
import { horsPlages, memeNumero, signalementsCopie, type SignalementEnTete } from './controlesEnTete';

/** Header just saved, kept on this workstation only: number and flags, never the student (criterion 9). */
export type EnTeteRecent = { numeroAnonymat: string; signalements: SignalementEnTete[] };

/** Outcome shown under the entry card (mockup V28): refusals in red, flags in orange or red. */
export type Retour =
  | { type: 'refus'; messages: string[] }
  | { type: 'enregistre'; numeroAnonymat: string; matricule: string; signalements: SignalementEnTete[] };

/**
 * Keyboard entry of one copy header (É-10, RG-39): number → Enter → matricule → Enter shows the student to compare
 * with the handwritten name → Enter saves and goes back to the number. Duplicate numbers and students who already
 * have a number are refused before saving; unauthorised students, unknown matricules and numbers outside the range
 * are saved and flagged.
 */
export function useSaisieEnTete(epreuve: Epreuve | undefined, numerosPris: string[]) {
  const { t } = useTranslation();
  const [numero, setNumero] = useState('');
  const [matricule, setMatricule] = useState('');
  /** Matricule whose student is displayed (looked up on the first Enter). */
  const [recherche, setRecherche] = useState('');
  const [retour, setRetour] = useState<Retour | null>(null);
  const [recents, setRecents] = useState<EnTeteRecent[]>([]);
  const champNumero = useRef<HTMLInputElement>(null);
  const champMatricule = useRef<HTMLInputElement>(null);
  const candidatQuery = useInscritsEpreuve(epreuve?.id, recherche);
  const enregistrer = useSaisirEnTete(epreuve);

  const matriculeNormalise = matricule.trim().toUpperCase();
  const identification = recherche !== '' && recherche === matriculeNormalise && candidatQuery.isSuccess;
  const candidat: InscritEpreuve | null = identification
    ? (candidatQuery.data.find((c) => c.matricule.toUpperCase() === matriculeNormalise) ?? null)
    : null;
  const horsPlage = numero.trim() !== '' && !!epreuve && horsPlages(numero.trim(), epreuve.intervalles);

  const refuser = (messages: string[]) => setRetour({ type: 'refus', messages });

  /** Enter on the number: duplicate refused at once (criterion 2), then the matricule. */
  const validerNumero = () => {
    const n = numero.trim();
    if (n === '') return;
    if (numerosPris.some((p) => memeNumero(p, n))) {
      refuser([t('e10.refus.numeroPris', { numero: n })]);
      champNumero.current?.select();
      return;
    }
    setRetour(null);
    champMatricule.current?.focus();
  };

  const recommencer = () => {
    setNumero('');
    setMatricule('');
    setRecherche('');
    champNumero.current?.focus();
  };

  const sauvegarder = async () => {
    const n = numero.trim();
    try {
      const resultat = await enregistrer.mutateAsync({ numeroAnonymat: n, matricule: matriculeNormalise });
      const signalements = signalementsCopie(resultat);
      setRetour({ type: 'enregistre', numeroAnonymat: n, matricule: matriculeNormalise, signalements });
      setRecents((r) => [{ numeroAnonymat: resultat.numeroAnonymat, signalements }, ...r].slice(0, 5));
      recommencer();
    } catch (e) {
      refuser([errorMessage(e)]);
    }
  };

  /** Enter on the matricule: first shows the student, then saves (second Enter). */
  const validerMatricule = () => {
    if (numero.trim() === '') {
      champNumero.current?.focus();
      return;
    }
    if (matriculeNormalise === '') return;
    if (!identification) {
      setRecherche(matriculeNormalise);
      return;
    }
    if (numerosPris.some((p) => memeNumero(p, numero))) {
      refuser([t('e10.refus.numeroPris', { numero: numero.trim() })]);
      return;
    }
    if (candidat?.aDejaUneCopie) {
      refuser([t('e10.refus.dejaAssocie', { matricule: candidat.matricule })]);
      return;
    }
    void sauvegarder();
  };

  return {
    numero,
    matricule,
    setNumero: (v: string) => {
      setNumero(v);
      if (retour?.type === 'refus') setRetour(null);
    },
    setMatricule,
    champNumero,
    champMatricule,
    validerNumero,
    validerMatricule,
    recherchePending: recherche !== '' && recherche === matriculeNormalise && candidatQuery.isFetching,
    identification,
    candidat,
    horsPlage,
    enregistrement: enregistrer.isPending,
    retour,
    recents,
  };
}
