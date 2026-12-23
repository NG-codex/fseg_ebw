import { useTranslation } from 'react-i18next';
import type { AnneeResultatsFiche } from '../../api/etudiants';
import { formatNote, localized } from '../../i18n/formats';
import classes from './e06.module.css';

/** Marks of a year (TD) or of a session (exam, anonymity lifted), current versions only. */
export function TableNotes({ notes, entete }: { notes: AnneeResultatsFiche['notesTd']; entete: string }) {
  const { t } = useTranslation();
  return (
    <div className={classes.tableCadre}>
      <table className={classes.table}>
        <thead>
          <tr>
            <th scope="col">{t('e06.resultats.matiere')}</th>
            <th scope="col" className={classes.droite}>
              {entete}
            </th>
          </tr>
        </thead>
        <tbody>
          {notes.map((n) => (
            <tr key={n.matiereId}>
              <td>
                <span className="fseg-code">{n.code}</span> {localized(n.intitule, n.intituleEn)}
              </td>
              <td className={classes.droite}>
                {n.presence === 'ABSENT' ? t('e06.resultats.absent') : formatNote(n.note)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
