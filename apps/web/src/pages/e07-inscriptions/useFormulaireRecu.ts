import { PaiementCreationSchema, type Paiement, type SituationFinanciere } from '@fseg/contrats';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo } from 'react';
import { ApiError } from '../../api/client';
import { useEnregistrerPaiement, type PaiementSaisi } from '../../api/inscriptions';
import { useAnnee } from '../../context/annee';
import { anneesImputation, apercuRecu } from './apercuRecu';
import { isoDate } from './libelles';

type NaturePaiement = Paiement['nature'];

/** Value of the bank list that reveals a free-text bank name (É-07: list + "Autre" with typing). */
export const AUTRE_BANQUE = '__autre__';

/** É-07, receipt form: payment date not before the start of the academic year minus this many days (server rule). */
const JOURS_AVANT_DEBUT_ANNEE = 60;

export type ValeursRecu = {
  nature: NaturePaiement;
  inscriptionId: string;
  banque: string | null;
  banqueAutre: string;
  numeroRecu: string;
  montant: number | string;
  datePaiement: string;
  motifDepassement: string;
};

/** Banks already used on this student's receipts, the latest first (the server has no list of banks yet). */
function banquesConnues(paiements: Paiement[]) {
  const triees = [...paiements].sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  return [...new Set(triees.map((p) => p.banque))].map((nom, i) => ({ nom, recente: i === 0 }));
}

/**
 * State of the receipt form (mockup V21): proposed values (remaining fees, today, last bank used), validation by the
 * shared schema, preview, and the save call.
 */
export function useFormulaireRecu(situation: SituationFinanciere) {
  const { annees } = useAnnee();
  const banques = useMemo(() => banquesConnues(situation.paiements), [situation.paiements]);
  const imputations = useMemo(() => anneesImputation(situation), [situation]);
  const aujourdhui = isoDate(new Date());
  const debut = annees.find((a) => a.id === situation.anneeId)?.dateDebut;
  const min = debut ? isoDate(new Date(new Date(debut).getTime() - JOURS_AVANT_DEBUT_ANNEE * 86_400_000)) : '';
  const natures: NaturePaiement[] =
    situation.fraisAnnee.statut === 'NON_PAYES'
      ? ['DROITS_UNIVERSITAIRES', 'FRAIS_MEDICAUX']
      : ['DROITS_UNIVERSITAIRES'];
  const mutation = useEnregistrerPaiement();

  const montantPropose = (nature: NaturePaiement, inscriptionId: string) => {
    if (nature === 'FRAIS_MEDICAUX') return '';
    const annee = imputations.find((a) => a.inscriptionId === inscriptionId) ?? imputations[0];
    const reste = annee.droits - annee.paye;
    return reste > 0 ? reste : '';
  };

  const toBody = (v: ValeursRecu) => {
    const annee = imputations.find((a) => a.inscriptionId === v.inscriptionId) ?? imputations[0];
    const apercu = apercuRecu(situation, annee, v.nature, Number(v.montant));
    return {
      nature: v.nature,
      tranche: apercu.tranche,
      montant: v.montant === '' ? undefined : Number(v.montant),
      datePaiement: v.datePaiement,
      numeroRecu: v.numeroRecu.trim(),
      banque: (v.banque === AUTRE_BANQUE ? v.banqueAutre : (v.banque ?? '')).trim(),
      motif: apercu.depassement ? v.motifDepassement.trim() : undefined,
    };
  };

  const form = useForm<ValeursRecu>({
    initialValues: {
      nature: 'DROITS_UNIVERSITAIRES',
      inscriptionId: situation.inscriptionId,
      banque: banques[0]?.nom ?? null,
      banqueAutre: '',
      numeroRecu: '',
      montant: montantPropose('DROITS_UNIVERSITAIRES', situation.inscriptionId),
      datePaiement: aujourdhui,
      motifDepassement: '',
    },
    validate: (values) => {
      const body = toBody(values);
      const errors = zod4Resolver(PaiementCreationSchema)(body as Record<string, unknown>) as Record<
        string,
        string | null
      >;
      if (body.motif !== undefined && body.motif.length < 10) errors.motif = 'erreurs.motif.tropCourt';
      if (errors.motif) errors.motifDepassement = errors.motif;
      delete errors.motif;
      if (values.banque === AUTRE_BANQUE && errors.banque) {
        errors.banqueAutre = errors.banque;
        delete errors.banque;
      }
      return errors;
    },
  });

  const values = form.getValues();
  const annee = imputations.find((a) => a.inscriptionId === values.inscriptionId) ?? imputations[0];
  const apercu = apercuRecu(situation, annee, values.nature, Number(values.montant));
  const doublon = mutation.error instanceof ApiError && mutation.error.code === 'DOUBLON' ? mutation.error : null;

  return {
    form,
    banques,
    imputations,
    natures,
    apercu,
    bornes: { min, max: aujourdhui },
    mutation,
    /** Duplicate receipt (409 DOUBLON): shown under the receipt number, the other errors at the top of the modal. */
    doublon,
    changerNature: (nature: NaturePaiement) => {
      form.setFieldValue('nature', nature);
      form.setFieldValue('montant', montantPropose(nature, form.getValues().inscriptionId));
    },
    changerAnnee: (inscriptionId: string) => {
      form.setFieldValue('inscriptionId', inscriptionId);
      form.setFieldValue('montant', montantPropose(form.getValues().nature, inscriptionId));
    },
    enregistrer: (onSaved: (numeroRecu: string, paiementId: string) => void) =>
      form.onSubmit((v) => {
        const body = toBody(v);
        mutation.mutate(
          { inscriptionId: v.inscriptionId, body: body as PaiementSaisi },
          {
            onSuccess: (s) => {
              const nouveau = s?.paiements.find((p) => p.numeroRecu === body.numeroRecu && p.banque === body.banque);
              onSaved(body.numeroRecu, nouveau?.id ?? '');
            },
          },
        );
      })(),
  };
}
