// É-01 Connexion (I1-01) : critères d'acceptation 1 à 6, expiration, déconnexion, origine des requêtes.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, MOT_DE_PASSE_TEST, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  db = clientAdmin();
});
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

async function derniereAction(utilisateurId: string): Promise<string | undefined> {
  return (await db.journalAudit.findFirst({ where: { objetId: utilisateurId }, orderBy: { id: 'desc' } }))?.action;
}

describe('É-01 connexion', () => {
  it('critère 1 : identifiants valides → profil connecté, cookie HttpOnly SameSite=Strict, journal CONNEXION_REUSSIE', async () => {
    const id = await preparerCompte(db, 'test.connexion', { profils: ['GS'] });
    const r = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: 'test.connexion', motDePasse: MOT_DE_PASSE_TEST })
      .expect(200);
    expect(r.body).toMatchObject({
      identifiant: 'test.connexion',
      langue: 'fr',
      doitChangerMotDePasse: false,
      phaseLivree: 1,
    });
    expect(r.body.profils).toEqual([
      expect.objectContaining({ code: 'GS', libelle: 'Gestionnaire de scolarité', libelleEn: 'Registrar' }),
    ]);
    expect(r.body.droits['F-12']).toEqual(['E', 'L']);
    // Menu allégé (DA-79) : entrées en lecture seule montrées à la scolarité (menu_lecture de habilitations.yaml).
    expect(r.body.menuLecture).toEqual(['resultats', 'sessions']);
    expect(JSON.stringify(r.body)).not.toMatch(/argon2|motDePasse/); // critère 5 : jamais le hachage
    const cookie = [r.headers['set-cookie']].flat()[0]!;
    expect(cookie).toMatch(/^fseg_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(await derniereAction(id)).toBe('CONNEXION_REUSSIE');
  });

  it('critère 2 : mauvais mot de passe → 401 générique (identifiant inconnu : même réponse), journal CONNEXION_ECHOUEE', async () => {
    const id = await preparerCompte(db, 'test.connexion', { profils: ['GS'] });
    const faux = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: 'test.connexion', motDePasse: 'mauvais-mot' })
      .expect(401);
    const inconnu = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: 'personne.inconnue', motDePasse: 'mauvais-mot' })
      .expect(401);
    expect(faux.body.code).toBe('IDENTIFIANTS_INVALIDES');
    expect(inconnu.body.message).toBe(faux.body.message);
    expect(await derniereAction(id)).toBe('CONNEXION_ECHOUEE');
  });

  it('critère 3 : au 5e échec le compte est bloqué, même le bon mot de passe est refusé', async () => {
    const id = await preparerCompte(db, 'test.blocage', { profils: ['GS'] });
    for (let i = 0; i < 5; i++) {
      await http()
        .post('/api/v1/auth/connexion')
        .send({ identifiant: 'test.blocage', motDePasse: 'mauvais-mot' })
        .expect(401);
    }
    const r = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: 'test.blocage', motDePasse: MOT_DE_PASSE_TEST })
      .expect(429);
    expect(r.body.code).toBe('TROP_DE_TENTATIVES');
    expect(r.body.params.jusqua).toBeDefined();
    expect(
      (await db.journalAudit.findMany({ where: { objetId: id, action: 'COMPTE_BLOQUE' } })).length,
    ).toBeGreaterThan(0);
  });

  it('échecs simultanés : chacun compte (incrément atomique en base)', async () => {
    const id = await preparerCompte(db, 'test.connexion.simultane', { profils: ['GS'] });
    const essai = () =>
      http().post('/api/v1/auth/connexion').send({ identifiant: 'test.connexion.simultane', motDePasse: 'Faux-1234' });
    await Promise.all([essai(), essai(), essai()]);
    expect((await db.utilisateur.findUniqueOrThrow({ where: { id } })).echecsConnexion).toBe(3);
  });

  it('derrière un mandataire de confiance (Nginx) : adresse réelle du poste lue dans X-Forwarded-For', async () => {
    const id = await preparerCompte(db, 'test.connexion.mandataire', { profils: ['GS'] });
    await http()
      .post('/api/v1/auth/connexion')
      .set('X-Forwarded-For', '10.20.30.40')
      .send({ identifiant: 'test.connexion.mandataire', motDePasse: MOT_DE_PASSE_TEST })
      .expect(200);
    const ligne = await db.journalAudit.findFirstOrThrow({
      where: { objetId: id, action: 'CONNEXION_REUSSIE' },
      orderBy: { id: 'desc' },
    });
    expect(ligne.adresseIp).toBe('10.20.30.40');
  });

  it('critère 4 : mot de passe à changer → aucun droit tant qu’il n’est pas changé', async () => {
    await preparerCompte(db, 'test.premiere', { profils: ['ADM'], doitChangerMotDePasse: true });
    const cookie = await connecter(app, 'test.premiere');
    const moi = await http().get('/api/v1/moi').set('Cookie', cookie).expect(200);
    expect(moi.body).toMatchObject({ doitChangerMotDePasse: true, droits: {} });
    const refus = await http().get('/api/v1/journal').set('Cookie', cookie).expect(403);
    expect(refus.body.code).toBe('MOT_DE_PASSE_A_CHANGER');

    await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', cookie)
      .send({ nouveauMotDePasse: 'court1', confirmation: 'court1' })
      .expect(400);
    await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', cookie)
      .send({ nouveauMotDePasse: 'Nouveau-Mot-2026', confirmation: 'Nouveau-Mot-2026' })
      .expect(204);
    await http().get('/api/v1/journal').set('Cookie', cookie).expect(200);
    const u = await db.utilisateur.findUniqueOrThrow({ where: { identifiant: 'test.premiere' } });
    expect(u.doitChangerMotDePasse).toBe(false);
  });

  it('changement ordinaire : l’ancien mot de passe est exigé et vérifié', async () => {
    await preparerCompte(db, 'test.changement', { profils: ['GS'] });
    const cookie = await connecter(app, 'test.changement');
    const sansAncien = await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', cookie)
      .send({ nouveauMotDePasse: 'Nouveau-Mot-2026', confirmation: 'Nouveau-Mot-2026' })
      .expect(422);
    expect(sansAncien.body).toMatchObject({ code: 'REGLE_METIER', champ: 'ancienMotDePasse' });
    await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', cookie)
      .send({
        ancienMotDePasse: MOT_DE_PASSE_TEST,
        nouveauMotDePasse: 'Nouveau-Mot-2026',
        confirmation: 'Nouveau-Mot-2026',
      })
      .expect(204);
  });

  it('critère 6 : langue du compte (anglais) prioritaire pour les messages, même code', async () => {
    await preparerCompte(db, 'test.anglais', { profils: ['GS'], langue: 'EN' });
    const cookie = await connecter(app, 'test.anglais');
    const r = await http().get('/api/v1/journal').set('Cookie', cookie).set('Accept-Language', 'fr').expect(403);
    expect(r.body.code).toBe('DROIT_INSUFFISANT');
    expect(r.body.message).toMatch(/not allowed/);
    const moi = await http().patch('/api/v1/moi/langue').set('Cookie', cookie).send({ langue: 'fr' }).expect(200);
    expect(moi.body.langue).toBe('fr');
  });

  it('compte désactivé : refusé avec COMPTE_INACTIF (bon mot de passe)', async () => {
    await preparerCompte(db, 'test.desactive', { profils: ['GS'], statut: 'DESACTIVE' });
    const r = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: 'test.desactive', motDePasse: MOT_DE_PASSE_TEST })
      .expect(403);
    expect(r.body.code).toBe('COMPTE_INACTIF');
  });

  it('sans session, ou après 30 minutes d’inactivité, ou après déconnexion : 401 NON_AUTHENTIFIE', async () => {
    await http().get('/api/v1/moi').expect(401);
    const id = await preparerCompte(db, 'test.expiration', { profils: ['GS'] });
    const cookie = await connecter(app, 'test.expiration');
    await http().get('/api/v1/moi').set('Cookie', cookie).expect(200);
    await db.sessionConnexion.updateMany({
      where: { utilisateurId: id, fermeeLe: null },
      data: { derniereActivite: new Date(Date.now() - 31 * 60_000) },
    });
    expect((await http().get('/api/v1/moi').set('Cookie', cookie).expect(401)).body.code).toBe('NON_AUTHENTIFIE');

    const cookie2 = await connecter(app, 'test.expiration');
    await http().post('/api/v1/auth/deconnexion').set('Cookie', cookie2).expect(204);
    await http().get('/api/v1/moi').set('Cookie', cookie2).expect(401);
  });

  it('une écriture venue d’une autre origine est refusée (DA-29)', async () => {
    await preparerCompte(db, 'test.origine', { profils: ['GS'] });
    const cookie = await connecter(app, 'test.origine');
    const r = await http()
      .patch('/api/v1/moi/langue')
      .set('Cookie', cookie)
      .set('Origin', 'http://site-malveillant.example')
      .send({ langue: 'en' })
      .expect(403);
    expect(r.body.code).toBe('ORIGINE_REFUSEE');
  });
  it('mot de passe identique à l’identifiant, ou inchangé : refusé (422)', async () => {
    await preparerCompte(db, 'test.motdepasse1', { profils: ['GS'], doitChangerMotDePasse: true });
    const cookie = await connecter(app, 'test.motdepasse1');
    const identique = await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', cookie)
      .send({ nouveauMotDePasse: 'TEST.MOTDEPASSE1', confirmation: 'TEST.MOTDEPASSE1' })
      .expect(422);
    expect(identique.body.message).toMatch(/identifiant/);
    const inchange = await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', cookie)
      .send({ nouveauMotDePasse: MOT_DE_PASSE_TEST, confirmation: MOT_DE_PASSE_TEST })
      .expect(422);
    expect(inchange.body.message).toMatch(/différent/);
    const ancienFaux = await preparerCompte(db, 'test.motdepasse2', { profils: ['GS'] }).then(() =>
      connecter(app, 'test.motdepasse2'),
    );
    const r = await http()
      .post('/api/v1/auth/mot-de-passe')
      .set('Cookie', ancienFaux)
      .send({
        ancienMotDePasse: 'mauvais-mot',
        nouveauMotDePasse: 'Nouveau-Mot-2026',
        confirmation: 'Nouveau-Mot-2026',
      })
      .expect(422);
    expect(r.body.champ).toBe('ancienMotDePasse');
  });

  it('compte désactivé pendant une session : la session est fermée (401) ; activité ancienne : rafraîchie', async () => {
    const id = await preparerCompte(db, 'test.session', { profils: ['GS'] });
    const cookie = await connecter(app, 'test.session');
    await db.sessionConnexion.updateMany({
      where: { utilisateurId: id, fermeeLe: null },
      data: { derniereActivite: new Date(Date.now() - 5 * 60_000) },
    });
    await http().get('/api/v1/moi').set('Cookie', cookie).expect(200);
    const session = await db.sessionConnexion.findFirstOrThrow({ where: { utilisateurId: id, fermeeLe: null } });
    expect(Date.now() - session.derniereActivite.getTime()).toBeLessThan(60_000);
    await db.utilisateur.update({ where: { id }, data: { statut: 'DESACTIVE' } });
    await http().get('/api/v1/moi').set('Cookie', cookie).expect(401);
    expect((await db.sessionConnexion.findUniqueOrThrow({ where: { id: session.id } })).motifFermeture).toBe(
      'COMPTE_INACTIF',
    );
  });

  it('compte sans profil actif : connexion refusée (COMPTE_INACTIF), message qui en donne la raison (10.1-a)', async () => {
    await preparerCompte(db, 'test.sansprofil', { profils: [] });
    const r = await http()
      .post('/api/v1/auth/connexion')
      .send({ identifiant: 'test.sansprofil', motDePasse: MOT_DE_PASSE_TEST })
      .expect(403);
    expect(r.body).toMatchObject({ code: 'COMPTE_INACTIF', params: { raison: 'AUCUN_PROFIL' } });
    expect(r.body.message).toContain('aucun profil');
  });
});
