// Requêtes des étudiants (É-16, F-37 à F-39, RG-15) : enregistrement sur session publiée, délai, traitement motivé,
// version et habilitations.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { creerJeuExamen, type JeuExamen } from './examens-fixture.js';

let app: NestExpressApplication;
let db: PrismaClient;
let jeu: JeuExamen;
const c: Record<string, string> = {};
const http = () => request(app.getHttpServer());
const api = (chemin: string) => `/api/v1${chemin}`;
const COMPTES: Record<string, string[]> = { gs: ['GS'], re: ['RE'], rf: ['RF'], ose: ['OSE'] };
const motif = 'Note de TD absente du relevé de notes';

let sessionId = '';
let matiereId = '';

const get = (chemin: string, compte: string) => http().get(api(chemin)).set('Cookie', c[compte]!);
const post = (chemin: string, compte: string, corps: object = {}) =>
  http().post(api(chemin)).set('Cookie', c[compte]!).send(corps);
const nouvelle = (compte = 'gs') =>
  post('/requetes', compte, { inscriptionId: jeu.e.E1.inscriptionId, sessionId, matiereId, motif });

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  let auteur = '';
  for (const [nom, profils] of Object.entries(COMPTES)) {
    const id = await preparerCompte(db, `rq.${nom}`, { profils });
    auteur ||= id;
    c[nom] = await connecter(app, `rq.${nom}`);
  }
  jeu = await creerJeuExamen(db, auteur);
  sessionId = (await post('/sessions', 're', { anneeId: jeu.anneeId, semestre: 1 }).expect(201)).body.id;
  matiereId = (
    await db.matiere.findFirstOrThrow({ where: { code: 'MA1', ue: { formation: { anneeId: jeu.anneeId } } } })
  ).id;
}, 120_000);
afterAll(async () => {
  await db.anneeAcademique.updateMany({ where: { libelle: { startsWith: 'EX-' } }, data: { statut: 'CLOTUREE' } });
  await app.close();
  await db.$disconnect();
});

describe('É-16 requêtes', () => {
  it('refusée tant que la session n’est pas publiée (409 ETAT_SESSION_INVALIDE)', async () => {
    const r = await nouvelle().expect(409);
    expect(r.body.code).toBe('ETAT_SESSION_INVALIDE');
  });

  it('F-37 : la scolarité enregistre une requête sur une session publiée ; un autre profil reçoit 403', async () => {
    // Préparation de test : la session est placée directement à l'état PUBLIEE (le circuit est testé ailleurs).
    await db.session.update({ where: { id: sessionId }, data: { etat: 'PUBLIEE', dateLimiteRequetes: null } });
    await nouvelle('re').expect(403);
    await nouvelle('ose').expect(403);
    const r = await nouvelle().expect(201);
    expect(r.body).toMatchObject({ statut: 'RECUE', version: 1, matricule: jeu.e.E1.matricule });
    expect(r.body.numero).toMatch(/^REQ-\d{4}-\d{4}$/);
    const journal = await db.journalAudit.findFirst({ where: { objet: 'Requete', objetId: r.body.id } });
    expect(journal?.action).toBe('REQUETE_ENREGISTREE');
  });

  it('refusée après la date limite de la session (422, date dans le message)', async () => {
    await db.session.update({ where: { id: sessionId }, data: { dateLimiteRequetes: new Date('2020-01-02') } });
    const r = await nouvelle().expect(422);
    expect(r.body.params).toMatchObject({ date: '02/01/2020' });
    await db.session.update({ where: { id: sessionId }, data: { dateLimiteRequetes: null } });
  });

  it('F-39 : liste filtrable lue par GS, RE et RF ; 403 pour un autre profil', async () => {
    for (const compte of ['gs', 're', 'rf']) {
      const r = await get(`/requetes?sessionId=${sessionId}&statut=RECUE`, compte).expect(200);
      expect(r.body.length).toBeGreaterThan(0);
    }
    await get(`/requetes?sessionId=${sessionId}`, 'ose').expect(403);
  });

  it('F-38 : traitement motivé par le responsable des examens, version vérifiée, journal', async () => {
    const id = (await nouvelle().expect(201)).body.id;
    await post(`/requetes/${id}/traiter`, 'gs', { version: 1, decision: 'NON_FONDEE', motif }).expect(403);
    await post(`/requetes/${id}/traiter`, 're', { version: 1, decision: 'FONDEE' }).expect(400);
    await post(`/requetes/${id}/traiter`, 're', { version: 9, decision: 'FONDEE', motif }).expect(409);
    const r = await post(`/requetes/${id}/traiter`, 're', {
      version: 1,
      decision: 'FONDEE',
      motif,
      nouvelleNote: '12,5',
    }).expect(200);
    expect(r.body).toMatchObject({ statut: 'FONDEE', version: 2, nouvelleNote: '12.50', decisionMotif: motif });
    const encore = await post(`/requetes/${id}/traiter`, 're', { version: 2, decision: 'NON_FONDEE', motif }).expect(
      409,
    );
    expect(encore.body.code).toBe('ETAT_INVALIDE');
    const journal = await db.journalAudit.findFirst({
      where: { objet: 'Requete', objetId: id, action: 'REQUETE_FONDEE' },
    });
    expect(journal).not.toBeNull();
    await get(`/requetes/${id}`, 'rf').expect(200);
  });
});
