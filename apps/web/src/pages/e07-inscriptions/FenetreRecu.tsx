import type { SituationFinanciere } from '@fseg/contrats';
import { SegmentedControl, Select, Stack, Text, TextInput } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { formatAmount } from '../../i18n/formats';
import type { EffetRecu } from './apercuRecu';
import { nomComplet } from './libelles';
import classes from './PageInscriptions.module.css';
import { AUTRE_BANQUE, useFormulaireRecu } from './useFormulaireRecu';
import { ChampDate } from '../../components/ChampDate';

type Props = {
  opened: boolean;
  situation: SituationFinanciere;
  onClose: () => void;
  onSaved: (paiementId: string) => void;
};

function effetParams(effet: EffetRecu) {
  switch (effet.cle) {
    case 'nonAutorise':
      return { montant: formatAmount(effet.reste) };
    case 'arriereReste':
      return { montant: formatAmount(effet.reste), annee: effet.annee };
    default:
      return effet;
  }
}

/**
 * "Enregistrer un reçu" modal (mockup V21, size md): bank, year credited (RG-42), receipt number, amount, date; the
 * amount is one of those the server allows (RG-08, RG-52); the
 * tranche, the new total and the effect are previewed. Keyboard only: Tab between fields, Enter saves (É-07
 * criterion 5). A duplicate receipt is refused by the server with the student already concerned (criterion 1).
 */
export function FenetreRecu({ opened, situation, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const {
    form,
    banques,
    annees,
    natures,
    montants,
    apercu,
    bornes,
    mutation,
    doublon,
    changerNature,
    changerAnnee,
    enregistrer,
  } = useFormulaireRecu(situation);
  const values = form.getValues();
  const error = (field: string) => (form.errors[field] ? t(String(form.errors[field])) : undefined);
  const libelleMontant = (montant: number) => {
    const params = { montant: formatAmount(montant) };
    if (values.nature === 'FRAIS_MEDICAUX') return params.montant;
    if (apercu.dejaPaye > 0) return t('e07.recu.tranche2', params);
    return montant === apercu.droits ? t('e07.recu.totalite', params) : t('e07.recu.tranche1', params);
  };
  const clearDuplicate = () => doublon && mutation.reset();

  const bankOptions = [
    ...[...banques]
      .sort((a, b) => Number(b.recente) - Number(a.recente))
      .map((b) => ({ value: b.nom, label: b.recente ? t('e07.recu.banqueRecente', { nom: b.nom }) : b.nom })),
    { value: AUTRE_BANQUE, label: t('e07.recu.autreBanque') },
  ];

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      size="md"
      dirty={form.isDirty()}
      submitting={mutation.isPending}
      error={doublon ? null : mutation.error}
      onSubmit={() =>
        enregistrer((numero, id) => {
          notifySuccess(t('e07.recu.succes', { numero }));
          onSaved(id);
          onClose();
        })
      }
      title={
        <span className={classes.modalTitle}>
          <Icon name="receipt_long" size={22} color="var(--fseg-primary)" />
          <span className={classes.modalTitleText}>
            <span className={classes.modalTitleMain}>{t('e07.recu.titre')}</span>
            <span className={classes.modalSubtitle}>
              {t('e07.recu.sousTitre', {
                matricule: situation.matricule,
                nom: nomComplet(situation),
                formation: situation.formation,
              })}
            </span>
          </span>
        </span>
      }
    >
      {natures.length > 1 && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            {t('e07.recu.nature')}
          </Text>
          <SegmentedControl
            fullWidth
            value={values.nature}
            onChange={(v) => changerNature(v as typeof values.nature)}
            data={natures.map((n) => ({ value: n, label: t(`e07.recu.natures.${n}`) }))}
          />
        </Stack>
      )}

      <div className={classes.formRow}>
        <Select
          className={classes.span7}
          label={t('e07.recu.banque')}
          data={bankOptions}
          searchable
          data-autofocus
          {...form.getInputProps('banque')}
          onChange={(v) => {
            form.setFieldValue('banque', v);
            clearDuplicate();
          }}
          error={error('banque')}
        />
        <Select
          className={classes.span5}
          label={t('e07.recu.anneeImputation')}
          data={annees.map((a) => ({
            value: a.inscriptionId,
            label: t(a.inscriptionId === situation.inscriptionId ? 'e07.recu.anneeEnCours' : 'e07.recu.anneeArriere', {
              annee: a.annee,
            }),
          }))}
          value={values.inscriptionId}
          onChange={(v) => v && changerAnnee(v)}
        />
      </div>

      {values.banque === AUTRE_BANQUE && (
        <TextInput
          label={t('e07.recu.nomBanque')}
          {...form.getInputProps('banqueAutre')}
          error={error('banqueAutre')}
        />
      )}

      <div>
        <TextInput
          label={t('e07.recu.numero')}
          {...form.getInputProps('numeroRecu')}
          onChange={(e) => {
            form.setFieldValue('numeroRecu', e.currentTarget.value);
            clearDuplicate();
          }}
          error={error('numeroRecu') ?? (doublon ? true : undefined)}
          styles={doublon ? { input: { borderWidth: 2, color: 'var(--fseg-on-surface)' } } : undefined}
        />
        {doublon && (
          <div role="alert" className={classes.duplicate}>
            <Icon name="error" size={18} />
            <span>{doublon.message}</span>
          </div>
        )}
      </div>

      {montants.length > 0 ? (
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            {t('e07.recu.montant')}
          </Text>
          <SegmentedControl
            fullWidth
            aria-label={t('e07.recu.montant')}
            value={String(values.montant)}
            onChange={(v) => form.setFieldValue('montant', Number(v))}
            data={montants.map((m) => ({ value: String(m), label: libelleMontant(m) }))}
          />
        </Stack>
      ) : (
        <Banner tone="warning">
          {apercu.dejaPaye >= apercu.droits
            ? t('e07.recu.droitsSoldes')
            : t('e07.recu.droitsIrreguliers', { paye: formatAmount(apercu.dejaPaye) })}
        </Banner>
      )}

      <div className={classes.formRow}>
        <ChampDate
          className={classes.span6}
          label={t('e07.recu.date')}
          minDate={bornes.min || undefined}
          maxDate={bornes.max}
          {...form.getInputProps('datePaiement')}
          error={error('datePaiement')}
        />
      </div>

      <div className={classes.preview}>
        <div className={classes.previewGrid}>
          <div className={classes.previewItem}>
            <span className={classes.muted}>{t('e07.recu.trancheImputee')}</span>
            <span className={classes.previewValue}>
              {values.nature === 'FRAIS_MEDICAUX'
                ? t('e07.recu.natures.FRAIS_MEDICAUX')
                : values.montant === apercu.droits
                  ? t('e07.recu.deuxTranches')
                  : t('e07.recu.trancheDu', {
                      tranche: apercu.tranche,
                      libelle: t('e07.tranche.libelle', { count: apercu.tranche, ordinal: true }),
                    })}
            </span>
          </div>
          <div className={classes.previewItem}>
            <span className={classes.muted}>{t('e07.recu.nouveauTotal')}</span>
            <span className={classes.previewValue}>
              {t('e07.recu.totalSurDroits', {
                total: formatAmount(apercu.nouveauTotal),
                droits: formatAmount(apercu.droits),
              })}
            </span>
          </div>
        </div>
        <div className={`${classes.effect} ${apercu.favorable ? classes.effectSuccess : classes.effectWarning}`}>
          <Icon name={apercu.favorable ? 'check_circle' : 'info'} size={18} />
          <span>{t(`e07.recu.effet.${apercu.effet.cle}`, effetParams(apercu.effet))}</span>
        </div>
      </div>
    </FenetreFormulaire>
  );
}
