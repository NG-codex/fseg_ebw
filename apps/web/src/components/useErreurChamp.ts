import { useEffect, useRef, type ReactNode } from 'react';
import { ApiError, errorMessage } from '../api/client';

/**
 * Server field name (`champ` of the error, name in the request) → form field name. A table, or a function returning
 * the form name (or null: the field is not on the form).
 */
export type CorrespondanceChamps = Record<string, string> | ((champServeur: string) => string | null | undefined);

/** What is needed of a Mantine form (`useForm`). */
export interface FormulaireCible {
  getValues(): unknown;
  setFieldError(path: string, error: ReactNode): void;
}

function existe(valeurs: unknown, chemin: string) {
  let courant: unknown = valeurs;
  for (const cle of chemin.split('.')) {
    if (courant === null || typeof courant !== 'object' || !(cle in courant)) return false;
    courant = (courant as Record<string, unknown>)[cle];
  }
  return true;
}

/**
 * Form field named by a server error, or null. The name is translated by `champs` when given, otherwise taken as is;
 * a name not found on the form is tried without its leading parts ("parametres.seuil" → "seuil").
 */
export function champDuFormulaire(error: unknown, valeurs: unknown, champs?: CorrespondanceChamps): string | null {
  if (!(error instanceof ApiError) || !error.champ) return null;
  const serveur = error.champ;
  const nom = typeof champs === 'function' ? champs(serveur) : champs && serveur in champs ? champs[serveur] : serveur;
  if (!nom) return null;
  const parties = nom.split('.');
  for (let i = 0; i < parties.length; i++) {
    const chemin = parties.slice(i).join('.');
    if (existe(valeurs, chemin)) return chemin;
  }
  return null;
}

/**
 * Puts the message of a server error under the form field it names (`champ`: duplicate code, invalid value…), once
 * per error. `rattache` is true when a field took the message: the banner of the modal then only says to correct it.
 */
export function useErreurChamp(form: FormulaireCible | undefined, error: unknown, champs?: CorrespondanceChamps) {
  const champ = form ? champDuFormulaire(error, form.getValues(), champs) : null;
  const traitee = useRef<unknown>(null);
  useEffect(() => {
    if (!form || !champ || traitee.current === error) return;
    traitee.current = error;
    form.setFieldError(champ, errorMessage(error));
  }, [form, champ, error]);
  return { champ, rattache: champ !== null };
}
