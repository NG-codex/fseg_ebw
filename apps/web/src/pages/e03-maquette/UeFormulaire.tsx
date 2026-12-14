import { UeCreationSchema, type Formation, type Ue } from '@fseg/contrats';
import { Select, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useEcrituresMaquette } from '../../api/parametrage';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { champ } from './champ';
import classes from './e03.module.css';
import { semestreAffiche } from './semestre';

type Props = {
  opened: boolean;
  onClose: () => void;
  formation: Formation;
  /** UE edited, or null for a new UE. */
  ue: Ue | null;
  /** Write right (F-03 E) and year still open. */
  ecriture: boolean;
};

/** Values of the form; credits typed as text ("6", "4.5"), checked by `UeCreationSchema`. */
type SaisieUe = { code: string; intitule: string; intituleEn: string; semestre: 1 | 2; credits: string };

const VIDE: SaisieUe = { code: '', intitule: '', intituleEn: '', semestre: 1, credits: '' };

/**
 * UE form (`lg`): code, titles, semester, credits. A UE is never deleted (no route, invariant 1); once a mark exists
 * in its semester (`verrouillee`), its semester and credits are frozen (RG-45 § 6).
 */
export function UeFormulaire({ opened, onClose, formation, ue, ecriture }: Props) {
  const { t } = useTranslation();
  const { creerUe, modifierUe } = useEcrituresMaquette(formation.id);
  const mutation = ue ? modifierUe : creerUe;
  const form = useForm<SaisieUe>({ mode: 'controlled', initialValues: VIDE, validate: zod4Resolver(UeCreationSchema) });

  useEffect(() => {
    if (!opened) return;
    mutation.reset();
    const values: SaisieUe = ue
      ? {
          code: ue.code,
          intitule: ue.intitule,
          intituleEn: ue.intituleEn ?? '',
          semestre: ue.semestre === 2 ? 2 : 1,
          credits: ue.credits,
        }
      : VIDE;
    form.setInitialValues(values);
    form.setValues(values);
    form.resetDirty(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, ue?.id]);

  const verrouillee = ue?.verrouillee ?? false;
  const submit = form.onSubmit((values) => {
    const body = UeCreationSchema.parse({ ...values, intituleEn: values.intituleEn.trim() || null });
    const fini = () => {
      notifySuccess(t(ue ? 'e03.ue.modifiee' : 'e03.ue.creee', { code: body.code }));
      onClose();
    };
    if (ue) {
      const { semestre, credits, ...libres } = body;
      modifierUe.mutate(
        { id: ue.id, version: ue.version, ...libres, ...(verrouillee ? {} : { semestre, credits }) },
        { onSuccess: fini },
      );
    } else creerUe.mutate(body, { onSuccess: fini });
  });

  return (
    <FenetreFormulaire
      opened={opened && ecriture}
      onClose={onClose}
      size="lg"
      title={
        <>
          <Icon name="folder_open" size={22} color="var(--fseg-primary)" />
          {ue ? t('e03.ue.modifier', { code: ue.code }) : t('e03.ue.nouvelle')}
        </>
      }
      dirty={form.isDirty()}
      onSubmit={submit}
      submitting={mutation.isPending}
      error={mutation.error}
    >
      {verrouillee && <Banner tone="info">{t('e03.ue.verrouillee')}</Banner>}
      <div className={classes.grilleMatiere}>
        <TextInput
          label={t('e03.ue.champs.code')}
          withAsterisk
          data-autofocus
          {...champ(form, 'code', t)}
          onChange={(e) => form.setFieldValue('code', e.currentTarget.value.toUpperCase())}
        />
        <TextInput label={t('e03.ue.champs.intitule')} withAsterisk {...champ(form, 'intitule', t)} />
        <TextInput
          label={t('e03.ue.champs.credits')}
          withAsterisk
          disabled={verrouillee}
          {...champ(form, 'credits', t)}
        />
      </div>
      <TextInput
        label={t('e03.ue.champs.intituleEn')}
        description={t('e03.champs.intituleEnAide')}
        {...champ(form, 'intituleEn', t)}
      />
      <Select
        label={t('e03.ue.champs.semestre')}
        withAsterisk
        disabled={verrouillee}
        data={[1, 2].map((s) => ({
          value: String(s),
          label: t('contexte.semestreN', { n: semestreAffiche(formation.niveau.ordre, s) }),
        }))}
        value={String(form.values.semestre)}
        onChange={(v) => v && form.setFieldValue('semestre', v === '2' ? 2 : 1)}
      />
    </FenetreFormulaire>
  );
}
