import type { ArgumentsHost } from '@nestjs/common';
import {
  ConflictException,
  HttpException,
  MethodNotAllowedException,
  NotAcceptableException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { categorieDe, ErreurApi, estReessayable } from './erreurs.js';
import { FiltreErreurs, versErreurApi } from './filtre-erreurs.js';
import { existeCle } from './i18n.js';

// Erreur Prisma telle que la produit l'adaptateur pg (forme relevée sur la base de test, Prisma 7.10).
function erreurPrisma(code: string, cause?: Record<string, unknown>, meta: Record<string, unknown> = {}) {
  const driverAdapterError = cause
    ? Object.assign(new Error(String(cause.kind)), { name: 'DriverAdapterError', cause })
    : undefined;
  return new Prisma.PrismaClientKnownRequestError('Invalid invocation', {
    code,
    clientVersion: '7.10.1',
    meta: { ...meta, ...(driverAdapterError ? { driverAdapterError } : {}) },
  });
}

const resume = (e: unknown) => {
  const r = versErreurApi(e);
  return { statut: r.statut, code: r.code, champ: r.options.champ };
};

// Exécute le filtre sur une réponse factice et renvoie le statut et le corps JSON.
function reponseDe(exception: unknown, langue: 'FR' | 'EN' = 'FR') {
  const res = {
    locals: {} as Record<string, unknown>,
    statut: 0,
    corps: undefined as Record<string, unknown> | undefined,
    status(s: number) {
      this.statut = s;
      return this;
    },
    json(c: Record<string, unknown>) {
      this.corps = c;
      return this;
    },
  };
  const req = { contexte: { correlation: 'corr-123', langue } };
  const hote = { switchToHttp: () => ({ getResponse: () => res, getRequest: () => req }) } as unknown as ArgumentsHost;
  new FiltreErreurs('FR').catch(exception, hote);
  return res;
}

describe('filtre des erreurs : correspondance', () => {
  it('statuts HTTP sans code jusque-là : code propre au lieu de ERREUR_INTERNE', () => {
    expect(resume(new MethodNotAllowedException())).toMatchObject({ statut: 405, code: 'METHODE_NON_PERMISE' });
    expect(resume(new NotAcceptableException())).toMatchObject({ statut: 406, code: 'FORMAT_NON_ACCEPTABLE' });
    expect(resume(new ConflictException())).toMatchObject({ statut: 409, code: 'CONFLIT' });
    expect(resume(new UnsupportedMediaTypeException())).toMatchObject({ statut: 415, code: 'TYPE_NON_SUPPORTE' });
    expect(resume(new UnprocessableEntityException())).toMatchObject({ statut: 422, code: 'REGLE_METIER' });
    expect(resume(new ServiceUnavailableException())).toMatchObject({ statut: 503, code: 'SERVICE_INDISPONIBLE' });
    expect(resume(new HttpException('x', 418))).toMatchObject({ statut: 418, code: 'REQUETE_INVALIDE' });
    expect(resume(new HttpException('x', 502))).toMatchObject({ statut: 500, code: 'ERREUR_INTERNE' });
    expect(resume(new NotFoundException())).toMatchObject({ statut: 404, code: 'INTROUVABLE' });
  });

  it('erreurs Express (corps illisible, jeu de caractères) : statut gardé, code propre', () => {
    expect(resume(Object.assign(new Error('charset'), { status: 415 }))).toMatchObject({
      statut: 415,
      code: 'TYPE_NON_SUPPORTE',
    });
    expect(resume(Object.assign(new Error('json'), { status: 400 }))).toMatchObject({
      statut: 400,
      code: 'VALIDATION',
    });
    expect(resume(Object.assign(new Error('x'), { status: 500 }))).toMatchObject({
      statut: 500,
      code: 'ERREUR_INTERNE',
    });
  });

  it('P2002 : champ public tiré de la contrainte, jamais une colonne', () => {
    const composite = erreurPrisma('P2002', {
      kind: 'UniqueConstraintViolation',
      originalCode: '23505',
      constraint: { index: 'affectation_role_utilisateur_id_profil_key' },
      table: 'affectation_role',
    });
    expect(resume(composite)).toEqual({ statut: 409, code: 'DOUBLON', champ: 'profil' });
    const salle = erreurPrisma('P2002', { kind: 'UniqueConstraintViolation', constraint: { index: 'salle_nom_key' } });
    expect(resume(salle).champ).toBe('nom');
    // Ancienne forme (meta.target) : champs Prisma ou colonnes, traduits par la même table.
    expect(
      resume(erreurPrisma('P2002', undefined, { modelName: 'AffectationRole', target: ['utilisateurId', 'profil'] })),
    ).toEqual({ statut: 409, code: 'DOUBLON', champ: 'profil' });
  });

  it('P2002 sur une contrainte inconnue ou technique : DOUBLON sans champ', () => {
    const inconnue = erreurPrisma('P2002', { kind: 'UniqueConstraintViolation', constraint: { index: 'x_y_key' } });
    expect(resume(inconnue)).toEqual({ statut: 409, code: 'DOUBLON', champ: undefined });
    expect(resume(erreurPrisma('P2002', undefined, { target: ['utilisateur_id', 'profil'] })).champ).toBe('profil');
    expect(resume(erreurPrisma('P2002', undefined, { target: ['empreinte'] })).champ).toBeUndefined();
  });

  it('violation d’unicité dans une requête brute (P2010) : DOUBLON aussi', () => {
    const brute = erreurPrisma('P2010', { kind: 'UniqueConstraintViolation', constraint: { index: 'salle_nom_key' } });
    expect(resume(brute)).toEqual({ statut: 409, code: 'DOUBLON', champ: 'nom' });
  });

  it('P2034 (conflit d’écriture, interblocage) : 409 CONFLIT_CONCURRENT', () => {
    expect(resume(erreurPrisma('P2034', { kind: 'TransactionWriteConflict', originalCode: '40001' }))).toMatchObject({
      statut: 409,
      code: 'CONFLIT_CONCURRENT',
    });
    // Interblocage dans une requête brute : P2010 avec la même cause.
    expect(resume(erreurPrisma('P2010', { kind: 'TransactionWriteConflict', originalCode: '40P01' })).code).toBe(
      'CONFLIT_CONCURRENT',
    );
  });

  it('P2003 (clé étrangère) : 409 REFERENCE_INVALIDE, sans champ', () => {
    const fk = erreurPrisma('P2003', {
      kind: 'ForeignKeyConstraintViolation',
      constraint: { index: 'affectation_role_utilisateur_id_fkey' },
    });
    expect(resume(fk)).toEqual({ statut: 409, code: 'REFERENCE_INVALIDE', champ: undefined });
  });

  it('base injoignable, connexion coupée, transaction expirée, pool saturé : 503 SERVICE_INDISPONIBLE', () => {
    const cas = [
      erreurPrisma('P1001', { kind: 'DatabaseNotReachable', host: 'h', port: 5432 }),
      erreurPrisma('P1002'),
      erreurPrisma('P1017'),
      erreurPrisma('P2024'),
      erreurPrisma('P2028', undefined, { operation: 'commit', timeout: 5000, timeTaken: 6000 }),
      erreurPrisma('P2010', { kind: 'postgres', originalCode: '57P01' }),
      erreurPrisma('P2010', { kind: 'ConnectionClosed' }),
      erreurPrisma('P2010', { kind: 'TooManyConnections', originalCode: '53300' }),
      new Prisma.PrismaClientInitializationError("Can't reach database server", '7.10.1', 'P1001'),
      new Error('timeout exceeded when trying to connect'),
      new Error('Client has encountered a connection error and is not queryable'),
      new Error('Connection terminated unexpectedly'),
    ];
    for (const e of cas) expect(resume(e)).toMatchObject({ statut: 503, code: 'SERVICE_INDISPONIBLE' });
  });

  it('erreurs de configuration ou bugs : 500 ERREUR_INTERNE', () => {
    expect(resume(new Prisma.PrismaClientInitializationError('auth', '7.10.1', 'P1000')).code).toBe('ERREUR_INTERNE');
    expect(resume(erreurPrisma('P2010', { kind: 'postgres', originalCode: '22012' })).code).toBe('ERREUR_INTERNE');
    expect(resume(erreurPrisma('P2009')).code).toBe('ERREUR_INTERNE');
    expect(resume(new TypeError('x is undefined')).code).toBe('ERREUR_INTERNE');
    expect(resume('chaîne').code).toBe('ERREUR_INTERNE');
  });
});

describe('filtre des erreurs : réponse', () => {
  it('catégorie tirée du statut', () => {
    expect([400, 401, 403, 404, 405, 409, 413, 415, 422, 429, 500, 503].map(categorieDe)).toEqual([
      'validation',
      'authentification',
      'autorisation',
      'introuvable',
      'validation',
      'conflit',
      'validation',
      'validation',
      'regle_metier',
      'technique',
      'technique',
      'technique',
    ]);
  });

  it('réessayable : conflit concurrent, service indisponible, trop de tentatives ; pas VERSION_PERIMEE', () => {
    expect(['CONFLIT_CONCURRENT', 'SERVICE_INDISPONIBLE', 'TROP_DE_TENTATIVES'].every(estReessayable)).toBe(true);
    expect(['VERSION_PERIMEE', 'DOUBLON', 'ERREUR_INTERNE', 'VALIDATION'].some(estReessayable)).toBe(false);
  });

  it('chaque code produit par le filtre a son message en français et en anglais', () => {
    const codes = [
      'METHODE_NON_PERMISE',
      'FORMAT_NON_ACCEPTABLE',
      'CONFLIT',
      'TYPE_NON_SUPPORTE',
      'REQUETE_INVALIDE',
      'CONFLIT_CONCURRENT',
      'REFERENCE_INVALIDE',
      'SERVICE_INDISPONIBLE',
      'DOUBLON',
      'REGLE_METIER',
      'TROP_VOLUMINEUX',
      'ERREUR_INTERNE',
    ];
    for (const code of codes) expect(existeCle(`erreurs.api.${code}`)).toBe(true);
  });

  it('409 CONFLIT_CONCURRENT : catégorie conflit, réessayable, message traduit', () => {
    const r = reponseDe(erreurPrisma('P2034', { kind: 'TransactionWriteConflict' }), 'EN');
    expect(r.statut).toBe(409);
    expect(r.corps).toMatchObject({ code: 'CONFLIT_CONCURRENT', categorie: 'conflit', reessayable: true });
    expect(r.corps?.message).toMatch(/same time/);
  });

  it('503 : catégorie technique, réessayable, rien du pilote dans la réponse', () => {
    const r = reponseDe(erreurPrisma('P1001', { kind: 'DatabaseNotReachable', host: 'base-interne', port: 5432 }));
    expect(r.statut).toBe(503);
    expect(r.corps).toEqual({
      code: 'SERVICE_INDISPONIBLE',
      message: expect.any(String),
      correlation: 'corr-123',
      categorie: 'technique',
      reessayable: true,
    });
    expect(JSON.stringify(r.corps)).not.toMatch(/base-interne|5432|P1001/);
  });

  it('500 : seule la corrélation, ni champ, ni paramètre, ni détail', () => {
    const e = new ErreurApi(500, 'ERREUR_INTERNE', {
      champ: 'secret',
      params: { requete: 'SELECT 1' },
      details: 'pile',
    });
    const r = reponseDe(e);
    expect(r.statut).toBe(500);
    expect(r.corps).toEqual({
      code: 'ERREUR_INTERNE',
      message: expect.stringContaining('corr-123'),
      params: { correlation: 'corr-123' },
      correlation: 'corr-123',
      categorie: 'technique',
      reessayable: false,
    });
  });

  it('les détails d’une erreur ne partent que dans les journaux, jamais dans la réponse', () => {
    const e = new ErreurApi(400, 'VALIDATION', {
      champ: 'motDePasse',
      details: [{ champ: 'motDePasse', recu: { motDePasse: 'Secret-123' } }],
    });
    const r = reponseDe(e);
    expect(JSON.stringify(r.corps)).not.toMatch(/Secret-123|details|recu/);
    expect(r.corps).toMatchObject({ code: 'VALIDATION', champ: 'motDePasse', categorie: 'validation' });
    expect((r.locals.erreur as { details: unknown }).details).toEqual(e.options.details);
  });

  it('DOUBLON venu de la base : champ public, contrainte seulement dans les journaux', () => {
    const r = reponseDe(
      erreurPrisma('P2002', {
        kind: 'UniqueConstraintViolation',
        constraint: { index: 'affectation_role_utilisateur_id_profil_key' },
        table: 'affectation_role',
      }),
    );
    expect(r.corps).toMatchObject({ code: 'DOUBLON', champ: 'profil', categorie: 'conflit', reessayable: false });
    expect(JSON.stringify(r.corps)).not.toMatch(/utilisateur_id|affectation_role/);
  });
});
