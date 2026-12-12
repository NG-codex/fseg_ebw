// Contexte de la requête en cours (dossier § 3.1) : identifiant de corrélation, langue, adresse IP et, après
// authentification, l'utilisateur et ses profils. Porté par AsyncLocalStorage pour les services (journal
// d'audit, messages d'erreur) et rattaché à la requête Express pour les journaux techniques.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { langueDepuisEntete, type Langue } from './i18n.js';

export interface ContexteRequete {
  correlation: string;
  langue: Langue;
  ip: string | undefined;
  utilisateurId?: string;
  profils?: string[];
}

const stockage = new AsyncLocalStorage<ContexteRequete>();

export function contexteCourant(): ContexteRequete | undefined {
  return stockage.getStore();
}

// Exécute `fn` dans un contexte donné, hors de toute requête HTTP : tâches différées, qui agissent au nom du
// compte qui les a demandées (journal d'audit, langue des messages).
export function executerDansContexte<T>(contexte: ContexteRequete, fn: () => Promise<T>): Promise<T> {
  return stockage.run(contexte, fn);
}

// Requête Express portant son contexte (lu par les journaux techniques à la fin de la réponse).
export type RequeteAvecContexte = Request & { id?: string; contexte?: ContexteRequete };

export function creerContexte(req: RequeteAvecContexte, langueParDefaut: Langue): ContexteRequete {
  return {
    correlation: typeof req.id === 'string' ? req.id : randomUUID(),
    langue: langueDepuisEntete(req.headers['accept-language'], langueParDefaut),
    ip: req.ip,
  };
}

// Intergiciel Express : crée le contexte, le rattache à la requête, renvoie la corrélation au client.
export function middlewareContexte(langueParDefaut: Langue) {
  return (req: RequeteAvecContexte, res: Response, next: NextFunction): void => {
    const contexte = creerContexte(req, langueParDefaut);
    req.contexte = contexte;
    res.setHeader('X-Correlation-Id', contexte.correlation);
    stockage.run(contexte, next);
  };
}
