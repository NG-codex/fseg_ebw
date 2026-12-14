import type { CopieDetaillee, Epreuve } from '@fseg/contrats';
import { SegmentedControl, TextInput } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { enregistrerNoteExamen, useRechargerNotes } from '../../api/evaluations';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { isMotifValid } from '../../components/motif';
import { normalizeNote, validateNote } from '../../components/noteValidation';
import { notifySuccess } from '../../components/notifications';
import { formatNote } from '../../i18n/formats';
import { formatSaisie } from '../e11-notes-examen/saisieNotes';
import classes from './PageControle.module.css';

type Props = { epreuve: Epreuve; copie: CopieDetaillee; onClose: () => void };

/**
 * Correction of an exam mark by the examinations officer (fiche É-12, criteria 3 and 5): new version with a motif,
 * proposed as « Écart fiche de report n° … » when the report sheet is known. Nothing is overwritten (invariant 1).
 */
export function FenetreCorrectionNote({ epreuve, copie, onClose }: Props) {
  const { t } = useTranslation();
  const recharger = useRechargerNotes();
  const client = useQueryClient();
  const [presence, setPresence] = useState<'PRESENT' | 'ABSENT'>(copie.absent ? 'ABSENT' : 'PRESENT');
  const [note, setNote] = useState(formatSaisie(copie.note));
  const [motif, setMotif] = useState(
    t('e12.correction.motifPropose', { reference: epreuve.notesPointees?.referenceFicheReport ?? '' }).trimEnd(),
  );
  const [tente, setTente] = useState(false);
  const enregistrer = useMutation({
    mutationFn: () =>
      enregistrerNoteExamen(copie.id, {
        absent: presence === 'ABSENT',
        note: presence === 'ABSENT' ? null : normalizeNote(note),
        version: copie.versionNote,
        motif: motif.trim(),
      }),
    onSuccess: async () => {
      await Promise.all([
        recharger(epreuve.id),
        client.invalidateQueries({ queryKey: ['epreuves', epreuve.id] }),
        client.invalidateQueries({ queryKey: ['sessions', epreuve.sessionId] }),
      ]);
      notifySuccess(t('e12.correction.faite', { numero: copie.numeroAnonymat }));
      onClose();
    },
  });

  const erreurNote =
    presence === 'ABSENT' ? null : note.trim() === '' ? t('erreurs.champ.obligatoire') : validateNote(note);
  const avant = copie.absent ? t('e11.presence.ABSENT') : formatNote(copie.note) || '—';

  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      size="md"
      title={t('e12.correction.titre', { numero: copie.numeroAnonymat })}
      dirty
      submitLabel={t('e12.correction.enregistrer')}
      submitting={enregistrer.isPending}
      error={enregistrer.error}
      onSubmit={() => {
        setTente(true);
        if (erreurNote || !isMotifValid(motif)) return;
        enregistrer.mutate();
      }}
    >
      <p className={classes.ligne}>{t('e12.correction.avant', { note: avant, version: copie.versionNote })}</p>
      <SegmentedControl
        value={presence}
        onChange={(v) => setPresence(v === 'ABSENT' ? 'ABSENT' : 'PRESENT')}
        data={[
          { value: 'PRESENT', label: t('e11.presence.PRESENT') },
          { value: 'ABSENT', label: t('e11.presence.ABSENT') },
        ]}
      />
      <TextInput
        label={t('e12.correction.note')}
        value={presence === 'ABSENT' ? '' : note}
        onChange={(e) => setNote(e.currentTarget.value)}
        disabled={presence === 'ABSENT'}
        inputMode="decimal"
        withAsterisk={presence === 'PRESENT'}
        data-autofocus
        error={tente ? erreurNote : undefined}
      />
      <ChampMotif
        value={motif}
        onChange={(e) => setMotif(e.currentTarget.value)}
        error={tente && !isMotifValid(motif) ? t('erreurs.champ.motifCourt') : undefined}
      />
    </FenetreFormulaire>
  );
}
