import { AjoutDetteSchema, type Programme } from '@fseg/contrats';
import { Select, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAjouterDette } from '../../api/parcours';
import { useFormations, useMaquette } from '../../api/referentiel';
import { Banner } from '../../components/Banner';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { localized } from '../../i18n/formats';
import { useAnnee } from '../../context/annee';

type Props = { programme: Programme; annee: string; opened: boolean; onClose: () => void };

/**
 * "Add a debt" (`md`, F-58 E, RG-22): matière of a lower level, motif and minutes reference; the limit of the
 * rule set (`dettes.maxUe`, `dettes.maxCredits`) is checked by the server (422 REGLE_METIER).
 */
export function FormulaireDette({ programme, annee, opened, onClose }: Props) {
  const { t } = useTranslation();
  const mutation = useAjouterDette(programme.inscriptionId);
  const { annees } = useAnnee();
  const anneeId = annees.find((a) => a.libelle === annee)?.id;
  const { data: formations = [] } = useFormations(anneeId, opened);
  // Formations of a lower level of the same filiere as the formation of registration.
  const inferieures = useMemo(() => {
    const courante = formations.find((f) => f.intitule === programme.formation);
    return courante
      ? formations.filter((f) => f.niveau.ordre < courante.niveau.ordre && f.filiere.code === courante.filiere.code)
      : [];
  }, [formations, programme.formation]);
  const [formationId, setFormationId] = useState<string | null>(null);
  const { data: maquette } = useMaquette(formationId ?? undefined);
  const ues = maquette?.ues ?? [];
  const dejaPresentes = new Set(programme.lignes.filter((l) => !l.annulee).map((l) => l.matiereId));
  const matieres = ues.flatMap((ue) =>
    ue.matieres
      .filter((m) => !dejaPresentes.has(m.id))
      .map((m) => ({ value: m.id, label: `${m.code} – ${localized(m.intitule, m.intituleEn)} (${ue.code})` })),
  );
  const form = useForm({
    mode: 'controlled',
    initialValues: { matiereId: '', referencePv: '', motif: '' },
    validate: zod4Resolver(AjoutDetteSchema),
  });
  const erreur = (champ: 'matiereId' | 'referencePv' | 'motif') =>
    form.errors[champ]
      ? champ === 'matiereId'
        ? t('erreurs.champ.obligatoire')
        : t(String(form.errors[champ]))
      : undefined;
  const fermer = () => {
    form.reset();
    setFormationId(null);
    mutation.reset();
    onClose();
  };
  const submit = () => {
    if (form.validate().hasErrors) return;
    mutation.mutate(AjoutDetteSchema.parse(form.values), {
      onSuccess: () => {
        notifySuccess(t('e22.dette.succes'));
        fermer();
      },
    });
  };
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={fermer}
      title={t('e22.dette.titre')}
      size="md"
      dirty={form.isDirty()}
      onSubmit={submit}
      submitLabel={t('e22.dette.ajouter')}
      submitting={mutation.isPending}
      error={mutation.error}
    >
      <Banner tone="info">{t('e22.dette.limiteServeur')}</Banner>
      <Select
        label={t('e22.dette.formation')}
        withAsterisk
        data={inferieures.map((f) => ({
          value: f.id,
          label: `${localized(f.niveau.libelle, f.niveau.libelleEn)} – ${f.specialite?.code ?? f.filiere.code}`,
        }))}
        value={formationId}
        onChange={(v) => {
          setFormationId(v);
          form.setFieldValue('matiereId', '');
        }}
        nothingFoundMessage={t('e22.dette.aucuneFormation')}
      />
      <Select
        label={t('e22.dette.matiere')}
        withAsterisk
        searchable
        disabled={!formationId}
        data={matieres}
        value={form.values.matiereId || null}
        onChange={(v) => form.setFieldValue('matiereId', v ?? '')}
        error={erreur('matiereId')}
      />
      <TextInput
        label={t('e22.dette.referencePv')}
        withAsterisk
        placeholder={t('e22.dette.referencePvPlaceholder')}
        {...form.getInputProps('referencePv')}
        error={erreur('referencePv')}
      />
      <ChampMotif {...form.getInputProps('motif')} error={erreur('motif')} />
    </FenetreFormulaire>
  );
}
