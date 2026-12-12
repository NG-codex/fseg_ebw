import type { Programme } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useValiderProgramme } from '../../api/parcours';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { syntheseProgramme } from './programme';

type Props = { programme: Programme; nom: string; opened: boolean; onClose: () => void };

/** "Validate the programme" (`md`, F-58 V): reminder of the lines; needed to sit (E17). */
export function FormulaireValidation({ programme, nom, opened, onClose }: Props) {
  const { t } = useTranslation();
  const mutation = useValiderProgramme(programme.inscriptionId);
  const s = syntheseProgramme(programme);
  const fermer = () => {
    mutation.reset();
    onClose();
  };
  const submit = () =>
    mutation.mutate(undefined, {
      onSuccess: () => {
        notifySuccess(t('e22.validation.succes', { nom }));
        fermer();
      },
    });
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={fermer}
      title={t('e22.validation.titre', { nom })}
      size="md"
      dirty={false}
      onSubmit={submit}
      submitLabel={t('e22.validation.valider')}
      submitting={mutation.isPending}
      error={mutation.error}
    >
      <Banner tone="info">
        {t('e22.validation.rappel', { count: s.aComposer, dispenses: s.dispenses, dettes: s.dettes })}
      </Banner>
    </FenetreFormulaire>
  );
}
