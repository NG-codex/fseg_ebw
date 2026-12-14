import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useMoi } from '../../api/moi';
import { useTableauDeBord } from '../../api/tableauDeBord';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatNumber } from '../../i18n/formats';
import { localized } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { nomCourt } from '../../layout/nomUtilisateur';
import { CarteAFaire } from './CarteAFaire';
import { TableauSessions } from './TableauSessions';
import classes from './TableauDeBord.module.css';

/**
 * É-02 Dashboard (`/`), mockups V03 and V41: what awaits an action of the account first. Read only: the cards
 * come from the server according to the account's rights (criterion 1); a card at 0 is never shown (criterion 3).
 */
export function PageTableauDeBord() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: moi } = useMoi();
  const { can } = useDroits();
  const { annee, label } = useAnnee();
  const { data, isLoading, error, refetch } = useTableauDeBord(annee?.id);

  // A card at 0 is never served (criterion 3); without data (preview, before loading) every list is empty.
  const cartes = data?.cartes ?? [];
  const sessions = data?.sessions ?? [];
  const indicateurs = data?.indicateurs;
  const profils = (moi?.profils ?? []).map((p) => localized(p.libelle, p.libelleEn)).join(', ');
  const nom = moi?.nom ? nomCourt(moi) : '';

  return (
    <div className={classes.page}>
      <PageHeader
        title={t('e02.titre')}
        breadcrumbs={[{ label: t('e02.titre') }]}
        actions={
          nom && (
            <p className={classes.salutation}>
              {t('e02.bonjour')} <strong>{profils ? `${nom} – ${profils}` : nom}</strong>
            </p>
          )
        }
      />

      {isLoading ? (
        <Loading />
      ) : error ? (
        <Banner
          tone="danger"
          title={t('e02.erreurChargement')}
          action={
            <Button size="xs" variant="default" onClick={() => refetch()}>
              {t('commun.actions.reessayer')}
            </Button>
          }
        >
          {errorMessage(error)}
        </Banner>
      ) : (
        <>
          {indicateurs && (
            <section aria-labelledby="e02-indicateurs" className={classes.section}>
              <h2 id="e02-indicateurs" className={classes.titreSection}>
                {t('e02.indicateurs.titre')}
              </h2>
              <div className={classes.indicateurs}>
                {(['inscrits', 'payantsS1', 'payantsS2'] as const).map((cle) => (
                  <div key={cle} className={classes.indicateur}>
                    <span className={classes.indicateurValeur}>{formatNumber(indicateurs[cle])}</span>
                    <span className={classes.indicateurLibelle}>{t(`e02.indicateurs.${cle}`)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="e02-a-faire" className={classes.section}>
            <h2 id="e02-a-faire" className={classes.titreSection}>
              {t('e02.aFaire')}
            </h2>
            {cartes.length === 0 ? (
              <div className={classes.vide}>
                <EmptyState icon="task_alt" title={t('tableau.vide')} />
              </div>
            ) : (
              <div className={classes.grille}>
                {cartes.map((c) => (
                  <CarteAFaire key={c.code} carte={c} />
                ))}
              </div>
            )}
          </section>

          <TableauSessions
            sessions={sessions}
            titre={label ? t('e02.sessions.titreAnnee', { annee: label }) : t('e02.sessions.titre')}
            actions={
              <>
                <Button variant="default" leftSection={<Icon name="print" size={16} />} onClick={() => window.print()}>
                  {t('commun.actions.imprimer')}
                </Button>
                {can('F-27', 'E') && <Button onClick={() => navigate('/sessions')}>{t('e02.lancerCalcul')}</Button>}
              </>
            }
          />
        </>
      )}
    </div>
  );
}
