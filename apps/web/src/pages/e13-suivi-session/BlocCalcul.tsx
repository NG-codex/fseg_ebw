import type { AnomalieCalcul, Session, SuiviSession } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { useCalculerSession } from '../../api/sessions';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';
import { SiDroit } from '../../droits/SiDroit';
import { formatDate, formatTime } from '../../i18n/formats';
import { BoutonLarge } from './BoutonLarge';
import { ListeAnomalies } from './ListeAnomalies';
import { raisonCalcul } from './sessionRules';
import classes from './suivi.module.css';
import { useRaison } from './useRaison';

/** Blocking anomalies sent with a refused calculation (409 CALCUL_IMPOSSIBLE, `params.anomalies`). */
function anomaliesRefus(error: unknown): AnomalieCalcul[] | null {
  if (!(error instanceof ApiError) || error.code !== 'CALCUL_IMPOSSIBLE') return null;
  const anomalies = error.params?.anomalies;
  return Array.isArray(anomalies) ? (anomalies as AnomalieCalcul[]) : [];
}

type Props = { session: Session | undefined; suivi: SuiviSession | undefined };

/**
 * Calculation block (É-13): last run (date, author, rules, reference), anomalies returned by the engine,
 * « Calculer les résultats » (F-27 E). A refused calculation saves nothing: its blocking anomalies are listed.
 */
export function BlocCalcul({ session, suivi }: Props) {
  const { t } = useTranslation();
  const raison = useRaison();
  const calcul = useCalculerSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: suivi?.version ?? session?.version ?? 1,
  });
  const derniere = suivi?.calcul ?? null;
  const refus = anomaliesRefus(calcul.error);
  const anomalies = refus ?? derniere?.anomalies ?? [];

  const lancer = () =>
    calcul.mutate(undefined, {
      onSuccess: (r) => {
        const signalements = r.calcul?.anomalies.length ?? 0;
        notifySuccess(
          signalements === 0 ? t('e13.calcul.reussi') : t('e13.calcul.reussiAvecSignalements', { count: signalements }),
        );
      },
      onError: (e) => {
        if (!anomaliesRefus(e)) notifyError(e);
      },
    });

  return (
    <section aria-label={t('e13.calcul.aria')} className={classes.carte}>
      <div className={classes.carteEntete}>
        <h2 className={classes.carteTitre}>{t('e13.calcul.titre')}</h2>
        <span className={classes.meta}>
          {derniere
            ? t('e13.calcul.derniere', { date: formatDate(derniere.date), heure: formatTime(new Date(derniere.date)) })
            : t('e13.calcul.jamais')}
        </span>
      </div>
      {derniere && (
        <span className={classes.meta}>
          {t('e13.calcul.details', {
            auteur: derniere.auteur ?? '—',
            version: derniere.jeuRegles.numero,
            empreinte: derniere.empreinteEntrees.slice(0, 12),
          })}
        </span>
      )}
      {session && anomalies.length > 0 && (
        <ListeAnomalies sessionId={session.id} suivi={suivi} anomalies={anomalies} refuse={refus !== null} />
      )}
      <SiDroit fonction="F-27" niveau="E">
        <BoutonLarge
          reason={raison(raisonCalcul(session))}
          leftSection={<Icon name="calculate" size={18} />}
          loading={calcul.isPending}
          onClick={lancer}
        >
          {t(session?.etat === 'CALCULEE' ? 'e13.calcul.recalculer' : 'e13.calcul.calculer')}
        </BoutonLarge>
        {session?.etat === 'CALCULEE' && <p className={classes.texte}>{t('e13.calcul.aideRecalcul')}</p>}
      </SiDroit>
    </section>
  );
}
