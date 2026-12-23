import { useTranslation } from 'react-i18next';
import { useResultatsEtudiant } from '../../api/etudiants';
import { EmptyState } from '../../components/EmptyState';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { PanneauOnglet } from './PanneauOnglet';
import { SessionResultats } from './SessionResultats';
import { TableNotes } from './TableNotes';

/**
 * Marks and results tab (F-60, DA-64): by year and session, the results of the latest calculation run (invariant 6),
 * then the TD marks and the exam marks whose anonymity is lifted (invariant 3), current versions only. Results under
 * an active retention (RG-30) carry a « Results withheld » badge; without F-62 the server sends none.
 */
export function OngletResultats({ etudiantId }: { etudiantId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useResultatsEtudiant(etudiantId);
  if (isLoading) return <Loading />;
  const annees = (data ?? []).filter((a) => a.notesTd.length > 0 || a.sessions.length > 0);
  if (annees.length === 0)
    return (
      <PanneauOnglet titre={t('e06.resultats.titre')}>
        <ModalError error={error} />
        <EmptyState title={t('e06.resultats.vide')} text={t('e06.resultats.aVenir')} />
      </PanneauOnglet>
    );
  return (
    <>
      {annees.map((a) => (
        <div key={a.inscriptionId}>
          {a.sessions.map((s) => (
            <SessionResultats key={s.sessionId} annee={a.annee} session={s} />
          ))}
          {a.notesTd.length > 0 && (
            <PanneauOnglet titre={t('e06.resultats.notesTd', { annee: a.annee, formation: a.formation })}>
              <TableNotes notes={a.notesTd} entete={t('e06.resultats.noteTd')} />
            </PanneauOnglet>
          )}
        </div>
      ))}
    </>
  );
}
