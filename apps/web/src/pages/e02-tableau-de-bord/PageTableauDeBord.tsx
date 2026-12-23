import { Button, Skeleton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useTableauDeBord } from '../../api/tableauDeBord';
import { Banner } from '../../components/Banner';
import { semaineDeLAnnee } from '../../components/calendrierAnnee';
import { Icon } from '../../components/Icon';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import { AQuiLeTour } from './AQuiLeTour';
import { CarteMoment } from './CarteMoment';
import { CartePaiements } from './CartePaiements';
import { ListeAFaire } from './ListeAFaire';
import { SessionsAnnee } from './SessionsAnnee';
import classes from './TableauDeBord.module.css';

/**
 * É-02 Dashboard (`/`), "Where the year stands" (v3): the session the year is at and the thread of the year, what
 * awaits the account, payments (F-47), whose turn it is in the exam circuit and the sessions of the year, filling the
 * screen. Read only: the cards come
 * from the server according to the account's rights (criterion 1); a card at 0 is never shown (criterion 3).
 */
export function PageTableauDeBord() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { can } = useDroits();
  const { annees, annee, label } = useAnnee();
  // A year chosen in the header (F-01) is asked for; otherwise the server's open year, the query the year provider made.
  const { data, isLoading, error, refetch } = useTableauDeBord(annees.length > 0 ? annee?.id : undefined);

  const anneeServie = data?.annee;
  // "Whose turn" (DA-72) leads the page when an exam paper waits for the account; otherwise it follows "To do".
  const circuit = data?.aQuiLeTour ?? null;
  const tourEnTete = circuit?.epreuves.some((e) => e.pourMoi) ?? false;

  const aujourdhui = new Date();
  const semaine =
    annee?.dateDebut && annee.dateFin ? semaineDeLAnnee(annee.dateDebut, annee.dateFin, aujourdhui) : null;
  const date = formatDate(aujourdhui.toISOString());
  const sousTitre =
    semaine && label ? t('e02.semaine', { date, semaine, annee: label }) : t('e02.dateDuJour', { date });
  const libelleAnnee = label ?? anneeServie?.libelle;

  return (
    <div className={classes.page}>
      <header className={classes.tete}>
        <div>
          <h1 className={`fseg-titre ${classes.titre}`}>{t('e02.ouEnEst')}</h1>
          <p className={classes.sousTitre}>{sousTitre}</p>
        </div>
        <div className={classes.actions}>
          <Button variant="default" leftSection={<Icon name="print" size={18} />} onClick={() => window.print()}>
            {t('e02.imprimer')}
          </Button>
          {can('F-27', 'E') && can('F-76') && (
            <Button onClick={() => navigate('/sessions')}>{t('e02.lancerCalcul')}</Button>
          )}
        </div>
      </header>

      {isLoading ? (
        <Silhouettes />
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
          {circuit && tourEnTete && <AQuiLeTour circuit={circuit} />}
          <CarteMoment sessions={data?.sessions ?? []} annee={annee} />
          <div className={data?.indicateurs ? classes.deux : classes.un}>
            <ListeAFaire cartes={data?.cartes ?? []} />
            {data?.indicateurs && <CartePaiements indicateurs={data.indicateurs} />}
          </div>
          {circuit && !tourEnTete && <AQuiLeTour circuit={circuit} />}
          <SessionsAnnee
            sessions={data?.sessions ?? []}
            titre={libelleAnnee ? t('e02.sessions.titreAnnee', { annee: libelleAnnee }) : t('e02.sessions.titre')}
          />
        </>
      )}
    </div>
  );
}

/** Shapes of the blocks while the dashboard loads: the page does not jump when the data arrive. */
function Silhouettes() {
  const { t } = useTranslation();
  return (
    <>
      <p className={classes.sr} role="status">
        {t('commun.etats.chargement')}
      </p>
      <Skeleton height={150} radius={14} />
      <div className={classes.deux}>
        <Skeleton height={230} radius={14} />
        <Skeleton height={230} radius={14} />
      </div>
      <Skeleton height={150} radius={14} />
    </>
  );
}
