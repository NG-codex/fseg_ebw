import { AnneeCreationSchema, type Annee } from '@fseg/contrats';
import { TextInput } from '@mantine/core';
import { DateInput, DatesProvider } from '@mantine/dates';
import { useForm } from '@mantine/form';
import 'dayjs/locale/fr';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreerAnnee, type SaisieAnnee } from '../../api/parametrage';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { champ } from './champ';

type Props = { opened: boolean; onClose: () => void; derniere: Annee | undefined; onSaved: (id: string) => void };

/** Same day one year later ("2026-10-01T…" → "2027-10-01"), to suggest the dates of the next year. */
const anPlusUn = (iso: string | undefined) => (iso ? `${Number(iso.slice(0, 4)) + 1}${iso.slice(4, 10)}` : '');

/** New academic year (`md`): label "YYYY-YYYY", start and end dates; the year opens "in preparation". */
export function AnneeFormulaire({ opened, onClose, derniere, onSaved }: Props) {
  const { t, i18n } = useTranslation();
  const creer = useCreerAnnee();
  const form = useForm<SaisieAnnee>({
    mode: 'controlled',
    initialValues: { libelle: '', dateDebut: '', dateFin: '' },
    validate: zod4Resolver(AnneeCreationSchema),
  });

  useEffect(() => {
    if (!opened) return;
    creer.reset();
    const debut = derniere ? Number(derniere.libelle.slice(5)) : undefined;
    const values = {
      libelle: debut ? `${debut}-${debut + 1}` : '',
      dateDebut: anPlusUn(derniere?.dateDebut),
      dateFin: anPlusUn(derniere?.dateFin),
    };
    form.setInitialValues(values);
    form.setValues(values);
    form.resetDirty(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  const submit = form.onSubmit((values) =>
    creer.mutate(values, {
      onSuccess: (annee) => {
        notifySuccess(t('e03.annees.creee', { annee: annee.libelle }));
        onSaved(annee.id);
        onClose();
      },
    }),
  );

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      size="md"
      title={t('e03.annees.nouvelle')}
      dirty={form.isDirty()}
      onSubmit={submit}
      submitting={creer.isPending}
      error={creer.error}
      form={form}
    >
      <TextInput
        label={t('e03.annees.champs.libelle')}
        withAsterisk
        data-autofocus
        placeholder="2027-2028"
        {...champ(form, 'libelle', t)}
      />
      <DatesProvider settings={{ locale: i18n.language }}>
        <DateInput
          label={t('e03.annees.champs.debut')}
          withAsterisk
          valueFormat="DD/MM/YYYY"
          {...champ(form, 'dateDebut', t)}
        />
        <DateInput
          label={t('e03.annees.champs.fin')}
          withAsterisk
          valueFormat="DD/MM/YYYY"
          {...champ(form, 'dateFin', t)}
        />
      </DatesProvider>
    </FenetreFormulaire>
  );
}
