import type { JuryCreation, PorteeJury } from '@fseg/contrats';
import { MultiSelect, Select, Stack, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreerJury } from '../../api/jurys';
import { useFormations, useSessions } from '../../api/referentiel';
import { ChampDate } from '../../components/ChampDate';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { formationLabel } from '../../components/formationLabel';
import { notifySuccess } from '../../components/notifications';

const VIDE = {
  portee: 'NIVEAU' as PorteeJury,
  formationIds: [] as string[],
  sessionId: '',
  dateJury: '',
  dateSessionExamen: '',
  intitule: '',
  presidentNom: '',
};

/** Creation of a summary board (F-41 E): scope, programmes of one level, reference session, its own date. */
export function FormulaireJury({
  opened,
  onClose,
  anneeId,
  onCree,
}: {
  opened: boolean;
  onClose: () => void;
  anneeId: string;
  onCree: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [v, setV] = useState(VIDE);
  const formations = useFormations(anneeId, opened);
  const sessions = useSessions(anneeId, opened);
  const creer = useCreerJury();
  const poser = <K extends keyof typeof VIDE>(k: K, valeur: (typeof VIDE)[K]) => setV((x) => ({ ...x, [k]: valeur }));
  const fermer = () => {
    setV(VIDE);
    creer.reset();
    onClose();
  };
  const enregistrer = () => {
    const d: JuryCreation = { ...v, presidentNom: v.presidentNom || undefined };
    creer.mutate(d, {
      onSuccess: (j) => {
        notifySuccess(t('jurys.notifications.cree'));
        onCree(j.id);
        fermer();
      },
    });
  };
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={fermer}
      title={t('jurys.formulaire.titre')}
      dirty={JSON.stringify(v) !== JSON.stringify(VIDE)}
      onSubmit={enregistrer}
      submitLabel={t('jurys.formulaire.enregistrer')}
      submitting={creer.isPending}
      error={creer.error}
    >
      <Stack gap="sm">
        <Select
          label={t('jurys.formulaire.portee')}
          data={(['NIVEAU', 'CYCLE'] as const).map((p) => ({ value: p, label: t(`jurys.portees.${p}`) }))}
          value={v.portee}
          onChange={(x) => poser('portee', (x ?? 'NIVEAU') as PorteeJury)}
          allowDeselect={false}
        />
        <MultiSelect
          label={t('jurys.formulaire.formations')}
          data={(formations.data ?? []).map((f) => ({ value: f.id, label: formationLabel(f) }))}
          value={v.formationIds}
          onChange={(x) => poser('formationIds', x)}
          searchable
          required
        />
        <Select
          label={t('jurys.formulaire.session')}
          data={(sessions.data ?? []).map((s) => ({
            value: s.id,
            label: `S${s.semestre} · ${t(`typesSession.${s.type}`)} · ${t(`etatsSession.${s.etat}`)}`,
          }))}
          value={v.sessionId || null}
          onChange={(x) => poser('sessionId', x ?? '')}
          required
        />
        <ChampDate label={t('jurys.formulaire.dateJury')} required onChange={(x) => poser('dateJury', x)} />
        <ChampDate
          label={t('jurys.formulaire.dateSessionExamen')}
          required
          onChange={(x) => poser('dateSessionExamen', x)}
        />
        <TextInput
          label={t('jurys.formulaire.intitule')}
          value={v.intitule}
          onChange={(e) => poser('intitule', e.currentTarget.value)}
          required
        />
        <TextInput
          label={t('jurys.formulaire.president')}
          value={v.presidentNom}
          onChange={(e) => poser('presidentNom', e.currentTarget.value)}
        />
      </Stack>
    </FenetreFormulaire>
  );
}
