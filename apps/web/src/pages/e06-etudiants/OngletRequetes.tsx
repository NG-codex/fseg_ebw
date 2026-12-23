import type { RequeteEtudiant } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useRequetesEtudiant } from '../../api/etudiants';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { formatDate } from '../../i18n/formats';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

const TON: Record<RequeteEtudiant['statut'], Tone> = {
  RECUE: 'info',
  EN_COURS: 'warning',
  FONDEE: 'success',
  NON_FONDEE: 'neutral',
};

/** Requests tab (F-39 L): requests of the student, every session, with the decision and its motif. */
export function OngletRequetes({ etudiantId }: { etudiantId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useRequetesEtudiant(etudiantId);
  return (
    <PanneauOnglet titre={t('e06.requetes.titre')}>
      <ModalError error={error} />
      {isLoading && <Loading />}
      {data && data.length === 0 && <EmptyState title={t('e06.requetes.vide')} />}
      {data && data.length > 0 && (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.requetes.recueLe')}</th>
                <th scope="col">{t('e06.requetes.session')}</th>
                <th scope="col">{t('e06.requetes.matiere')}</th>
                <th scope="col">{t('e06.requetes.motif')}</th>
                <th scope="col">{t('e06.requetes.statut')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td className={classes.court}>{formatDate(r.recueLe)}</td>
                  <td className={classes.court}>
                    {t('e06.requetes.sessionLibelle', {
                      annee: r.annee,
                      n: r.semestre,
                      type: t(`e06.requetes.types.${r.typeSession}`),
                    })}
                  </td>
                  <td>{r.matiere ? `${r.matiere.code} · ${r.matiere.intitule}` : ''}</td>
                  <td>{r.motif}</td>
                  <td>
                    <StatusBadge tone={TON[r.statut]}>{t(`e06.requetes.statuts.${r.statut}`)}</StatusBadge>
                    {r.decisionMotif && <div className={classes.panneauAide}>{r.decisionMotif}</div>}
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
