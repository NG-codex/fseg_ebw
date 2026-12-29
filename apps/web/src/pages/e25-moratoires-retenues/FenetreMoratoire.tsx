import { MoratoireCreationSchema, type MoratoireCreation } from '@fseg/contrats';
import { Checkbox, NumberInput, Select, Stack, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useEnregistrerMoratoire, useInscription, usePiecesMoratoire } from '../../api/inscriptions';
import { useSessions } from '../../api/referentiel';
import { ChampDate } from '../../components/ChampDate';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { useAnnee } from '../../context/annee';
import { libelleEtudiant } from '../e07-inscriptions/libelles';
import { ChampEtudiant } from './ChampEtudiant';
import classes from './E25.module.css';
import { useLibellePiece, useLibelleSessionMoratoire } from './libelles';

type Valeurs = {
  inscriptionId: string;
  etudiant: string;
  sessionId: string;
  pieces: string[];
  montantAAtteindre: number | string;
  echeance: string;
  motif: string;
};

type Props = {
  /** Inscription chosen beforehand (from É-07, `?nouveau=<inscription>`); otherwise the student is searched. */
  inscriptionId?: string;
  onClose: () => void;
  onSaved: (moratoireId: string) => void;
};

/** Sessions whose results are published no longer take a request (RG-61). */
const FERMEES = new Set(['PUBLIEE', 'VERROUILLEE']);

const toBody = (v: Valeurs) => ({
  sessionId: v.sessionId,
  pieces: v.pieces,
  montantAAtteindre: v.montantAAtteindre === '' ? undefined : Number(v.montantAAtteindre),
  echeance: v.echeance,
  motif: v.motif,
});

/**
 * "Nouvelle demande de moratoire" (F-61 E, RG-61): the student brought a paper file to the registry, which records
 * the request: session covered (among the sessions created), documents present (list set by the registry), amount
 * to reach before the results are published, deadline and motif. The server gives the reference, to be written on
 * the paper file; the request has no effect until the head of the faculty validates it.
 */
export function FenetreMoratoire({ inscriptionId, onClose, onSaved }: Props) {
  const { t, i18n } = useTranslation();
  const { annee } = useAnnee();
  const prefill = useInscription(inscriptionId);
  const sessions = useSessions(annee?.id);
  const pieces = usePiecesMoratoire();
  const libelleSession = useLibelleSessionMoratoire();
  const libellePiece = useLibellePiece();
  const enregistrer = useEnregistrerMoratoire();
  const form = useForm<Valeurs>({
    initialValues: {
      inscriptionId: '',
      etudiant: '',
      sessionId: '',
      pieces: [],
      montantAAtteindre: '',
      echeance: '',
      motif: '',
    },
    validate: (v) => {
      const errors = zod4Resolver(MoratoireCreationSchema)(toBody(v));
      if (!v.inscriptionId) errors.etudiant = 'erreurs.champ.obligatoire';
      return errors;
    },
  });

  const situation = prefill.data;
  useEffect(() => {
    if (!situation) return;
    const valeurs = {
      ...form.getValues(),
      inscriptionId: situation.inscriptionId,
      etudiant: `${libelleEtudiant(situation)} (${situation.formation})`,
      montantAAtteindre: situation.droits.total,
    };
    form.setValues(valeurs);
    form.resetDirty(valeurs);
    // form is stable; only the loaded inscription matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [situation]);

  // A catalogue key (client check) or the message of a server error put on the field (amount above the fees).
  const error = (field: string) => {
    const e = form.errors[field];
    if (!e) return undefined;
    return i18n.exists(String(e)) ? t(String(e)) : String(e);
  };
  const ouvertes = (sessions.data ?? []).filter((s) => !FERMEES.has(s.etat));
  const actives = (pieces.data ?? []).filter((p) => p.active);

  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      size="md"
      dirty={form.isDirty()}
      submitting={enregistrer.isPending}
      error={enregistrer.error}
      form={form}
      title={
        <span className={classes.modalTitle}>
          {t('e25.nouveau.titre')}
          <span className={classes.subtitle}>{t('e25.nouveau.sousTitre')}</span>
        </span>
      }
      onSubmit={form.onSubmit((v) =>
        enregistrer.mutate(
          { inscriptionId: v.inscriptionId, body: toBody(v) as unknown as MoratoireCreation },
          {
            onSuccess: (m) => {
              notifySuccess(t('e25.nouveau.succes', { reference: m?.reference ?? '' }));
              onSaved(m?.id ?? '');
            },
          },
        ),
      )}
    >
      <ChampEtudiant
        value={form.getValues().etudiant}
        onChange={(libelle) => {
          // The field also reports the label of the option just chosen (after `onSelect`): the choice is kept.
          if (libelle === form.getValues().etudiant) return;
          form.setFieldValue('etudiant', libelle);
          form.setFieldValue('inscriptionId', '');
        }}
        onSelect={(id, libelle) => {
          form.setFieldValue('etudiant', libelle);
          form.setFieldValue('inscriptionId', id);
        }}
        error={error('etudiant')}
      />
      <Select
        label={t('e25.nouveau.session')}
        withAsterisk
        placeholder={ouvertes.length ? undefined : t('e25.nouveau.aucuneSession')}
        data={ouvertes.map((s) => ({ value: s.id, label: libelleSession(s) }))}
        {...form.getInputProps('sessionId')}
        error={error('sessionId')}
      />
      <Checkbox.Group
        label={t('e25.nouveau.pieces')}
        description={t('e25.nouveau.piecesAide')}
        withAsterisk
        {...form.getInputProps('pieces')}
        error={error('pieces')}
      >
        <Stack gap={6} mt={6}>
          {actives.length === 0 && <span className={classes.secondary}>{t('e25.pieces.aucune')}</span>}
          {actives.map((p) => (
            <Checkbox key={p.id} value={p.id} label={libellePiece(p)} />
          ))}
        </Stack>
      </Checkbox.Group>
      <div className={classes.formRow}>
        <NumberInput
          label={t('e25.nouveau.montant')}
          description={t('e25.nouveau.montantAide')}
          withAsterisk
          allowDecimal={false}
          allowNegative={false}
          hideControls
          {...form.getInputProps('montantAAtteindre')}
          error={error('montantAAtteindre')}
        />
        <ChampDate
          label={t('e25.nouveau.echeance')}
          withAsterisk
          {...form.getInputProps('echeance')}
          error={error('echeance')}
        />
      </div>
      <Textarea
        label={t('e25.nouveau.motif')}
        withAsterisk
        autosize
        minRows={2}
        maxRows={5}
        {...form.getInputProps('motif')}
        error={error('motif')}
      />
    </FenetreFormulaire>
  );
}
