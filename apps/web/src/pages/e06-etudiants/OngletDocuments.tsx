import type { Edition } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { saveFile } from '../../api/client';
import { telechargerEdition, useDocumentsEtudiant } from '../../api/editions';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { notifyError } from '../../components/notifications';
import { formatDate } from '../../i18n/formats';
import { StatutEditionBadge } from '../e17-editions/StatutEditionBadge';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

const telecharger = (e: Edition) =>
  telechargerEdition(e.id)
    .then(({ blob, name = `${e.type}.${e.format}` }) => saveFile(blob, name))
    .catch(notifyError);

/**
 * Documents tab (F-42 L): receipts, school certificates and transcripts produced for the student, with their
 * printed reference; each file can be downloaded again (É-17).
 */
export function OngletDocuments({ etudiantId }: { etudiantId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useDocumentsEtudiant(etudiantId);
  return (
    <PanneauOnglet titre={t('e06.documents.titre')} aide={t('e06.documents.aide')}>
      <ModalError error={error} />
      {isLoading && <Loading />}
      {data && data.length === 0 && <EmptyState title={t('e06.documents.vide')} />}
      {data && data.length > 0 && (
        <div className={classes.tableCadre}>
          <table className={classes.table}>
            <thead>
              <tr>
                <th scope="col">{t('e06.documents.document')}</th>
                <th scope="col">{t('e06.documents.reference')}</th>
                <th scope="col">{t('e06.documents.date')}</th>
                <th scope="col">{t('e06.documents.statut')}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id}>
                  <td>{e.libelle}</td>
                  <td className={`fseg-code ${classes.court}`}>{e.reference ?? ''}</td>
                  <td className={classes.court}>{formatDate(e.creeLe)}</td>
                  <td>
                    <StatutEditionBadge edition={e} />
                  </td>
                  <td className={classes.droite}>
                    {e.fichierDisponible && (
                      <button
                        type="button"
                        className={classes.lienAction}
                        onClick={() => void telecharger(e)}
                        aria-label={t('e06.documents.telecharger', { document: e.libelle })}
                      >
                        <Icon name="download" size={16} />
                        {t(`e17.recentes.telecharger.${e.format}`)}
                      </button>
                    )}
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
