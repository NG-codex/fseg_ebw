// I1-02 : test généré pour chaque route × chaque profil de habilitations.yaml. Les routes sont découvertes dans
// l'application elle-même : une route ajoutée est couverte sans écrire de test (2xx ou erreur métier pour un
// profil autorisé, 403 DROIT_INSUFFISANT sinon). Test de couverture : toute route déclare son accès.
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { MetadataScanner, ModulesContainer, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { type Acces, CLE_ACCES } from '../../src/comptes/droits.js';
import { HabilitationsService } from '../../src/comptes/habilitations.service.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, PROFILS, preparerCompte } from './comptes-test.js';

interface Route {
  methode: string;
  chemin: string;
  acces: Acces | undefined;
  nom: string;
}

let app: NestExpressApplication;
let db: PrismaClient;
let routes: Route[] = [];
const cookies = new Map<string, string>();

function decouvrirRoutes(a: NestExpressApplication): Route[] {
  const modules = a.get(ModulesContainer);
  const reflecteur = a.get(Reflector);
  const scanner = new MetadataScanner();
  const resultat: Route[] = [];
  for (const module of modules.values()) {
    for (const wrapper of module.controllers.values()) {
      const classe = wrapper.metatype as (new (...args: unknown[]) => object) | null;
      if (!classe) continue;
      const base = String(Reflect.getMetadata(PATH_METADATA, classe) ?? '');
      const prototype = classe.prototype as Record<string, unknown>;
      for (const nom of scanner.getAllMethodNames(prototype)) {
        const handler = prototype[nom] as (...args: unknown[]) => unknown;
        const chemin = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
        if (chemin === undefined) continue;
        const methode = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number] ?? 'GET';
        const acces = reflecteur.getAllAndOverride<Acces | undefined>(CLE_ACCES, [handler, classe]);
        const complet = `/api/v1/${[base, chemin].filter(Boolean).join('/')}`
          .replace(/\/+/g, '/')
          .replace(/:\w+/g, '00000000-0000-4000-8000-000000000000');
        resultat.push({ methode, chemin: complet, acces, nom: `${classe.name}.${nom}` });
      }
    }
  }
  return resultat;
}

beforeAll(async () => {
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  db = clientAdmin();
  routes = decouvrirRoutes(app);
  for (const profil of PROFILS) {
    await preparerCompte(db, `test.${profil.toLowerCase()}`, { profils: [profil] });
    cookies.set(profil, await connecter(app, `test.${profil.toLowerCase()}`));
  }
}, 60_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

// Droits complémentaires vérifiés par le service, au-delà du décorateur de la route (un seul droit par décorateur) ;
// exprimés par des droits de habilitations.yaml, jamais par des codes de profil (audit des accès du 18/12/2026).
const RESTRICTIONS_DU_SERVICE: Record<string, (h: HabilitationsService, profil: string) => boolean> = {
  // Recalcul de toute la chaîne : journal complet (F-55 L sans périmètre).
  'POST /api/v1/audit/verification': (h, p) => h.perimetres([p], 'F-55', 'L') === null,
  // Pointer les associations suppose de pouvoir les lire (F-20 L).
  'POST /api/v1/epreuves/:id/pointage-associations': (h, p) => h.autorise([p], 'F-20', 'L'),
};

describe('I1-02 habilitations', () => {
  it('découvre les routes de l’application', () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  it('toute route déclare son accès (@Droit, @Connecte ou @Public)', () => {
    expect(routes.filter((r) => !r.acces).map((r) => r.nom)).toEqual([]);
  });

  it('pour chaque route @Droit et chaque profil : autorisé → pas de 403, sinon 403 DROIT_INSUFFISANT', async () => {
    const habilitations = app.get(HabilitationsService);
    const ecarts: string[] = [];
    for (const r of routes) {
      if (r.acces?.type !== 'droit') continue;
      for (const profil of PROFILS) {
        const appel = request(app.getHttpServer())
          [r.methode.toLowerCase() as 'get'](r.chemin)
          .set('Cookie', cookies.get(profil)!);
        const reponse = await (r.methode === 'GET' ? appel : appel.send({}));
        const complement = RESTRICTIONS_DU_SERVICE[`${r.methode} ${r.chemin.replace(/[0-9a-f-]{36}/, ':id')}`];
        const autorise =
          habilitations.autorise([profil], r.acces.fonction, r.acces.niveau) &&
          (!complement || complement(habilitations, profil));
        const refuse = reponse.status === 403 && reponse.body.code === 'DROIT_INSUFFISANT';
        if (autorise === refuse)
          ecarts.push(
            `${r.methode} ${r.chemin} (${r.acces.fonction} ${r.acces.niveau}) — ${profil} : ${reponse.status}`,
          );
      }
    }
    expect(ecarts).toEqual([]);
  }, 120_000);

  it('les routes @Connecte refusent un appel sans session (401) et l’acceptent pour tout profil', async () => {
    for (const r of routes.filter((x) => x.acces?.type === 'connecte' && x.methode === 'GET')) {
      await request(app.getHttpServer()).get(r.chemin).expect(401);
      for (const profil of PROFILS) {
        const s = (await request(app.getHttpServer()).get(r.chemin).set('Cookie', cookies.get(profil)!)).status;
        expect([profil, s]).not.toEqual([profil, 403]);
      }
    }
  }, 60_000); // le tableau de bord (É-02) calcule toutes les cartes de chaque profil

  it('périmètre « examens » : le responsable des examens ne lit au journal que les objets des examens', async () => {
    const re = PROFILS.find((p) => app.get(HabilitationsService).perimetres([p], 'F-55', 'L')?.has('examens'));
    if (!re) return; // aucun profil à périmètre « examens » dans le fichier
    const r = await request(app.getHttpServer())
      .get('/api/v1/journal?objet=Utilisateur')
      .set('Cookie', cookies.get(re)!)
      .expect(200);
    expect(r.body.total).toBe(0);
  });
});
