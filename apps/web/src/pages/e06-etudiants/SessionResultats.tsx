import { useTranslation } from 'react-i18next';
import type { AnneeResultatsFiche, LigneResultatFiche } from '../../api/etudiants';
import { Banner } from '../../components/Banner';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount, formatDateTime, formatNote, localized } from '../../i18n/formats';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';
import { TableNotes } from './TableNotes';

type Session = AnneeResultatsFiche['sessions'][number];

const tonStatut = (s: LigneResultatFiche['statut']) =>
  s === 'VALIDE' ? 'success' : s === 'NON_VALIDE' ? 'danger' : 'neutral';

/** One session of the marks and results tab: subjects, then UE, semester and year lines, then exam marks. */
export function SessionResultats({ annee, session: s }: { annee: string; session: Session }) {
  const { t } = useTranslation();
  const matieres = s.resultats.filter((r) => r.niveau === 'MATIERE');
  const syntheses = s.resultats.filter((r) => r.niveau !== 'MATIERE');
  return (
    <PanneauOnglet
      titre={t('e06.resultats.sessionLibelle', { annee, n: s.semestre, type: t(`e06.resultats.types.${s.type}`) })}
      aide={
        s.execution
          ? t('e06.resultats.execution', { reference: s.execution.reference, le: formatDateTime(s.execution.le) })
          : t('e06.resultats.nonCalculee')
      }
      action={s.retenue ? <StatusBadge tone="warning">{t('e06.resultats.retenus')}</StatusBadge> : undefined}
    >
      {s.retenue && (
        <Banner tone="warning">
          {t(`e06.resultats.retenue.${s.retenue.motif}`, {
            montant: s.retenue.montantDu !== null ? formatAmount(s.retenue.montantDu) : '-',
          })}
          {s.masque ? ` ${t('e06.resultats.masques')}` : ''}
        </Banner>
      )}
      {matieres.length > 0 && (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.resultats.matiere')}</th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.noteTd')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.noteExamen')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.noteFinale')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.noteDeliberee')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.credits')}
                </th>
                <th scope="col">{t('e06.resultats.statut')}</th>
              </tr>
            </thead>
            <tbody>
              {matieres.map((r) => (
                <tr key={r.referenceId}>
                  <td>
                    <span className="fseg-code">{r.code}</span> {localized(r.intitule ?? '', r.intituleEn)}
                  </td>
                  <td className={classes.droite}>{formatNote(r.noteTd)}</td>
                  <td className={classes.droite}>{formatNote(r.noteExamen)}</td>
                  <td className={classes.droite}>{formatNote(r.noteCalculee)}</td>
                  <td className={classes.droite}>{formatNote(r.noteDeliberee)}</td>
                  <td className={classes.droite}>{formatNote(r.creditsAcquis)}</td>
                  <td>
                    {r.statut && (
                      <StatusBadge tone={tonStatut(r.statut)}>{t(`e06.resultats.statuts.${r.statut}`)}</StatusBadge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {syntheses.length > 0 && (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.resultats.synthese')}</th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.moyenne')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.resultats.creditsAcquis')}
                </th>
                <th scope="col">{t('e06.resultats.mention')}</th>
                <th scope="col">{t('e06.resultats.statut')}</th>
              </tr>
            </thead>
            <tbody>
              {syntheses.map((r) => (
                <tr key={`${r.niveau}-${r.referenceId}`}>
                  <td>
                    {r.niveau === 'UE' ? (
                      <>
                        <span className="fseg-code">{r.code}</span> {localized(r.intitule ?? '', r.intituleEn)}
                      </>
                    ) : (
                      t(`e06.resultats.niveaux.${r.niveau}`)
                    )}
                  </td>
                  <td className={classes.droite}>{formatNote(r.noteDeliberee ?? r.noteCalculee)}</td>
                  <td className={classes.droite}>
                    {formatNote(r.creditsAcquis)}
                    {r.credits ? ` / ${formatNote(r.credits)}` : ''}
                  </td>
                  <td>{r.mention ?? ''}</td>
                  <td>
                    {r.statut && (
                      <StatusBadge tone={tonStatut(r.statut)}>{t(`e06.resultats.statuts.${r.statut}`)}</StatusBadge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {s.notesExamen.length > 0 && <TableNotes notes={s.notesExamen} entete={t('e06.resultats.noteExamen')} />}
    </PanneauOnglet>
  );
}
