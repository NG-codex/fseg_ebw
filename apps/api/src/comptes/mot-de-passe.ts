// Hachage des mots de passe (É-01 critère 5, dossier § 9, DA-26) : argon2id, jamais de mot de passe en clair
// ni dans la base ni dans les journaux. Paramètres : recommandation OWASP pour argon2id (19 Mio, 2 passes,
// 1 fil), environ 50 ms par hachage sur le serveur visé : assez lent pour décourager une attaque par force
// brute sur une copie de la base, assez rapide pour la connexion de quelques dizaines d'agents.
import { hash, verify } from '@node-rs/argon2';

// Valeur 2 = Argon2id dans l'énumération `Algorithm` de @node-rs/argon2 (énumération `const` non importable
// avec `isolatedModules`).
const ARGON2ID = 2;

const PARAMETRES = { algorithm: ARGON2ID, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hacherMotDePasse(motDePasse: string): Promise<string> {
  return hash(motDePasse, PARAMETRES);
}

// Faux pour un mauvais mot de passe comme pour un hachage illisible : l'appelant ne distingue pas les deux cas.
export async function verifierMotDePasse(hache: string, motDePasse: string): Promise<boolean> {
  try {
    return await verify(hache, motDePasse);
  } catch {
    return false;
  }
}
