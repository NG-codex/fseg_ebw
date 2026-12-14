import type { VersionNoteTd } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useHistoriqueNoteTd } from '../../api/evaluations';
import { formatDate, formatNote } from '../../i18n/formats';
import classes from './PageNotesTd.module.css';

type Props = { matiereId: string; inscriptionId: string; ccSeul: boolean };

/** Versions of a TD row (`GET …/historique`), shown in the tooltip of its version: value, author, date, motif. */
export function HistoriqueLigneTd({ matiereId, inscriptionId, ccSeul }: Props) {
  const { t } = useTranslation();
  const { data: versions, isLoading } = useHistoriqueNoteTd(matiereId, inscriptionId);
  const valeur = (v: VersionNoteTd) =>
    ccSeul
      ? formatNote(v.controleContinu)
      : `${formatNote(v.presenceParticipation)} + ${formatNote(v.controleContinu)} = ${formatNote(v.total)}`;
  if (isLoading) return <span>{t('commun.etats.chargement')}</span>;
  return (
    <ul className={classes.historique}>
      {(versions ?? []).map((v) => (
        <li key={v.version}>
          <strong>{t('e09.historique.version', { n: v.version })}</strong>
          {' · '}
          {valeur(v)}
          {v.auteur && ` · ${v.auteur}`}
          {' · '}
          {formatDate(v.le)}
          {v.importee && ` · ${t('e09.historique.importee')}`}
          {v.motif && <em>{` · ${v.motif}`}</em>}
        </li>
      ))}
    </ul>
  );
}
