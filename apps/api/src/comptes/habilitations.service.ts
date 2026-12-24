// Habilitations (invariants 4 et 11, DA-10) : profils, libellés, droits par fonction et périmètres lus dans
// docs/habilitations.yaml, seule source de vérité. Le fichier est validé au démarrage : un profil inconnu dans
// une fonction, un droit autre que E, V ou L, empêchent l'API de démarrer. Aucun code ne teste un code de profil :
// on demande « ces profils ont-ils tel droit sur telle fonction ? ».
// Règle : un droit V ou E inclut L (en-tête du fichier) ; E et V sont distincts (exécuter n'est pas valider).
import { readFileSync } from 'node:fs';
import { Inject, Injectable } from '@nestjs/common';
import { ObjetDemandeCorrectionSchema, type ObjetDemandeCorrection, z } from '@fseg/contrats';
import YAML from 'yaml';
import { CONFIG, type Config } from '../config/config.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import type { Langue } from '../commun/i18n.js';
import type { NiveauDroit } from './droits.js';

const NiveauSchema = z.enum(['E', 'V', 'L']);

// Droit écrit « F-20 E » (section demandes_correction).
const DroitTexteSchema = z
  .string()
  .regex(/^F-\w+ [EVL]$/)
  .transform((t) => {
    const [fonction, niveau] = t.split(' ') as [string, NiveauDroit];
    return { fonction, niveau };
  });
const RegleDemandeSchema = z.object({ demander: z.array(DroitTexteSchema).min(1), traiter: DroitTexteSchema }).strict();
// Un objet inconnu, ou un objet manquant, empêche le démarrage.
const DemandesCorrectionSchema = z
  .object(Object.fromEntries(ObjetDemandeCorrectionSchema.options.map((o) => [o, RegleDemandeSchema])))
  .strict() as unknown as z.ZodType<Record<ObjetDemandeCorrection, z.infer<typeof RegleDemandeSchema>>>;

export interface DroitRequis {
  fonction: string;
  niveau: NiveauDroit;
}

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
    // RG-50 : mode de séparation des tâches et profils composés (« Agent CISI »). Sans bloc : mode STRICTE.
    separation: z
      .object({
        mode: z.enum(['STRICTE', 'EQUIPE_REDUITE']),
        profils_composes: z.record(z.string(), z.array(z.string()).min(1)).optional(),
        // Cumuls incompatibles soumis à la validation expresse de RF en équipe réduite (DA-64) : TOUS, ou ceux qui
        // impliquent l'un des profils de la liste.
        approbation_rf: z.union([z.literal('TOUS'), z.array(z.string())]).optional(),
      })
      .passthrough()
      .optional(),
    incompatibilites: z.array(z.tuple([z.string(), z.string()])).optional(),
    sous_condition: z.array(z.object({ profils: z.tuple([z.string(), z.string()]), condition: z.string() })).optional(),
    validation_affectation: z.array(z.string()).optional(),
    // Règle des quatre yeux : fonctions dont les opérations V sont refusées à l'auteur de ce qu'elles visent.
    quatre_yeux: z.array(z.string()).optional(),
    // Demandes de correction (RG-57) : droits pour déposer et pour traiter, par objet. Sans section : personne.
    demandes_correction: DemandesCorrectionSchema.optional(),
    // Menu allégé (DA-79) : entrées du menu latéral affichées malgré des droits de lecture seule, par profil.
    menu_lecture: z.record(z.string(), z.array(z.string().regex(/^[A-Za-z]\w*$/))).optional(),
  })
  .passthrough()
  .superRefine((h, ctx) => {
    const connus = new Set(h.profils);
    const verifier = (ou: string, p: string) => {
      if (!connus.has(p)) ctx.addIssue({ code: 'custom', message: `${ou} : profil inconnu ${p}` });
    };
    for (const [f, def] of Object.entries(h.fonctions)) {
      for (const p of Object.keys(def.droits ?? {})) verifier(f, p);
    }
    for (const paire of h.incompatibilites ?? []) paire.forEach((p) => verifier('incompatibilites', p));
    for (const c of h.sous_condition ?? []) c.profils.forEach((p) => verifier('sous_condition', p));
    for (const p of h.validation_affectation ?? []) verifier('validation_affectation', p);
    for (const p of Object.keys(h.menu_lecture ?? {})) verifier('menu_lecture', p);
    const approbation = h.separation?.approbation_rf;
    if (Array.isArray(approbation)) for (const p of approbation) verifier('separation.approbation_rf', p);
    for (const f of h.quatre_yeux ?? []) {
      const droits = h.fonctions[f]?.droits;
      if (!droits) ctx.addIssue({ code: 'custom', message: `quatre_yeux : fonction inconnue ${f}` });
      else if (!Object.values(droits).includes('V'))
        ctx.addIssue({ code: 'custom', message: `quatre_yeux : ${f} n'accorde aucun droit V` });
    }
    for (const [objet, regle] of Object.entries(h.demandes_correction ?? {})) {
      for (const d of [...regle.demander, regle.traiter]) {
        const droits = h.fonctions[d.fonction]?.droits;
        if (!droits)
          ctx.addIssue({ code: 'custom', message: `demandes_correction.${objet} : fonction inconnue ${d.fonction}` });
        else if (!Object.values(droits).some((n) => n === d.niveau || d.niveau === 'L'))
          ctx.addIssue({
            code: 'custom',
            message: `demandes_correction.${objet} : ${d.fonction} n'accorde le niveau ${d.niveau} à aucun profil`,
          });
      }
    }
    for (const [compose, membres] of Object.entries(h.separation?.profils_composes ?? {})) {
      if (connus.has(compose))
        ctx.addIssue({ code: 'custom', message: `profils_composes : ${compose} est déjà un profil` });
      membres.forEach((p) => verifier(`profils_composes.${compose}`, p));
    }
  });

export type FichierHabilitations = z.infer<typeof FichierSchema>;

export type ModeSeparation = 'STRICTE' | 'EQUIPE_REDUITE';

// Nature d'un cumul de deux profils (matrice de compatibilité, partie 86).
export type Cumul = { nature: 'INCOMPATIBLE' } | { nature: 'SOUS_CONDITION'; condition: string };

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

  libelleFonction(fonction: string): string {
    return this.h.fonctions[fonction]?.libelle ?? fonction;
  }

  // Droits accordés à un profil, fonction par fonction (GET /habilitations).
  droitsDuProfil(profil: string): { fonction: string; niveau: NiveauDroit }[] {
    return Object.entries(this.h.fonctions)
      .filter(([, def]) => def.droits?.[profil])
      .map(([fonction, def]) => ({ fonction, niveau: def.droits![profil]! }));
  }

  // ── Compatibilité des profils (F-53, RG-50, partie 86)

  get modeSeparation(): ModeSeparation {
    return this.h.separation?.mode ?? 'STRICTE';
  }

  // Profils composés (ex. AGENT_CISI → GS, OSE, OSN, RE, SJ), attribués en une fois (RG-50, H1).
  profilsComposes(): Record<string, string[]> {
    return this.h.separation?.profils_composes ?? {};
  }

  incompatibilites(): [string, string][] {
    return this.h.incompatibilites ?? [];
  }

  sousCondition(): { profils: [string, string]; condition: string }[] {
    return this.h.sous_condition ?? [];
  }

  // Le cumul de deux profils est-il interdit (mode STRICTE), soumis à condition, ou libre (null) ?
  cumul(a: string, b: string): Cumul | null {
    const paire = (p: readonly string[]) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a);
    if (this.incompatibilites().some(paire)) return { nature: 'INCOMPATIBLE' };
    const condition = this.sousCondition().find((c) => paire(c.profils));
    return condition ? { nature: 'SOUS_CONDITION', condition: condition.condition } : null;
  }

  // Cumul incompatible permis en équipe réduite, mais sans effet tant que RF ne l'a pas validé expressément
  // (dérogation du Doyen, DA-64, partie 86) : tout cumul incompatible si separation.approbation_rf vaut TOUS,
  // sinon ceux qui impliquent l'un des profils de la liste.
  approbationRequise(a: string, b: string): boolean {
    const liste = this.h.separation?.approbation_rf ?? [];
    return (
      this.modeSeparation === 'EQUIPE_REDUITE' &&
      this.cumul(a, b)?.nature === 'INCOMPATIBLE' &&
      (liste === 'TOUS' || liste.includes(a) || liste.includes(b))
    );
  }

  // Attribuer ensemble ces profils demande-t-il une validation de RF (profil de validation_affectation, ou cumul
  // incompatible soumis à son approbation) ? Annonce du paramétrage par fichier (É-27).
  validationRfDemandee(profils: readonly string[]): boolean {
    return profils.some((p, i) => this.aValider(p) || profils.slice(i + 1).some((q) => this.approbationRequise(p, q)));
  }

  // L'affectation de ce profil doit-elle être validée (validation_affectation : RE et SJ par RF) ?
  aValider(profil: string): boolean {
    return (this.h.validation_affectation ?? []).includes(profil);
  }

  // Règle des quatre yeux (liste quatre_yeux) : les opérations V de cette fonction sont-elles refusées à l'auteur ?
  quatreYeux(fonction: string): boolean {
    return (this.h.quatre_yeux ?? []).includes(fonction);
  }

  // Refuse (422 REGLE_METIER, erreurs.validation.memeAuteur) une opération V d'une fonction de quatre_yeux quand
  // l'utilisateur de la requête est l'un des auteurs de ce qu'elle vise, quels que soient ses profils et le mode de
  // séparation. Les auteurs sont fournis par le service de la fonction (saisiParId, creeParId, journal d'audit…).
  // `cle` : message propre à la fonction, s'il en existe un (ex. erreurs.paiement.memeAuteur).
  exigerAutreAuteur(
    fonction: string,
    auteurs: Iterable<string | null | undefined>,
    cle = 'erreurs.validation.memeAuteur',
  ): void {
    if (!this.quatreYeux(fonction)) return;
    const moi = contexteCourant()?.utilisateurId;
    if (!moi) return;
    for (const a of auteurs) {
      if (a === moi) throw erreurs.regleMetier(cle, { fonction });
    }
  }

  // ── Demandes de correction (RG-57, section demandes_correction)

  objetsDemandeCorrection(): ObjetDemandeCorrection[] {
    return [...ObjetDemandeCorrectionSchema.options];
  }

  // Droits qui permettent de déposer une demande sur cet objet (l'un suffit) et droit qui la traite. Sans section
  // dans le fichier : aucun droit (personne ne dépose ni ne traite).
  regleDemandeCorrection(objet: ObjetDemandeCorrection): { demander: DroitRequis[]; traiter: DroitRequis | null } {
    const r = this.h.demandes_correction?.[objet];
    return { demander: r?.demander ?? [], traiter: r?.traiter ?? null };
  }

  peutDemanderCorrection(profils: readonly string[], objet: ObjetDemandeCorrection): boolean {
    return this.regleDemandeCorrection(objet).demander.some((d) => this.autorise(profils, d.fonction, d.niveau));
  }

  peutTraiterCorrection(profils: readonly string[], objet: ObjetDemandeCorrection): boolean {
    const t = this.regleDemandeCorrection(objet).traiter;
    return t !== null && this.autorise(profils, t.fonction, t.niveau);
  }

  // Le niveau demandé est-il accordé par au moins un des profils ? (V ou E accordent aussi L.)
  autorise(profils: readonly string[], fonction: string, niveau: NiveauDroit): boolean {
    const droits = this.h.fonctions[fonction]?.droits ?? {};
    return profils.some((p) => {
      const d = droits[p];
      return d === niveau || (niveau === 'L' && (d === 'E' || d === 'V'));
    });
  }

  // Entrées du menu latéral affichées en lecture seule pour ces profils (union, triée ; DA-79, GET /moi).
  menuLecture(profils: readonly string[]): string[] {
    const cles = new Set(profils.flatMap((p) => this.h.menu_lecture?.[p] ?? []));
    return [...cles].sort();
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

  // Restriction propre à un profil sur une fonction : périmètre (ex. « matieres ») et condition d'activation du droit
  // (ex. « jeuRegles.saisieTdParEnseignant = true »), appliqués par le service de la fonction.
  restriction(profil: string, fonction: string): { perimetre: string | null; condition: string | null } {
    const def = this.h.fonctions[fonction];
    return { perimetre: def?.perimetre?.[profil] ?? null, condition: def?.condition?.[profil] ?? null };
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
