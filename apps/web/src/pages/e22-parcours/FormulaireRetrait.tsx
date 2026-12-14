import { RetraitLigneSchema, type LigneProgramme } from '@fseg/contrats';
import { SegmentedControl } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { useRetirerLigne } from '../../api/parcours';
import { Banner } from '../../components/Banner';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { localized } from '../../i18n/formats';

type Props = { ligne: LigneProgramme | null; onClose: () => void };

/** "Withdraw or exempt a line" (`md`, F-58 E): mandatory motif; the line is kept, flagged (invariant 12). */
export function FormulaireRetrait({ ligne, onClose }: Props) {
  const { t } = useTranslation();
  const mutation = useRetirerLigne();
  const form = useForm({
    mode: 'controlled',
    initialValues: { mode: 'ANNULER', motif: '' },
    validate: zod4Resolver(RetraitLigneSchema),
  });
  const fermer = () => {
    form.reset();
    mutation.reset();
    onClose();
  };
  const submit = () => {
    if (!ligne || form.validate().hasErrors) return;
    mutation.mutate(
      { ligneId: ligne.id, ...RetraitLigneSchema.parse(form.values) },
      {
        onSuccess: () => {
          notifySuccess(t('e22.retrait.succes', { code: ligne.code }));
          fermer();
        },
      },
    );
  };
  return (
    <FenetreFormulaire
      opened={!!ligne}
      onClose={fermer}
      title={
        ligne
          ? t('e22.retrait.titreComplet', { code: ligne.code, intitule: localized(ligne.intitule, ligne.intituleEn) })
          : ''
      }
      size="md"
      dirty={form.isDirty()}
      onSubmit={submit}
      submitLabel={t('e22.retrait.confirmer')}
      submitting={mutation.isPending}
      error={mutation.error}
    >
      <SegmentedControl
        aria-label={t('e22.retrait.mode')}
        data={[
          { value: 'ANNULER', label: t('e22.retrait.modes.ANNULEE') },
          { value: 'DISPENSER', label: t('e22.retrait.modes.DISPENSEE') },
        ]}
        {...form.getInputProps('mode')}
      />
      <Banner tone="info">
        {t(form.values.mode === 'DISPENSER' ? 'e22.retrait.aide.DISPENSEE' : 'e22.retrait.aide.ANNULEE')}
      </Banner>
      <ChampMotif
        {...form.getInputProps('motif')}
        error={form.errors.motif ? t(String(form.errors.motif)) : undefined}
      />
    </FenetreFormulaire>
  );
}
