// Lecture de docs/habilitations.yaml pour le jeu de données de développement : les profils, leurs libellés et
// leurs droits viennent du fichier, jamais du code (invariant 11). Ajouter un profil au fichier ajoute un
// utilisateur de développement au prochain `pnpm db:seed`, sans changer ce code.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';

type Droit = 'E' | 'V' | 'L';

interface FichierHabilitations {
  profils: string[];
  libelles: Record<string, string>;
  fonctions: Record<string, { libelle: string; droits?: Record<string, Droit>; perimetre?: Record<string, string> }>;
  validation_affectation?: string[];
  separation?: { profils_composes?: Record<string, string[]> };
}

export interface Habilitations {
  profils: string[];
  libelle(profil: string): string;
  // Premier profil (dans l'ordre du fichier) qui a exactement ce droit sur la fonction.
  profilAyantDroit(fonction: string, droit: Droit): string;
  // Profils dont l'affectation doit être validée (validation_affectation).
  aValider: Set<string>;
  // Profils composés (separation.profils_composes) : code → profils membres.
  profilsComposes: Record<string, string[]>;
  // Profils dont le périmètre est restreint à cette valeur sur au moins une fonction (ex. « matieres » : enseignants).
  profilsAPerimetre(valeur: string): string[];
}

export function lireHabilitations(racine: string): Habilitations {
  const h = YAML.parse(readFileSync(join(racine, 'docs/habilitations.yaml'), 'utf8')) as FichierHabilitations;
  return {
    profils: h.profils,
    libelle: (p) => h.libelles[p] ?? p,
    profilAyantDroit(fonction, droit) {
      const droits = h.fonctions[fonction]?.droits ?? {};
      const profil = h.profils.find((p) => droits[p] === droit);
      if (!profil) throw new Error(`Aucun profil n'a le droit ${droit} sur ${fonction} dans habilitations.yaml.`);
      return profil;
    },
    aValider: new Set(h.validation_affectation ?? []),
    profilsComposes: h.separation?.profils_composes ?? {},
    profilsAPerimetre: (valeur) =>
      h.profils.filter((p) => Object.values(h.fonctions).some((f) => f.perimetre?.[p] === valeur)),
  };
}
