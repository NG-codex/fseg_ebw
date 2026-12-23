import type { JuryVue } from '@fseg/contrats';
import { Select, Stack, Textarea } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreerListeJury } from '../../api/jurys';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';

export type NatureEtablie = 'INITIALE' | 'ADDITIVE_APRES_REQUETES' | 'RECTIFICATIVE';

/**
 * Drawing up a list (F-43 E): the initial one needs nothing; an additional list after appeals and a corrective list
 * need a reason; a corrective list names the signed list it corrects (never modified itself).
 */
export function FormulaireListe({
  jury,
  nature,
  onClose,
}: {
  jury: JuryVue;
  nature: NatureEtablie;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [motif, setMotif] = useState('');
  const [rectifiee, setRectifiee] = useState<string | null>(null);
  const creer = useCreerListeJury(jury.id);
  const signees = jury.listes.filter((l) => l.statut === 'SIGNEE' && l.nature !== 'RECTIFICATIVE');
  const enregistrer = () =>
    creer.mutate(
      {
        nature,
        ...(nature === 'INITIALE' ? {} : { motif }),
        ...(nature === 'RECTIFICATIVE' && rectifiee ? { listeRectifieeId: rectifiee } : {}),
      },
      {
        onSuccess: () => {
          notifySuccess(t('jurys.notifications.liste'));
          onClose();
        },
      },
    );
  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      title={t(`editions.jury.natures.${nature}`)}
      dirty={motif !== ''}
      onSubmit={enregistrer}
      submitLabel={t('jurys.liste.etablir')}
      submitting={creer.isPending}
      error={creer.error}
    >
      <Stack gap="sm">
        {nature === 'RECTIFICATIVE' && (
          <Select
            label={t('jurys.liste.rectifiee')}
            data={signees.map((l) => ({
              value: l.id,
              label: `${l.numero} · ${t(`editions.jury.natures.${l.nature}`)}`,
            }))}
            value={rectifiee}
            onChange={setRectifiee}
            required
          />
        )}
        {nature !== 'INITIALE' && (
          <Textarea
            label={t('jurys.liste.motif')}
            value={motif}
            onChange={(e) => setMotif(e.currentTarget.value)}
            minRows={3}
            required
          />
        )}
      </Stack>
    </FenetreFormulaire>
  );
}
