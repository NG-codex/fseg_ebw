import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAnnulationsEnAttente } from '../../api/inscriptions';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { formatAmount, formatDateTime } from '../../i18n/formats';
import classes from './PageInscriptions.module.css';

/**
 * Receipt cancellations waiting for the decision of the head of the faculty (F-13 V, 5.7-a): the "To do" link of the
 * dashboard (`/inscriptions?annulation=EN_ATTENTE`) lands here. A line opens the receipt of the student, where it is
 * validated or refused with a motif.
 */
export function AnnulationsEnAttente() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading, error } = useAnnulationsEnAttente();
  if (isLoading) return <Loading />;
  if (error) return <ModalError error={error} />;
  return (
    <section className={classes.tableCard} aria-labelledby="e07-annulations">
      <div className={classes.tableHead}>
        <h2 id="e07-annulations" className="fseg-titre">
          {t('e07.annulations.titre')}
        </h2>
      </div>
      {!data?.length ? (
        <EmptyState icon="task_alt" title={t('e07.annulations.vide')} />
      ) : (
        <table className={`${classes.table} ${classes.annulations}`}>
          <thead>
            <tr>
              <th scope="col">{t('e07.annulations.recu')}</th>
              <th scope="col">{t('e07.annulations.etudiant')}</th>
              <th scope="col">{t('e07.annulations.montant')}</th>
              <th scope="col">{t('e07.annulations.demande')}</th>
              <th scope="col">{t('e07.annulations.motif')}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((a) => (
              <tr
                key={a.paiement.id}
                tabIndex={0}
                aria-label={t('e07.annulations.ouvrir', { recu: a.paiement.numeroRecu })}
                onClick={() => navigate(`/inscriptions/${a.inscriptionId}?detail=${a.paiement.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/inscriptions/${a.inscriptionId}?detail=${a.paiement.id}`);
                }}
              >
                <td className="fseg-code">{a.paiement.numeroRecu}</td>
                <td>
                  {a.noms} {a.prenoms} <span className="fseg-code">{a.matricule}</span> · {a.formation}
                </td>
                <td>{formatAmount(a.paiement.montant)}</td>
                <td>
                  {t('e07.annulations.par', {
                    date: formatDateTime(a.demandeLe),
                    par: a.demandeParNom ?? '—',
                  })}
                </td>
                <td>{a.paiement.motifAnnulation ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
