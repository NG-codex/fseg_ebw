// É-07 inscription et reçus de paiement, situation financière (F-11 à F-14), levée automatique des retenues
// (RG-30, É-25 critère 3), export Excel des autorisations (É-08). Chaque test crée ses propres étudiants (matricules
// propres à l'exécution) : le jeu de développement et les autres fichiers de test ne sont pas modifiés.
import type { NestExpressApplication } from '@nestjs/platform-express';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { SituationFinanciere } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const c: Record<string, string> = {};
const ids: Record<string, string> = {};
const http = () => request(app.getHttpServer());
const run = String(Date.now()).slice(-7);
let compteur = 0;
const unique = () => `${run}${String(++compteur).padStart(2, '0')}`;

let formationL1 = '';
let formationAncienne = '';
let anneeOuverte = '';
let sessionS2 = '';

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  const comptes: [string, string[], ('FR' | 'EN')?][] = [
    ['GS', ['GS']],
    ['RF', ['RF']],
    ['RE', ['RE']],
    ['OSE', ['OSE']],
    ['GSRF', ['GS', 'RF']],
    ['GSEN', ['GS'], 'EN'],
  ];
  for (const [nom, profils, langue] of comptes) {
    ids[nom] = await preparerCompte(db, `test.pai.${nom.toLowerCase()}`, { profils, langue });
    c[nom] = await connecter(app, `test.pai.${nom.toLowerCase()}`);
  }
  const ouverte = await db.anneeAcademique.findUniqueOrThrow({ where: { libelle: '2026-2027' } });
  anneeOuverte = ouverte.id;
  const l1 = await db.formation.findFirstOrThrow({
    where: { anneeId: ouverte.id, niveau: { code: 'L1' }, specialiteId: null },
  });
  formationL1 = l1.id;
  // Année antérieure, close et sans jeu de règles (reprise) : arriérés RG-42.
  const ancienne = await db.anneeAcademique.upsert({
    where: { libelle: '2025-2026' },
    update: {},
    create: {
      libelle: '2025-2026',
      dateDebut: new Date('2025-10-01'),
      dateFin: new Date('2026-09-30'),
      statut: 'CLOTUREE',
    },
  });
  formationAncienne = (
    (await db.formation.findFirst({ where: { anneeId: ancienne.id, niveauId: l1.niveauId, specialiteId: null } })) ??
    (await db.formation.create({ data: { anneeId: ancienne.id, niveauId: l1.niveauId, filiereId: l1.filiereId } }))
  ).id;
  sessionS2 = (
    await db.session.upsert({
      where: { anneeId_semestre_type: { anneeId: ouverte.id, semestre: 2, type: 'NORMALE' } },
      update: {},
      create: { anneeId: ouverte.id, semestre: 2, type: 'NORMALE' },
    })
  ).id;
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

// Étudiant de test : nouveau (matricule « 26… », entré en 2026) ou ancien (« 24… »).
async function etudiant(ancien: boolean, bloque = false): Promise<string> {
  const e = await db.etudiant.create({
    data: {
      matricule: `${ancien ? '24' : '26'}TP${unique()}`,
      noms: 'ESSAI PAIEMENT',
      prenoms: 'Test',
      sexe: 'F',
      dateNaissance: new Date('2004-03-01'),
      lieuNaissance: 'Ebolowa',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
      bloque,
    },
  });
  return e.id;
}

async function inscription(
  etudiantId: string,
  o: { formationId?: string; annee?: string; frais?: 'PAYES_PREINSCRIPTION' | 'PAYES' | 'NON_PAYES' } = {},
): Promise<string> {
  const i = await db.inscription.create({
    data: {
      etudiantId,
      formationId: o.formationId ?? formationL1,
      anneeLibelle: o.annee ?? '2026-2027',
      fraisMedicaux: o.frais ?? 'PAYES_PREINSCRIPTION',
    },
  });
  return i.id;
}

const recu = (montant: number, extra: Record<string, unknown> = {}) => ({
  tranche: 1,
  montant,
  numeroRecu: `R-${unique()}`,
  banque: 'UBA',
  datePaiement: '2026-10-03',
  ...extra,
});

const payer = (inscriptionId: string, corps: Record<string, unknown>, cookie = c.GS!) =>
  http().post(`/api/v1/inscriptions/${inscriptionId}/paiements`).set('Cookie', cookie).send(corps);

const situation = async (inscriptionId: string, cookie = c.GS!): Promise<SituationFinanciere> =>
  (await http().get(`/api/v1/inscriptions/${inscriptionId}`).set('Cookie', cookie).expect(200)).body;

const actions = async (objetId: string) =>
  (await db.journalAudit.findMany({ where: { objetId }, orderBy: { id: 'asc' } })).map((l) => l.action);

describe('É-07 inscription annuelle (F-11, RG-42, RG-52)', () => {
  it('réinscription d’un ancien : statut enregistré, frais médicaux non payés, arriéré de l’année antérieure', async () => {
    const e = await etudiant(true);
    const avant = await inscription(e, { formationId: formationAncienne, annee: '2025-2026', frais: 'PAYES' });
    await db.paiement.create({
      data: {
        inscriptionId: avant,
        tranche: 1,
        montant: 25000,
        numeroRecu: `ANC-${unique()}`,
        banque: 'UBA',
        datePaiement: new Date('2025-10-10'),
        saisiParId: ids.GS!,
      },
    });

    await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.RF!)
      .send({ etudiantId: e, formationId: formationL1 })
      .expect(403);
    const r = await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.GS!)
      .send({ etudiantId: e, formationId: formationL1, statut: 'REDOUBLANT' })
      .expect(201);
    const s = r.body as SituationFinanciere;
    expect(s).toMatchObject({
      statut: 'REDOUBLANT',
      annee: '2026-2027',
      anneeId: anneeOuverte,
      fraisAnnee: { statut: 'NON_PAYES', recu: null },
      droits: { total: 50000, paye: 0, solde: 50000 },
      arrieres: 25000, // RG-42 : signalé, non bloquant
    });
    expect(s.historique.map((h) => [h.annee, h.solde])).toEqual([
      ['2025-2026', 25000],
      ['2026-2027', 50000],
    ]);
    expect(s.autorisations.semestre1).toMatchObject({ autorise: false, motifs: ['DROITS', 'FRAIS_MEDICAUX'] });
    expect(s.paiements).toHaveLength(1);
    expect(await actions(s.inscriptionId)).toEqual(['INSCRIPTION_CREEE']);

    // Une seule inscription par étudiant et par année.
    const doublon = await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.GS!)
      .send({ etudiantId: e, formationId: formationL1 })
      .expect(409);
    expect(doublon.body).toMatchObject({ code: 'DOUBLON', champ: 'etudiantId' });
    expect(doublon.body.message).toContain('2026-2027');
    expect(doublon.body.message).toContain('L1');
  });

  it('formation d’une année close, étudiant inconnu ou bloqué : refusés', async () => {
    const e = await etudiant(true);
    const close = await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.GS!)
      .send({ etudiantId: e, formationId: formationAncienne })
      .expect(422);
    expect(close.body.champ).toBe('formationId');
    await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.GS!)
      .send({ etudiantId: '00000000-0000-4000-8000-000000000000', formationId: formationL1 })
      .expect(404);
    const bloque = await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.GS!)
      .send({ etudiantId: await etudiant(true, true), formationId: formationL1 })
      .expect(422);
    expect(bloque.body.champ).toBe('etudiantId');
    await http().post('/api/v1/inscriptions').set('Cookie', c.GS!).send({ etudiantId: e }).expect(400);
  });

  it('nouvel étudiant au dossier de préinscription validé : frais payés avec la préinscription (RG-52)', async () => {
    const e = await etudiant(false);
    const campagne = await db.campagnePreinscription.findFirstOrThrow({ where: { anneeId: anneeOuverte } });
    const l1 = await db.formation.findUniqueOrThrow({ where: { id: formationL1 } });
    await db.dossierPreinscription.create({
      data: {
        numero: `DOS-${unique()}`,
        campagneId: campagne.id,
        noms: 'ESSAI PAIEMENT',
        prenoms: 'Test',
        dateNaissance: new Date('2006-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'F',
        nationalite: 'Camerounaise',
        niveauDemandeId: l1.niveauId,
        filiereDemandeeId: l1.filiereId,
        statut: 'VALIDE',
        etudiantId: e,
        saisiParId: ids.GS!,
      },
    });
    const r = await http()
      .post('/api/v1/inscriptions')
      .set('Cookie', c.GS!)
      .send({ etudiantId: e, formationId: formationL1 })
      .expect(201);
    expect(r.body).toMatchObject({ statut: 'NOUVEAU', fraisAnnee: { statut: 'PAYES_PREINSCRIPTION' } });
  });
});

describe('É-07 reçus de paiement (F-12, RG-08, RG-18, RG-37b, RG-52)', () => {
  it('première tranche (25 000) → autorisé au semestre 1, non autorisé au semestre 2 (critère 2)', async () => {
    const i = await inscription(await etudiant(false));
    const r = await payer(i, recu(25000)).expect(201);
    const s = r.body as SituationFinanciere;
    expect(s.droits).toEqual({ total: 50000, paye: 25000, solde: 25000, montantsRecu: [25000] });
    expect(s.autorisations.semestre1).toMatchObject({ autorise: true, seuil: 25000, resteAPayer: 0 });
    expect(s.autorisations.semestre2).toMatchObject({ autorise: false, resteAPayer: 25000, motifs: ['DROITS'] });
    expect(await actions(s.paiements[0]!.id)).toEqual(['PAIEMENT_ENREGISTRE']);
    // Lecture de la situation : RE (L) oui, OSE non.
    await situation(i, c.RE!);
    await http().get(`/api/v1/inscriptions/${i}`).set('Cookie', c.OSE!).expect(403);
    await http().get('/api/v1/inscriptions/00000000-0000-4000-8000-000000000000').set('Cookie', c.GS!).expect(404);
  });

  it('critère 1 : reçu en double (même banque, même numéro) refusé avec le nom de l’étudiant concerné', async () => {
    const e = await etudiant(false);
    const i = await inscription(e);
    const premier = { ...recu(25000), codeQr: `QR-${unique()}` };
    await payer(i, premier).expect(201);
    const autre = await inscription(await etudiant(false));
    const r = await payer(autre, { ...premier, banque: 'uba', codeQr: undefined }).expect(409);
    const matricule = (await db.etudiant.findUniqueOrThrow({ where: { id: e } })).matricule;
    expect(r.body).toMatchObject({ code: 'DOUBLON', champ: 'numeroRecu' });
    expect(r.body.message).toContain('ESSAI PAIEMENT');
    expect(r.body.message).toContain(matricule);
    expect(r.body.message).toContain('03/10/2026');
    // Code QR déjà enregistré.
    const qr = await payer(autre, recu(25000, { codeQr: premier.codeQr })).expect(409);
    expect(qr.body.champ).toBe('codeQr');
  });

  it('RG-08 : un reçu paie exactement une tranche ou la totalité ; tout autre montant est refusé', async () => {
    const i = await inscription(await etudiant(false));
    expect((await situation(i)).droits.montantsRecu).toEqual([25000, 50000]);
    for (const montant of [10000, 30000, 60000]) {
      const r = await payer(i, recu(montant)).expect(422);
      expect(r.body).toMatchObject({ code: 'REGLE_METIER', champ: 'montant' });
      expect(r.body.message).toContain('25000 / 50000');
    }
    await payer(i, recu(25000)).expect(201);
    expect((await payer(i, recu(50000, { tranche: 2 })).expect(422)).body.champ).toBe('montant');
    const solde = (await payer(i, recu(25000, { tranche: 2 })).expect(201)).body as SituationFinanciere;
    expect(solde.droits).toEqual({ total: 50000, paye: 50000, solde: 0, montantsRecu: [] });
    // Droits soldés : plus aucun reçu, même avec un motif.
    const trop = await payer(i, recu(25000, { tranche: 3, motif: 'Imputation à un arriéré' })).expect(422);
    expect(trop.body.message).toContain('déjà soldés');
  });

  it('RG-08 : deux reçus simultanés de la totalité, un seul est enregistré', async () => {
    const i = await inscription(await etudiant(false));
    const r = await Promise.all([payer(i, recu(50000)), payer(i, recu(50000))]);
    expect(r.map((x) => x.status).sort()).toEqual([201, 422]);
    expect((await situation(i)).droits.paye).toBe(50000);
  });

  it('RG-08 : reçu ancien d’un montant irrégulier → à annuler avant tout autre reçu', async () => {
    const i = await inscription(await etudiant(false));
    await db.paiement.create({
      data: {
        inscriptionId: i,
        tranche: 1,
        montant: 15000,
        numeroRecu: `IRR-${unique()}`,
        banque: 'UBA',
        datePaiement: new Date('2026-10-03'),
        saisiParId: ids.GS!,
      },
    });
    const r = await payer(i, recu(25000, { tranche: 2 })).expect(422);
    expect(r.body.message).toContain('aucune tranche');
  });

  it('date : ni future (400), ni plus de 60 jours avant le début de l’année (422) ; montant entier > 0', async () => {
    const i = await inscription(await etudiant(false));
    expect((await payer(i, recu(25000, { datePaiement: '2099-01-01' })).expect(400)).body.champ).toBe('datePaiement');
    expect((await payer(i, recu(25000, { datePaiement: '2026-07-01' })).expect(422)).body.champ).toBe('datePaiement');
    expect((await payer(i, recu(0)).expect(400)).body.champ).toBe('montant');
    await payer(i, recu(25000, { datePaiement: '2026-08-15' })).expect(201);
    await payer('00000000-0000-4000-8000-000000000000', recu(25000)).expect(404);
    await payer(i, recu(25000), c.RF!).expect(403);
  });

  it('RG-52 : frais médicaux d’un ancien → PAYES avec le reçu ; une seule fois ; refusés pour un nouveau', async () => {
    const i = await inscription(await etudiant(true), { frais: 'NON_PAYES' });
    expect((await situation(i)).fraisAnnee.montantRecu).toBe(3000);
    expect((await payer(i, recu(5000, { nature: 'FRAIS_MEDICAUX' })).expect(422)).body.champ).toBe('montant');
    const r = await payer(i, recu(3000, { nature: 'FRAIS_MEDICAUX' })).expect(201);
    expect(r.body.fraisAnnee.montantRecu).toBeNull();
    expect(r.body.fraisAnnee).toMatchObject({ statut: 'PAYES', recu: { banque: 'UBA' } });
    expect(r.body.droits.paye).toBe(0); // distincts des droits universitaires
    const encore = await payer(i, recu(3000, { nature: 'FRAIS_MEDICAUX' })).expect(422);
    expect(encore.body.champ).toBe('nature');
    const nouveau = await inscription(await etudiant(false), { frais: 'NON_PAYES' });
    await payer(nouveau, recu(3000, { nature: 'FRAIS_MEDICAUX' })).expect(422);
  });

  it('RG-37b : certification par le service financier, une seule fois', async () => {
    const i = await inscription(await etudiant(false));
    const p = (await payer(i, recu(25000)).expect(201)).body.paiements[0];
    await http()
      .post(`/api/v1/paiements/${p.id}/certifier`)
      .set('Cookie', c.RF!)
      .send({ certifieParNom: 'NGONO Marie' })
      .expect(403);
    const r = await http()
      .post(`/api/v1/paiements/${p.id}/certifier`)
      .set('Cookie', c.GS!)
      .send({ certifieParNom: 'NGONO Marie', certifieLe: '2026-10-04', version: p.version })
      .expect(200);
    expect(r.body).toMatchObject({ certifieParNom: 'NGONO Marie', version: p.version + 1 });
    expect(r.body.certifieLe).toMatch(/^2026-10-04/);
    await http()
      .post(`/api/v1/paiements/${p.id}/certifier`)
      .set('Cookie', c.GS!)
      .send({ certifieParNom: 'NGONO Marie' })
      .expect(409);
    expect(await actions(p.id)).toEqual(['PAIEMENT_ENREGISTRE', 'PAIEMENT_CERTIFIE']);
  });
});

describe('É-07 annulation d’un paiement (F-13 : GS demande, RF valide ou refuse)', () => {
  it('E11 : un paiement annulé ne compte plus, reste visible avec son motif (critères 3 et 4)', async () => {
    const i = await inscription(await etudiant(false));
    await payer(i, recu(25000)).expect(201);
    const p = (await payer(i, recu(25000, { tranche: 2 })).expect(201)).body.paiements[1];
    const motif = 'Reçu saisi deux fois par erreur';

    await http().post(`/api/v1/paiements/${p.id}/annuler`).set('Cookie', c.RF!).send({ motif }).expect(403);
    const demande = await http()
      .post(`/api/v1/paiements/${p.id}/annuler`)
      .set('Cookie', c.GS!)
      .send({ motif, version: p.version })
      .expect(200);
    expect(demande.body).toMatchObject({ statut: 'VALIDE', annulationEnAttente: true, motifAnnulation: motif });
    // En attente : le reçu compte encore.
    expect((await situation(i)).autorisations.semestre2.autorise).toBe(true);
    await http().post(`/api/v1/paiements/${p.id}/annuler`).set('Cookie', c.GS!).send({ motif }).expect(409);

    await http().post(`/api/v1/paiements/${p.id}/valider-annulation`).set('Cookie', c.GS!).send({}).expect(403);
    await http()
      .post(`/api/v1/paiements/${p.id}/valider-annulation`)
      .set('Cookie', c.RF!)
      .send({ version: p.version })
      .expect(409); // version périmée
    const valide = await http()
      .post(`/api/v1/paiements/${p.id}/valider-annulation`)
      .set('Cookie', c.RF!)
      .send({ version: demande.body.version })
      .expect(200);
    expect(valide.body).toMatchObject({ statut: 'ANNULE', annulationEnAttente: false, motifAnnulation: motif });

    const s = await situation(i);
    expect(s.droits.paye).toBe(25000);
    expect(s.autorisations.semestre2.autorise).toBe(false); // E11
    expect(s.paiements.find((x) => x.id === p.id)).toMatchObject({ statut: 'ANNULE', motifAnnulation: motif });
    expect(await db.paiement.count({ where: { id: p.id } })).toBe(1); // jamais supprimé
    expect(await actions(p.id)).toEqual(['PAIEMENT_ENREGISTRE', 'PAIEMENT_ANNULATION_DEMANDEE', 'PAIEMENT_ANNULE']);
  });

  it('refus motivé : le reçu reste valide, une nouvelle demande reste possible', async () => {
    const i = await inscription(await etudiant(false));
    const p = (await payer(i, recu(25000)).expect(201)).body.paiements[0];
    await http()
      .post(`/api/v1/paiements/${p.id}/refuser-annulation`)
      .set('Cookie', c.RF!)
      .send({ motif: 'Aucune demande en cours' })
      .expect(409);
    await http()
      .post(`/api/v1/paiements/${p.id}/annuler`)
      .set('Cookie', c.GS!)
      .send({ motif: 'Montant mal saisi sur le reçu' })
      .expect(200);
    const refus = await http()
      .post(`/api/v1/paiements/${p.id}/refuser-annulation`)
      .set('Cookie', c.RF!)
      .send({ motif: 'Le reçu original est conforme' })
      .expect(200);
    expect(refus.body).toMatchObject({
      statut: 'VALIDE',
      annulationEnAttente: false,
      motifRefusAnnulation: 'Le reçu original est conforme',
    });
    expect((await situation(i)).droits.paye).toBe(25000);
    await http()
      .post(`/api/v1/paiements/${p.id}/annuler`)
      .set('Cookie', c.GS!)
      .send({ motif: 'Nouvelle demande après vérification' })
      .expect(200);
    expect(await actions(p.id)).toEqual([
      'PAIEMENT_ENREGISTRE',
      'PAIEMENT_ANNULATION_DEMANDEE',
      'PAIEMENT_ANNULATION_REFUSEE',
      'PAIEMENT_ANNULATION_DEMANDEE',
    ]);
  });

  it('séparation des tâches : l’auteur de la demande ne la valide pas, même avec les deux profils', async () => {
    const i = await inscription(await etudiant(true), { frais: 'NON_PAYES' });
    const p = (await payer(i, recu(3000, { nature: 'FRAIS_MEDICAUX' }), c.GSRF!).expect(201)).body.paiements[0];
    await http()
      .post(`/api/v1/paiements/${p.id}/annuler`)
      .set('Cookie', c.GSRF!)
      .send({ motif: 'Reçu de frais médicaux erroné' })
      .expect(200);
    const r = await http().post(`/api/v1/paiements/${p.id}/valider-annulation`).set('Cookie', c.GSRF!).send({});
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('REGLE_METIER');
    // Validé par une autre personne : frais médicaux de nouveau non payés.
    await http().post(`/api/v1/paiements/${p.id}/valider-annulation`).set('Cookie', c.RF!).send({}).expect(200);
    expect((await situation(i)).fraisAnnee).toEqual({ statut: 'NON_PAYES', recu: null, montantRecu: 3000 });
    await http()
      .post('/api/v1/paiements/00000000-0000-4000-8000-000000000000/annuler')
      .set('Cookie', c.GS!)
      .send({ motif: 'Paiement introuvable' })
      .expect(404);
  });
});

describe('RG-30 et RG-29 : levée automatique dans la transaction du reçu (É-25 critère 3, E21)', () => {
  it('E21 : moratoire S2 validé, retenue à la publication, reçu qui atteint le seuil → retenue levée, moratoire régularisé', async () => {
    const i = await inscription(await etudiant(false));
    await payer(i, recu(25000)).expect(201);
    const m = await db.moratoire.create({
      data: {
        inscriptionId: i,
        referenceDecision: `E21-${unique()}`,
        dateDecision: new Date('2026-11-01'),
        echeance: new Date('2027-06-30'),
        semestres: [2],
        montantDiffere: 25000,
        saisiParId: ids.GS!,
        valideParId: ids.RF!,
        valideLe: new Date('2026-11-02'),
      },
    });
    let s = await situation(i);
    expect(s.autorisations.semestre2).toMatchObject({ autorise: true, parMoratoire: m.id }); // autorisé à composer S2
    // Publication de la session (I2) : la retenue est posée directement ici.
    const r = await db.retenueResultats.create({
      data: { inscriptionId: i, sessionId: sessionS2, motif: 'MORATOIRE', montantDu: 25000 },
    });
    s = await situation(i);
    expect(s.retenues).toEqual([{ id: r.id, sessionId: sessionS2, motif: 'MORATOIRE', montantDu: 25000 }]);

    // Un reçu refusé ne lève rien.
    await payer(i, recu(10000, { tranche: 2 })).expect(422);
    expect((await db.retenueResultats.findUniqueOrThrow({ where: { id: r.id } })).leveeLe).toBeNull();

    // Le reçu qui atteint 50 000 lève la retenue et régularise le moratoire, dans sa transaction.
    s = (await payer(i, recu(25000, { tranche: 2 })).expect(201)).body;
    expect(s.retenues).toEqual([]);
    expect(s.moratoires).toEqual([expect.objectContaining({ id: m.id, statut: 'REGULARISE' })]);
    const levee = await db.retenueResultats.findUniqueOrThrow({ where: { id: r.id } });
    expect(levee.leveeLe).not.toBeNull();
    expect(levee.leveeParId).toBeNull(); // levée automatique
    expect(await actions(r.id)).toEqual(['RETENUE_LEVEE']);
    expect(await actions(m.id)).toEqual(['MORATOIRE_REGULARISE']);
  });

  it('critère 8 (RG-42) : un reçu imputé à l’année antérieure solde l’arriéré et lève la retenue de cette année', async () => {
    const e = await etudiant(true);
    const avant = await inscription(e, { formationId: formationAncienne, annee: '2025-2026', frais: 'PAYES' });
    await payer(avant, recu(25000, { datePaiement: '2025-10-10' })).expect(201);
    const r = await db.retenueResultats.create({
      data: { inscriptionId: avant, sessionId: sessionS2, motif: 'NON_PAYE', montantDu: 25000 },
    });
    const courante = await inscription(e, { frais: 'PAYES' });
    expect((await situation(courante)).arrieres).toBe(25000);

    await payer(avant, recu(25000, { tranche: 2 })).expect(201);
    const s = await situation(courante);
    expect(s.arrieres).toBe(0);
    expect(s.historique.find((h) => h.annee === '2025-2026')).toMatchObject({ paye: 50000, solde: 0 });
    expect((await db.retenueResultats.findUniqueOrThrow({ where: { id: r.id } })).leveeLe).not.toBeNull();
  });
});

describe('É-08 export Excel des autorisations (F-15 L)', () => {
  const telecharger = (requete: string, cookie: string) =>
    http()
      .get(`/api/v1/autorisations/export.xlsx?${requete}`)
      .set('Cookie', cookie)
      .buffer(true)
      .parse((res, cb) => {
        const morceaux: Buffer[] = [];
        res.on('data', (m: Buffer) => morceaux.push(m));
        res.on('end', () => cb(null, Buffer.concat(morceaux)));
      });

  async function lire(contenu: Buffer): Promise<ExcelJS.Worksheet> {
    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.load(contenu as unknown as ArrayBuffer);
    return classeur.worksheets[0]!;
  }

  it('mêmes lignes que la liste, en-têtes dans la langue de l’utilisateur ; même droit que la liste', async () => {
    const liste = await http().get('/api/v1/autorisations?semestre=1&niveau=L3').set('Cookie', c.GS!).expect(200);
    const r = await telecharger('semestre=1&niveau=L3', c.GS!)
      .expect(200)
      .expect('Content-Type', /spreadsheetml/);
    const feuille = await lire(r.body as Buffer);
    expect(feuille.name).toBe('Semestre 1');
    expect(feuille.getRow(1).getCell(1).value).toBe('DOCUMENT PROVISOIRE');
    expect(feuille.getRow(2).getCell(1).value).toBe('MATRICULE');
    expect(feuille.rowCount - 2).toBe(liste.body.inscrits);
    expect(feuille.getRow(3).getCell(10).value).toBe('Oui'); // autorisés d'abord

    const en = await lire((await telecharger('semestre=1&niveau=L1', c.GSEN!).expect(200)).body as Buffer);
    expect(en.name).toBe('Semester 1');
    expect(en.getRow(1).getCell(1).value).toBe('PROVISIONAL DOCUMENT');
    expect(en.getRow(2).getCell(1).value).toBe('STUDENT ID');
    const valeurs = en.getSheetValues().flat().map(String);
    expect(valeurs.some((v) => v.includes('awaiting approval'))).toBe(true); // moratoire non validé du jeu

    await telecharger('semestre=1', c.RF!).expect(200); // F-15 L, comme la liste
    await telecharger('semestre=3', c.GS!).expect(400);
  });
});
