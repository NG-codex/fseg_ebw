import type { Session, SuiviSession } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useCreerRattrapage } from '../../api/sessions';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { SiDroit } from '../../droits/SiDroit';
import { BoutonLarge } from './BoutonLarge';
import { ConfirmationCreation } from './ConfirmationCreation';
import { raisonRattrapage } from './sessionRules';
import classes from './suivi.module.css';
import { useRaison } from './useRaison';

type Props = { session: Session | undefined; suivi: SuiviSession | undefined };

/**
 * Resit block of a normal session (É-13): students admitted and matières concerned, known after the calculation
 * (`rattrapage` of the follow-up, F-31 L); creation of the resit from the published session (F-32 V).
 */
export function BlocRattrapage({ session, suivi }: Props) {
  const { t } = useTranslation();
  const raison = useRaison();
  const admis = suivi?.rattrapage ?? null;
  const creation = useCreerRattrapage();
  const [confirmer, setConfirmer] = useState(false);

  const creer = () => {
    if (!session) return;
    creation.mutate(session, {
      onSuccess: () => {
        setConfirmer(false);
        notifySuccess(t('e13.rattrapage.creeeSession'));
      },
    });
  };

  return (
    <section aria-label={t('e13.rattrapage.aria')} className={classes.carte}>
      <div className={classes.carteEntete}>
        <h2 className={classes.carteTitre}>{t('e13.rattrapage.titre')}</h2>
        {admis && (
          <StatusBadge tone="info">
            {t('e13.rattrapage.effectifs', { etudiants: admis.etudiants, matieres: admis.matieres })}
          </StatusBadge>
        )}
      </div>
      <p className={classes.texte}>{t(admis ? 'e13.rattrapage.texte' : 'e13.rattrapage.avantCalcul')}</p>
      {admis?.sessionRattrapageId ? (
        <Button
          component={Link}
          to={`/sessions/${admis.sessionRattrapageId}`}
          variant="outline"
          fullWidth
          className={classes.boutonLarge}
          leftSection={<Icon name="arrow_forward" size={18} />}
        >
          {t('e13.rattrapage.ouvrir')}
        </Button>
      ) : (
        <SiDroit fonction="F-32" niveau="V">
          <BoutonLarge
            variant="outline"
            reason={raison(raisonRattrapage(session, admis?.etudiants))}
            leftSection={<Icon name="add_circle" size={18} />}
            onClick={() => setConfirmer(true)}
          >
            {t('e13.rattrapage.creer')}
          </BoutonLarge>
        </SiDroit>
      )}
      <ConfirmationCreation
        opened={confirmer}
        onClose={() => setConfirmer(false)}
        title={t('e13.rattrapage.confirmationTitre')}
        confirmLabel={t('e13.rattrapage.creer')}
        submitting={creation.isPending}
        error={creation.error}
        onConfirm={creer}
      >
        {t('e13.rattrapage.confirmationTexte', {
          semestre: session?.semestre ?? '',
          matieres: admis?.matieres ?? 0,
          etudiants: admis?.etudiants ?? 0,
        })}
      </ConfirmationCreation>
    </section>
  );
}
