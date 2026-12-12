import { Autocomplete, Group, Text } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEtudiants } from '../../api/etudiants';
import { Icon } from '../../components/Icon';
import { useAnnee } from '../../context/annee';
import { libelleEtudiant } from './libelles';
import classes from './PageInscriptions.module.css';

type Props = {
  /** Label of the student shown (detail page), kept in the field. */
  selection?: string;
  /** Student registered for the year: open the situation. */
  onInscription: (inscriptionId: string) => void;
  /** Student not registered for the year: offered only to accounts that can register (F-11 E). */
  onNonInscrit?: (etudiantId: string) => void;
  /** Text right of the field. */
  hint?: string;
};

/** Quick search by matricule or name with autocompletion (É-07, top of the screen). */
export function RechercheEtudiant({ selection, onInscription, onNonInscrit, hint }: Props) {
  const { t } = useTranslation();
  const { annee, label } = useAnnee();
  const [value, setValue] = useState(selection ?? '');
  useEffect(() => setValue(selection ?? ''), [selection]);
  const [debounced] = useDebouncedValue(value, 300);
  const query = debounced === selection ? '' : debounced;
  const q = query.trim();
  const { data } = useEtudiants({ q, annee: annee?.id, taille: 20 }, q.length >= 2);
  const hits = useMemo(
    () => new Map((q.length >= 2 ? (data?.elements ?? []) : []).map((hit) => [libelleEtudiant(hit), hit])),
    [data, q],
  );

  return (
    <section aria-label={t('e07.recherche.aria')} className={classes.searchCard}>
      <Autocomplete
        className={classes.searchField}
        aria-label={t('e07.recherche.libelle')}
        placeholder={t('e07.recherche.placeholder')}
        leftSection={<Icon name="search" size={20} color="var(--fseg-ink-secondary)" />}
        value={value}
        onChange={setValue}
        data={[...hits.entries()].map(([key, hit]) => ({ value: key, disabled: !hit.inscription && !onNonInscrit }))}
        filter={({ options }) => options}
        limit={20}
        onOptionSubmit={(key) => {
          const hit = hits.get(key);
          if (hit?.inscription) onInscription(hit.inscription.id);
          else if (hit) onNonInscrit?.(hit.id);
        }}
        renderOption={({ option }) => {
          const hit = hits.get(option.value);
          return (
            <Group justify="space-between" wrap="nowrap" gap="md" w="100%">
              <Text size="sm" fw={600}>
                {option.value}
              </Text>
              <Text size="xs" c="dimmed">
                {hit?.inscription ? hit.inscription.formation : t('e07.recherche.nonInscrit', { annee: label })}
              </Text>
            </Group>
          );
        }}
      />
      <span className={classes.hint}>{hint ?? t('e07.recherche.aide')}</span>
    </section>
  );
}
