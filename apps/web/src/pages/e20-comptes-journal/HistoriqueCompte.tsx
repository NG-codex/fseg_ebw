import { useTranslation } from 'react-i18next';
import { useJournal } from '../../api/audit';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { formatDateTime } from '../../i18n/formats';
import { CelluleAuteur } from './CelluleAuteur';
import classes from './Comptes.module.css';
import { useAuteurs } from './useAuteurs';
import { libelleAction } from './valeurJournal';

/** Profile code of a journal line on a profile assignment (validation or refusal by the Dean, with its motif). */
function profilDeLigne(v: unknown): string | null {
  return v && typeof v === 'object' && 'profil' in v && typeof v.profil === 'string' ? v.profil : null;
}

/**
 * History of one account (V52): its lines of the audit journal and those of its profile assignments, read only
 * (`GET /journal?compte=`).
 */
export function HistoriqueCompte({ utilisateurId }: { utilisateurId: string }) {
  const { t } = useTranslation();
  const auteur = useAuteurs();
  const { data, isLoading, error } = useJournal({ compte: utilisateurId });
  if (isLoading) return <Loading />;
  if (error) return <ModalError error={error} />;
  if (!data?.elements.length) return <EmptyState icon="history" title={t('e20.historique.vide')} />;
  return (
    <table className={classes.tableSimple}>
      <thead>
        <tr>
          <th scope="col">{t('e20.historique.date')}</th>
          <th scope="col">{t('e20.historique.evenement')}</th>
          <th scope="col">{t('e20.historique.auteur')}</th>
          <th scope="col">{t('e20.historique.motif')}</th>
        </tr>
      </thead>
      <tbody>
        {data.elements.map((l) => (
          <tr key={l.id}>
            <td className={classes.nombres}>{formatDateTime(l.date)}</td>
            <td>
              {libelleAction(l.action, t)}
              {l.objet === 'AffectationRole' &&
                (profilDeLigne(l.nouvelleValeur) ?? profilDeLigne(l.ancienneValeur)) &&
                ` (${profilDeLigne(l.nouvelleValeur) ?? profilDeLigne(l.ancienneValeur)})`}
            </td>
            <td>
              <CelluleAuteur id={l.utilisateurId} auteur={auteur(l.utilisateurId)} />
            </td>
            <td>{l.motif ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
