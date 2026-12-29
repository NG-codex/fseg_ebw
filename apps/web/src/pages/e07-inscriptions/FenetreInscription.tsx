import { InscriptionCreationSchema } from '@fseg/contrats';
import { Select } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { useEtudiant } from '../../api/etudiants';
import { useInscrire } from '../../api/inscriptions';
import { useFormations } from '../../api/referentiel';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { notifySuccess } from '../../components/notifications';
import { useAnnee } from '../../context/annee';
import { nomComplet } from './libelles';
import { RappelReinscription } from './RappelReinscription';

type Props = { etudiantId: string; onClose: () => void; onSaved: (inscriptionId: string) => void };

type Statut = 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';
type Valeurs = { formationId: string | null; statut: Statut };

const STATUTS: readonly Statut[] = ['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL'];

/**
 * "Inscrire pour <année>" (É-07, F-11 E): formation of the open year and status, chosen by the agent (the server
 * does not propose them), with a reminder of last year and of the arrears before saving (8.9-a); a repeater or a
 * conditional pass has a programme to generate and validate (É-22).
 */
export function FenetreInscription({ etudiantId, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const { annee, label } = useAnnee();
  const etudiant = useEtudiant(etudiantId);
  const formations = useFormations(annee?.id);
  const inscrire = useInscrire();
  const form = useForm<Valeurs>({
    initialValues: { formationId: null, statut: 'NOUVEAU' },
    validate: (v) => zod4Resolver(InscriptionCreationSchema)({ etudiantId, ...v }),
  });

  const statut = form.getValues().statut;
  const error = (field: string) => (form.errors[field] ? t(String(form.errors[field])) : undefined);
  const identite = etudiant.data?.identite;

  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      size="md"
      title={
        identite
          ? t('e07.inscription.titre', { nom: nomComplet(identite), annee: label })
          : t('e07.actions.inscrire', { annee: label })
      }
      dirty={form.isDirty()}
      submitLabel={t('e07.inscription.bouton')}
      submitting={inscrire.isPending}
      error={inscrire.error}
      onSubmit={form.onSubmit((v) =>
        inscrire.mutate(
          { etudiantId, formationId: v.formationId ?? '', statut: v.statut },
          {
            onSuccess: (situation) => {
              notifySuccess(t('e07.inscription.succes', { annee: label }));
              onSaved(situation.inscriptionId);
            },
          },
        ),
      )}
    >
      {etudiant.isLoading ? (
        <Loading />
      ) : (
        <>
          <ModalError error={etudiant.error} />
          <RappelReinscription etudiantId={etudiantId} />
          <Select
            label={t('e07.inscription.formation')}
            withAsterisk
            searchable
            data-autofocus
            data={(formations.data ?? []).map((f) => ({ value: f.id, label: f.intitule }))}
            {...form.getInputProps('formationId')}
            error={error('formationId')}
          />
          <Select
            label={t('e07.inscription.statut')}
            withAsterisk
            data={STATUTS.map((s) => ({ value: s, label: t(`e07.statuts.${s}`) }))}
            {...form.getInputProps('statut')}
          />
          {statut !== 'NOUVEAU' && <Banner tone="info">{t('e07.inscription.programme')}</Banner>}
        </>
      )}
    </FenetreFormulaire>
  );
}
