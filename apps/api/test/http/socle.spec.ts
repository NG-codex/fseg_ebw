// Socle HTTP de l'API : préfixe, format des erreurs, langue des messages, corrélation, en-têtes de sécurité.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { demarrerApplicationTest } from './application-test.js';

let app: NestExpressApplication;

beforeAll(async () => {
  app = await demarrerApplicationTest();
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

  it('en-têtes de sécurité posés (helmet) et en-tête X-Powered-By retiré', async () => {
    const r = await request(app.getHttpServer()).get('/api/v1/sante');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });
});
