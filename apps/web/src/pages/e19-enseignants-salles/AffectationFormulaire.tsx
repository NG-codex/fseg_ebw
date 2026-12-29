import { AffectationCreationSchema, RoleEnseignantSchema, type Affectation, type Formation } from '@fseg/contrats';
import { Autocomplete, Checkbox, NumberInput, Select } from '@mantine/core';
import { DateInput, DatesProvider } from '@mantine/dates';
import { useForm } from '@mantine/form';
import 'dayjs/locale/fr';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEcrituresAffectations, useEnseignants } from '../../api/enseignants';
import { useMaquettes } from '../../api/referentiel';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { useAnnee } from '../../context/annee';
import { dateDebutParDefaut } from './dateDebutAffectation';
import { formatDate, formatNumber, localized } from '../../i18n/formats';
import { champ } from '../e03-maquette/champ';
import { responsableValide, type LigneMatiere } from './affectationsParMatiere';
import classes from './affectations.module.css';
import { normaliserNom } from './doublonEnseignant';
import { formationLongue, nomComplet } from './libelles';

type Props = {
  opened: boolean;
  onClose: () => void;
  ligne: LigneMatiere | null;
  formation: Formation;
  formations: Formation[];
  affectations: Affectation[];
};

const today = () => new Date().toISOString().slice(0, 10);

/** Values of the form; TD group and hours are optional (empty → null). */
type SaisieAffectation = {
  matiereId: string;
  enseignantId: string;
  role: Affectation['role'];
  groupeTd: string;
  volumeHoraire: number | string;
  dateDebut: string | null;
  etendreAuxSpecialites: boolean;
};

/** Body of `POST /affectations` from the values of the form. */
const versContrat = (v: SaisieAffectation) => ({
  ...v,
  groupeTd: v.groupeTd.trim() || null,
  volumeHoraire: v.volumeHoraire === '' ? null : Number(v.volumeHoraire),
});
const valider = zod4Resolver(AffectationCreationSchema);

/** Errors of the form: those of the contract, with « required » for an empty teacher or start date. */
function verifier(v: SaisieAffectation) {
  const erreurs = valider(versContrat(v));
  if (!v.enseignantId) erreurs.enseignantId = 'erreurs.champ.obligatoire';
  if (!v.dateDebut) erreurs.dateDebut = 'erreurs.champ.obligatoire';
  return erreurs;
}

/** "Assign a teacher" modal (`md`, F-67 E, RG-40): teacher, role, TD group, hours, start date, other specialities. */
export function AffectationFormulaire({ opened, onClose, ligne, formation, formations, affectations }: Props) {
  const { t, i18n } = useTranslation();
  const { annee } = useAnnee();
  const { proposer } = useEcrituresAffectations();
  const enseignants = useEnseignants(annee?.id, opened);
  const form = useForm<SaisieAffectation>({
    mode: 'controlled',
    initialValues: {
      matiereId: '',
      enseignantId: '',
      role: 'RESPONSABLE',
      groupeTd: '',
      volumeHoraire: '',
      dateDebut: dateDebutParDefaut(today(), annee),
      etendreAuxSpecialites: false,
    },
    validate: verifier,
  });

  useEffect(() => {
    if (!opened || !ligne) return;
    proposer.reset();
    const values: SaisieAffectation = {
      matiereId: ligne.matiere.id,
      enseignantId: '',
      role: ligne.responsable ? 'CHARGE_TD' : 'RESPONSABLE',
      groupeTd: '',
      volumeHoraire: '',
      dateDebut: dateDebutParDefaut(today(), annee),
      etendreAuxSpecialites: false,
    };
    form.setInitialValues(values);
    form.setValues(values);
    form.resetDirty(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, ligne?.matiere.id]);

  // Other formations of the level that have a matière with the same code (« also assign in the other specialities »).
  const autresFormations = useMemo(
    () =>
      formations.filter(
        (f) =>
          f.cycle.code === formation.cycle.code && f.niveau.code === formation.niveau.code && f.id !== formation.id,
      ),
    [formations, formation],
  );
  const maquettesAutres = useMaquettes(
    autresFormations.map((f) => f.id),
    opened,
  );
  const memeCode = autresFormations.filter((_f, i) =>
    (maquettesAutres[i]?.data?.ues ?? []).some((u) => u.matieres.some((m) => m.code === ligne?.matiere.code)),
  );

  const groupes = [
    ...new Set(
      affectations.filter((a) => a.matiere.id === ligne?.matiere.id && a.groupeTd).map((a) => a.groupeTd as string),
    ),
  ];
  const existant =
    ligne && form.values.role === 'RESPONSABLE' ? responsableValide(affectations, ligne.matiere.id) : undefined;
  const options = (enseignants.data ?? [])
    .filter((e) => e.actif)
    .map((e) => ({
      value: e.id,
      label: [nomComplet(e), e.grade].filter(Boolean).join(' — ') + (e.departement ? ` (${e.departement})` : ''),
    }));

  const submit = form.onSubmit((values) => {
    if (existant) return;
    proposer.mutate(AffectationCreationSchema.parse(versContrat(values)), {
      onSuccess: (creees) => {
        notifySuccess(t('e19.affectation.proposee', { count: creees.length, n: formatNumber(creees.length) }));
        onClose();
      },
    });
  });

  if (!ligne) return null;
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      size="md"
      title={t('e19.affectation.titre')}
      dirty={form.isDirty()}
      onSubmit={submit}
      submitLabel={t('e19.affectation.enregistrer')}
      submitting={proposer.isPending}
      error={proposer.error}
    >
      <div className={classes.entete}>
        <span className={classes.enteteTitre}>
          {ligne.matiere.code} · {localized(ligne.matiere.intitule, ligne.matiere.intituleEn)}
        </span>
        <span className={classes.enteteSousTitre}>
          {t('e19.affectation.contexte', {
            formation: formationLongue(formation),
            credits: formatNumber(Number(ligne.matiere.credits)),
            ue: ligne.ue.code,
          })}
        </span>
      </div>
      <Select
        label={t('e19.affectation.enseignant')}
        withAsterisk
        searchable
        leftSection={<Icon name="search" size={18} />}
        placeholder={t('e19.affectation.rechercheEnseignant')}
        nothingFoundMessage={t('e19.affectation.aucunEnseignant')}
        data={options}
        filter={({ options: items, search }) =>
          items.filter((o) => 'label' in o && normaliserNom(o.label).includes(normaliserNom(search)))
        }
        {...champ(form, 'enseignantId', t)}
        value={form.values.enseignantId || null}
        onChange={(v) => form.setFieldValue('enseignantId', v ?? '')}
      />
      <Select
        label={t('e19.affectation.role')}
        withAsterisk
        data={RoleEnseignantSchema.options.map((r) => ({ value: r, label: t(`e19.roles.${r}`) }))}
        {...champ(form, 'role', t)}
        error={existant ? true : undefined}
      />
      {existant && (
        <Banner tone="danger">
          {t('e19.affectation.responsableExistant', {
            nom: nomComplet(existant.enseignant),
            date: formatDate(existant.dateDebut),
          })}
        </Banner>
      )}
      <div className={classes.grille2}>
        <Autocomplete
          label={t('e19.affectation.groupe')}
          placeholder={t('e19.affectation.tousCm')}
          data={groupes}
          {...champ(form, 'groupeTd', t)}
        />
        <NumberInput
          label={t('e19.affectation.volume')}
          rightSection={t('e19.unites.heure')}
          min={0}
          max={400}
          allowDecimal={false}
          allowNegative={false}
          hideControls
          {...champ(form, 'volumeHoraire', t)}
        />
      </div>
      <DatesProvider settings={{ locale: i18n.language }}>
        <DateInput
          label={t('e19.affectation.dateDebut')}
          withAsterisk
          valueFormat="DD/MM/YYYY"
          rightSection={<Icon name="calendar_today" size={18} />}
          {...champ(form, 'dateDebut', t)}
        />
      </DatesProvider>
      {memeCode.length > 0 && (
        <div className={classes.caseAutres}>
          <Checkbox
            label={t('e19.affectation.autresSpecialites', {
              count: memeCode.length,
              n: formatNumber(memeCode.length),
              niveau: formation.niveau.code,
            })}
            {...champ(form, 'etendreAuxSpecialites', t, { type: 'checkbox' })}
          />
          <div className={classes.caseAutresListe}>
            {memeCode.map((f) => f.specialite?.code ?? f.filiere.code).join(', ')}
          </div>
        </div>
      )}
    </FenetreFormulaire>
  );
}
