import type { Paiement, SituationFinanciere } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { anneesImputation, apercuRecu, recuAttendu, trancheSuivante } from './apercuRecu';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const paiement = (n: number, extra: Partial<Paiement> = {}): Paiement => ({
  id: id(500 + n),
  inscriptionId: id(1),
  annee: '2026-2027',
  nature: 'DROITS_UNIVERSITAIRES',
  tranche: n,
  montant: 25000,
  numeroRecu: `REC-${n}`,
  banque: 'Banque Test',
  datePaiement: '2026-10-05',
  codeQr: null,
  statut: 'VALIDE',
  annulationEnAttente: false,
  motifAnnulation: null,
  motifRefusAnnulation: null,
  motifDepassement: null,
  certifieLe: null,
  certifieParNom: null,
  creeLe: '2026-10-05T09:00:00.000Z',
  version: 1,
  ...extra,
});
const semestre = (seuil: number, autorise: boolean, resteAPayer: number) => ({
  autorise,
  seuil,
  resteAPayer,
  motifs: autorise ? [] : (['DROITS'] as const).slice(),
  parMoratoire: null,
});
const historique = (n: number, annee: string, droitsDus: number, paye: number) => ({
  inscriptionId: id(n),
  annee,
  formation: 'L1 SEG',
  droitsDus,
  paye,
  solde: droitsDus - paye,
  montantsRecu: paye === 25000 ? [25000] : [],
});
const situation = (extra: Partial<SituationFinanciere> = {}): SituationFinanciere => ({
  inscriptionId: id(1),
  etudiantId: id(2),
  matricule: '26EM0137A',
  noms: 'TEST',
  prenoms: 'Etudiante',
  anneeId: id(70),
  annee: '2026-2027',
  formationId: id(80),
  formation: 'L1 SEG',
  statut: 'NOUVEAU',
  date: '2026-09-01T00:00:00.000Z',
  droits: { total: 50000, paye: 25000, solde: 25000, montantsRecu: [25000] },
  fraisAnnee: { statut: 'PAYES_PREINSCRIPTION', recu: null, montantRecu: null },
  autorisations: { semestre1: semestre(25000, true, 0), semestre2: semestre(50000, false, 25000) },
  historique: [],
  arrieres: 0,
  paiements: [paiement(1)],
  moratoires: [],
  retenues: [],
  ...extra,
});

describe('É-07 receipt preview', () => {
  it('proposes the next tranche, ignoring cancelled receipts and medical fees', () => {
    expect(trancheSuivante([])).toBe(1);
    expect(
      trancheSuivante([
        paiement(1),
        paiement(2, { statut: 'ANNULE' }),
        paiement(3, { nature: 'FRAIS_MEDICAUX', tranche: 7 }),
      ]),
    ).toBe(2);
    // First instalment cancelled: it is the one to record again.
    expect(trancheSuivante([paiement(1, { statut: 'ANNULE' }), paiement(2)])).toBe(1);
    // A cancellation only requested still counts (the payment stays VALIDE until validated).
    expect(trancheSuivante([paiement(1), paiement(2, { annulationEnAttente: true })])).toBe(3);
  });

  it('offers the current year, then earlier years with arrears only (RG-42)', () => {
    const s = situation({
      historique: [
        historique(1, '2026-2027', 50000, 25000),
        historique(3, '2025-2026', 50000, 30000),
        historique(4, '2024-2025', 50000, 50000),
      ],
    });
    expect(anneesImputation(s).map((a) => [a.annee, a.droits, a.paye])).toEqual([
      ['2026-2027', 50000, 25000],
      ['2025-2026', 50000, 30000],
    ]);
  });

  it('expects a receipt until fees, arrears and medical fees are all settled', () => {
    const droits = { total: 50000, paye: 50000, solde: 0, montantsRecu: [] };
    expect(recuAttendu(situation())).toBe(true);
    expect(recuAttendu(situation({ droits }))).toBe(false);
    expect(recuAttendu(situation({ droits, historique: [historique(3, '2025-2026', 50000, 25000)] }))).toBe(true);
    const fraisAnnee = { statut: 'NON_PAYES' as const, recu: null, montantRecu: 3000 };
    expect(recuAttendu(situation({ droits, fraisAnnee }))).toBe(true);
  });

  it('second tranche reaching the S2 threshold: allowed to sit semester 2 (mockup V21)', () => {
    const s = situation();
    const apercu = apercuRecu(s, anneesImputation(s)[0]!, 'DROITS_UNIVERSITAIRES', 25000);
    expect(apercu).toEqual({
      tranche: 2,
      dejaPaye: 25000,
      nouveauTotal: 50000,
      droits: 50000,
      effet: { cle: 'autorise', semestre: 2 },
      favorable: true,
    });
  });

  it('threshold reached but medical fees unpaid; still below S1', () => {
    const s = situation({
      fraisAnnee: { statut: 'NON_PAYES', recu: null, montantRecu: 3000 },
      droits: { total: 50000, paye: 0, solde: 50000, montantsRecu: [25000, 50000] },
      paiements: [],
    });
    const annee = anneesImputation(s)[0]!;
    expect(apercuRecu(s, annee, 'DROITS_UNIVERSITAIRES', 25000).effet).toEqual({ cle: 'fraisManquants', semestre: 1 });
    expect(apercuRecu(s, annee, 'DROITS_UNIVERSITAIRES', 10000)).toMatchObject({
      effet: { cle: 'nonAutorise', reste: 15000 },
      favorable: false,
    });
    expect(apercuRecu(s, annee, 'DROITS_UNIVERSITAIRES', Number.NaN)).toMatchObject({
      nouveauTotal: 0,
      effet: { cle: 'nonAutorise', reste: 25000 },
    });
    expect(apercuRecu(s, annee, 'FRAIS_MEDICAUX', 3000)).toMatchObject({
      tranche: 1,
      nouveauTotal: 0,
      effet: { cle: 'fraisMedicaux' },
    });
  });

  it('receipt credited to arrears: settled or still owing', () => {
    const s = situation({
      historique: [historique(3, '2025-2026', 50000, 25000)],
      paiements: [paiement(1), paiement(1, { id: id(601), inscriptionId: id(3), annee: '2025-2026' })],
    });
    const arriere = anneesImputation(s)[1]!;
    expect(apercuRecu(s, arriere, 'DROITS_UNIVERSITAIRES', 25000)).toMatchObject({
      tranche: 2,
      effet: { cle: 'arriereSolde', annee: '2025-2026' },
      favorable: true,
    });
    expect(apercuRecu(s, arriere, 'DROITS_UNIVERSITAIRES', 10000)).toMatchObject({
      effet: { cle: 'arriereReste', annee: '2025-2026', reste: 15000 },
      favorable: false,
    });
  });
});
