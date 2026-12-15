import type { LigneAutorisation } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount, formatDate } from '../../i18n/formats';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/**
 * Payments tab (F-14): receipts by year (never deleted, invariant 1); for the open year, the exam
 * authorisations of both semesters and the year fees, as computed by the server.
 */
export function OngletPaiements({ etudiant }: { etudiant: FicheEtudiant }) {
  const { t } = useTranslation();
  const paiements = etudiant.paiements ?? [];
  const annees = [...new Set([...etudiant.inscriptions.map((i) => i.annee), ...paiements.map((p) => p.annee)])].sort(
    (a, b) => b.localeCompare(a),
  );
  const courante = annees[0];
  const autorisations: [number, LigneAutorisation | null | undefined][] = [
    [1, etudiant.autorisation?.semestre1],
    [2, etudiant.autorisation?.semestre2],
  ];
  if (annees.length === 0)
    return (
      <PanneauOnglet titre={t('e06.paiements.titreVide')}>
        <EmptyState title={t('e06.paiements.vide')} />
      </PanneauOnglet>
    );
  return (
    <>
      {annees.map((annee) => {
        const lignes = paiements
          .filter((p) => p.annee === annee)
          .sort((a, b) => b.datePaiement.localeCompare(a.datePaiement));
        const droits = lignes
          .filter((p) => p.statut === 'VALIDE' && p.nature === 'DROITS_UNIVERSITAIRES')
          .reduce((s, p) => s + p.montant, 0);
        const frais = etudiant.inscriptions.find((i) => i.annee === annee)?.fraisAnnee;
        return (
          <PanneauOnglet
            key={annee}
            titre={t('e06.paiements.titre', { annee })}
            aide={t('e06.paiements.verse', { paye: formatAmount(droits) })}
            action={
              <span className={classes.nomCell}>
                {annee === courante &&
                  autorisations.map(([n, a]) =>
                    a ? (
                      <StatusBadge key={n} tone={a.autorise ? 'success' : 'danger'}>
                        {t(a.autorise ? 'e06.paiements.autorise' : 'e06.paiements.nonAutorise', { n })}
                      </StatusBadge>
                    ) : null,
                  )}
                {frais && (
                  <StatusBadge tone={frais === 'NON_PAYES' ? 'warning' : 'success'}>
                    {t(`e06.paiements.fraisMedicaux.${frais}`)}
                  </StatusBadge>
                )}
              </span>
            }
          >
            {lignes.length === 0 ? (
              <EmptyState title={t('e06.paiements.vide')} />
            ) : (
              <div className={classes.tableCadre}>
                <table className={classes.table}>
                  <thead>
                    <tr>
                      <th scope="col">{t('e06.paiements.date')}</th>
                      <th scope="col">{t('e06.paiements.nature')}</th>
                      <th scope="col">{t('e06.paiements.tranche')}</th>
                      <th scope="col">{t('e06.paiements.recu')}</th>
                      <th scope="col">{t('e06.paiements.banque')}</th>
                      <th scope="col" className={classes.droite}>
                        {t('e06.paiements.montant')}
                      </th>
                      <th scope="col">{t('e06.paiements.statut')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((p) => (
                      <tr key={p.id} className={p.statut === 'ANNULE' ? classes.annule : undefined}>
                        <td className={classes.court}>{formatDate(p.datePaiement)}</td>
                        <td>{t(`e06.paiements.natures.${p.nature}`)}</td>
                        <td>{p.tranche}</td>
                        <td className={`fseg-code ${classes.court}`}>{p.numeroRecu}</td>
                        <td>{p.banque}</td>
                        <td className={`${classes.droite} ${classes.court}`}>{formatAmount(p.montant)}</td>
                        <td>
                          <StatusBadge tone={p.statut === 'VALIDE' ? 'success' : 'neutral'}>
                            {t(`e06.paiements.statuts.${p.statut}`)}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PanneauOnglet>
        );
      })}
    </>
  );
}
