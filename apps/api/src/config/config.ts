// Configuration de l'API, lue dans l'environnement et validée au démarrage (dossier § 3.10) : l'API refuse de
// démarrer si une variable obligatoire manque ou si une valeur est incohérente. Le .env de la racine (écrit par
// deploiement/postgresql/installer.sh --dev) est chargé en développement ; une variable déjà définie prime.
import { existsSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from '@fseg/contrats';

export const RACINE = fileURLToPath(new URL('../../../../', import.meta.url));

const resoudreFichier = (f: string | undefined) => (f ? (isAbsolute(f) ? f : join(RACINE, f)) : undefined);

const ConfigSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    // Connexion de l'application : rôle fseg_app (sans UPDATE ni DELETE sur le journal, C9, C10).
    DATABASE_URL_APP: z.string().min(1),
    // Durée d'inactivité au bout de laquelle la session de connexion expire (É-01 : 30 minutes).
    DUREE_INACTIVITE_MINUTES: z.coerce.number().int().positive().default(30),
    LANGUE_PAR_DEFAUT: z.enum(['FR', 'EN']).default('FR'),
    // Connexion (É-01) : blocage après N échecs consécutifs, pendant M minutes ; limite par adresse IP.
    TENTATIVES_CONNEXION_MAX: z.coerce.number().int().positive().default(5),
    DUREE_BLOCAGE_MINUTES: z.coerce.number().int().positive().default(15),
    CONNEXIONS_PAR_MINUTE_ET_IP: z.coerce.number().int().positive().default(20),
    // Mandataires dont l'API croit l'en-tête X-Forwarded-For (adresse réelle du poste, limite par adresse IP) : noms
    // ou sous-réseaux d'Express séparés par des virgules. Par défaut la boucle locale et les réseaux privés, dont le
    // pont Docker où tourne le conteneur Nginx (partie 95) ; le port de l'API n'est jamais exposé au réseau.
    PROXY_DE_CONFIANCE: z.string().min(1).default('loopback, uniquelocal'),
    // Habilitations (invariant 4) : chemin du fichier ; par défaut docs/habilitations.yaml du dépôt.
    HABILITATIONS_FICHIER: z.string().optional(),
    // Fichiers déposés et produits (imports, éditions, pièces) : /var/lib/fseg en production, stockage/ du dépôt en développement.
    CHEMIN_STOCKAGE: z.string().optional(),
    // Tâches différées (dossier § 3.9) : travailleur intégré à l'API, désactivé par défaut sous NODE_ENV=test (un
    // test qui en a besoin le démarre explicitement) ; tâches prises en parallèle ; intervalle d'interrogation.
    TACHES_ACTIVES: z.enum(['true', 'false']).optional(),
    TACHES_PARALLELES: z.coerce.number().int().min(1).max(8).default(2),
    TACHES_INTERVALLE_MS: z.coerce.number().int().min(50).default(1000),
    // Phase livrée (contrat de l'interface, QA-04) : l'interface masque les entrées des phases suivantes.
    PHASE_LIVREE: z.coerce.number().int().min(1).max(3).default(1),
    // Journaux techniques (partie 96, P9, décision du 11/12/2026) : `complet` = corps des requêtes en entier
    // (développement et tests, données fictives) ; `masque` = valeurs sensibles masquées (production).
    LOG_PAYLOAD: z.enum(['complet', 'masque']).optional(),
    LOG_NIVEAU: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    // Fichier journal tournant quotidien, en développement seulement (production : journald).
    LOG_FICHIER: z.string().optional(),
  })
  .transform((c) => ({
    ...c,
    LOG_PAYLOAD: c.LOG_PAYLOAD ?? (c.NODE_ENV === 'production' ? 'masque' : 'complet'),
    TACHES_ACTIVES: c.TACHES_ACTIVES ? c.TACHES_ACTIVES === 'true' : c.NODE_ENV !== 'test',
    // Fichier journal : par défaut logs/api.<n>.log à la racine du dépôt en développement ; chemin relatif = depuis la racine.
    LOG_FICHIER: resoudreFichier(c.LOG_FICHIER ?? (c.NODE_ENV === 'development' ? 'logs/api' : undefined)),
    HABILITATIONS_FICHIER: resoudreFichier(c.HABILITATIONS_FICHIER ?? 'docs/habilitations.yaml')!,
    CHEMIN_STOCKAGE: resoudreFichier(
      c.CHEMIN_STOCKAGE ?? (c.NODE_ENV === 'production' ? '/var/lib/fseg' : 'stockage'),
    )!,
  }))
  .refine((c) => !(c.NODE_ENV === 'production' && c.LOG_PAYLOAD === 'complet'), {
    message:
      'LOG_PAYLOAD=complet est interdit en production : les journaux ne contiennent jamais de note, de nom ni de matricule réels (partie 96, P9).',
    path: ['LOG_PAYLOAD'],
  });

export type Config = z.infer<typeof ConfigSchema>;

export function chargerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (env === process.env && existsSync(`${RACINE}.env`)) process.loadEnvFile(`${RACINE}.env`);
  const resultat = ConfigSchema.safeParse(env);
  if (!resultat.success) {
    const details = resultat.error.issues.map((i) => `  - ${i.path.join('.')} : ${i.message}`).join('\n');
    throw new Error(`Configuration de l'API invalide :\n${details}`);
  }
  return resultat.data;
}

export const CONFIG = Symbol('CONFIG');
