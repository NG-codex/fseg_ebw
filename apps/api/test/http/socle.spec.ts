// Socle HTTP de l'API : préfixe, format des erreurs, langue des messages, corrélation, en-têtes de sécurité.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { ErreurApiSchema } from '@fseg/contrats';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;

beforeAll(async () => {
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
});
afterAll(() => app.close());

describe('socle de l’API', () => {
  it('GET /api/v1/sante répond sans connexion, base joignable', async () => {
    const r = await request(app.getHttpServer()).get('/api/v1/sante').expect(200);
    expect(r.body).toMatchObject({ statut: 'ok', base: 'ok' });
  });

  it('erreur au format { code, message, correlation }, message en français par défaut', async () => {
    const r = await request(app.getHttpServer()).get('/api/v1/inexistant').expect(404);
    expect(r.body.code).toBe('INTROUVABLE');
    expect(r.body.message).toMatch(/introuvable/i);
    expect(r.body.correlation).toBe(r.headers['x-correlation-id']);
  });

  it('même code, message en anglais avec Accept-Language: en (DA-16)', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/v1/inexistant')
      .set('Accept-Language', 'en-GB,en;q=0.9')
      .expect(404);
    expect(r.body.code).toBe('INTROUVABLE');
    expect(r.body.message).toMatch(/cannot be found/);
  });

  it('JSON illisible : 400 VALIDATION, jamais une erreur interne', async () => {
    const r = await request(app.getHttpServer())
      .post('/api/v1/sante')
      .set('Content-Type', 'application/json')
      .send('{ pas du json');
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('VALIDATION');
  });

  it('chaque erreur porte sa catégorie et « réessayable » (400, 401, 403, 404, 409)', async () => {
    const db = clientAdmin();
    try {
      await preparerCompte(db, 'test.socle.adm', { profils: ['ADM'] });
      await preparerCompte(db, 'test.socle.gs', { profils: ['GS'] });
    } finally {
      await db.$disconnect();
    }
    const adm = await connecter(app, 'test.socle.adm');
    const gs = await connecter(app, 'test.socle.gs');
    const http = () => request(app.getHttpServer());

    const v = await http().post('/api/v1/sante').set('Content-Type', 'application/json').send('{ pas du json');
    const nonConnecte = await http().get('/api/v1/moi');
    const refus = await http().get('/api/v1/journal').set('Cookie', gs);
    const absent = await http().get('/api/v1/inexistant');
    const doublon = await http()
      .post('/api/v1/utilisateurs')
      .set('Cookie', adm)
      .send({ identifiant: 'test.socle.gs', nom: 'NGONO', prenoms: 'Alice', courriel: 'a@exemple.cm', profils: [] });

    const vu = [v, nonConnecte, refus, absent, doublon].map((r) => [r.status, r.body.categorie, r.body.reessayable]);
    expect(vu).toEqual([
      [400, 'validation', false],
      [401, 'authentification', false],
      [403, 'autorisation', false],
      [404, 'introuvable', false],
      [409, 'conflit', false],
    ]);
    expect(doublon.body).toMatchObject({ code: 'IDENTIFIANT_DEJA_UTILISE', champ: 'identifiant' });
    for (const r of [v, nonConnecte, refus, absent, doublon]) {
      expect(ErreurApiSchema.safeParse(r.body).success).toBe(true);
      expect(r.body.correlation).toBe(r.headers['x-correlation-id']);
      expect(r.body).not.toHaveProperty('details');
    }
  });

  it('en-têtes de sécurité posés (helmet) et en-tête X-Powered-By retiré', async () => {
    const r = await request(app.getHttpServer()).get('/api/v1/sante');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});
