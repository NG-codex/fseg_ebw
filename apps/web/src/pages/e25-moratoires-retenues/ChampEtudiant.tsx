import { Autocomplete } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEtudiants } from '../../api/etudiants';
import { useAnnee } from '../../context/annee';
import { libelleEtudiant } from '../e07-inscriptions/libelles';

type Props = {
  value: string;
  onChange: (libelle: string) => void;
  /** A student registered for the year was chosen (moratoriums apply to an inscription). */
  onSelect: (inscriptionId: string, libelle: string) => void;
  error?: string;
};

/** "Étudiant" field of the moratorium form: search by matricule or name among the students registered for the year. */
export function ChampEtudiant({ value, onChange, onSelect, error }: Props) {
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
            ? [[`${libelleEtudiant(hit)} (${hit.inscription.formation})`, hit.inscription.id] as const]
            : [],
        ),
      ),
    [data, q],
  );
  return (
    <Autocomplete
      label={t('e25.nouveau.etudiant')}
      placeholder={t('e07.recherche.placeholder')}
      withAsterisk
      data-autofocus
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
