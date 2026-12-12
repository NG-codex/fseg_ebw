import { CoordonneesEtudiantSchema } from '@fseg/contrats';
import { TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { useModifierCoordonnees, type FicheEtudiant } from '../../api/etudiants';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';

type Props = { etudiant: FicheEtudiant; onClose: () => void; onReload: () => void };

const vide = (v: string) => (v.trim() === '' ? null : v.trim());

/** "Edit the contact details" (`md`, V49): sent with the version read (409 VERSION_PERIMEE → reload). */
export function FormulaireCoordonnees({ etudiant, onClose, onReload }: Props) {
  const { t } = useTranslation();
  const mutation = useModifierCoordonnees(etudiant.id);
  const initial = {
    telephone: etudiant.coordonnees.telephone ?? '',
    email: etudiant.coordonnees.email ?? '',
    adresse: etudiant.coordonnees.adresse ?? '',
    personneAPrevenir: etudiant.coordonnees.personneAPrevenir ?? '',
    telephonePrevenir: etudiant.coordonnees.telephonePrevenir ?? '',
  };
  const versCorps = (v: typeof initial) => ({
    telephone: vide(v.telephone),
    email: vide(v.email),
    adresse: vide(v.adresse),
    personneAPrevenir: vide(v.personneAPrevenir),
    telephonePrevenir: vide(v.telephonePrevenir),
    version: etudiant.version,
  });
  const form = useForm({
    mode: 'controlled',
    initialValues: initial,
    validate: (v) => {
      const parsed = zod4Resolver(CoordonneesEtudiantSchema)(versCorps(v));
      return Object.fromEntries(Object.entries(parsed).map(([k, m]) => [k, m ? t(String(m)) : null]));
    },
  });
  const submit = () => {
    if (form.validate().hasErrors) return;
    mutation.mutate(versCorps(form.values), {
      onSuccess: () => {
        notifySuccess(t('e06.coordonnees.succes'));
        onClose();
      },
    });
  };
  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      title={t('e06.coordonnees.modifier')}
      size="md"
      dirty={form.isDirty()}
      onSubmit={submit}
      submitting={mutation.isPending}
      error={mutation.error}
      onReload={() => {
        mutation.reset();
        onReload();
        onClose();
      }}
    >
      <TextInput label={t('e06.champs.telephone')} {...form.getInputProps('telephone')} />
      <TextInput label={t('e06.champs.email')} type="email" {...form.getInputProps('email')} />
      <TextInput label={t('e06.champs.adresse')} {...form.getInputProps('adresse')} />
      <TextInput label={t('e06.champs.personneAPrevenir')} {...form.getInputProps('personneAPrevenir')} />
      <TextInput label={t('e06.coordonnees.sonTelephone')} {...form.getInputProps('telephonePrevenir')} />
    </FenetreFormulaire>
  );
}
