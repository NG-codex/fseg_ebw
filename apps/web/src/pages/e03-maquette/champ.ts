import type { UseFormReturnType } from '@mantine/form';
import type { TFunction } from 'i18next';

/** A Zod message of @fseg/contrats is a translation key; a default Zod message (English sentence) is not. */
const CLE = /^[\w-]+(\.[\w-]+)+$/;

/** Translated text of a validation message: its key, or a generic text when the schema gave no key. */
export function messageErreur(message: unknown, t: TFunction): string {
  const texte = String(message);
  return t(CLE.test(texte) ? texte : 'e03.erreurs.invalide');
}

/**
 * Mantine props of a form field, with the error translated: the Zod schemas of @fseg/contrats carry translation
 * keys as messages (`erreurs.champ.obligatoire`, `erreurs.maquette.ponderation`).
 */
export function champ<V>(
  form: UseFormReturnType<V>,
  path: Parameters<UseFormReturnType<V>['getInputProps']>[0],
  t: TFunction,
  options?: { type?: 'input' | 'checkbox' },
) {
  const props = form.getInputProps(path, options);
  return { ...props, error: props.error ? messageErreur(props.error, t) : undefined };
}
