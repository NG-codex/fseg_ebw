import { DemandeCorrectionCreationSchema, type ObjetDemandeCorrection } from '@fseg/contrats';
import { Checkbox, SegmentedControl, Select, Textarea, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeposerDemande } from '../../api/demandesCorrection';
import { ChampMotif } from '../../components/ChampMotif';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { notifySuccess } from '../../components/notifications';
import { estMessageZodParDefaut } from '../../i18n/messagesZod';
import classes from './DemandesCorrection.module.css';

/**
 * What a request is about, given by the screen it is filed from: the épreuve (and possibly the copy) of an exam
 * datum, the matière and its students for a TD mark, or nothing for the maquette and the institution (free text).
 */
export type ContexteDemande =
  | { objet: 'EN_TETE' | 'NOTE_EXAMEN'; epreuveId: string; numeroAnonymat?: string; copieId?: string }
  | {
      objet: 'NOTE_TD';
      matiereId: string;
      /** Students of the grid: "26EM0137A – NGONO Marie". */
      etudiants: { inscriptionId: string; libelle: string }[];
      ccSeul: boolean;
    }
  | { objet: 'MAQUETTE' | 'ETABLISSEMENT' };

type Props = {
  opened: boolean;
  onClose: () => void;
  /** Objects offered (first one chosen); several: a choice at the top (É-12: header or exam mark). */
  contextes: ContexteDemande[];
};

type Champ =
  | 'numeroAnonymat'
  | 'matricule'
  | 'nouveauNumeroAnonymat'
  | 'note'
  | 'inscriptionId'
  | 'presenceParticipation'
  | 'controleContinu'
  | 'cible'
  | 'valeurProposee'
  | 'motif'
  | 'pieceReference';
type Valeurs = Record<Champ, string> & { absent: boolean };

const VIDE: Valeurs = {
  numeroAnonymat: '',
  matricule: '',
  nouveauNumeroAnonymat: '',
  note: '',
  inscriptionId: '',
  presenceParticipation: '',
  controleContinu: '',
  cible: '',
  valeurProposee: '',
  motif: '',
  pieceReference: '',
  absent: false,
};

/** Optional text: undefined when empty (the field is then left out of the body). */
const facultatif = (v: string) => (v.trim() === '' ? undefined : v.trim());

/** Body of `POST /demandes-correction` for the chosen object, before validation by the shared schema. */
function corps(contexte: ContexteDemande, v: Valeurs): Record<string, unknown> {
  const communs = { motif: v.motif, pieceReference: facultatif(v.pieceReference) };
  switch (contexte.objet) {
    case 'EN_TETE':
    case 'NOTE_EXAMEN': {
      const copie = contexte.copieId
        ? { copieId: contexte.copieId }
        : { epreuveId: contexte.epreuveId, numeroAnonymat: contexte.numeroAnonymat ?? v.numeroAnonymat.trim() };
      return contexte.objet === 'EN_TETE'
        ? {
            objet: 'EN_TETE',
            ...copie,
            ...communs,
            matricule: facultatif(v.matricule),
            nouveauNumeroAnonymat: facultatif(v.nouveauNumeroAnonymat),
          }
        : {
            objet: 'NOTE_EXAMEN',
            ...copie,
            ...communs,
            absent: v.absent,
            note: v.absent ? undefined : facultatif(v.note),
          };
    }
    case 'NOTE_TD':
      return {
        objet: 'NOTE_TD',
        matiereId: contexte.matiereId,
        inscriptionId: v.inscriptionId,
        ...communs,
        presenceParticipation: contexte.ccSeul ? undefined : facultatif(v.presenceParticipation),
        controleContinu: facultatif(v.controleContinu),
      };
    default:
      return { objet: contexte.objet, ...communs, cible: v.cible, valeurProposee: v.valeurProposee };
  }
}

/**
 * "Request a correction" (RG-57, É-30): when a datum can no longer be corrected directly (entry finished, épreuve
 * checked or lifted, maquette or institution of another service), the account files a motivated request handled by
 * someone else. An exam mark is named by its anonymity number only (invariant 3). The shared schema checks the
 * input before sending; the server checks the right of the object (403) and the state of the session (409).
 */
export function FenetreDemandeCorrection({ opened, onClose, contextes }: Props) {
  const { t } = useTranslation();
  const deposer = useDeposerDemande();
  const [choix, setChoix] = useState<ObjetDemandeCorrection | null>(null);
  const [valeurs, setValeurs] = useState<Valeurs>(VIDE);
  const [tente, setTente] = useState(false);
  const contexte = contextes.find((c) => c.objet === choix) ?? contextes[0];
  if (!contexte) return null;

  const fermer = () => {
    setValeurs(VIDE);
    setTente(false);
    setChoix(null);
    deposer.reset();
    onClose();
  };
  const changer = (champ: Champ, valeur: string) => setValeurs((v) => ({ ...v, [champ]: valeur }));

  const resultat = DemandeCorrectionCreationSchema.safeParse(corps(contexte, valeurs));
  const erreurs: Partial<Record<Champ, string>> = {};
  if (!resultat.success)
    for (const issue of resultat.error.issues) {
      const champ = (issue.path[0] === 'copieId' ? 'numeroAnonymat' : issue.path[0]) as Champ;
      erreurs[champ] ??=
        issue.message.startsWith('erreurs.') && !estMessageZodParDefaut(issue.message)
          ? t(issue.message)
          : t('e30.creation.champInvalide');
    }
  const erreur = (champ: Champ) => (tente ? erreurs[champ] : undefined);

  const soumettre = () => {
    setTente(true);
    if (!resultat.success) return;
    deposer.mutate(resultat.data, {
      onSuccess: (demande) => {
        notifySuccess(t('e30.notifications.deposee', { numero: demande.numero }));
        fermer();
      },
    });
  };

  const examen = contexte.objet === 'EN_TETE' || contexte.objet === 'NOTE_EXAMEN';
  return (
    <FenetreFormulaire
      opened={opened}
      onClose={fermer}
      title={t('demandesCorrection.actions.deposer')}
      dirty={JSON.stringify(valeurs) !== JSON.stringify(VIDE)}
      submitLabel={t('e30.creation.deposer')}
      submitting={deposer.isPending}
      error={deposer.error}
      onSubmit={soumettre}
    >
      {contextes.length > 1 && (
        <SegmentedControl
          fullWidth
          value={contexte.objet}
          onChange={(v) => {
            setChoix(v as ObjetDemandeCorrection);
            setTente(false);
          }}
          data={contextes.map((c) => ({ value: c.objet, label: t(`e30.objetsCourts.${c.objet}`) }))}
        />
      )}
      <p className={classes.aide}>{t(`e30.creation.aide.${contexte.objet}`)}</p>

      {examen &&
        (contexte.numeroAnonymat ? (
          <TextInput label={t('e30.champs.numeroAnonymat')} value={contexte.numeroAnonymat} readOnly />
        ) : (
          <TextInput
            label={t('e30.champs.numeroAnonymat')}
            value={valeurs.numeroAnonymat}
            onChange={(e) => changer('numeroAnonymat', e.currentTarget.value)}
            inputMode="numeric"
            maxLength={4}
            withAsterisk
            error={erreur('numeroAnonymat')}
          />
        ))}

      {contexte.objet === 'EN_TETE' && (
        <>
          <TextInput
            label={t('e30.champs.matricule')}
            value={valeurs.matricule}
            onChange={(e) => changer('matricule', e.currentTarget.value)}
            maxLength={20}
            error={erreur('matricule')}
          />
          <TextInput
            label={t('e30.champs.nouveauNumeroAnonymat')}
            value={valeurs.nouveauNumeroAnonymat}
            onChange={(e) => changer('nouveauNumeroAnonymat', e.currentTarget.value)}
            inputMode="numeric"
            maxLength={4}
            error={erreur('nouveauNumeroAnonymat')}
          />
        </>
      )}

      {contexte.objet === 'NOTE_EXAMEN' && (
        <>
          <TextInput
            label={t('e30.champs.note')}
            placeholder="12,5"
            value={valeurs.note}
            onChange={(e) => changer('note', e.currentTarget.value)}
            inputMode="decimal"
            disabled={valeurs.absent}
            withAsterisk={!valeurs.absent}
            error={erreur('note')}
          />
          <Checkbox
            label={t('e30.champs.absent')}
            checked={valeurs.absent}
            onChange={(e) => {
              const absent = e.currentTarget.checked;
              setValeurs((v) => ({ ...v, absent, note: absent ? '' : v.note }));
            }}
          />
        </>
      )}

      {contexte.objet === 'NOTE_TD' && (
        <>
          <Select
            label={t('e30.champs.etudiant')}
            data={contexte.etudiants.map((e) => ({ value: e.inscriptionId, label: e.libelle }))}
            value={valeurs.inscriptionId || null}
            onChange={(v) => changer('inscriptionId', v ?? '')}
            searchable
            withAsterisk
            nothingFoundMessage={t('e30.champs.aucunEtudiant')}
            error={erreur('inscriptionId')}
          />
          {!contexte.ccSeul && (
            <TextInput
              label={t('e30.champs.presenceParticipation')}
              value={valeurs.presenceParticipation}
              onChange={(e) => changer('presenceParticipation', e.currentTarget.value)}
              inputMode="decimal"
              error={erreur('presenceParticipation')}
            />
          )}
          <TextInput
            label={t('e30.champs.controleContinu')}
            description={t('e30.champs.videInchange')}
            value={valeurs.controleContinu}
            onChange={(e) => changer('controleContinu', e.currentTarget.value)}
            inputMode="decimal"
            error={erreur('controleContinu')}
          />
        </>
      )}

      {(contexte.objet === 'MAQUETTE' || contexte.objet === 'ETABLISSEMENT') && (
        <>
          <TextInput
            label={t('e30.champs.cible')}
            placeholder={t(`e30.champs.cibleExemple.${contexte.objet}`)}
            value={valeurs.cible}
            onChange={(e) => changer('cible', e.currentTarget.value)}
            maxLength={200}
            withAsterisk
            error={erreur('cible')}
          />
          <Textarea
            label={t('e30.champs.valeurProposee')}
            value={valeurs.valeurProposee}
            onChange={(e) => changer('valeurProposee', e.currentTarget.value)}
            autosize
            minRows={2}
            maxLength={2000}
            withAsterisk
            error={erreur('valeurProposee')}
          />
        </>
      )}

      <ChampMotif
        value={valeurs.motif}
        onChange={(e) => changer('motif', e.currentTarget.value)}
        error={erreur('motif')}
      />
      <TextInput
        label={t('e30.champs.pieceReference')}
        description={t('e30.champs.pieceAide')}
        value={valeurs.pieceReference}
        onChange={(e) => changer('pieceReference', e.currentTarget.value)}
        maxLength={80}
        error={erreur('pieceReference')}
      />
    </FenetreFormulaire>
  );
}
