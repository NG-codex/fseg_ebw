// Notifications dans l'application (DA-66) : « mes notifications » d'un compte connecté, adressées à son compte ou à
// un droit F-xx qu'il détient (invariant 11), sauf les siennes ; lecture marquée par compte.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let re = '';
let osn = '';
let reId = '';
let osnId = '';
const http = () => request(app.getHttpServer());
const marque = `test-notif-${Date.now()}`;

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  reId = await preparerCompte(db, 'test.nt.re', { profils: ['RE'] });
  osnId = await preparerCompte(db, 'test.nt.osn', { profils: ['OSN'] });
  re = await connecter(app, 'test.nt.re');
  osn = await connecter(app, 'test.nt.osn');
  await db.notification.createMany({
    data: [
      {
        fonction: 'F-25',
        niveau: 'V',
        type: 'NOTES_VALIDEES',
        cle: 'notifications.notesValidees',
        params: { matiere: marque },
      },
      {
        destinataireId: osnId,
        type: 'SAISIE_RENVOYEE',
        cle: 'notifications.saisieRenvoyee',
        params: { matiere: marque, motif: 'x' },
      },
      {
        fonction: 'F-25',
        niveau: 'V',
        type: 'NOTES_VALIDEES',
        cle: 'notifications.notesValidees',
        params: { matiere: marque },
        creeParId: reId,
      },
    ],
  });
}, 60_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

const miennes = (body: { notifications: { params: Record<string, unknown> }[] }) =>
  body.notifications.filter((n) => n.params.matiere === marque);

describe('mes notifications (DA-66)', () => {
  it('sans connexion : 401', async () => {
    await http().get('/api/v1/notifications').expect(401);
    await http().get('/api/v1/notifications/non-lues').expect(401);
  });

  it('par droit (F-25 V) pour RE, par compte pour OSN ; jamais sa propre notification', async () => {
    const r = await http().get('/api/v1/notifications').set('Cookie', re).expect(200);
    expect(miennes(r.body).map((n) => (n as unknown as { type: string }).type)).toEqual(['NOTES_VALIDEES']);
    const o = await http().get('/api/v1/notifications').set('Cookie', osn).expect(200);
    expect(miennes(o.body).map((n) => (n as unknown as { type: string }).type)).toEqual(['SAISIE_RENVOYEE']);
  });

  it('marquer lu, puis tout marquer lu', async () => {
    const o = await http().get('/api/v1/notifications').set('Cookie', osn).expect(200);
    const id = (miennes(o.body)[0] as unknown as { id: string }).id;
    const avant = (await http().get('/api/v1/notifications/non-lues').set('Cookie', osn).expect(200)).body.nonLues;
    const apres = await http().post(`/api/v1/notifications/${id}/lu`).set('Cookie', osn).expect(200);
    expect(apres.body.nonLues).toBe(avant - 1);
    // Une notification d'un autre compte : sans effet pour RE.
    await http().post(`/api/v1/notifications/${id}/lu`).set('Cookie', re).expect(200);
    const toutes = await http().post('/api/v1/notifications/tout-lu').set('Cookie', re).expect(200);
    expect(toutes.body.nonLues).toBe(0);
    expect((await http().get('/api/v1/notifications/non-lues').set('Cookie', re).expect(200)).body.nonLues).toBe(0);
  });
});
