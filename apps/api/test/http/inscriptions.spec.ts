// É-08 autorisations à composer et É-25 moratoires (I1-09), sur le jeu de données de développement : ses
// situations de paiement sont choisies pour ces cas (apps/api/src/seed/etudiants.ts).
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { LigneAutorisation } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let gs = '';
let rf = '';
let gsrf = ''; // cumul GS + RF : saisit (E) et valide (V) F-61
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  await preparerCompte(db, 'test.gs', { profils: ['GS'] });
  await preparerCompte(db, 'test.rf', { profils: ['RF'] });
  await preparerCompte(db, 'test.gsrf', { profils: ['GS', 'RF'] });
  gs = await connecter(app, 'test.gs');
  rf = await connecter(app, 'test.rf');
  gsrf = await connecter(app, 'test.gsrf');
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

async function autorisations(semestre: 1 | 2): Promise<Map<string, LigneAutorisation>> {
  const r = await http().get(`/api/v1/autorisations?semestre=${semestre}`).set('Cookie', gs).expect(200);
  return new Map((r.body.elements as LigneAutorisation[]).map((l) => [l.matricule, l]));
}

describe('É-08 autorisations à composer (RG-08, RG-09, RG-29, RG-52)', () => {
  it('seuil du jeu de règles en vigueur et compteurs', async () => {
    const r = await http().get('/api/v1/autorisations?semestre=1').set('Cookie', gs).expect(200);
    expect(r.body).toMatchObject({ semestre: 1, seuil: 25000 });
    expect(r.body.inscrits).toBeGreaterThanOrEqual(60);
    expect(r.body.autorises + r.body.nonAutorises).toBe(r.body.inscrits);
  });

  it('droits payés en une fois, en une tranche, en deux reçus cumulés (E10), avec un reçu annulé (E11)', async () => {
    const [s1, s2] = [await autorisations(1), await autorisations(2)];
    expect(s1.get('26EM0001A')).toMatchObject({ autorise: true, totalDroits: 50000 });
    expect(s2.get('26EM0001A')?.autorise).toBe(true);
    expect(s1.get('26EM0017A')).toMatchObject({ autorise: true, totalDroits: 25000 });
    expect(s2.get('26EM0017A')).toMatchObject({ autorise: false, resteAPayer: 25000, motifs: ['DROITS'] });
    expect(s1.get('26EM0029A')).toMatchObject({ autorise: true, totalDroits: 25000 }); // E10
    expect(s2.get('26EM0033A')).toMatchObject({ autorise: false, totalDroits: 25000 }); // E11
    expect(s1.get('26EM0035A')).toMatchObject({ autorise: false, resteAPayer: 15000 });
  });

  it('frais de l’année non payés : motif PREINSCRIPTION (nouveau) ou FRAIS_MEDICAUX (ancien) — RG-52', async () => {
    const s1 = await autorisations(1);
    expect(s1.get('26EM0006A')).toMatchObject({ autorise: false, motifs: ['PREINSCRIPTION'] });
    expect(s1.get('24EM0016A')).toMatchObject({ autorise: false, motifs: ['FRAIS_MEDICAUX'] });
  });

  it('moratoire validé : autorisé avec sa référence ; non validé : non autorisé, moratoire signalé (É-08 critères 4 et 5)', async () => {
    const s1 = await autorisations(1);
    expect(s1.get('26EM0038A')).toMatchObject({ autorise: true, motifs: ['DROITS'], moratoire: { valide: true } });
    expect(s1.get('26EM0040A')).toMatchObject({ autorise: false, moratoire: { valide: false } });
  });

  it('filtre par niveau et spécialité', async () => {
    const r = await http()
      .get('/api/v1/autorisations?semestre=1&niveau=L3&specialite=CCA')
      .set('Cookie', gs)
      .expect(200);
    expect(r.body.elements.length).toBeGreaterThan(0);
    expect(r.body.elements.every((l: LigneAutorisation) => l.niveau === 'L3' && l.specialite === 'CCA')).toBe(true);
  });

  it('semestre invalide : 400 VALIDATION sur le champ semestre', async () => {
    const r = await http().get('/api/v1/autorisations?semestre=3').set('Cookie', gs).expect(400);
    expect(r.body).toMatchObject({ code: 'VALIDATION', champ: 'semestre' });
  });
});

describe('É-25 moratoires (RG-29)', () => {
  it('saisi par GS → en attente, sans effet ; validé par RF → autorisé ; annulé → plus autorisé ; tout journalisé', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0036A' } } });
    const reference = `TEST-${Date.now()}`;
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const echeance = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
    const saisie = {
      referenceDecision: reference,
      dateDecision: aujourdhui,
      echeance,
      semestres: [1],
      montantDiffere: 15000,
      motif: 'Décision du Doyen, difficultés familiales',
    };

    // RF ne saisit pas (droit V seulement) ; GS saisit.
    await http().post(`/api/v1/inscriptions/${inscription.id}/moratoires`).set('Cookie', rf).send(saisie).expect(403);
    const cree = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send(saisie)
      .expect(201);
    expect(cree.body).toMatchObject({ statut: 'EN_ATTENTE', matricule: '26EM0036A', validePar: null });
    // Même référence pour le même étudiant : refusée.
    expect(
      (
        await http()
          .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
          .set('Cookie', gs)
          .send(saisie)
          .expect(422)
      ).body.champ,
    ).toBe('referenceDecision');
    expect((await autorisations(1)).get('26EM0036A')?.autorise).toBe(false); // É-25 critère 1

    // GS ne valide pas ; RF valide, avec la version lue (invariant 10 : absente → 400).
    await http().post(`/api/v1/moratoires/${cree.body.id}/valider`).set('Cookie', gs).send({}).expect(403);
    await http().post(`/api/v1/moratoires/${cree.body.id}/valider`).set('Cookie', rf).send({}).expect(400);
    const valide = await http()
      .post(`/api/v1/moratoires/${cree.body.id}/valider`)
      .set('Cookie', rf)
      .send({ version: cree.body.version })
      .expect(200);
    expect(valide.body).toMatchObject({ statut: 'ACTIF', version: cree.body.version + 1 });
    expect(valide.body.validePar).toBeTruthy();
    expect((await autorisations(1)).get('26EM0036A')).toMatchObject({
      autorise: true,
      moratoire: { referenceDecision: reference },
    }); // critère 3

    // Version périmée, puis transition impossible (refuser un moratoire déjà validé).
    await http()
      .post(`/api/v1/moratoires/${cree.body.id}/annuler`)
      .set('Cookie', rf)
      .send({ motif: 'Annulation de test', version: cree.body.version })
      .expect(409);
    expect(
      (
        await http()
          .post(`/api/v1/moratoires/${cree.body.id}/refuser`)
          .set('Cookie', rf)
          .send({ motif: 'Refus de test tardif', version: valide.body.version })
          .expect(409)
      ).body.code,
    ).toBe('ETAT_INVALIDE');

    // Annulation motivée : l'étudiant n'est plus autorisé.
    await http()
      .post(`/api/v1/moratoires/${cree.body.id}/annuler`)
      .set('Cookie', rf)
      .send({ motif: 'court' })
      .expect(400);
    const annule = await http()
      .post(`/api/v1/moratoires/${cree.body.id}/annuler`)
      .set('Cookie', rf)
      .send({ motif: 'Décision rapportée par le Doyen', version: valide.body.version })
      .expect(200);
    expect(annule.body).toMatchObject({ statut: 'ANNULE', motifStatut: 'Décision rapportée par le Doyen' });
    expect((await autorisations(1)).get('26EM0036A')?.autorise).toBe(false);

    const actions = (await db.journalAudit.findMany({ where: { objetId: cree.body.id }, orderBy: { id: 'asc' } })).map(
      (l) => l.action,
    );
    expect(actions).toEqual(['MORATOIRE_SAISI', 'MORATOIRE_VALIDE', 'MORATOIRE_ANNULE']);
  });

  it('échéance antérieure à la décision, ou décision future : 400 (É-25 critère 4)', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0036A' } } });
    const base = {
      referenceDecision: `TEST-D-${Date.now()}`,
      semestres: [1],
      montantDiffere: 15000,
      motif: 'Vérification des dates',
    };
    const r = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send({ ...base, dateDecision: '2026-12-01', echeance: '2026-11-01' })
      .expect(400);
    expect(r.body.champ).toBe('echeance');
  });

  it('refus par RF d’un moratoire en attente ; liste filtrée par statut', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0037A' } } });
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const cree = await http()
      .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
      .set('Cookie', gs)
      .send({
        referenceDecision: `TEST-R-${Date.now()}`,
        dateDecision: aujourdhui,
        echeance: '2027-06-30',
        semestres: [1, 2],
        montantDiffere: 40000,
        motif: 'Demande à refuser pour le test',
      })
      .expect(201);
    const refuse = await http()
      .post(`/api/v1/moratoires/${cree.body.id}/refuser`)
      .set('Cookie', rf)
      .send({ motif: 'Pièces justificatives absentes', version: cree.body.version })
      .expect(200);
    expect(refuse.body.statut).toBe('REFUSE');
    const liste = await http().get('/api/v1/moratoires?statut=REFUSE').set('Cookie', rf).expect(200);
    expect(liste.body.some((m: { id: string }) => m.id === cree.body.id)).toBe(true);
  });

  it('quatre yeux (F-61) : GS + RF ne valide, ne refuse ni n’annule le moratoire qu’il a saisi', async () => {
    const inscription = await db.inscription.findFirstOrThrow({ where: { etudiant: { matricule: '26EM0037A' } } });
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const saisir = async (cookie: string, suffixe: string) =>
      (
        await http()
          .post(`/api/v1/inscriptions/${inscription.id}/moratoires`)
          .set('Cookie', cookie)
          .send({
            referenceDecision: `TEST-QY-${suffixe}-${Date.now()}`,
            dateDecision: aujourdhui,
            echeance: '2027-06-30',
            semestres: [1],
            montantDiffere: 10000,
            motif: 'Quatre yeux',
          })
          .expect(201)
      ).body as { id: string; version: number };
    const action = (id: string, verbe: string, cookie: string, version: number) =>
      http()
        .post(`/api/v1/moratoires/${id}/${verbe}`)
        .set('Cookie', cookie)
        .send({ motif: 'Contrôle des quatre yeux', version });

    const m = await saisir(gsrf, 'V');
    const refus = await action(m.id, 'valider', gsrf, m.version).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', params: { fonction: 'F-61' } });
    expect(refus.body.message).toContain('quatre yeux');
    await action(m.id, 'refuser', gsrf, m.version).expect(422);
    const valide = (await action(m.id, 'valider', rf, m.version).expect(200)).body;
    await action(m.id, 'annuler', gsrf, valide.version).expect(422);
    expect((await action(m.id, 'annuler', rf, valide.version).expect(200)).body.statut).toBe('ANNULE');

    // Saisi par un autre : le cumul GS + RF valide et annule.
    const autre = await saisir(gs, 'A');
    const v = (await action(autre.id, 'valider', gsrf, autre.version).expect(200)).body;
    expect((await action(autre.id, 'annuler', gsrf, v.version).expect(200)).body.statut).toBe('ANNULE');
  });
});
