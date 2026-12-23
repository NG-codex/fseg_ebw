import type { AffectationVue, HabilitationsVue } from '@fseg/contrats';
import { Button, Group } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRefuserAffectation, useValiderAffectation } from '../../api/comptes';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifySuccess } from '../../components/notifications';
import { libelleProfil } from './affichage';

type Props = {
  affectation: AffectationVue;
  identifiant: string;
  habilitations: HabilitationsVue | undefined;
  /** Profiles of the account the affectation conflicts with (incompatible cumul), as codes. */
  incompatibleAvec: string[];
};

/**
 * Decision of the Dean (F-53 V) on a profile waiting for them: "Validate" or "Refuse", each confirmed with a motif
 * (DA-64). The server requires the motif to validate a profile held on an incompatible cumul and to refuse; it
 * refuses a decision on one's own profile or on a profile one attributed (four eyes).
 */
export function DecisionProfil({ affectation: a, identifiant, habilitations, incompatibleAvec }: Props) {
  const { t } = useTranslation();
  const valider = useValiderAffectation();
  const refuser = useRefuserAffectation();
  const [ouverte, setOuverte] = useState<'valider' | 'refuser' | null>(null);
  const profil = libelleProfil(a.profil, habilitations, a);
  const autres = incompatibleAvec.map((p) => libelleProfil(p, habilitations)).join(', ');
  const fermer = () => {
    setOuverte(null);
    valider.reset();
    refuser.reset();
  };

  return (
    <>
      <Group gap={6} wrap="nowrap" justify="flex-end">
        <Button size="xs" onClick={() => setOuverte('valider')}>
          {t('commun.actions.valider')}
        </Button>
        <Button size="xs" variant="default" color="brick" onClick={() => setOuverte('refuser')}>
          {t('e20.decision.refuserBouton')}
        </Button>
      </Group>
      <ConfirmationSensible
        opened={ouverte === 'valider'}
        onClose={fermer}
        title={t('e20.decision.validerTitre', { profil, identifiant })}
        consequences={
          a.derogationDoyen && autres ? t('e20.decision.validerDerogation', { autres }) : t('e20.decision.valider')
        }
        confirmLabel={t('commun.actions.valider')}
        requireMotif
        submitting={valider.isPending}
        error={valider.error}
        onConfirm={(motif) =>
          valider.mutate(
            { id: a.id, motif },
            {
              onSuccess: () => {
                notifySuccess(t('e20.notifications.profilValide'));
                fermer();
              },
            },
          )
        }
      />
      <ConfirmationSensible
        opened={ouverte === 'refuser'}
        onClose={fermer}
        title={t('e20.decision.refuserTitre', { profil, identifiant })}
        consequences={t('e20.decision.refuser')}
        confirmLabel={t('e20.decision.refuserBouton')}
        requireMotif
        submitting={refuser.isPending}
        error={refuser.error}
        onConfirm={(motif) =>
          refuser.mutate(
            { id: a.id, motif },
            {
              onSuccess: () => {
                notifySuccess(t('e20.notifications.profilRefuse'));
                fermer();
              },
            },
          )
        }
      />
    </>
  );
}
