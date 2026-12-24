import { describe, expect, it } from 'vitest';
import {
  AutorisationsRequeteSchema,
  CertificationSchema,
  DecisionMotiveeSchema,
  InscriptionCreationSchema,
  MoratoireCreationSchema,
  MoratoiresRequeteSchema,
  PaiementCreationSchema,
  PieceMoratoireModificationSchema,
  PieceMoratoireSaisieSchema,
  PaiementSchema,
  RetenueSchema,
  RetenuesRequeteSchema,
  SituationFinanciereSchema,
  ValidationSchema,
} from './inscriptions.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

describe('contrats des autorisations (É-08)', () => {
  it('AutorisationsRequeteSchema : semestre 1 ou 2, converti depuis la chaîne de la requête', () => {
    expect(AutorisationsRequeteSchema.parse({ semestre: '2', niveau: 'L1' })).toMatchObject({
      semestre: 2,
      niveau: 'L1',
    });
    expect(AutorisationsRequeteSchema.safeParse({ semestre: '3' }).success).toBe(false);
    expect(AutorisationsRequeteSchema.safeParse({ semestre: '1', annee: 'pas-un-uuid' }).success).toBe(false);
  });
});

describe('contrats des moratoires (É-25, RG-29, RG-61)', () => {
  const valide = {
    sessionId: '00000000-0000-4000-8000-000000000001',
    pieces: ['00000000-0000-4000-8000-000000000002'],
    montantAAtteindre: 25000,
    echeance: '2099-12-31',
    motif: 'Difficultés familiales, dossier complet',
  };

  it('RG-61 MoratoireCreationSchema : demande complète acceptée, échéance convertie', () => {
    const m = MoratoireCreationSchema.parse(valide);
    expect(m.echeance).toBeInstanceOf(Date);
    expect(m.pieces).toHaveLength(1);
  });

  it('RG-61 MoratoireCreationSchema : session, pièces, montant et échéance future contrôlés', () => {
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, sessionId: 'x' }))).toContain(
      'erreurs.moratoire.session',
    );
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, pieces: [] }))).toContain(
      'erreurs.moratoire.pieces',
    );
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, montantAAtteindre: 0 }))).toContain(
      'erreurs.moratoire.montant',
    );
    expect(messages(MoratoireCreationSchema.safeParse({ ...valide, echeance: '2020-10-01' }))).toContain(
      'erreurs.moratoire.echeance',
    );
  });

  it('RG-61 pièces du dossier : libellé contrôlé, ordre et activation par défaut, version exigée en modification', () => {
    expect(PieceMoratoireSaisieSchema.parse({ libelle: 'Lettre de demande' })).toMatchObject({
      ordre: 0,
      active: true,
    });
    expect(messages(PieceMoratoireSaisieSchema.safeParse({ libelle: 'A' }))).toContain(
      'erreurs.moratoire.libellePiece',
    );
    expect(PieceMoratoireModificationSchema.safeParse({ libelle: 'Lettre' }).success).toBe(false);
    expect(PieceMoratoireModificationSchema.safeParse({ libelle: 'Lettre', version: 1 }).success).toBe(true);
  });

  it('DecisionMotiveeSchema et ValidationSchema : motif obligatoire, version facultative', () => {
    expect(DecisionMotiveeSchema.safeParse({ motif: 'Pièces justificatives absentes', version: 2 }).success).toBe(true);
    expect(DecisionMotiveeSchema.safeParse({ motif: 'court' }).success).toBe(false);
    expect(ValidationSchema.parse(undefined)).toEqual({});
    expect(ValidationSchema.safeParse({ version: 'x' }).success).toBe(false);
  });

  it('RetenuesRequeteSchema et RetenueSchema : filtres par session et statut, levée automatique ou manuelle', () => {
    expect(RetenuesRequeteSchema.safeParse({ statut: 'ACTIVE' }).success).toBe(true);
    expect(RetenuesRequeteSchema.safeParse({ statut: 'EXPIREE' }).success).toBe(false);
    expect(RetenuesRequeteSchema.safeParse({ session: 'x' }).success).toBe(false);
    const r = {
      id: 'r',
      inscriptionId: 'i',
      matricule: '26E0001',
      noms: 'ESSAI',
      prenoms: 'Un',
      formation: 'L1 SEG',
      session: { id: 's', semestre: 1, type: 'NORMALE' },
      motif: 'MORATOIRE',
      montantDu: 25000,
      creeLe: '2026-12-23T00:00:00.000Z',
      statut: 'LEVEE',
      leveeLe: '2026-12-24T00:00:00.000Z',
      levee: 'MANUELLE',
      leveePar: 'Responsable Essai',
      motifLevee: 'Décision du Doyen',
    };
    expect(RetenueSchema.safeParse(r).success).toBe(true);
    expect(RetenueSchema.safeParse({ ...r, levee: 'AUTRE' }).success).toBe(false);
  });

  it('MoratoiresRequeteSchema : statut parmi ceux de l’écran, dont « en attente »', () => {
    expect(MoratoiresRequeteSchema.safeParse({ statut: 'EN_ATTENTE' }).success).toBe(true);
    expect(MoratoiresRequeteSchema.safeParse({ statut: 'INCONNU' }).success).toBe(false);
    expect(MoratoiresRequeteSchema.safeParse({ etudiant: '7d1f3c2a-1b2c-4d5e-8f90-123456789abc' }).success).toBe(true);
    expect(MoratoiresRequeteSchema.safeParse({ etudiant: 'x' }).success).toBe(false);
  });
});

describe('contrats de l’inscription et des reçus (É-07)', () => {
  const id = '00000000-0000-4000-8000-000000000001';

  it('InscriptionCreationSchema : étudiant et formation obligatoires, statut NOUVEAU par défaut', () => {
    expect(InscriptionCreationSchema.parse({ etudiantId: id, formationId: id }).statut).toBe('NOUVEAU');
    expect(InscriptionCreationSchema.safeParse({ etudiantId: id, formationId: id, statut: 'AUTRE' }).success).toBe(
      false,
    );
  });

  const recu = { tranche: 1, montant: 25000, numeroRecu: '004512', banque: 'UBA', datePaiement: '2026-10-03' };

  it('PaiementCreationSchema : reçu complet accepté, nature par défaut droits universitaires', () => {
    const p = PaiementCreationSchema.parse(recu);
    expect(p).toMatchObject({ nature: 'DROITS_UNIVERSITAIRES', montant: 25000 });
    expect(p.datePaiement).toBeInstanceOf(Date);
  });

  it('PaiementCreationSchema : montant, tranche, reçu, banque et date future contrôlés', () => {
    expect(messages(PaiementCreationSchema.safeParse({ ...recu, montant: 0 }))).toContain('erreurs.paiement.montant');
    expect(messages(PaiementCreationSchema.safeParse({ ...recu, montant: 12.5 }))).toContain(
      'erreurs.paiement.montant',
    );
    expect(messages(PaiementCreationSchema.safeParse({ ...recu, tranche: 0 }))).toContain('erreurs.paiement.tranche');
    expect(messages(PaiementCreationSchema.safeParse({ ...recu, numeroRecu: ' ' }))).toContain(
      'erreurs.paiement.numeroRecu',
    );
    expect(messages(PaiementCreationSchema.safeParse({ ...recu, banque: 'U' }))).toContain('erreurs.paiement.banque');
    expect(messages(PaiementCreationSchema.safeParse({ ...recu, datePaiement: '2099-01-01' }))).toContain(
      'erreurs.paiement.dateFuture',
    );
  });

  it('CertificationSchema : nom de l’agent obligatoire, date facultative et non future', () => {
    expect(CertificationSchema.safeParse({ certifieParNom: 'NGONO Marie' }).success).toBe(true);
    expect(CertificationSchema.safeParse({ certifieParNom: 'NGONO Marie', certifieLe: '2026-10-04' }).success).toBe(
      true,
    );
    expect(messages(CertificationSchema.safeParse({ certifieParNom: 'X' }))).toContain('erreurs.paiement.certifiePar');
    expect(
      messages(CertificationSchema.safeParse({ certifieParNom: 'NGONO Marie', certifieLe: '2099-01-01' })),
    ).toContain('erreurs.paiement.dateFuture');
  });

  const paiement = {
    id,
    inscriptionId: id,
    annee: '2026-2027',
    nature: 'DROITS_UNIVERSITAIRES',
    tranche: 1,
    montant: 25000,
    numeroRecu: '004512',
    banque: 'UBA',
    datePaiement: '2026-10-03',
    codeQr: null,
    statut: 'VALIDE',
    annulationEnAttente: false,
    motifAnnulation: null,
    motifRefusAnnulation: null,
    motifDepassement: null,
    certifieLe: null,
    certifieParNom: null,
    creeLe: '2026-10-03T10:00:00.000Z',
    version: 1,
  };

  it('PaiementSchema : forme renvoyée par l’API', () => {
    expect(PaiementSchema.safeParse(paiement).success).toBe(true);
    expect(PaiementSchema.safeParse({ ...paiement, statut: 'SUPPRIME' }).success).toBe(false);
  });

  it('SituationFinanciereSchema : situation complète acceptée, statut des frais contrôlé', () => {
    const semestre = { autorise: true, seuil: 25000, resteAPayer: 0, motifs: [], parMoratoire: null };
    const situation = {
      inscriptionId: id,
      etudiantId: id,
      matricule: '26EM0412A',
      noms: 'MBARGA',
      prenoms: 'Paul',
      anneeId: id,
      annee: '2026-2027',
      formationId: id,
      formation: 'L1 SEG',
      statut: 'NOUVEAU',
      date: '2026-10-01T00:00:00.000Z',
      droits: { total: 50000, paye: 25000, solde: 25000, montantsRecu: [25000] },
      fraisAnnee: { statut: 'PAYES_PREINSCRIPTION', recu: null, montantRecu: null },
      autorisations: { semestre1: semestre, semestre2: { ...semestre, autorise: false, motifs: ['DROITS'] } },
      historique: [
        {
          inscriptionId: id,
          annee: '2026-2027',
          formation: 'L1 SEG',
          droitsDus: 50000,
          paye: 25000,
          solde: 25000,
          montantsRecu: [25000],
        },
      ],
      arrieres: 0,
      paiements: [paiement],
      moratoires: [
        {
          id,
          reference: 'FSEG-MOR-2026-0001',
          referenceDecision: null,
          echeance: '2026-12-31',
          semestres: [1],
          statut: 'ACTIF',
        },
      ],
      retenues: [{ id, sessionId: id, motif: 'NON_PAYE', montantDu: 25000 }],
    };
    expect(SituationFinanciereSchema.safeParse(situation).success).toBe(true);
    expect(
      SituationFinanciereSchema.safeParse({ ...situation, fraisAnnee: { ...situation.fraisAnnee, statut: 'INCONNU' } })
        .success,
    ).toBe(false);
  });
});
