import { MoratoireCreationSchema, type MoratoireCreation } from '@fseg/contrats';
import { NumberInput, Select, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useEnregistrerMoratoire, useInscription } from '../../api/inscriptions';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { isoDate, libelleEtudiant } from '../e07-inscriptions/libelles';
import { ChampEtudiant } from './ChampEtudiant';
import classes from './E25.module.css';
import { ChampDate } from '../../components/ChampDate';

/** Semesters covered, as offered in the list (mockup V23). */
const SEMESTRES = { '1,2': [1, 2], '1': [1], '2': [2] } as const;
type ChoixSemestres = keyof typeof SEMESTRES;

type Valeurs = {
  inscriptionId: string;
  etudiant: string;
  referenceDecision: string;
  dateDecision: string;
  echeance: string;
  semestres: ChoixSemestres;
  montantDiffere: number | string;
  motif: string;
};

type Props = {
  /** Inscription chosen beforehand (from É-07, `?nouveau=<inscription>`); otherwise the student is searched. */
  inscriptionId?: string;
  onClose: () => void;
  onSaved: (moratoireId: string) => void;
};

const toBody = (v: Valeurs) => ({
  referenceDecision: v.referenceDecision,
  dateDecision: v.dateDecision,
  echeance: v.echeance,
  semestres: [...SEMESTRES[v.semestres]],
  montantDiffere: v.montantDiffere === '' ? undefined : Number(v.montantDiffere),
  motif: v.motif,
});

/**
 * "Nouveau moratoire" (mockup V23, size md, F-61 E): decision of the Dean recorded by reference, date, deadline,
 * semesters covered, deferred amount and motif. Status ACTIF, without effect until validated (RG-29).
 */
export function FenetreMoratoire({ inscriptionId, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const prefill = useInscription(inscriptionId);
  const enregistrer = useEnregistrerMoratoire();
  const form = useForm<Valeurs>({
    initialValues: {
      inscriptionId: '',
      etudiant: '',
      referenceDecision: '',
      dateDecision: isoDate(new Date()),
      echeance: '',
      semestres: '1,2',
      montantDiffere: '',
      motif: '',
    },
    validate: (v) => {
      const errors = zod4Resolver(MoratoireCreationSchema)(toBody(v));
      if (!v.inscriptionId) errors.etudiant = 'erreurs.champ.obligatoire';
      return errors;
    },
  });

  const situation = prefill.data;
  useEffect(() => {
    if (!situation) return;
    const reste = situation.droits.total - situation.droits.paye;
    const valeurs = {
      ...form.getValues(),
      inscriptionId: situation.inscriptionId,
      etudiant: `${libelleEtudiant(situation)} (${situation.formation})`,
      montantDiffere: reste > 0 ? reste : '',
    };
    form.setValues(valeurs);
    form.resetDirty(valeurs);
    // form is stable; only the loaded inscription matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [situation]);

  const error = (field: string) => (form.errors[field] ? t(String(form.errors[field])) : undefined);

  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      size="md"
      dirty={form.isDirty()}
      submitting={enregistrer.isPending}
      error={enregistrer.error}
      title={
        <span className={classes.modalTitle}>
          {t('e25.nouveau.titre')}
          <span className={classes.subtitle}>{t('e25.nouveau.sousTitre')}</span>
        </span>
      }
      onSubmit={form.onSubmit((v) =>
        enregistrer.mutate(
          { inscriptionId: v.inscriptionId, body: toBody(v) as unknown as MoratoireCreation },
          {
            onSuccess: (m) => {
              notifySuccess(t('e25.nouveau.succes', { reference: v.referenceDecision }));
              onSaved(m?.id ?? '');
            },
          },
        ),
      )}
    >
      <ChampEtudiant
        value={form.getValues().etudiant}
        onChange={(libelle) => {
          form.setFieldValue('etudiant', libelle);
          form.setFieldValue('inscriptionId', '');
        }}
        onSelect={(id, libelle) => {
          form.setFieldValue('etudiant', libelle);
          form.setFieldValue('inscriptionId', id);
        }}
        error={error('etudiant')}
      />
      <TextInput
        label={t('e25.nouveau.reference')}
        withAsterisk
        {...form.getInputProps('referenceDecision')}
        error={error('referenceDecision')}
      />
      <div className={classes.formRow}>
        <ChampDate
          label={t('e25.nouveau.date')}
          withAsterisk
          {...form.getInputProps('dateDecision')}
          error={error('dateDecision')}
        />
        <ChampDate
          label={t('e25.nouveau.echeance')}
          withAsterisk
          {...form.getInputProps('echeance')}
          error={error('echeance')}
        />
      </div>
      <div className={classes.formRow}>
        <Select
          label={t('e25.nouveau.semestres')}
          withAsterisk
          data={(Object.keys(SEMESTRES) as ChoixSemestres[]).map((k) => ({
            value: k,
            label: t(`e25.nouveau.choixSemestres.${k === '1,2' ? 'tous' : `s${k}`}`),
          }))}
          {...form.getInputProps('semestres')}
        />
        <NumberInput
          label={t('e25.nouveau.montant')}
          withAsterisk
          allowDecimal={false}
          allowNegative={false}
          hideControls
          {...form.getInputProps('montantDiffere')}
          error={error('montantDiffere')}
        />
      </div>
      <Textarea
        label={t('e25.nouveau.motif')}
        withAsterisk
        autosize
        minRows={2}
        maxRows={5}
        {...form.getInputProps('motif')}
        error={error('motif')}
      />
    </FenetreFormulaire>
  );
}
