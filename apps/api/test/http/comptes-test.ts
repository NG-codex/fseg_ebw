// Comptes de test, créés ou remis à zéro dans la base de test par le rôle propriétaire : un compte « test.<profil> »
// par profil de habilitations.yaml, plus des comptes pour les cas particuliers de la connexion.
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import YAML from 'yaml';
import { hacherMotDePasse } from '../../src/comptes/mot-de-passe.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { creerClientPrisma } from '../../src/prisma/prisma.service.js';
import { RACINE, urlsBaseTest } from '../base/connexions.js';

export const MOT_DE_PASSE_TEST = 'Test-Acces-2026';

export const PROFILS: string[] = (
  YAML.parse(readFileSync(`${RACINE}docs/habilitations.yaml`, 'utf8')) as { profils: string[] }
).profils;

export function clientAdmin(): PrismaClient {
  return creerClientPrisma(urlsBaseTest().admin);
}

interface OptionsCompte {
  profils: string[];
  doitChangerMotDePasse?: boolean;
  statut?: 'ACTIF' | 'DESACTIVE';
  langue?: 'FR' | 'EN';
}

// Crée le compte ou le remet dans l'état demandé (mot de passe, statut, blocage, profils, sessions fermées).
export async function preparerCompte(db: PrismaClient, identifiant: string, o: OptionsCompte): Promise<string> {
  const motDePasseHash = await hacherMotDePasse(MOT_DE_PASSE_TEST);
  const etat = {
    motDePasseHash,
    statut: o.statut ?? 'ACTIF',
    doitChangerMotDePasse: o.doitChangerMotDePasse ?? false,
    langue: o.langue ?? 'FR',
    echecsConnexion: 0,
    bloqueJusqua: null,
  };
  const u = await db.utilisateur.upsert({
    where: { identifiant },
    update: etat,
    create: { identifiant, nom: identifiant.toUpperCase(), prenoms: 'Test', ...etat },
  });
  await db.affectationRole.updateMany({ where: { utilisateurId: u.id }, data: { actif: false } });
  // Affectations déjà validées (validation par RF simulée : RE et SJ sont sans effet tant qu'elle manque, É-20).
  for (const profil of o.profils) {
    await db.affectationRole.upsert({
      where: { utilisateurId_profil: { utilisateurId: u.id, profil } },
      update: { actif: true, valideDu: null, valideAu: null, valideParId: u.id, derogation: null },
      create: { utilisateurId: u.id, profil, valideParId: u.id },
    });
  }
  await db.sessionConnexion.updateMany({
    where: { utilisateurId: u.id, fermeeLe: null },
    data: { fermeeLe: new Date(), motifFermeture: 'TEST' },
  });
  return u.id;
}

// Connecte le compte et renvoie l'en-tête Cookie à rejouer.
export async function connecter(
  app: INestApplication,
  identifiant: string,
  motDePasse = MOT_DE_PASSE_TEST,
): Promise<string> {
  const r = await request(app.getHttpServer()).post('/api/v1/auth/connexion').send({ identifiant, motDePasse });
  if (r.status !== 200)
    throw new Error(`Connexion de ${identifiant} impossible : ${r.status} ${JSON.stringify(r.body)}`);
  return [r.headers['set-cookie']].flat()[0]!.split(';')[0]!;
}
