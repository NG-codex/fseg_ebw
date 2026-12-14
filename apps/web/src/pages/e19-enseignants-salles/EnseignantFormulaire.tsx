import { EnseignantCreationSchema, type Enseignant } from '@fseg/contrats';
import { Autocomplete, Button, Checkbox, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useEnregistrerEnseignant, useEnseignantDetail } from '../../api/enseignants';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { localized } from '../../i18n/formats';
import { champ } from '../e03-maquette/champ';
import { trouverDoublon } from './doublonEnseignant';
import classes from './e19.module.css';
import { heures } from './libelles';

type Props = {
  enseignant: Enseignant | null;
  enseignants: Enseignant[];
  opened: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
  onVoir: (id: string) => void;
};

/** Values of the form: optional fields typed as text, sent as null when empty. */
type SaisieEnseignant = {
  code: string;
  nom: string;
  prenoms: string;
  grade: string;
  departement: string;
  telephone: string;
  courriel: string;
  actif: boolean;
};

const VIDE: SaisieEnseignant = {
  code: '',
  nom: '',
  prenoms: '',
  grade: '',
  departement: '',
  telephone: '',
  courriel: '',
  actif: true,
};

/** Empty optional fields → null, as expected by `EnseignantCreationSchema`. */
const nettoyer = (v: SaisieEnseignant) => ({
  ...v,
  grade: v.grade.trim() || null,
  departement: v.departement.trim() || null,
  telephone: v.telephone.trim() || null,
  courriel: v.courriel.trim() || null,
});
const valider = zod4Resolver(EnseignantCreationSchema);

/** Distinct non-empty values, sorted: suggestions of the grade and department fields (no reference list yet, Q80). */
const valeursDistinctes = (valeurs: (string | null)[]) =>
  [...new Set(valeurs.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b));

/** Teacher form (mockup V48, `lg`): identity, contact, linked account, duplicate check; assignments read-only in edit mode. */
export function EnseignantFormulaire({ enseignant, enseignants, opened, onClose, onSaved, onVoir }: Props) {
  const { t } = useTranslation();
  const { annee } = useAnnee();
  const enregistrer = useEnregistrerEnseignant();
  const detail = useEnseignantDetail(enseignant?.id, annee?.id, opened && !!enseignant);
  const affectations = detail.data?.affectations ?? [];
  const form = useForm<SaisieEnseignant>({
    mode: 'controlled',
    initialValues: VIDE,
    validate: (values) => valider(nettoyer(values)),
  });

  useEffect(() => {
    if (!opened) return;
    enregistrer.reset();
    const values: SaisieEnseignant = enseignant
      ? {
          code: enseignant.code,
          nom: enseignant.nom,
          prenoms: enseignant.prenoms,
          grade: enseignant.grade ?? '',
          departement: enseignant.departement ?? '',
          telephone: enseignant.telephone ?? '',
          courriel: enseignant.courriel ?? '',
          actif: enseignant.actif,
        }
      : VIDE;
    form.setInitialValues(values);
    form.setValues(values);
    form.resetDirty(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, enseignant?.id]);

  const grades = useMemo(() => valeursDistinctes(enseignants.map((e) => e.grade)), [enseignants]);
  const departements = useMemo(() => valeursDistinctes(enseignants.map((e) => e.departement)), [enseignants]);
  const doublon = trouverDoublon(enseignants, { nom: form.values.nom, prenoms: form.values.prenoms }, enseignant?.id);

  const submit = form.onSubmit((values) =>
    enregistrer.mutate(
      { ...EnseignantCreationSchema.parse(nettoyer(values)), id: enseignant?.id, version: enseignant?.version },
      {
        onSuccess: (saved) => {
          notifySuccess(
            t(enseignant ? 'e19.formulaire.modifie' : 'e19.formulaire.cree', { nom: `${saved.nom} ${saved.prenoms}` }),
          );
          onSaved(saved.id);
        },
      },
    ),
  );

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      size="lg"
      title={
        <>
          <Icon name="person_add" size={22} color="var(--fseg-primary)" />
          {enseignant
            ? t('e19.formulaire.modifierTitre', { nom: `${enseignant.nom} ${enseignant.prenoms}` })
            : t('e19.enseignants.nouveau')}
        </>
      }
      dirty={form.isDirty()}
      onSubmit={submit}
      submitting={enregistrer.isPending}
      error={enregistrer.error}
    >
      {doublon && (
        <Banner
          tone="warning"
          action={
            <Button variant="subtle" color="gold.8" size="compact-sm" onClick={() => onVoir(doublon.id)}>
              {t('e19.formulaire.voir', { code: doublon.code })}
            </Button>
          }
        >
          {t('e19.formulaire.doublon', { nom: `${doublon.nom} ${doublon.prenoms}`, code: doublon.code })}
        </Banner>
      )}
      <div className={classes.grille3}>
        <TextInput
          label={t('e19.champs.code')}
          withAsterisk
          data-autofocus
          placeholder={t('e19.champs.codeExemple')}
          {...champ(form, 'code', t)}
        />
        <TextInput label={t('e19.champs.nom')} withAsterisk {...champ(form, 'nom', t)} />
        <TextInput label={t('e19.champs.prenoms')} withAsterisk {...champ(form, 'prenoms', t)} />
        <Autocomplete label={t('e19.champs.grade')} data={grades} {...champ(form, 'grade', t)} />
        <Autocomplete
          className={classes.span2}
          label={t('e19.champs.departement')}
          data={departements}
          {...champ(form, 'departement', t)}
        />
        <TextInput label={t('e19.champs.telephone')} {...champ(form, 'telephone', t)} />
        <TextInput label={t('e19.champs.courriel')} type="email" {...champ(form, 'courriel', t)} />
        <Checkbox label={t('e19.champs.actif')} mt={28} {...champ(form, 'actif', t, { type: 'checkbox' })} />
      </div>

      <div className={classes.blocCompte}>
        <div>
          <div className={classes.blocCompteTitre}>{t('e19.champs.compte')}</div>
          <Text size="sm">
            {enseignant?.compte
              ? t('e19.formulaire.compteLie', { compte: enseignant.compte.identifiant })
              : t('e19.formulaire.aucunCompte')}
          </Text>
        </div>
        {enseignant && !enseignant.compte && (
          <SiDroit fonction="F-52" niveau="E">
            <Button
              component={Link}
              to={`/administration/comptes?nouveau=1&enseignant=${enseignant.id}`}
              variant="default"
              size="xs"
              leftSection={<Icon name="person_add" size={16} />}
            >
              {t('e19.formulaire.demanderCompte')}
            </Button>
          </SiDroit>
        )}
      </div>

      {enseignant && (
        <>
          <span className={classes.ongletActif}>{t('e19.formulaire.affectationsLectureSeule')}</span>
          {affectations.length > 0 && (
            <div className={classes.cadreTableau}>
              <table className={classes.tableau}>
                <thead>
                  <tr>
                    <th>{t('e19.detail.colonnes.matiere')}</th>
                    <th>{t('e19.detail.colonnes.formation')}</th>
                    <th>{t('e19.detail.colonnes.role')}</th>
                    <th>{t('e19.formulaire.colonnes.groupe')}</th>
                    <th className={classes.droite}>{t('e19.formulaire.colonnes.volume')}</th>
                    <th>{t('e19.formulaire.colonnes.etat')}</th>
                  </tr>
                </thead>
                <tbody>
                  {affectations.map((a) => (
                    <tr key={a.id}>
                      <td>
                        {a.matiere.code} – {localized(a.matiere.intitule, a.matiere.intituleEn)}
                      </td>
                      <td>{a.formation.intitule}</td>
                      <td>{t(`e19.roles.${a.role}`)}</td>
                      <td>{a.groupeTd ?? t('e19.affectation.cm')}</td>
                      <td className={classes.droite}>{heures(a.volumeHoraire, t('e19.unites.heure'))}</td>
                      <td>
                        <StatusBadge
                          tone={a.statut === 'VALIDEE' ? 'success' : a.statut === 'PROPOSEE' ? 'warning' : 'neutral'}
                        >
                          {t(`e19.statuts.${a.statut}`)}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className={classes.note}>
            <Icon name="info" size={16} />
            {t('e19.formulaire.noteSuppression')}
          </div>
        </>
      )}
    </FenetreFormulaire>
  );
}
