// File des tâches différées (dossier § 3.9) : prise par SELECT … FOR UPDATE SKIP LOCKED, trois tentatives, échec
// métier immédiat, reprise des tâches interrompues, purge à 30 jours, suivi par GET /taches/{id} (contrat de
// l'interface § 1 : ECHOUEE → ECHEC, avancement → pourcentage). Le travailleur automatique reste arrêté
// (TACHES_ACTIVES=false par défaut sous NODE_ENV=test) : les tests le pilotent eux-mêmes.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { executerDansContexte } from '../../src/commun/contexte.js';
import { erreurs } from '../../src/commun/erreurs.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { TachesService, TENTATIVES_MAX } from '../../src/taches/taches.service.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let taches: TachesService;
let gsId = '';
let gs = '';
let osn = '';
let rf = '';
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000', TACHES_INTERVALLE_MS: '50' });
  taches = app.get(TachesService);
  gsId = await preparerCompte(db, 'test.tq.gs', { profils: ['GS'] });
  await preparerCompte(db, 'test.tq.osn', { profils: ['OSN'] });
  await preparerCompte(db, 'test.tq.rf', { profils: ['RF'] });
  gs = await connecter(app, 'test.tq.gs');
  osn = await connecter(app, 'test.tq.osn');
  rf = await connecter(app, 'test.tq.rf');
}, 60_000);
beforeEach(async () => {
  // Chaque test ne traite que ses propres tâches.
  await db.tacheDifferee.updateMany({
    where: { statut: { in: ['EN_ATTENTE', 'EN_COURS'] } },
    data: { statut: 'ANNULEE' },
  });
});
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

// Crée une tâche au nom du compte test.tq.gs, comme le ferait une route.
function creer(type: string, donnees: Record<string, unknown> = {}, priorite?: number): Promise<string> {
  return executerDansContexte(
    { correlation: 'test-taches', langue: 'FR', ip: undefined, utilisateurId: gsId, profils: ['GS'] },
    () => db.$transaction((tx) => taches.creer(tx, { type, donnees, fonction: 'F-43', priorite })),
  );
}

describe('file des tâches différées (§ 3.9)', () => {
  it('une tâche réussie : avancement, résultat, contexte du demandeur ; suivie par GET /taches/{id}', async () => {
    let vu: Record<string, unknown> = {};
    taches.enregistrer('TEST_OK', async (t, avancer) => {
      await avancer(50);
      const etat = await http().get(`/api/v1/taches/${t.id}`).set('Cookie', gs).expect(200);
      vu = { pendant: etat.body, donnees: t.donnees };
      return { fait: true };
    });
    const id = await creer('TEST_OK', { x: 1 });
    const avant = await http().get(`/api/v1/taches/${id}`).set('Cookie', gs).expect(200);
    expect(avant.body).toEqual({ id, etat: 'EN_ATTENTE', pourcentage: 0 });
    expect(await taches.traiterTout()).toBe(1);
    expect(vu).toEqual({ pendant: { id, etat: 'EN_COURS', pourcentage: 50 }, donnees: { x: 1 } });
    const apres = await http().get(`/api/v1/taches/${id}`).set('Cookie', gs).expect(200);
    expect(apres.body).toEqual({ id, etat: 'TERMINEE', pourcentage: 100, resultat: { fait: true } });
  });

  it('prise concurrente (SKIP LOCKED) : deux prises simultanées n’obtiennent jamais la même tâche ; priorité d’abord', async () => {
    const ids = [await creer('TEST_PRISE'), await creer('TEST_PRISE'), await creer('TEST_PRISE', {}, 1)];
    const [a, b] = await Promise.all([taches.prendre(), taches.prendre()]);
    expect(a!.id).not.toBe(b!.id);
    expect([a!.id, b!.id]).toContain(ids[2]); // la plus prioritaire
    const c = await taches.prendre();
    expect(new Set([a!.id, b!.id, c!.id])).toEqual(new Set(ids));
    expect(await taches.prendre()).toBeNull();
    expect(c).toMatchObject({ tentatives: 1, demandeParId: gsId, type: 'TEST_PRISE' });
  });

  it('panne imprévue : nouvelle tentative, réussite à la troisième', async () => {
    let appels = 0;
    taches.enregistrer('TEST_FRAGILE', () => {
      appels += 1;
      if (appels < TENTATIVES_MAX) throw new Error('panne passagère');
      return Promise.resolve('ok');
    });
    const id = await creer('TEST_FRAGILE');
    await taches.traiterTout();
    expect(appels).toBe(3);
    expect(await db.tacheDifferee.findUniqueOrThrow({ where: { id } })).toMatchObject({
      statut: 'TERMINEE',
      tentatives: 3,
      erreur: null,
    });
  });

  it('trois échecs : ECHOUEE, motif générique avec la corrélation (GET /taches → ECHEC)', async () => {
    taches.enregistrer('TEST_KO', () => Promise.reject(new Error('panne durable')));
    const id = await creer('TEST_KO');
    await taches.traiterTout();
    const brute = await db.tacheDifferee.findUniqueOrThrow({ where: { id } });
    expect(brute).toMatchObject({ statut: 'ECHOUEE', tentatives: TENTATIVES_MAX });
    expect(brute.termineLe).not.toBeNull();
    const r = await http().get(`/api/v1/taches/${id}`).set('Cookie', gs).set('Accept-Language', 'fr').expect(200);
    expect(r.body).toMatchObject({ id, etat: 'ECHEC', erreur: { code: 'ERREUR_INTERNE' } });
    expect(r.body.erreur.message).toContain('test-taches');
  });

  it('erreur métier : échec immédiat, sans nouvelle tentative, message de l’erreur', async () => {
    taches.enregistrer('TEST_METIER', () => Promise.reject(erreurs.introuvable({ objet: 'Formation' })));
    const id = await creer('TEST_METIER');
    await taches.traiterTout();
    expect(await db.tacheDifferee.findUniqueOrThrow({ where: { id } })).toMatchObject({
      statut: 'ECHOUEE',
      tentatives: 1,
    });
    const r = await http().get(`/api/v1/taches/${id}`).set('Cookie', gs).expect(200);
    expect(r.body.erreur.code).toBe('INTROUVABLE');
  });

  it('type sans traitement déclaré : échec immédiat « non pris en charge »', async () => {
    const id = await creer('TEST_INCONNU');
    await taches.traiterTout();
    const r = await http().get(`/api/v1/taches/${id}`).set('Cookie', gs).expect(200);
    expect(r.body).toMatchObject({ etat: 'ECHEC', erreur: { code: 'REGLE_METIER' } });
    expect(r.body.erreur.message).toMatch(/pas pris en charge/);
  });

  it('redémarrage : les tâches EN_COURS repassent EN_ATTENTE', async () => {
    const id = await creer('TEST_INTERROMPUE');
    await taches.prendre();
    expect((await db.tacheDifferee.findUniqueOrThrow({ where: { id } })).statut).toBe('EN_COURS');
    expect(await taches.reprendreInterrompues()).toBeGreaterThanOrEqual(1);
    expect((await db.tacheDifferee.findUniqueOrThrow({ where: { id } })).statut).toBe('EN_ATTENTE');
  });

  it('travailleur automatique : démarré, il traite la file à chaque tour', async () => {
    taches.enregistrer('TEST_AUTO', () => Promise.resolve(1));
    const id = await creer('TEST_AUTO');
    taches.demarrer();
    taches.demarrer(); // sans effet : un seul travailleur
    try {
      for (
        let i = 0;
        i < 100 && (await db.tacheDifferee.findUniqueOrThrow({ where: { id } })).statut !== 'TERMINEE';
        i++
      )
        await new Promise((f) => setTimeout(f, 50));
    } finally {
      taches.arreter();
    }
    expect((await db.tacheDifferee.findUniqueOrThrow({ where: { id } })).statut).toBe('TERMINEE');
  });

  it('purge : tâches finies depuis plus de 30 jours supprimées, les autres gardées', async () => {
    const vieille = await creer('TEST_PURGE');
    const recente = await creer('TEST_PURGE');
    const ilYa40Jours = new Date(Date.now() - 40 * 86_400_000);
    await db.tacheDifferee.update({ where: { id: vieille }, data: { statut: 'TERMINEE', termineLe: ilYa40Jours } });
    await db.tacheDifferee.update({ where: { id: recente }, data: { statut: 'TERMINEE', termineLe: new Date() } });
    expect(await taches.purger()).toBeGreaterThanOrEqual(1);
    expect(await db.tacheDifferee.findUnique({ where: { id: vieille } })).toBeNull();
    expect(await db.tacheDifferee.findUnique({ where: { id: recente } })).not.toBeNull();
  });

  it('droits de suivi : demandeur, détenteur de la fonction (RF, F-43 L) ; refusé aux autres (OSN) ; 404 inconnue', async () => {
    const id = await creer('TEST_DROITS');
    await http().get(`/api/v1/taches/${id}`).set('Cookie', rf).expect(200);
    const r = await http().get(`/api/v1/taches/${id}`).set('Cookie', osn).expect(403);
    expect(r.body.code).toBe('DROIT_INSUFFISANT');
    await http().get('/api/v1/taches/00000000-0000-4000-8000-000000000000').set('Cookie', gs).expect(404);
    await http().get('/api/v1/taches/pas-un-uuid').set('Cookie', gs).expect(400);
    await http().get(`/api/v1/taches/${id}`).expect(401);
  });

  it('vue : tâche annulée ou erreur illisible → ECHEC avec un message générique', async () => {
    const id = await creer('TEST_VUE');
    await db.tacheDifferee.update({ where: { id }, data: { statut: 'ANNULEE', erreur: 'texte libre' } });
    const r = await http().get(`/api/v1/taches/${id}`).set('Cookie', gs).expect(200);
    expect(r.body).toMatchObject({ etat: 'ECHEC', erreur: { code: 'ERREUR_INTERNE' } });
  });
});
