import { Tooltip } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { formatDate, formatNote } from '../../i18n/formats';
import type { StatutResultat } from './format';
import classes from './resultats.module.css';

type Props = {
  noteCalculee: string | null;
  noteDeliberee: string | null;
  /** Date of the jury decision, when the server gives it (matière view). */
  dateJury?: string | null;
  statut: StatutResultat | null;
  parCompensation?: boolean;
};

/**
 * Value produced by the engine (invariant 6, nothing recomputed here): the deliberated mark is shown in green
 * with the gavel, the calculated mark stays readable in the tooltip (É-14, criterion 2); absent « AB »,
 * not validated in red, « (C) » for a matière acquired by compensation (RG-05).
 */
export function NoteResultat({ noteCalculee, noteDeliberee, dateJury = null, statut, parCompensation = false }: Props) {
  const { t } = useTranslation();
  if (statut === 'ABSENT') return <span className={`${classes.note} ${classes.absent}`}>{t('e14.codes.AB')}</span>;
  const valeur = noteDeliberee ?? noteCalculee;
  if (valeur === null) return <span className={`${classes.note} ${classes.absent}`}>—</span>;
  const rouge = statut === 'NON_VALIDE' && !parCompensation;
  const texte = (
    <span className={`${classes.note} ${noteDeliberee ? classes.deliberee : rouge ? classes.nonValidee : ''}`}>
      {formatNote(valeur)}
      {parCompensation && <span className={classes.compensation}>{t('e14.codes.C')}</span>}
      {noteDeliberee && <Icon name="gavel" size={16} />}
    </span>
  );
  if (!noteDeliberee) return texte;
  const calculee = formatNote(noteCalculee) || '—';
  const jury = dateJury ? t('e14.note.jury', { date: formatDate(dateJury) }) : t('e14.note.jurySansDate');
  return (
    <Tooltip
      multiline
      maw={280}
      label={
        <>
          {jury}
          <br />
          {t('e14.note.calculee', { note: calculee })}
        </>
      }
    >
      <span tabIndex={0} aria-label={t('e14.note.aria', { note: formatNote(valeur), calculee, jury })}>
        {texte}
      </span>
    </Tooltip>
  );
}
