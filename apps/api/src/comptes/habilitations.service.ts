// Habilitations (invariants 4 et 11, DA-10) : profils, libellés, droits par fonction et périmètres lus dans
// docs/habilitations.yaml, seule source de vérité. Le fichier est validé au démarrage : un profil inconnu dans
// une fonction, un droit autre que E, V ou L, empêchent l'API de démarrer. Aucun code ne teste un code de profil :
// on demande « ces profils ont-ils tel droit sur telle fonction ? ».
// Règle : un droit V ou E inclut L (en-tête du fichier) ; E et V sont distincts (exécuter n'est pas valider).
import { readFileSync } from 'node:fs';
import { Inject, Injectable } from '@nestjs/common';
import { z } from '@fseg/contrats';
import YAML from 'yaml';
import { CONFIG, type Config } from '../config/config.js';
import type { Langue } from '../commun/i18n.js';
import type { NiveauDroit } from './droits.js';

const NiveauSchema = z.enum(['E', 'V', 'L']);

const FichierSchema = z
  .object({
    profils: z.array(z.string().min(1)).min(1),
    libelles: z.record(z.string(), z.string()),
    libelles_en: z.record(z.string(), z.string()).optional(),
    fonctions: z.record(
      z.string().regex(/^F-\w+$/),
      z.object({
        libelle: z.string(),
        droits: z.record(z.string(), NiveauSchema).optional(),
        perimetre: z.record(z.string(), z.string()).optional(),
        condition: z.record(z.string(), z.string()).optional(),
      }),
    ),
  })
  .passthrough()
  .superRefine((h, ctx) => {
    const connus = new Set(h.profils);
    for (const [f, def] of Object.entries(h.fonctions)) {
      for (const p of Object.keys(def.droits ?? {})) {
        if (!connus.has(p)) ctx.addIssue({ code: 'custom', message: `${f} : profil inconnu ${p}` });
      }
    }
  });

export type FichierHabilitations = z.infer<typeof FichierSchema>;

export function lireFichierHabilitations(chemin: string): FichierHabilitations {
  const resultat = FichierSchema.safeParse(YAML.parse(readFileSync(chemin, 'utf8')));
  if (!resultat.success) {
    throw new Error(
      `habilitations.yaml invalide :\n${resultat.error.issues.map((i) => `  - ${i.message}`).join('\n')}`,
    );
  }
  return resultat.data;
}

@Injectable()
export class HabilitationsService {
  private readonly h: FichierHabilitations;

  constructor(@Inject(CONFIG) config: Config) {
    this.h = lireFichierHabilitations(config.HABILITATIONS_FICHIER);
  }

  get profils(): readonly string[] {
    return this.h.profils;
  }

  existe(profil: string): boolean {
    return this.h.profils.includes(profil);
  }

  libelle(profil: string, langue: Langue): string {
    const fr = this.h.libelles[profil] ?? profil;
    return langue === 'EN' ? (this.h.libelles_en?.[profil] ?? fr) : fr;
  }

  fonctions(): string[] {
    return Object.keys(this.h.fonctions);
  }

  // Le niveau demandé est-il accordé par au moins un des profils ? (V ou E accordent aussi L.)
  autorise(profils: readonly string[], fonction: string, niveau: NiveauDroit): boolean {
    const droits = this.h.fonctions[fonction]?.droits ?? {};
    return profils.some((p) => {
      const d = droits[p];
      return d === niveau || (niveau === 'L' && (d === 'E' || d === 'V'));
    });
  }

  // Droits effectifs des profils, par fonction : ex. { 'F-12': ['E', 'L'], 'F-14': ['L'] } (GET /moi).
  droitsEffectifs(profils: readonly string[]): Record<string, NiveauDroit[]> {
    const resultat: Record<string, NiveauDroit[]> = {};
    for (const f of Object.keys(this.h.fonctions)) {
      const niveaux = (['E', 'V', 'L'] as const).filter((n) => this.autorise(profils, f, n));
      if (niveaux.length) resultat[f] = niveaux;
    }
    return resultat;
  }

  // Périmètres qui restreignent l'accès à une fonction : null = accès complet (au moins un profil accordant le
  // droit n'a pas de périmètre) ; sinon l'ensemble des périmètres (ex. { examens } pour RE sur F-55).
  perimetres(profils: readonly string[], fonction: string, niveau: NiveauDroit): Set<string> | null {
    const def = this.h.fonctions[fonction];
    const accordants = profils.filter((p) => this.autorise([p], fonction, niveau));
    if (!def || !accordants.length) return new Set();
    const valeurs = accordants.map((p) => def.perimetre?.[p]);
    return valeurs.some((v) => v === undefined) ? null : new Set(valeurs as string[]);
  }
}
