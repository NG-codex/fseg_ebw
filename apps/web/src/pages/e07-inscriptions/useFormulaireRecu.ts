import { PaiementCreationSchema, type Paiement, type SituationFinanciere } from '@fseg/contrats';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo } from 'react';
import { ApiError } from '../../api/client';
import { useEnregistrerPaiement, type PaiementSaisi } from '../../api/inscriptions';
import { useAnnee } from '../../context/annee';
import { anneeCourante, anneesImputation, apercuRecu } from './apercuRecu';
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
  montant: number | null;
  datePaiement: string;
};

/** Banks already used on this student's receipts, the latest first (the server has no list of banks yet). */
function banquesConnues(paiements: Paiement[]) {
  const triees = [...paiements].sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  return [...new Set(triees.map((p) => p.banque))].map((nom, i) => ({ nom, recente: i === 0 }));
}

/**
 * State of the receipt form (mockup V21): amounts allowed by the server (RG-08, RG-52), today, last bank used, validation by the
 * shared schema, preview, and the save call.
 */
export function useFormulaireRecu(situation: SituationFinanciere) {
  const { annees } = useAnnee();
  const banques = useMemo(() => banquesConnues(situation.paiements), [situation.paiements]);
  const imputations = useMemo(() => anneesImputation(situation), [situation]);
  const aujourdhui = isoDate(new Date());
  const debut = annees.find((a) => a.id === situation.anneeId)?.dateDebut;
  const min = debut ? isoDate(new Date(new Date(debut).getTime() - JOURS_AVANT_DEBUT_ANNEE * 86_400_000)) : '';
  const natures: NaturePaiement[] = [
    ...(imputations.length ? (['DROITS_UNIVERSITAIRES'] as const) : []),
    ...(situation.fraisAnnee.montantRecu !== null ? (['FRAIS_MEDICAUX'] as const) : []),
  ];
  const natureInitiale = natures[0] ?? 'DROITS_UNIVERSITAIRES';
  const mutation = useEnregistrerPaiement();

  const courante = anneeCourante(situation);
  /** Medical fees belong to the year viewed; university fees may go to an earlier year with arrears (RG-42). */
  const anneesDe = (nature: NaturePaiement) =>
    nature === 'FRAIS_MEDICAUX' || !imputations.length ? [courante] : imputations;
  const anneeDe = (nature: NaturePaiement, inscriptionId: string) =>
    anneesDe(nature).find((a) => a.inscriptionId === inscriptionId) ?? anneesDe(nature)[0] ?? courante;
  const montantsDe = (nature: NaturePaiement, inscriptionId: string): number[] => {
    if (nature === 'DROITS_UNIVERSITAIRES') return anneeDe(nature, inscriptionId).montantsRecu;
    return situation.fraisAnnee.montantRecu === null ? [] : [situation.fraisAnnee.montantRecu];
  };
  /** Values that depend on the nature and the year: the first amount allowed is selected. */
  const choix = (nature: NaturePaiement, voulue: string) => {
    const { inscriptionId } = anneeDe(nature, voulue);
    return { nature, inscriptionId, montant: montantsDe(nature, inscriptionId)[0] ?? null };
  };

  const toBody = (v: ValeursRecu) => {
    const annee = anneeDe(v.nature, v.inscriptionId);
    const apercu = apercuRecu(situation, annee, v.nature, Number(v.montant));
    return {
      nature: v.nature,
      tranche: apercu.tranche,
      montant: v.montant ?? undefined,
      datePaiement: v.datePaiement,
      numeroRecu: v.numeroRecu.trim(),
      banque: (v.banque === AUTRE_BANQUE ? v.banqueAutre : (v.banque ?? '')).trim(),
    };
  };

  const form = useForm<ValeursRecu>({
    initialValues: {
      ...choix(natureInitiale, situation.inscriptionId),
      banque: banques[0]?.nom ?? null,
      banqueAutre: '',
      numeroRecu: '',
      datePaiement: aujourdhui,
    },
    validate: (values) => {
      const body = toBody(values);
      const errors = zod4Resolver(PaiementCreationSchema)(body as Record<string, unknown>) as Record<
        string,
        string | null
      >;
      if (values.banque === AUTRE_BANQUE && errors.banque) {
        errors.banqueAutre = errors.banque;
        delete errors.banque;
      }
      return errors;
    },
  });

  const values = form.getValues();
  const annee = anneeDe(values.nature, values.inscriptionId);
  const apercu = apercuRecu(situation, annee, values.nature, Number(values.montant));
  const doublon = mutation.error instanceof ApiError && mutation.error.code === 'DOUBLON' ? mutation.error : null;

  return {
    form,
    banques,
    annees: anneesDe(values.nature),
    natures,
    montants: montantsDe(values.nature, values.inscriptionId),
    apercu,
    bornes: { min, max: aujourdhui },
    mutation,
    /** Duplicate receipt (409 DOUBLON): shown under the receipt number, the other errors at the top of the modal. */
    doublon,
    changerNature: (nature: NaturePaiement) => {
      form.setValues(choix(nature, situation.inscriptionId));
    },
    changerAnnee: (inscriptionId: string) => {
      form.setValues(choix(form.getValues().nature, inscriptionId));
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
