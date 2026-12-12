// Transforme toute erreur en réponse { code, message, champ?, params?, correlation } (dossier § 3.5) :
// message dans la langue de l'utilisateur, détail technique seulement dans les journaux. Une erreur interne
// (500) affiche la corrélation, qui permet de retrouver la ligne du journal (partie 96, P9).
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { contexteCourant, type RequeteAvecContexte } from './contexte.js';
import { ErreurApi } from './erreurs.js';
import { traduire, type Langue } from './i18n.js';

// Correspondance des erreurs HTTP produites par NestJS ou Express (route inconnue, corps illisible…).
const HTTP_VERS_CODE: Record<number, string> = {
  400: 'VALIDATION',
  401: 'NON_AUTHENTIFIE',
  403: 'DROIT_INSUFFISANT',
  404: 'INTROUVABLE',
  413: 'TROP_VOLUMINEUX',
  429: 'TROP_DE_TENTATIVES',
};

function versErreurApi(exception: unknown): ErreurApi {
  if (exception instanceof ErreurApi) return exception;
  if (exception instanceof HttpException) {
    const statut = exception.getStatus();
    return new ErreurApi(statut, HTTP_VERS_CODE[statut] ?? 'ERREUR_INTERNE');
  }
  const statutExpress = (exception as { status?: unknown; type?: unknown })?.status;
  if (typeof statutExpress === 'number' && HTTP_VERS_CODE[statutExpress]) {
    return new ErreurApi(statutExpress, HTTP_VERS_CODE[statutExpress]); // ex. JSON illisible, corps trop volumineux
  }
  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    if (exception.code === 'P2002') {
      const cible = (exception.meta?.target as string[] | string | undefined) ?? undefined;
      return new ErreurApi(409, 'DOUBLON', { champ: Array.isArray(cible) ? cible.join(',') : cible });
    }
    if (exception.code === 'P2025') return new ErreurApi(404, 'INTROUVABLE');
  }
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
    const params = {
      ...erreur.options.params,
      ...(erreur.statut === 500 ? { correlation: contexte?.correlation } : {}),
    };

    // Pour les journaux : le code, le champ, les paramètres et le détail (valeurs reçues, masquées en production).
    res.locals.erreur = {
      code: erreur.code,
      champ: erreur.options.champ,
      params: erreur.options.params,
      details: erreur.options.details,
    };
    // Erreur imprévue : la pile part dans le journal de la requête (pino-http lit res.err).
    if (erreur.statut === 500)
      (res as Response & { err?: Error }).err = exception instanceof Error ? exception : new Error(String(exception));

    res.status(erreur.statut).json({
      code: erreur.code,
      message: traduire(erreur.cle, langue, params),
      ...(erreur.options.champ ? { champ: erreur.options.champ } : {}),
      ...(Object.keys(params).length ? { params } : {}),
      correlation: contexte?.correlation,
    });
  }
}
