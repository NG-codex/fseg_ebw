import { FORMAT_MATRICULE, SaisieSecoursSchema, type SaisieSecours as Saisie } from '@fseg/contrats';
import { Button, Select, TextInput } from '@mantine/core';
import { DateInput, DatesProvider } from '@mantine/dates';
import { useForm } from '@mantine/form';
import 'dayjs/locale/fr';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEtudiants, useSaisieSecours, type FicheEtudiant } from '../../api/etudiants';
import { useFormations } from '../../api/referentiel';
import { Banner } from '../../components/Banner';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { useAnnee } from '../../context/annee';
import classes from './e06.module.css';

type Props = { opened: boolean; onClose: () => void; onCreated: (etudiant: FicheEtudiant) => void };

const VIDE = {
  matricule: '',
  sexe: '',
  noms: '',
  prenoms: '',
  dateNaissance: '',
  lieuNaissance: '',
  nationalite: '',
  region: '',
  departement: '',
  natureBac: '',
  anneeBac: '',
  telephone: '',
  formationId: '',
  motif: '',
};
type Valeurs = typeof VIDE;
type Champ = keyof Valeurs;

/** Fields of each step (V49): identity › origin and diploma › formation and motif. */
const ETAPES: readonly (readonly Champ[])[] = [
  ['matricule', 'sexe', 'noms', 'prenoms', 'dateNaissance', 'lieuNaissance', 'nationalite'],
  ['region', 'departement', 'natureBac', 'anneeBac', 'telephone'],
  ['formationId', 'motif'],
];

const facultatif = (v: string) => (v.trim() === '' ? undefined : v.trim());

/** Body checked then sent to `POST /etudiants/secours`; empty optional fields are left out. */
function versCorps(v: Valeurs) {
  return {
    matricule: v.matricule,
    noms: v.noms,
    prenoms: v.prenoms,
    dateNaissance: v.dateNaissance,
    lieuNaissance: v.lieuNaissance,
    sexe: v.sexe,
    nationalite: v.nationalite,
    region: facultatif(v.region),
    departement: facultatif(v.departement),
    natureBac: facultatif(v.natureBac),
    anneeBac: v.anneeBac.trim() === '' ? undefined : Number(v.anneeBac),
    telephone: facultatif(v.telephone),
    formationId: v.formationId,
    motif: v.motif,
  };
}

/**
 * "Enter a missing student" (V49, F-08bis E), full screen with three steps: only for a former student absent
 * from the data migration; saved with origin SECOURS and the badge "to confirm" until an import confirms it.
 */
export function SaisieSecours({ opened, onClose, onCreated }: Props) {
  const { t, i18n } = useTranslation();
  const { annee } = useAnnee();
  const { data: formations = [] } = useFormations(opened ? annee?.id : undefined);
  const mutation = useSaisieSecours();
  const [etape, setEtape] = useState(0);
  const form = useForm<Valeurs>({ mode: 'controlled', initialValues: VIDE });

  const matricule = form.values.matricule.trim().toUpperCase();
  const formatOk = FORMAT_MATRICULE.test(matricule);
  const { data: homonymes, isFetching } = useEtudiants({ matricule }, opened && formatOk);
  const doublon = formatOk && !!homonymes?.elements.some((e) => e.matricule === matricule);

  const fermer = () => {
    form.reset();
    mutation.reset();
    setEtape(0);
    onClose();
  };
  const message = (cle: string) => (i18n.exists(cle) ? t(cle) : t('e06.validation.invalide'));

  const suivant = () => {
    const parsed = SaisieSecoursSchema.safeParse(versCorps(form.values));
    const erreurs: Partial<Record<Champ, string>> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) {
        const champ = issue.path[0] as Champ;
        erreurs[champ] ??= message(issue.message);
      }
    if (doublon) erreurs.matricule = t('e06.secours.matriculeExiste');
    const etapeEnErreur = ETAPES.findIndex((champs, i) => i <= etape && champs.some((c) => erreurs[c]));
    form.setErrors(
      Object.fromEntries(
        Object.entries(erreurs).filter(([c]) =>
          ETAPES.slice(0, etape + 1)
            .flat()
            .includes(c as Champ),
        ),
      ),
    );
    if (etapeEnErreur >= 0) return setEtape(etapeEnErreur);
    if (etape < ETAPES.length - 1) return setEtape(etape + 1);
    if (!parsed.success) return;
    mutation.mutate(parsed.data as Saisie, {
      onSuccess: (etudiant) => {
        fermer();
        onCreated(etudiant);
      },
    });
  };

  const aide = () => {
    if (!matricule) return undefined;
    if (!formatOk)
      return <span className={`${classes.aideChamp} ${classes.aideKo}`}>{t('e06.secours.formatAttendu')}</span>;
    if (isFetching) return undefined;
    return doublon ? (
      <span className={`${classes.aideChamp} ${classes.aideKo}`}>{t('e06.secours.matriculeExiste')}</span>
    ) : (
      <span className={`${classes.aideChamp} ${classes.aideOk}`}>{t('e06.secours.matriculeOk')}</span>
    );
  };

  const libellesEtapes = [
    t('e06.secours.etapes.identite'),
    t('e06.secours.etapes.origine'),
    t('e06.secours.etapes.formation'),
  ];
  const entete = (
    <div className={classes.etapes}>
      {libellesEtapes.map((libelle, i) => (
        <span key={libelle} className={classes.etape}>
          {i > 0 && (
            <span className={classes.etapeSep} aria-hidden="true">
              ›
            </span>
          )}
          <span
            className={`${classes.etape} ${i === etape ? classes.etapeActive : ''} ${i < etape ? classes.etapeFaite : ''}`}
            aria-current={i === etape ? 'step' : undefined}
          >
            <span className={classes.etapeNum}>{i < etape ? <Icon name="check" size={14} /> : i + 1}</span>
            {libelle}
          </span>
        </span>
      ))}
      <span className={classes.etapesDroite}>
        <StatusBadge tone="warning">{t('e06.badges.secours')}</StatusBadge>
        {etape > 0 && (
          <Button
            size="xs"
            variant="default"
            leftSection={<Icon name="arrow_back" size={16} />}
            onClick={() => setEtape(etape - 1)}
          >
            {t('commun.actions.precedent')}
          </Button>
        )}
      </span>
    </div>
  );

  const champ = (nom: Champ) => form.getInputProps(nom);

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={fermer}
      title={t('e06.secours.titre')}
      size="full"
      dirty={form.isDirty()}
      onSubmit={suivant}
      submitLabel={etape < ETAPES.length - 1 ? t('commun.actions.suivant') : t('e06.secours.enregistrer')}
      submitting={mutation.isPending}
      error={mutation.error}
      header={entete}
    >
      <div className={classes.secoursCorps}>
        <Banner tone="info">{t('e06.secours.note')}</Banner>
        {etape === 0 && (
          <DatesProvider settings={{ locale: i18n.language === 'en' ? 'en' : 'fr' }}>
            <div className={classes.grille2}>
              <TextInput
                label={t('e06.champs.matricule')}
                withAsterisk
                placeholder={t('e06.secours.matriculePlaceholder')}
                {...champ('matricule')}
                onChange={(e) => form.setFieldValue('matricule', e.currentTarget.value.toUpperCase())}
                description={aide()}
                classNames={{ input: 'fseg-code' }}
                data-autofocus
              />
              <Select
                label={t('e06.champs.sexe')}
                withAsterisk
                data={(['F', 'M'] as const).map((s) => ({ value: s, label: t(`e06.secours.sexes.${s}`) }))}
                {...champ('sexe')}
              />
              <TextInput label={t('e06.champs.noms')} withAsterisk {...champ('noms')} />
              <TextInput label={t('e06.champs.prenoms')} withAsterisk {...champ('prenoms')} />
              <DateInput
                label={t('e06.champs.dateNaissance')}
                withAsterisk
                valueFormat="DD/MM/YYYY"
                placeholder={t('e06.secours.datePlaceholder')}
                {...champ('dateNaissance')}
                onChange={(v) => form.setFieldValue('dateNaissance', v ?? '')}
              />
              <TextInput label={t('e06.champs.lieuNaissance')} withAsterisk {...champ('lieuNaissance')} />
              <TextInput label={t('e06.champs.nationalite')} withAsterisk {...champ('nationalite')} />
            </div>
          </DatesProvider>
        )}
        {etape === 1 && (
          <div className={classes.grille2}>
            <TextInput label={t('e06.champs.region')} {...champ('region')} />
            <TextInput label={t('e06.champs.departement')} {...champ('departement')} />
            <TextInput
              label={t('e06.secours.natureBac')}
              placeholder={t('e06.secours.natureBacPlaceholder')}
              {...champ('natureBac')}
            />
            <TextInput label={t('e06.secours.anneeBac')} inputMode="numeric" maxLength={4} {...champ('anneeBac')} />
            <TextInput label={t('e06.champs.telephone')} {...champ('telephone')} />
          </div>
        )}
        {etape === 2 && (
          <>
            <div className={classes.grille2}>
              <Select
                label={t('e06.secours.formation', { annee: annee?.libelle ?? '' })}
                withAsterisk
                searchable
                data={formations.map((f) => ({ value: f.id, label: f.intitule }))}
                {...champ('formationId')}
              />
            </div>
            <ChampMotif
              label={t('e06.secours.motif')}
              placeholder={t('e06.secours.motifPlaceholder')}
              {...champ('motif')}
            />
          </>
        )}
      </div>
    </FenetreFormulaire>
  );
}
