import { useTranslation } from 'react-i18next';
import { useMoratoiresEtudiant } from '../../api/inscriptions';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount, formatDate } from '../../i18n/formats';
import { TON_MORATOIRE } from '../e25-moratoires-retenues/statuts';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/** Moratoria tab (RG-29, F-61 L): every decision recorded for the student, all years, most recent first. */
export function OngletMoratoires({ etudiantId }: { etudiantId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useMoratoiresEtudiant(etudiantId);
  return (
    <PanneauOnglet titre={t('e06.moratoires.titre')}>
      <ModalError error={error} />
      {isLoading && <Loading />}
      {data && data.length === 0 && <EmptyState title={t('e06.moratoires.vide')} />}
      {data && data.length > 0 && (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.moratoires.annee')}</th>
                <th scope="col">{t('e25.moratoires.colonnes.reference')}</th>
                <th scope="col">{t('e25.moratoires.colonnes.echeance')}</th>
                <th scope="col">{t('e25.moratoires.colonnes.semestres')}</th>
                <th scope="col" className={classes.droite}>
                  {t('e25.moratoires.colonnes.montant')}
                </th>
                <th scope="col">{t('e25.moratoires.colonnes.statut')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.id}>
                  <td className={classes.court}>{m.annee}</td>
                  <td className={`fseg-code ${classes.court}`}>{m.referenceDecision}</td>
                  <td className={classes.court}>{formatDate(m.echeance)}</td>
                  <td>{m.semestres.map((s) => `S${s}`).join(', ')}</td>
                  <td className={`${classes.droite} ${classes.court}`}>
                    {m.montantDiffere === null ? '' : formatAmount(m.montantDiffere)}
                  </td>
                  <td>
                    <StatusBadge tone={TON_MORATOIRE[m.statut]}>{t(`e25.moratoires.statuts.${m.statut}`)}</StatusBadge>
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
