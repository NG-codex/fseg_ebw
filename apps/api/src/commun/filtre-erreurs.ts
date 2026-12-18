// Transforme toute erreur en réponse { code, message, champ?, params?, correlation, categorie, reessayable }
// (dossier § 3.5, partie 70) : message dans la langue de l'utilisateur, détail technique seulement dans les
// journaux. Une erreur interne (500) n'affiche que la corrélation, qui permet de retrouver la ligne du journal
// (partie 96, P9). Les erreurs de la base qui ne sont pas des bugs (conflit d'écriture, base injoignable,
// référence disparue, doublon) reçoivent un code propre au lieu de l'erreur interne.
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { contexteCourant, type RequeteAvecContexte } from './contexte.js';
import { champDeContrainte } from './contraintes-uniques.js';
import { categorieDe, ErreurApi, erreurs, estReessayable } from './erreurs.js';
import { traduire, type Langue } from './i18n.js';

// Correspondance des erreurs HTTP produites par NestJS ou Express (route inconnue, corps illisible…).
const HTTP_VERS_CODE: Record<number, string> = {
  400: 'VALIDATION',
  401: 'NON_AUTHENTIFIE',
  403: 'DROIT_INSUFFISANT',
  404: 'INTROUVABLE',
  405: 'METHODE_NON_PERMISE',
  406: 'FORMAT_NON_ACCEPTABLE',
  409: 'CONFLIT',
  413: 'TROP_VOLUMINEUX',
  415: 'TYPE_NON_SUPPORTE',
  422: 'REGLE_METIER',
  429: 'TROP_DE_TENTATIVES',
  503: 'SERVICE_INDISPONIBLE',
};

// Statut sans code propre : un autre 4xx garde son statut avec le code générique REQUETE_INVALIDE ; un autre 5xx
// devient 500 ERREUR_INTERNE (corrélation affichée).
function depuisStatut(statut: number): ErreurApi {
  const code = HTTP_VERS_CODE[statut];
  if (code) return new ErreurApi(statut, code);
  if (statut >= 400 && statut < 500) return new ErreurApi(statut, 'REQUETE_INVALIDE');
  return new ErreurApi(500, 'ERREUR_INTERNE');
}

// Prisma 7 avec l'adaptateur pg : la cause côté pilote est dans meta.driverAdapterError.cause (`kind`, code
// PostgreSQL d'origine, contrainte…), y compris pour une requête brute (P2010). meta.target n'est plus rempli.
interface CausePilote {
  kind?: string;
  originalCode?: string;
  constraint?: { index?: string; fields?: string[] };
  table?: string;
}
function causePilote(e: Prisma.PrismaClientKnownRequestError): CausePilote | undefined {
  const cause = (e.meta?.driverAdapterError as { cause?: unknown } | undefined)?.cause;
  return cause && typeof cause === 'object' ? (cause as CausePilote) : undefined;
}

// Base injoignable, connexion coupée, trop de connexions, délai dépassé : 503, à réessayer.
const SORTES_INDISPONIBLES = new Set([
  'DatabaseNotReachable',
  'ConnectionClosed',
  'SocketTimeout',
  'TooManyConnections',
  'TlsConnectionError',
]);
// P1001 base injoignable, P1002 délai de connexion, P1008 délai d'opération, P1017 connexion fermée par le
// serveur, P2024 délai d'obtention d'une connexion du pool ; P2028 erreur de l'API de transaction (transaction
// expirée ou impossible à ouvrir à temps) : la transaction est annulée en entier et la cause est la charge du
// serveur, pas un conflit avec les données d'un autre utilisateur → 503 plutôt que 409.
const CODES_PRISMA_INDISPONIBLES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028']);
// Codes PostgreSQL : classe 08 (connexion), 57P01 à 57P03 (arrêt du serveur, connexion coupée par
// l'administrateur, démarrage en cours), 53300 (trop de connexions).
const estCodePgIndisponible = (code?: string) =>
  !!code && (code.startsWith('08') || /^57P0[123]$/.test(code) || code === '53300');
// Erreurs du pilote pg ou de son pool qui ne passent pas par l'adaptateur : Error simple, sans code (constaté :
// pool saturé, connexion coupée au milieu d'une transaction).
const MESSAGES_PILOTE_INDISPONIBLE = [
  'timeout exceeded when trying to connect',
  'Connection terminated',
  'Client has encountered a connection error and is not queryable',
  'Cannot use a pool after calling end on the pool',
];

function depuisPrisma(e: Prisma.PrismaClientKnownRequestError): ErreurApi | undefined {
  const cause = causePilote(e);
  const details = { prisma: e.code, pilote: cause?.kind, pg: cause?.originalCode, contrainte: cause?.constraint };
  if (e.code === 'P2002' || cause?.kind === 'UniqueConstraintViolation') {
    const cible = e.meta?.target as string[] | string | undefined; // forme des moteurs sans adaptateur
    const champ = champDeContrainte({
      contrainte: cause?.constraint?.index ?? (typeof cible === 'string' ? cible : undefined),
      table: cause?.table ?? (e.meta?.modelName as string | undefined),
      colonnes: cause?.constraint?.fields ?? (Array.isArray(cible) ? cible : undefined),
    });
    return new ErreurApi(409, 'DOUBLON', { champ, details });
  }
  if (e.code === 'P2025') return new ErreurApi(404, 'INTROUVABLE');
  if (e.code === 'P2034' || cause?.kind === 'TransactionWriteConflict') return erreurs.conflitConcurrent(details);
  if (e.code === 'P2003' || cause?.kind === 'ForeignKeyConstraintViolation') return erreurs.referenceInvalide(details);
  if (
    CODES_PRISMA_INDISPONIBLES.has(e.code) ||
    (cause?.kind !== undefined && SORTES_INDISPONIBLES.has(cause.kind)) ||
    estCodePgIndisponible(cause?.originalCode)
  )
    return erreurs.serviceIndisponible(details);
  return undefined;
}

export function versErreurApi(exception: unknown): ErreurApi {
  if (exception instanceof ErreurApi) return exception;
  if (exception instanceof HttpException) return depuisStatut(exception.getStatus());
  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    const erreur = depuisPrisma(exception);
    if (erreur) return erreur;
  }
  // Client Prisma incapable de joindre la base. Identifiants refusés, base absente ou accès refusé (P1000, P1003,
  // P1010) relèvent de la configuration, pas d'une indisponibilité passagère : erreur interne.
  if (
    exception instanceof Prisma.PrismaClientInitializationError &&
    !['P1000', 'P1003', 'P1010'].includes(exception.errorCode ?? '')
  )
    return erreurs.serviceIndisponible({ prisma: exception.errorCode });
  const statutExpress = (exception as { status?: unknown } | null)?.status;
  if (typeof statutExpress === 'number' && statutExpress >= 400 && statutExpress < 500) {
    return depuisStatut(statutExpress); // ex. JSON illisible (400), corps trop volumineux (413), jeu de caractères (415)
  }
  if (exception instanceof Error && MESSAGES_PILOTE_INDISPONIBLE.some((m) => exception.message.includes(m)))
    return erreurs.serviceIndisponible({ pilote: exception.message });
  return new ErreurApi(500, 'ERREUR_INTERNE');
}

@Catch()
export class FiltreErreurs implements ExceptionFilter {
  constructor(private readonly langueParDefaut: Langue) {}

  catch(exception: unknown, hote: ArgumentsHost): void {
    const http = hote.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<RequeteAvecContexte>();
    const contexte = req.contexte ?? contexteCourant();
    const langue = contexte?.langue ?? this.langueParDefaut;
    const erreur = versErreurApi(exception);
    const serveur = erreur.statut >= 500;
    // Erreur du serveur : ni champ ni paramètre propre dans la réponse, seulement la corrélation. Les paramètres
    // d'une erreur 4xx sont, eux, prévus pour l'interface (valeurs à afficher).
    const params: Record<string, unknown> = serveur
      ? erreur.statut === 500
        ? { correlation: contexte?.correlation }
        : {}
      : { ...erreur.options.params };
    const champ = serveur ? undefined : erreur.options.champ;

    // Pour les journaux : le code, le champ, les paramètres et le détail (valeurs reçues, masquées en production).
    res.locals.erreur = {
      code: erreur.code,
      champ: erreur.options.champ,
      params: erreur.options.params,
      details: erreur.options.details,
    };
    // Erreur du serveur : la pile part dans le journal de la requête (pino-http lit res.err).
    if (serveur)
      (res as Response & { err?: Error }).err = exception instanceof Error ? exception : new Error(String(exception));

    // `details` n'est jamais recopié dans la réponse : il ne sert qu'aux journaux.
    res.status(erreur.statut).json({
      code: erreur.code,
      message: traduire(erreur.cle, langue, params),
      ...(champ ? { champ } : {}),
      ...(Object.keys(params).length ? { params } : {}),
      correlation: contexte?.correlation,
      categorie: categorieDe(erreur.statut),
      reessayable: estReessayable(erreur.code),
    });
  }
}
