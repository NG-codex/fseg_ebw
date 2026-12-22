import type { CoherenceEpreuve, Epreuve, EtudiantSansEnTete } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { EtatErreur } from '../../components/EtatErreur';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../i18n/formats';
import { ControlesEffectifs } from './ControlesEffectifs';
import { bilanEffectifs, TONS_EFFECTIFS } from './effectifs';
import classes from './PageEnTetes.module.css';

type Props = {
  epreuve: Epreuve;
  /** Numbers and checks of the épreuve (`GET /epreuves/{id}/coherence`, F-28 L); undefined while loading. */
  coherence: CoherenceEpreuve | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  /** Only expected student without a header, when the server proposes one and the account may read the list. */
  propose: EtudiantSansEnTete | undefined;
  /** Why the number of students present cannot be entered now (session state, épreuve checked), or null. */
  raison: string | null;
  /** Entry right (F-20 E): opens the number of students present; absent: no action. */
  onSaisirPresents?: () => void;
  /** Header rights (F-20): opens the students without a header; absent: no action. */
  onVoirSansEnTete?: () => void;
  /** Control right (F-20 V): opens the unlinked headers, to link them; absent: no action. */
  onRattacher?: () => void;
};

/**
 * "Coherence of the numbers" card of É-10 (RG-58): the numbers of the épreuve with their checks, alerts and what
 * to do (`ControlesEffectifs`), then the actions: link the copies without a student (control right), see the
 * candidates when the examinations officer has to decide, enter the number of students present (RG-56, entry right).
 */
export function CarteEffectifs({
  epreuve,
  coherence,
  loading,
  error,
  onRetry,
  propose,
  raison,
  onSaisirPresents,
  onVoirSansEnTete,
  onRattacher,
}: Props) {
  const { t } = useTranslation();
  const bilan = coherence ? bilanEffectifs(coherence) : null;
  const presents = epreuve.presents ?? null;
  const identification = coherence?.identification;

  return (
    <section className={classes.carte} aria-label={t('e10.effectifs.titre')}>
      <header className={classes.carteEntete}>
        <h2 className={classes.carteTitreTexte}>{t('e10.effectifs.titre')}</h2>
        {bilan && (
          <StatusBadge tone={TONS_EFFECTIFS[bilan.etat]}>
            {bilan.etat === 'ALERTE'
              ? t('e10.effectifs.bilan.alertes', { count: bilan.alertes })
              : t(`e10.effectifs.bilan.${bilan.etat}`)}
          </StatusBadge>
        )}
      </header>
      {coherence ? (
        <ControlesEffectifs coherence={coherence} propose={propose} peutRattacher={!!onRattacher} />
      ) : loading ? (
        <Loading />
      ) : error ? (
        <EtatErreur error={error} compact onRetry={onRetry} />
      ) : null}
      {identification && onRattacher && identification.copiesNonRattachees > 0 && (
        <Button fullWidth leftSection={<Icon name="link" size={18} />} onClick={onRattacher}>
          {t('e10.effectifs.actions.rattacher', { count: identification.copiesNonRattachees })}
        </Button>
      )}
      {identification && onVoirSansEnTete && identification.resolution === 'ARBITRAGE' && (
        <Button variant="default" fullWidth leftSection={<Icon name="group" size={18} />} onClick={onVoirSansEnTete}>
          {t('e10.effectifs.actions.voirSansEnTete', { count: identification.candidats })}
        </Button>
      )}
      {presents && (
        <p className={classes.aide}>
          {t(presents.reference ? 'e10.effectifs.presents.traceReference' : 'e10.effectifs.presents.trace', {
            date: formatDate(presents.saisiLe),
            nom: presents.saisiPar ?? '-',
            reference: presents.reference,
          })}
        </p>
      )}
      {onSaisirPresents && (
        <ActionDesactivee
          variant="default"
          fullWidth
          reason={raison}
          leftSection={<Icon name="groups" size={18} />}
          onClick={onSaisirPresents}
        >
          {t(presents ? 'e10.effectifs.actions.modifierPresents' : 'e10.effectifs.actions.saisirPresents')}
        </ActionDesactivee>
      )}
      {onSaisirPresents && <p className={classes.aide}>{t('e10.effectifs.aideSansEnTete')}</p>}
    </section>
  );
}
