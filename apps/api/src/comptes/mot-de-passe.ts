// Hachage des mots de passe (É-01 critère 5, dossier § 9, DA-26) : argon2id, jamais de mot de passe en clair
// ni dans la base ni dans les journaux. Paramètres : recommandation OWASP pour argon2id (19 Mio, 2 passes,
// 1 fil), environ 50 ms par hachage sur le serveur visé : assez lent pour décourager une attaque par force
// brute sur une copie de la base, assez rapide pour la connexion de quelques dizaines d'agents.
import { randomInt } from 'node:crypto';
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

// Mot de passe provisoire (création d'un compte, réinitialisation, É-20) : trois groupes de quatre caractères
// tirés au hasard (générateur cryptographique), sans caractères ambigus (0/O, 1/l/I), avec au moins une lettre
// et un chiffre (règle de É-01). Renvoyé une seule fois, jamais conservé ni journalisé.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function genererMotDePasseProvisoire(): string {
  for (;;) {
    const groupes = Array.from({ length: 3 }, () =>
      Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
    );
    const mot = groupes.join('-');
    if (/\d/.test(mot) && /[A-Za-z]/.test(mot)) return mot;
  }
}
