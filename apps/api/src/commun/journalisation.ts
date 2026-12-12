// Journaux techniques de l'API (partie 96, P9 ; décision du 11/12/2026) : une ligne JSON par requête, distincte
// du journal d'audit métier. Contenu : méthode, route, statut, durée, corrélation, utilisateur et profils,
// adresse IP, corps de la requête, erreur éventuelle.
// - Secrets (mots de passe, jetons, secret TOTP) : TOUJOURS masqués, quel que soit le mode.
// - Données sensibles (notes, noms, matricules, identité) : masquées en mode `masque` (production) ; en clair en
//   mode `complet` (développement et tests, données fictives). Un en-tête de copie (anonymat + matricule) et une
//   note (anonymat + note) ne doivent jamais pouvoir être rapprochés dans les journaux réels (invariant 3).
import type { Params } from 'nestjs-pino';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Config } from '../config/config.js';
import type { RequeteAvecContexte } from './contexte.js';

export const MASQUE = '[MASQUÉ]';

// Masqués dans tous les modes.
export const CHAMPS_SECRETS = new Set([
  'motDePasse',
  'nouveauMotDePasse',
  'ancienMotDePasse',
  'confirmation',
  'motDePasseHash',
  'secretTotp',
  'codeTotp',
  'jeton',
  'cookie',
  'motDePasseProvisoire',
]);

// Masqués en mode `masque` (production). Toute donnée nominative ou toute note y figure : le test
// journalisation.spec.ts vérifie que les champs d'identité et de notes du modèle de données sont couverts.
export const CHAMPS_SENSIBLES = new Set([
  // identité (Etudiant, DossierPreinscription, CorrectionIdentite, Utilisateur, Enseignant)
  'matricule',
  'matriculeSaisi',
  'noms',
  'prenoms',
  'nom',
  'nomComplet',
  'dateNaissance',
  'lieuNaissance',
  'sexe',
  'nationalite',
  'region',
  'departement',
  'telephone',
  'email',
  'courriel',
  'contact',
  'natureBac',
  'anneeBac',
  'mentionBac',
  'diplomeAcces',
  'photoChemin',
  'adresse',
  'personneAPrevenir',
  'telephonePrevenir',
  'motifSecours',
  'ancienneValeur',
  'nouvelleValeur',
  // notes (NoteTd, NoteExamen, Resultat, DecisionJury, Requete, Acquis, LigneProgramme)
  'note',
  'notes',
  'noteExamen',
  'noteTd',
  'noteFinale',
  'noteCalculee',
  'noteDeliberee',
  'noteAttribuee',
  'nouvelleNote',
  'noteTdReportee',
  'presence',
  'presenceParticipation',
  'controleContinu',
  'total',
]);

export type ModeJournal = 'complet' | 'masque';

// Copie de `valeur` où les champs secrets (et sensibles en mode masque) sont remplacés par [MASQUÉ], à toute profondeur.
export function masquer(valeur: unknown, mode: ModeJournal): unknown {
  if (Array.isArray(valeur)) return valeur.map((v) => masquer(v, mode));
  if (valeur === null || typeof valeur !== 'object' || valeur instanceof Date) return valeur;
  const copie: Record<string, unknown> = {};
  for (const [cle, v] of Object.entries(valeur)) {
    if (CHAMPS_SECRETS.has(cle) || (mode === 'masque' && CHAMPS_SENSIBLES.has(cle))) copie[cle] = MASQUE;
    else copie[cle] = masquer(v, mode);
  }
  return copie;
}

type Requete = IncomingMessage & RequeteAvecContexte;
type Reponse = ServerResponse & { locals?: { erreur?: unknown } };
const rq = (req: IncomingMessage) => req as Requete;
const rs = (res: ServerResponse) => res as Reponse;

export function optionsJournalisation(config: Config): Params {
  const mode = config.LOG_PAYLOAD;
  const developpement = config.NODE_ENV === 'development';
  const cibles = [];
  if (developpement) {
    cibles.push({
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:HH:MM:ss.l', singleLine: false },
    });
    if (config.LOG_FICHIER) {
      cibles.push({
        target: 'pino-roll',
        options: { file: config.LOG_FICHIER, frequency: 'daily', mkdir: true, limit: { count: 14 } },
      });
    }
  }
  return {
    pinoHttp: {
      level: config.LOG_NIVEAU,
      ...(cibles.length ? { transport: { targets: cibles } } : {}),
      // Libellé du niveau en JSON (production, journald) ; pino l'interdit quand des sorties (transports) sont définies.
      ...(cibles.length ? {} : { formatters: { level: (niveau: string) => ({ niveau }) } }),
      timestamp: () => `,"horodatage":"${new Date().toISOString()}"`,
      // Même corrélation que le contexte de la requête (créé juste avant) et que l'en-tête X-Correlation-Id.
      genReqId: (req: IncomingMessage) => rq(req).contexte?.correlation ?? crypto.randomUUID(),
      customAttributeKeys: { req: 'requete', res: 'reponse', err: 'erreur_technique', responseTime: 'duree_ms' },
      serializers: {
        req: (req: { method: string; url: string; raw: Requete }) => ({
          methode: req.method,
          route: req.url,
          ip: req.raw.ip,
          corps: masquer(req.raw.body, mode),
        }),
        res: (res: { statusCode: number }) => ({ statut: res.statusCode }),
      },
      customProps: (req: IncomingMessage, res: ServerResponse) => ({
        correlation: rq(req).contexte?.correlation ?? rq(req).id,
        utilisateur: rq(req).contexte?.utilisateurId,
        profils: rq(req).contexte?.profils,
        ...(rs(res).locals?.erreur ? { erreur: masquer(rs(res).locals?.erreur, mode) } : {}),
      }),
      customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      customSuccessMessage: (req: IncomingMessage, res: ServerResponse, duree: number) =>
        `${req.method} ${rq(req).originalUrl ?? req.url} → ${res.statusCode} (${Math.round(duree)} ms)`,
      customErrorMessage: (req: IncomingMessage, res: ServerResponse) =>
        `${req.method} ${rq(req).originalUrl ?? req.url} → ${res.statusCode}`,
      // Le point de santé est interrogé toutes les quelques secondes : pas de ligne s'il répond normalement.
      autoLogging: { ignore: (req: IncomingMessage) => (req.url ?? '').startsWith('/api/v1/sante') },
    },
  };
}
