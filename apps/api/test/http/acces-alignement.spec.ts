// Audit des accès du 18/12/2026 : routes rattachées à la fonction qui les décrit (F-76 pour les sessions),
// vérification du journal réservée au journal complet, avancement des sessions du tableau de bord réservé à qui
// travaille sur les sessions.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const c: Record<string, string> = {};
const COMPTES: Record<string, string[]> = {
  ose: ['OSE'],
  osn: ['OSN'],
  sj: ['SJ'],
  re: ['RE'],
  rf: ['RF'],
  adm: ['ADM'],
  ens: ['ENS'],
};

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  for (const [nom, profils] of Object.entries(COMPTES)) {
    await preparerCompte(db, `al.${nom}`, { profils });
    c[nom] = await connecter(app, `al.${nom}`);
  }
}, 60_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const http = () => request(app.getHttpServer());

describe('alignement des routes sur les fonctions (audit des accès)', () => {
  it('liste des sessions (F-76 L) : opérateurs de saisie et jury la lisent ; ni ADM ni ENS', async () => {
    for (const nom of ['ose', 'osn', 'sj', 're', 'rf'])
      await http().get('/api/v1/sessions').set('Cookie', c[nom]!).expect(200);
    for (const nom of ['adm', 'ens']) {
      const r = await http().get('/api/v1/sessions').set('Cookie', c[nom]!).expect(403);
      expect(r.body.params).toMatchObject({ fonction: 'F-76', niveau: 'L' });
    }
  });

  it('ouvrir une session (F-76 E) : responsable des examens seul', async () => {
    for (const nom of ['ose', 'rf']) await http().post('/api/v1/sessions').set('Cookie', c[nom]!).send({}).expect(403);
  });

  it('tableau de bord : ni ADM ni ENS ne reçoivent l’avancement des sessions', async () => {
    for (const nom of ['adm', 'ens']) {
      const r = await http().get('/api/v1/tableau-de-bord').set('Cookie', c[nom]!).expect(200);
      expect(r.body.sessions).toEqual([]);
    }
  });

  it('vérification de la chaîne du journal : réservée au journal complet (RE, périmètre examens, refusé)', async () => {
    const r = await http().post('/api/v1/audit/verification').set('Cookie', c.re!).expect(403);
    expect(r.body.params).toMatchObject({ fonction: 'F-55', perimetre: 'complet' });
    await http().post('/api/v1/audit/verification').set('Cookie', c.rf!).expect(200);
  }, 60_000);
});
