import { Autocomplete } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEtudiants } from '../../api/etudiants';
import { useAnnee } from '../../context/annee';
import { nomComplet } from '../e07-inscriptions/libelles';

type Props = {
  value: string;
  onChange: (libelle: string) => void;
  /** A student registered for the year was chosen: a request is filed on the inscription of the session's year. */
  onSelect: (inscriptionId: string, libelle: string) => void;
  error?: string;
};

/**
 * "Étudiant" field of the request form: search by matricule or name among the students registered for the year of
 * the screen (the published sessions offered belong to that year; the server checks it, `erreurs.requete.autreAnnee`).
 */
export function ChampEtudiantRequete({ value, onChange, onSelect, error }: Props) {
  const { t } = useTranslation();
  const { annee } = useAnnee();
  const [debounced] = useDebouncedValue(value, 300);
  const q = debounced.trim();
  const { data } = useEtudiants({ q, annee: annee?.id, taille: 20 }, q.length >= 2);
  const options = useMemo(
    () =>
      new Map<string, string>(
        (q.length >= 2 ? (data?.elements ?? []) : []).flatMap((hit) =>
          hit.inscription
            ? [[`${hit.matricule} - ${nomComplet(hit)} (${hit.inscription.formation})`, hit.inscription.id] as const]
            : [],
        ),
      ),
    [data, q],
  );
  return (
    <Autocomplete
      label={t('e16.nouvelle.etudiant')}
      placeholder={t('e16.nouvelle.etudiantAide')}
      withAsterisk
      value={value}
      onChange={onChange}
      data={[...options.keys()]}
      filter={({ options: o }) => o}
      onOptionSubmit={(libelle) => {
        const inscriptionId = options.get(libelle);
        if (inscriptionId) onSelect(inscriptionId, libelle);
      }}
      error={error}
    />
  );
}
