import type { Programme } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useGenererProgramme, useRouvrirProgramme } from '../../api/parcours';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import { FormulaireDette } from './FormulaireDette';
import { FormulaireValidation } from './FormulaireValidation';
import { raisonValidation } from './programme';

/**
 * Actions on one programme (É-22 actions table): generate (F-58 E), add a debt (F-58 E, conditional
 * progression), validate or reopen (F-58 V). Hidden without the right, disabled with the reason otherwise.
 */
export function ActionsProgramme({ programme, nom, annee }: { programme: Programme; nom: string; annee: string }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const generer = useGenererProgramme(programme.inscriptionId);
  const rouvrir = useRouvrirProgramme(programme.inscriptionId);
  const [dette, setDette] = useState(false);
  const [validation, setValidation] = useState(false);
  const [reouverture, setReouverture] = useState(false);
  const valide = !!programme.valideLe;

  const raisonDette =
    programme.statutInscription !== 'PASSAGE_CONDITIONNEL'
      ? t('e22.actions.raisonDetteStatut')
      : valide
        ? t('e22.actions.raisonValide')
        : null;
  const raisonValider = raisonValidation(programme);

  return (
    <>
      {can('F-58', 'E') && !valide && (
        <Button
          variant="default"
          leftSection={<Icon name="playlist_add_check" size={18} />}
          loading={generer.isPending}
          onClick={() =>
            generer.mutate(undefined, {
              onSuccess: () => notifySuccess(t('e22.actions.genereSucces', { nom })),
              onError: notifyError,
            })
          }
        >
          {programme.lignes.length === 0 ? t('e22.actions.generer') : t('e22.actions.regenerer')}
        </Button>
      )}
      {can('F-58', 'E') && (
        <ActionDesactivee
          reason={raisonDette}
          variant="default"
          leftSection={<Icon name="add_circle" size={18} />}
          onClick={() => setDette(true)}
        >
          {t('e22.actions.ajouterDette')}
        </ActionDesactivee>
      )}
      {can('F-58', 'V') && programme.validationRequise && !valide && (
        <ActionDesactivee
          reason={raisonValider ? t(`e22.actions.raisonValider.${raisonValider}`) : null}
          leftSection={<Icon name="check_circle" size={18} />}
          onClick={() => setValidation(true)}
        >
          {t('e22.actions.valider')}
        </ActionDesactivee>
      )}
      {can('F-58', 'V') && valide && (
        <ActionDesactivee
          reason={null}
          variant="default"
          color="brick"
          leftSection={<Icon name="lock_open" size={18} />}
          onClick={() => setReouverture(true)}
        >
          {t('e22.actions.rouvrir')}
        </ActionDesactivee>
      )}
      <FormulaireDette programme={programme} annee={annee} opened={dette} onClose={() => setDette(false)} />
      <FormulaireValidation programme={programme} nom={nom} opened={validation} onClose={() => setValidation(false)} />
      <ConfirmationSensible
        opened={reouverture}
        onClose={() => setReouverture(false)}
        title={t('e22.actions.rouvrirTitre', { nom })}
        consequences={t('e22.actions.rouvrirConsequences')}
        confirmLabel={t('e22.actions.rouvrir')}
        confirmIcon="lock_open"
        requireMotif
        submitting={rouvrir.isPending}
        error={rouvrir.error}
        onConfirm={(motif) =>
          rouvrir.mutate(motif, {
            onSuccess: () => {
              setReouverture(false);
              notifySuccess(t('e22.actions.rouvertSucces', { nom }));
            },
          })
        }
      />
    </>
  );
}
