import type { DecisionCollective, PorteeDecision, Session } from '@fseg/contrats';
import { Select, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDeciderJury } from '../../api/deliberation';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { ChampDate } from '../../components/ChampDate';
import { ChampMotif } from '../../components/ChampMotif';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import {
  attributionSousBorne,
  porteesProposees,
  surCredits,
  surFormation,
  validerDecision,
  type ChampErreur,
  type ChampsDecision,
} from './decision';
import classes from './seance.module.css';
import { useBande } from './useBande';

export type Saisie = Omit<ChampsDecision, 'referenceId'>;

type Props = {
  session: Session;
  /** Matière, UE or formation aimed at, from the filters of the PV; null if none is chosen. */
  reference: { id: string; libelle: string } | null;
  saisie: Saisie;
  onChange: (saisie: Saisie) => void;
  /** Reason why no decision can be recorded now (session state); null: allowed. */
  raison: string | null;
};

/**
 * « Nouvelle décision collective » of É-15 (F-34 E, RG-13): scope, reference (the matière, UE or formation shown),
 * bounds with the upper one excluded, mark or credits granted, date of the jury and motif, checked by the shared
 * schema, then confirmed. The engine recalculates the session in the same transaction; the PV is read again.
 */
export function FormulaireDecision({ session, reference, saisie, onChange, raison }: Props) {
  const { t } = useTranslation();
  const bande = useBande();
  const [erreurs, setErreurs] = useState<Partial<Record<ChampErreur, string>>>({});
  const [decision, setDecision] = useState<Omit<DecisionCollective, 'version'> | null>(null);
  const decider = useDeciderJury(session);
  const credits = surCredits(saisie.portee);
  const changer = (champ: keyof Saisie, valeur: string) => {
    onChange({ ...saisie, [champ]: valeur });
    setErreurs((e) => ({ ...e, [champ]: undefined }));
  };
  const erreur = (champ: ChampErreur) => (erreurs[champ] ? t(erreurs[champ]) : undefined);

  const verifier = () => {
    const v = validerDecision({ ...saisie, referenceId: reference?.id ?? null });
    if (!v.ok) {
      setErreurs(v.erreurs);
      return;
    }
    setErreurs({});
    decider.reset();
    setDecision(v.decision);
  };

  const enregistrer = () => {
    if (!decision) return;
    decider.mutate(decision, {
      onSuccess: () => {
        setDecision(null);
        onChange({ ...saisie, inferieure: '', superieure: '', attribution: '', motif: '' });
        notifySuccess(t('e15.formulaire.succes'));
      },
    });
  };

  const libelleReference =
    reference?.libelle ??
    t(
      surFormation(saisie.portee)
        ? 'e15.formulaire.choisirFormation'
        : saisie.portee === 'UE'
          ? 'e15.formulaire.choisirUe'
          : 'e15.formulaire.choisirMatiere',
    );

  return (
    <section className={`fseg-carte ${classes.carte}`} aria-labelledby="e15-nouvelle">
      <h2 id="e15-nouvelle" className={classes.titreCarte}>
        {t('e15.formulaire.titre')}
      </h2>
      <div className={classes.formulaire}>
        <Select
          label={t('e15.formulaire.portee')}
          data={porteesProposees(session).map((p) => ({ value: p, label: t(`e15.portees.${p}`) }))}
          value={saisie.portee}
          onChange={(p) => p && onChange({ ...saisie, portee: p as PorteeDecision })}
          allowDeselect={false}
          error={erreur('portee')}
        />
        <div>
          <span className={classes.etiquette}>{t('e15.formulaire.reference')}</span>
          <p className={classes.reference} aria-live="polite">
            {libelleReference}
          </p>
          {erreur('referenceId') && <p className={classes.erreur}>{erreur('referenceId')}</p>}
        </div>
        <div className={classes.bornes}>
          <TextInput
            label={t(credits ? 'e15.formulaire.creditsInferieur' : 'e15.formulaire.borneInferieure')}
            value={saisie.inferieure}
            onChange={(e) => changer('inferieure', e.currentTarget.value)}
            error={erreur('inferieure')}
            inputMode="decimal"
            withAsterisk
          />
          <TextInput
            label={t(credits ? 'e15.formulaire.creditsSuperieur' : 'e15.formulaire.borneSuperieure')}
            value={saisie.superieure}
            onChange={(e) => changer('superieure', e.currentTarget.value)}
            error={erreur('superieure')}
            inputMode="decimal"
            withAsterisk
          />
          <TextInput
            label={t(credits ? 'e15.formulaire.creditsAttribues' : 'e15.formulaire.noteAttribuee')}
            value={saisie.attribution}
            onChange={(e) => changer('attribution', e.currentTarget.value)}
            error={erreur('attribution')}
            inputMode="decimal"
            withAsterisk
          />
        </div>
        <p className={classes.aide}>{t('e15.formulaire.borneExclue')}</p>
        {attributionSousBorne(saisie) && <Banner tone="warning">{t('e15.formulaire.avertissementSousBorne')}</Banner>}
        <ChampDate
          label={t('e15.formulaire.dateJury')}
          value={saisie.dateJury || null}
          onChange={(v) => changer('dateJury', v)}
          error={erreur('dateJury')}
          withAsterisk
        />
        <ChampMotif
          value={saisie.motif}
          onChange={(e) => changer('motif', e.currentTarget.value)}
          error={erreur('motif')}
        />
        <ActionDesactivee reason={raison} fullWidth leftSection={<Icon name="gavel" size={18} />} onClick={verifier}>
          {t('e15.formulaire.enregistrer')}
        </ActionDesactivee>
      </div>
      <ConfirmationSensible
        opened={decision !== null}
        onClose={() => setDecision(null)}
        title={t('e15.confirmation.titre')}
        consequences={
          decision && (
            <>
              <strong>
                {t(`e15.portees.${decision.portee}`)} · {libelleReference} ·{' '}
                {bande({
                  portee: decision.portee,
                  borneInferieure: decision.borneInferieure ?? String(decision.creditsInferieur ?? ''),
                  borneSuperieure: decision.borneSuperieure ?? String(decision.creditsSuperieur ?? ''),
                  noteAttribuee: decision.noteAttribuee ?? null,
                  creditsAttribues: decision.creditsAttribues ?? null,
                })}
              </strong>
              <br />
              {t('e15.confirmation.consequences')}
            </>
          )
        }
        confirmLabel={t('e15.confirmation.bouton')}
        confirmIcon="gavel"
        submitting={decider.isPending}
        error={decider.error}
        onConfirm={enregistrer}
      />
    </section>
  );
}
