import { RequeteCreationSchema, type Requete, type Session } from '@fseg/contrats';
import { Select, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useProgramme } from '../../api/parcours';
import { useEnregistrerRequete } from '../../api/requetes';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { localized } from '../../i18n/formats';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { ChampEtudiantRequete } from './ChampEtudiantRequete';
import classes from './Requetes.module.css';

type Valeurs = { sessionId: string; inscriptionId: string; etudiant: string; matiereId: string; motif: string };

type Props = {
  /** Sessions of the year that take requests (state PUBLIEE, `TRAITER_REQUETE` in `actionsPermises`). */
  sessions: Session[];
  onClose: () => void;
  onSaved: (requete: Requete) => void;
};

/**
 * "Nouvelle requête" (F-37 E): the registry records the complaint a student brought, on a published session of the
 * year: student, subject of his programme for the semester of the session (RG-19), motif. The server checks the state
 * of the session, the year of the inscription and the deadline (refusal with the date), then gives the number.
 */
export function FenetreNouvelleRequete({ sessions, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const libelleSession = useLibelleSession();
  const enregistrer = useEnregistrerRequete();
  const form = useForm<Valeurs>({
    initialValues: { sessionId: '', inscriptionId: '', etudiant: '', matiereId: '', motif: '' },
    validate: (v) => {
      const errors: Record<string, string> = {};
      if (!v.sessionId) errors.sessionId = 'erreurs.champ.obligatoire';
      if (!v.inscriptionId) errors.etudiant = 'erreurs.champ.obligatoire';
      if (!v.matiereId) errors.matiereId = 'erreurs.champ.obligatoire';
      const motif = RequeteCreationSchema.shape.motif.safeParse(v.motif);
      if (!motif.success) errors.motif = motif.error.issues[0]?.message ?? 'erreurs.champ.obligatoire';
      return errors;
    },
  });
  // A single published session is chosen for the registry, even when the sessions arrive after the form opened.
  const seule = sessions.length === 1 ? sessions[0]!.id : null;
  useEffect(() => {
    if (!seule || form.getValues().sessionId) return;
    const valeurs = { ...form.getValues(), sessionId: seule };
    const intact = !form.isDirty();
    form.setValues(valeurs);
    // Chosen by the screen, not typed: closing the untouched form asks nothing.
    if (intact) form.resetDirty(valeurs);
    // form is stable; only the list of sessions matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seule]);
  const v = form.getValues();
  const session = sessions.find((s) => s.id === v.sessionId);
  const programme = useProgramme(v.inscriptionId || undefined);
  // Subjects the student sits at the semester of the session: lines neither cancelled nor exempted (RG-19).
  const matieres = (programme.data?.lignes ?? []).filter(
    (l) => !l.annulee && !l.dispensee && (!session || l.semestre === session.semestre),
  );
  const aideMatiere = !v.inscriptionId
    ? t('e16.nouvelle.matiereAttente')
    : programme.data && matieres.length === 0
      ? t('e16.nouvelle.matiereAucune')
      : undefined;
  const error = (champ: keyof Valeurs) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);

  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      size="md"
      dirty={form.isDirty()}
      submitting={enregistrer.isPending}
      error={enregistrer.error ?? programme.error}
      form={form}
      champs={{ inscriptionId: 'etudiant' }}
      title={
        <span>
          {t('e16.nouvelle.titre')}
          <span className={classes.sousTitre}>{t('e16.nouvelle.sousTitre')}</span>
        </span>
      }
      submitLabel={t('e16.nouvelle.enregistrer')}
      onSubmit={form.onSubmit((valeurs) =>
        enregistrer.mutate(
          {
            sessionId: valeurs.sessionId,
            inscriptionId: valeurs.inscriptionId,
            matiereId: valeurs.matiereId,
            motif: valeurs.motif.trim(),
          },
          {
            onSuccess: (r) => {
              notifySuccess(t('e16.nouvelle.succes', { numero: r.numero ?? '' }));
              onSaved(r);
            },
          },
        ),
      )}
    >
      <Select
        label={t('e16.nouvelle.session')}
        withAsterisk
        placeholder={sessions.length ? undefined : t('e16.nouvelle.aucuneSession')}
        data={sessions.map((s) => ({ value: s.id, label: libelleSession.court(s) }))}
        {...form.getInputProps('sessionId')}
        onChange={(id) => {
          form.setFieldValue('sessionId', id ?? '');
          form.setFieldValue('matiereId', '');
        }}
        error={error('sessionId')}
      />
      <ChampEtudiantRequete
        value={v.etudiant}
        onChange={(libelle) => {
          // The field also reports the label of the option just chosen (after `onSelect`): the choice is kept.
          if (libelle === form.getValues().etudiant) return;
          form.setFieldValue('etudiant', libelle);
          form.setFieldValue('inscriptionId', '');
          form.setFieldValue('matiereId', '');
        }}
        onSelect={(id, libelle) => {
          form.setFieldValue('etudiant', libelle);
          form.setFieldValue('inscriptionId', id);
          form.setFieldValue('matiereId', '');
        }}
        error={error('etudiant')}
      />
      <Select
        label={t('e16.nouvelle.matiere')}
        withAsterisk
        searchable
        disabled={!v.inscriptionId || matieres.length === 0}
        description={aideMatiere}
        data={matieres.map((l) => ({
          value: l.matiereId,
          label: `${l.code} - ${localized(l.intitule, l.intituleEn)}`,
        }))}
        {...form.getInputProps('matiereId')}
        error={error('matiereId')}
      />
      <Textarea
        label={t('e16.nouvelle.motif')}
        description={t('e16.nouvelle.motifAide')}
        withAsterisk
        autosize
        minRows={3}
        maxRows={6}
        maxLength={2000}
        {...form.getInputProps('motif')}
        error={error('motif')}
      />
    </FenetreFormulaire>
  );
}
