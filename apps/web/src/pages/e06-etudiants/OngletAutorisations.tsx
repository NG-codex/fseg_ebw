import type { LigneAutorisation } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount } from '../../i18n/formats';
import { mentions } from '../e08-autorisations/mentions';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/**
 * Exam authorisation tab (RG-08, RG-09, F-14): for the open year, each semester, authorised or not, with what is
 * missing (fees, pre-registration slip, medical fees) or the moratorium that authorises, as computed by the server.
 */
export function OngletAutorisations({ etudiant }: { etudiant: FicheEtudiant }) {
  const { t } = useTranslation();
  const semestres: [number, LigneAutorisation | null | undefined][] = [
    [1, etudiant.autorisation?.semestre1],
    [2, etudiant.autorisation?.semestre2],
  ];
  const lignes = semestres.filter((s): s is [number, LigneAutorisation] => !!s[1]);
  return (
    <PanneauOnglet titre={t('e06.autorisations.titre')} aide={t('e06.autorisations.aide')}>
      {lignes.length === 0 ? (
        <EmptyState title={t('e06.autorisations.vide')} />
      ) : (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.autorisations.semestre')}</th>
                <th scope="col">{t('e06.autorisations.decision')}</th>
                <th scope="col" className={classes.droite}>
                  {t('e06.autorisations.paye')}
                </th>
                <th scope="col" className={classes.droite}>
                  {t('e06.autorisations.seuil')}
                </th>
                <th scope="col">{t('e06.autorisations.motif')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(([n, a]) => (
                <tr key={n}>
                  <td className={classes.court}>{t('e06.autorisations.semestreN', { n })}</td>
                  <td>
                    <StatusBadge tone={a.autorise ? 'success' : 'danger'}>
                      {t(a.autorise ? 'e06.autorisations.autorise' : 'e06.autorisations.nonAutorise')}
                    </StatusBadge>
                  </td>
                  <td className={`${classes.droite} ${classes.court}`}>{formatAmount(a.totalDroits)}</td>
                  <td className={`${classes.droite} ${classes.court}`}>{formatAmount(a.seuil)}</td>
                  <td>
                    {mentions(t, a)
                      .map((m) => m.texte)
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PanneauOnglet>
  );
}
