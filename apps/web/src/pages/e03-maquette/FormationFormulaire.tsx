import { FormationCreationSchema } from '@fseg/contrats';
import { Select } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreerFormation } from '../../api/parametrage';
import { useCycles, useFilieres, useNiveaux, useSpecialites } from '../../api/referentiel';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { localized } from '../../i18n/formats';

type Props = { opened: boolean; onClose: () => void; anneeId: string; onSaved: (id: string) => void };

/** Values of the form: level, field and speciality by their code (`POST /formations`). */
type SaisieFormation = { anneeId: string; niveau: string; filiere: string; specialite: string | null };

/**
 * New formation of the year (`lg`): level of an open cycle, filière, speciality if any (RG-32: none for the common
 * core). Lists of the referential (`GET /referentiel/*`).
 */
export function FormationFormulaire({ opened, onClose, anneeId, onSaved }: Props) {
  const { t } = useTranslation();
  const creer = useCreerFormation();
  const cycles = useCycles();
  const niveaux = useNiveaux();
  const filieres = useFilieres();
  const specialites = useSpecialites();
  const vide: SaisieFormation = { anneeId, niveau: '', filiere: '', specialite: null };
  const form = useForm<SaisieFormation>({
    mode: 'controlled',
    initialValues: vide,
    validate: zod4Resolver(FormationCreationSchema),
  });

  useEffect(() => {
    if (!opened) return;
    creer.reset();
    form.setInitialValues(vide);
    form.setValues(vide);
    form.resetDirty(vide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, anneeId]);

  const erreur = (path: 'niveau' | 'filiere') => (form.errors[path] ? t('erreurs.champ.obligatoire') : undefined);
  const submit = form.onSubmit((values) =>
    creer.mutate(values, {
      onSuccess: (formation) => {
        notifySuccess(t('e03.formation.creee'));
        onSaved(formation.id);
        onClose();
      },
    }),
  );
  const chevron = <Icon name="expand_more" size={18} color="var(--fseg-ink-secondary)" />;
  const libelleCycle = (code: string) => {
    const cycle = cycles.data?.find((c) => c.code === code);
    return cycle ? localized(cycle.libelle, cycle.libelleEn) : code;
  };
  const niveauxOuverts = (niveaux.data ?? []).filter((n) => n.actif).sort((a, b) => a.ordre - b.ordre);
  const specialitesFiliere = (specialites.data ?? []).filter((s) => s.actif && s.filiere === form.values.filiere);

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      size="lg"
      title={
        <>
          <Icon name="account_tree" size={22} color="var(--fseg-primary)" />
          {t('e03.formation.nouvelle')}
        </>
      }
      dirty={form.isDirty()}
      onSubmit={submit}
      submitting={creer.isPending}
      error={creer.error}
    >
      <Select
        label={t('contexte.niveau')}
        withAsterisk
        data-autofocus
        rightSection={chevron}
        data={niveauxOuverts.map((n) => ({
          value: n.code,
          label: `${localized(n.libelle, n.libelleEn)} (${libelleCycle(n.cycle)})`,
        }))}
        value={form.values.niveau || null}
        onChange={(v) => form.setFieldValue('niveau', v ?? '')}
        error={erreur('niveau')}
      />
      <Select
        label={t('e03.formation.filiere')}
        withAsterisk
        rightSection={chevron}
        data={(filieres.data ?? []).map((f) => ({
          value: f.code,
          label: `${localized(f.libelle, f.libelleEn)} (${f.code})`,
        }))}
        value={form.values.filiere || null}
        onChange={(v) => {
          form.setFieldValue('filiere', v ?? '');
          form.setFieldValue('specialite', null);
        }}
        error={erreur('filiere')}
      />
      <Select
        label={t('contexte.specialite')}
        description={t('e03.formation.specialiteAide')}
        rightSection={chevron}
        clearable
        disabled={!form.values.filiere || specialitesFiliere.length === 0}
        placeholder={t('e03.formation.sansSpecialite')}
        data={specialitesFiliere.map((s) => ({
          value: s.code,
          label: `${localized(s.libelle, s.libelleEn)} (${s.code})`,
        }))}
        value={form.values.specialite}
        onChange={(v) => form.setFieldValue('specialite', v)}
      />
    </FenetreFormulaire>
  );
}
