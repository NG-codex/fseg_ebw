import { Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { isMotifValid } from '../../components/motif';
import classes from './PageNotesExamen.module.css';
import type { DemandeMotif } from './useDemandeMotif';

type Props = {
  demande: DemandeMotif | null;
  /** Motif proposed when the modal opens ("Écart fiche de report n° …", É-12 criterion 5). */
  motifPropose?: string;
};

/**
 * Correction of saved marks (É-09, É-11, É-12): old and new values, mandatory motif (at least 10 characters);
 * every correction becomes a new version of the mark, kept in the journal (invariant 1).
 */
export function FenetreCorrections({ demande, motifPropose = '' }: Props) {
  const { t } = useTranslation();
  const [motif, setMotif] = useState(motifPropose);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const opened = demande !== null;

  useEffect(() => {
    if (opened) {
      setMotif(motifPropose);
      setTouched(false);
      setError(null);
    }
  }, [opened, motifPropose]);

  const submit = async () => {
    setTouched(true);
    if (!demande || !isMotifValid(motif)) return;
    setSubmitting(true);
    setError(null);
    try {
      await demande.enregistrer(motif.trim());
      demande.terminer(true);
    } catch (e) {
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  const count = demande?.corrections.length ?? 0;
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={() => demande?.terminer(false)}
      title={t('e11.correction.titre', { count })}
      size="md"
      dirty={motif.trim() !== motifPropose.trim()}
      onSubmit={() => void submit()}
      submitLabel={t('e11.correction.enregistrer')}
      submitting={submitting}
      error={error}
    >
      <Text size="sm" c="dimmed">
        {t('e11.correction.texte')}
      </Text>
      <ul className={classes.corrections} aria-label={t('e11.correction.liste')}>
        {demande?.corrections.map((c) => (
          <li key={c.cle}>
            <span className={classes.correctionLabel}>{c.libelle}</span>
            <span className={classes.correctionAvant}>{c.avant || '—'}</span>
            <Icon name="arrow_forward" size={16} color="var(--fseg-ink-secondary)" />
            <span className={classes.correctionApres}>{c.apres || '—'}</span>
          </li>
        ))}
      </ul>
      <ChampMotif
        value={motif}
        data-autofocus
        onChange={(e) => setMotif(e.currentTarget.value)}
        error={touched && !isMotifValid(motif) ? t('erreurs.champ.motifCourt') : undefined}
      />
    </FenetreFormulaire>
  );
}
