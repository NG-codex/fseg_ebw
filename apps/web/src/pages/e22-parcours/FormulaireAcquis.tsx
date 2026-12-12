import { AcquisCreationSchema } from '@fseg/contrats';
import { SegmentedControl, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { useAjouterAcquis } from '../../api/parcours';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';

type Props = { etudiantId: string; opened: boolean; onClose: () => void };

const INITIAL = { niveau: 'MATIERE', code: '', anneeLibelle: '', noteFinale: '', creditsAcquis: '', referencePv: '' };

/** "Enter a historical acquired element" (`md`, F-59 E, RG-26): kept waiting for the exams officer's validation. */
export function FormulaireAcquis({ etudiantId, opened, onClose }: Props) {
  const { t } = useTranslation();
  const mutation = useAjouterAcquis(etudiantId);
  const versCorps = (v: typeof INITIAL) => ({
    ...v,
    noteFinale: v.noteFinale.trim() === '' ? undefined : v.noteFinale,
    creditsAcquis: v.creditsAcquis.trim() === '' ? undefined : v.creditsAcquis,
  });
  const form = useForm({
    mode: 'controlled',
    initialValues: INITIAL,
    validate: (v) => zod4Resolver(AcquisCreationSchema)(versCorps(v)),
  });
  const erreur = (champ: keyof typeof INITIAL) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);
  const fermer = () => {
    form.reset();
    mutation.reset();
    onClose();
  };
  const submit = () => {
    if (form.validate().hasErrors) return;
    mutation.mutate(AcquisCreationSchema.parse(versCorps(form.values)), {
      onSuccess: () => {
        notifySuccess(t('e22.acquis.ajoutSucces'));
        fermer();
      },
    });
  };
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={fermer}
      title={t('e22.acquis.saisir')}
      size="md"
      dirty={form.isDirty()}
      onSubmit={submit}
      submitting={mutation.isPending}
      error={mutation.error}
    >
      <Banner tone="info">{t('e22.acquis.saisirAide')}</Banner>
      <SegmentedControl
        aria-label={t('e22.acquis.niveau')}
        data={[
          { value: 'MATIERE', label: t('e22.acquis.niveaux.MATIERE') },
          { value: 'UE', label: t('e22.acquis.niveaux.UE') },
        ]}
        {...form.getInputProps('niveau')}
      />
      <TextInput
        label={t('e22.acquis.code')}
        withAsterisk
        placeholder={t('e22.acquis.codePlaceholder')}
        {...form.getInputProps('code')}
        error={erreur('code')}
      />
      <TextInput
        label={t('e22.acquis.annee')}
        withAsterisk
        placeholder={t('e22.acquis.anneePlaceholder')}
        {...form.getInputProps('anneeLibelle')}
        error={erreur('anneeLibelle')}
      />
      <TextInput
        label={t('e22.acquis.note')}
        withAsterisk
        inputMode="decimal"
        {...form.getInputProps('noteFinale')}
        error={erreur('noteFinale')}
      />
      <TextInput
        label={t('e22.acquis.creditsSaisie')}
        inputMode="decimal"
        {...form.getInputProps('creditsAcquis')}
        error={erreur('creditsAcquis')}
      />
      <TextInput
        label={t('e22.acquis.referencePv')}
        withAsterisk
        placeholder={t('e22.acquis.referencePvPlaceholder')}
        {...form.getInputProps('referencePv')}
        error={erreur('referencePv')}
      />
    </FenetreFormulaire>
  );
}
