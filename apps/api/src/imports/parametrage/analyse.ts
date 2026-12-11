// Analyse d'un classeur de paramétrage (É-27, RG-45), feuille par feuille, SANS AUCUNE ÉCRITURE : chaque ligne est
// une création, une modification, une désactivation, une ligne inchangée ou une erreur. Les contrôles sont ceux
// des écrans remplacés : schémas Zod partagés (UeCreationSchema, MatiereCreationSchema, JeuReglesSchema,
// EnseignantCreationSchema, CompteCreationSchema), structure des formations (controleFormation, RG-32), crédits
// des UE (RG-05), semestres verrouillés par une note (RG-45 § 6), un responsable par matière (RG-40),
// incompatibilités de profils (RG-50). Une cellule facultative vide ne change rien ; une ligne absente ne
// supprime rien ; « Actif = N » désactive.
import {
  CompteCreationSchema,
  EnseignantCreationSchema,
  JeuReglesSchema,
  MatiereCreationSchema,
  RoleEnseignantSchema,
  UeCreationSchema,
  type FeuilleParametrage,
  type StatutLigneParametrage,
  type z,
} from '@fseg/contrats';
import { Prisma } from '../../generated/prisma/client.js';
import { existeCle } from '../../commun/i18n.js';
import type { HabilitationsService } from '../../comptes/habilitations.service.js';
import { controleFormation } from '../../parametrage/maquette.service.js';
import type { Cellule } from '../lecture-fichier.js';
import { definition, FEUILLES, type LigneLue } from './modele.js';

export interface Probleme {
  colonne: string | null;
  cle: string;
  params?: Record<string, unknown>;
}

export interface Difference {
  champ: string;
  ancienne: string | null;
  nouvelle: string | null;
}

export interface LigneAnalysee {
  ligne: number;
  cle: string;
  statut: StatutLigneParametrage;
  differences: Difference[];
  problemes: Probleme[];
  donnees: Record<string, unknown>; // valeurs normalisées, appliquées à l'exécution
  existantId: string | null;
}

export interface FeuilleAnalysee {
  feuille: FeuilleParametrage;
  nom: string;
  fonction: string;
  statut: 'TRAITEE' | 'IGNOREE' | 'ABSENTE';
  lignes: LigneAnalysee[];
}

export interface AnalyseParametrage {
  versionModele: string;
  annee: { id: string; libelle: string };
  parametres: unknown; // jeu de règles fusionné (feuille Règles)
  feuilles: FeuilleAnalysee[];
}

// ─── Contexte lu en base (année du fichier) ───

export interface ContexteParametrage {
  annee: { id: string; libelle: string; dateDebut: Date; dateFin: Date };
  niveaux: Map<string, { id: string; code: string; ordre: number; cycle: { code: string; actif: boolean } }>;
  filieres: Map<string, { id: string; code: string }>;
  specialites: Map<string, { id: string; code: string; filiereId: string }>;
  formations: Map<string, string>; // « L3 CCA » → id
  ues: Map<
    string,
    { id: string; formationId: string; intitule: string; intituleEn: string | null; semestre: number; credits: string }
  >; // « L3 CCA|UE31 »
  matieres: Map<
    string,
    {
      id: string;
      ueCle: string;
      intitule: string;
      intituleEn: string | null;
      credits: string;
      poidsEe: number;
      poidsTd: number;
      poidsTpe: number;
      modeTd: string;
    }
  >; // « L3 CCA|UE31|ECO301 »
  semestresVerrouilles: Set<number>;
  jeu: { parametres: Record<string, unknown> | null; enCours: number | null };
  enseignants: Map<
    string,
    {
      id: string;
      nom: string;
      prenoms: string;
      grade: string | null;
      departement: string | null;
      telephone: string | null;
      courriel: string | null;
      actif: boolean;
      affectationsActives: string[];
    }
  >;
  affectations: Map<string, { id: string; statut: 'PROPOSEE' | 'VALIDEE'; dateDebut: string }>; // « formation|matière|enseignant|rôle|groupe »
  responsables: Map<string, { affectationId: string; nom: string; depuis: string }>; // matiereId → responsable VALIDEE
  comptes: Map<
    string,
    {
      id: string;
      nom: string;
      prenoms: string;
      courriel: string | null;
      telephone: string | null;
      supprime: boolean;
      profils: string[];
    }
  >;
}

// ─── Valeurs ───

export function texte(c: Cellule | undefined): string | null {
  if (c === null || c === undefined) return null;
  if (c instanceof Date) return c.toISOString().slice(0, 10);
  const s = String(c).trim();
  return s === '' ? null : s;
}

function decimal(s: string | null): string | null {
  if (s === null) return null;
  try {
    return new Prisma.Decimal(s.replace(',', '.')).toString();
  } catch {
    return null;
  }
}

function entier(s: string | null): number | null | undefined {
  if (s === null) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isInteger(n) ? n : undefined; // undefined = illisible
}

function ouiNon(s: string | null): boolean | null | undefined {
  if (s === null) return null;
  const v = s.toUpperCase();
  if (['O', 'OUI', 'Y', 'YES', '1', 'TRUE', 'VRAI'].includes(v)) return true;
  if (['N', 'NON', 'NO', '0', 'FALSE', 'FAUX'].includes(v)) return false;
  return undefined;
}

export function dateIso(c: Cellule | undefined): string | null | undefined {
  if (c === null || c === undefined) return null;
  if (c instanceof Date) return c.toISOString().slice(0, 10);
  // Date saisie sans format de date : numéro de série d'Excel (jours depuis le 30/12/1899).
  if (typeof c === 'number')
    return Number.isInteger(c) && c > 0
      ? new Date(Date.UTC(1899, 11, 30) + c * 86_400_000).toISOString().slice(0, 10)
      : undefined;
  const s = String(c).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  return undefined;
}

const chaine = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

// Problèmes d'un schéma Zod, rattachés à la colonne en cause ; `retenir` filtre les colonnes à signaler.
function problemesZod(e: z.ZodError, retenir: (colonne: string) => boolean = () => true): Probleme[] {
  return e.issues
    .map((i) => ({
      colonne: i.path.length ? String(i.path[0]) : null,
      cle: i.message.startsWith('erreurs.') && existeCle(i.message) ? i.message : 'erreurs.api.VALIDATION',
      params: (i as { params?: Record<string, unknown> }).params,
      chemin: i.path.join('.'),
    }))
    .filter((p) => p.colonne === null || retenir(p.colonne));
}

// Fabrique d'une ligne : problèmes, différences, statut final.
class Ligne {
  readonly problemes: Probleme[] = [];
  readonly differences: Difference[] = [];
  constructor(
    readonly lue: LigneLue,
    readonly cle: string,
  ) {}
  erreur(colonne: string | null, cle: string, params?: Record<string, unknown>): void {
    this.problemes.push({ colonne, cle, params });
  }
  comparer(champ: string, ancienne: unknown, nouvelle: unknown): void {
    const a = chaine(ancienne);
    const n = chaine(nouvelle);
    if (n !== null && a !== n) this.differences.push({ champ, ancienne: a, nouvelle: n });
  }
  fin(creation: boolean, donnees: Record<string, unknown>, existantId: string | null, desactivation = false) {
    const statut: StatutLigneParametrage = this.problemes.length
      ? 'ERREUR'
      : creation
        ? 'CREATION'
        : desactivation
          ? 'DESACTIVATION'
          : this.differences.length
            ? 'MODIFICATION'
            : 'INCHANGEE';
    const ligne: LigneAnalysee = {
      ligne: this.lue.numero,
      cle: this.cle,
      statut,
      differences: this.differences,
      problemes: this.problemes,
      donnees,
      existantId,
    };
    return ligne;
  }
}

const valide = (l: LigneAnalysee) => l.statut !== 'ERREUR';
const touchee = (l: LigneAnalysee) => l.statut === 'CREATION' || l.statut === 'MODIFICATION';
function marquer(l: LigneAnalysee, p: Probleme): void {
  l.problemes.push(p);
  l.statut = 'ERREUR';
}

// Colonnes obligatoires et clés en double, communes à toutes les feuilles.
function prealable(l: Ligne, deja: Map<string, number>, feuille: FeuilleParametrage): void {
  for (const c of definition(feuille).colonnes)
    if ((c.nature === 'obligatoire' || (c.nature === 'liste' && c.obligatoire)) && texte(l.lue.valeurs[c.cle]) === null)
      l.erreur(c.cle, 'erreurs.parametrage.obligatoire', { colonne: c.cle });
  const premiere = deja.get(l.cle);
  if (premiere !== undefined) l.erreur(null, 'erreurs.parametrage.doublon', { cle: l.cle, premiere });
  else deja.set(l.cle, l.lue.numero);
}

const majuscules = (c: Cellule | undefined) => texte(c)?.toUpperCase() ?? null;

// ─── Feuilles ───

function formations(lignes: LigneLue[], ctx: ContexteParametrage): LigneAnalysee[] {
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const [niveau, filiere, specialite] = ['niveau', 'filiere', 'specialite'].map((c) => majuscules(lue.valeurs[c]));
    const l = new Ligne(lue, `${niveau ?? ''} ${specialite ?? filiere ?? ''}`.trim());
    prealable(l, deja, 'FORMATIONS');
    const existant = ctx.formations.get(l.cle) ?? null;
    if (!existant && niveau && filiere) {
      const p = controleFormation(
        { niveau, filiere, specialite: specialite ?? null },
        ctx.niveaux.get(niveau) ?? null,
        ctx.filieres.get(filiere) ?? null,
        specialite ? (ctx.specialites.get(specialite) ?? null) : null,
      );
      if (p) l.erreur(p.champ, p.cle, p.params);
    }
    return l.fin(!existant, { niveau, filiere, specialite }, existant);
  });
}

function ues(lignes: LigneLue[], ctx: ContexteParametrage, formationsCreees: Set<string>): LigneAnalysee[] {
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const formation = majuscules(lue.valeurs.formation);
    const code = majuscules(lue.valeurs.code);
    const l = new Ligne(lue, `${formation ?? ''}|${code ?? ''}`);
    prealable(l, deja, 'UE');
    if (formation && !ctx.formations.has(formation) && !formationsCreees.has(formation))
      l.erreur('formation', 'erreurs.parametrage.formationInconnue', { formation });
    const existant = ctx.ues.get(l.cle) ?? null;
    const semestre = entier(texte(lue.valeurs.semestre));
    const credits = decimal(texte(lue.valeurs.credits));
    const fusion = {
      code,
      intitule: texte(lue.valeurs.intitule),
      intituleEn: texte(lue.valeurs.intituleEn) ?? existant?.intituleEn ?? null,
      semestre: semestre ?? existant?.semestre ?? null,
      credits: credits ?? texte(lue.valeurs.credits),
    };
    if (!l.problemes.length) {
      const r = UeCreationSchema.safeParse(fusion);
      if (!r.success) l.problemes.push(...problemesZod(r.error));
    }
    if (existant) {
      l.comparer('intitule', existant.intitule, fusion.intitule);
      l.comparer('intituleEn', existant.intituleEn, fusion.intituleEn);
      l.comparer('semestre', existant.semestre, fusion.semestre);
      l.comparer('credits', existant.credits, credits);
    }
    const structurel = !existant || l.differences.some((d) => d.champ === 'semestre' || d.champ === 'credits');
    for (const s of new Set([existant?.semestre, fusion.semestre ?? undefined]))
      if (structurel && s !== undefined && ctx.semestresVerrouilles.has(s))
        l.erreur('credits', 'erreurs.maquette.semestreVerrouille', { semestre: s });
    return l.fin(!existant, { formation, ...fusion }, existant?.id ?? null);
  });
}

function matieres(
  lignes: LigneLue[],
  ctx: ContexteParametrage,
  uesFichier: Map<string, LigneAnalysee>,
): LigneAnalysee[] {
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const formation = majuscules(lue.valeurs.formation);
    const ue = majuscules(lue.valeurs.ue);
    const code = majuscules(lue.valeurs.code);
    const ueCle = `${formation ?? ''}|${ue ?? ''}`;
    const l = new Ligne(lue, `${ueCle}|${code ?? ''}`);
    prealable(l, deja, 'MATIERES');
    const ueFichier = uesFichier.get(ueCle);
    const ueBase = ctx.ues.get(ueCle);
    if (formation && ue && !ueBase && !(ueFichier && valide(ueFichier)))
      l.erreur('ue', 'erreurs.parametrage.ueInconnue', { ue, formation });
    const existant = ctx.matieres.get(l.cle) ?? null;
    const lire = (c: 'poidsEe' | 'poidsTd' | 'poidsTpe') => {
      const n = entier(texte(lue.valeurs[c]));
      if (n === undefined) l.erreur(c, 'erreurs.parametrage.valeurIllisible', { valeur: texte(lue.valeurs[c]) });
      return n ?? existant?.[c] ?? (c === 'poidsTpe' ? 0 : null);
    };
    const credits = decimal(texte(lue.valeurs.credits));
    const fusion = {
      code,
      intitule: texte(lue.valeurs.intitule),
      intituleEn: texte(lue.valeurs.intituleEn) ?? existant?.intituleEn ?? null,
      credits: credits ?? texte(lue.valeurs.credits),
      poidsEe: lire('poidsEe'),
      poidsTd: lire('poidsTd'),
      poidsTpe: lire('poidsTpe'),
      modeTd: majuscules(lue.valeurs.modeTd) ?? existant?.modeTd ?? 'PRESENCE_ET_CC',
    };
    if (!l.problemes.length) {
      const r = MatiereCreationSchema.safeParse(fusion);
      if (!r.success) l.problemes.push(...problemesZod(r.error));
    }
    if (existant) {
      l.comparer('intitule', existant.intitule, fusion.intitule);
      l.comparer('intituleEn', existant.intituleEn, fusion.intituleEn);
      l.comparer('credits', existant.credits, credits);
      for (const c of ['poidsEe', 'poidsTd', 'poidsTpe', 'modeTd'] as const) l.comparer(c, existant[c], fusion[c]);
    }
    const structurels = ['credits', 'poidsEe', 'poidsTd', 'poidsTpe', 'modeTd'];
    const semestre = ueBase?.semestre ?? (ueFichier?.donnees.semestre as number | undefined);
    if (
      (!existant || l.differences.some((d) => structurels.includes(d.champ))) &&
      semestre !== undefined &&
      ctx.semestresVerrouilles.has(semestre)
    )
      l.erreur('credits', 'erreurs.maquette.semestreVerrouille', { semestre });
    return l.fin(!existant, { formation, ue, ...fusion }, existant?.id ?? null);
  });
}

// RG-05 et « une UE a au moins une matière » sur l'état final (base + fichier), pour les UE touchées.
function controlerCredits(ctx: ContexteParametrage, lignesUe: LigneAnalysee[], lignesMat: LigneAnalysee[]): void {
  const parUe = new Map<string, Map<string, string>>();
  const ajouter = (ueCle: string, cle: string, credits: string) => {
    if (!parUe.has(ueCle)) parUe.set(ueCle, new Map());
    parUe.get(ueCle)!.set(cle, credits);
  };
  for (const [cle, m] of ctx.matieres) ajouter(m.ueCle, cle, m.credits);
  const touchees = new Map<string, LigneAnalysee[]>();
  for (const l of lignesMat.filter(valide)) {
    const ueCle = `${l.donnees.formation as string}|${l.donnees.ue as string}`;
    ajouter(ueCle, l.cle, String(l.donnees.credits));
    if (touchee(l)) touchees.set(ueCle, [...(touchees.get(ueCle) ?? []), l]);
  }
  const uesFichier = new Map(lignesUe.filter(valide).map((l) => [l.cle, l]));
  const cles = new Set([...[...uesFichier.values()].filter(touchee).map((l) => l.cle), ...touchees.keys()]);
  for (const ueCle of cles) {
    const ligneUe = uesFichier.get(ueCle);
    const declares = ligneUe ? String(ligneUe.donnees.credits) : ctx.ues.get(ueCle)?.credits;
    if (declares === undefined) continue; // UE inconnue : déjà signalée sur la matière
    const credits = [...(parUe.get(ueCle)?.values() ?? [])];
    const cible = ligneUe ?? touchees.get(ueCle)![0]!;
    const code = ueCle.split('|')[1]!;
    if (!credits.length) {
      marquer(cible, { colonne: null, cle: 'erreurs.maquette.ueSansMatiere', params: { ues: code } });
      continue;
    }
    const somme = credits.reduce((s, c) => s.plus(c), new Prisma.Decimal(0));
    if (!somme.equals(declares))
      marquer(cible, {
        colonne: 'credits',
        cle: 'erreurs.maquette.ecartCredits',
        params: { ue: code, declares, matieres: somme.toString() },
      });
  }
}

// Paramètres du jeu de règles « à plat » : chemin pointé → valeur (les tableaux restent des valeurs).
export function aplatir(o: unknown, prefixe = ''): Map<string, unknown> {
  const r = new Map<string, unknown>();
  if (o && typeof o === 'object' && !Array.isArray(o))
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      const chemin = prefixe ? `${prefixe}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) for (const [c, x] of aplatir(v, chemin)) r.set(c, x);
      else r.set(chemin, v);
    }
  return r;
}

function poser(o: Record<string, unknown>, chemin: string, valeur: unknown): void {
  const cles = chemin.split('.');
  let cur = o;
  for (const k of cles.slice(0, -1)) {
    if (!cur[k] || typeof cur[k] !== 'object' || Array.isArray(cur[k])) cur[k] = {};
    cur = cur[k] as Record<string, unknown>;
  }
  cur[cles.at(-1)!] = valeur;
}

// Valeur d'un paramètre dans une cellule : texte pour un texte, nombre pour un nombre, JSON sinon.
export const celluleRegle = (v: unknown): string | number =>
  typeof v === 'string' || typeof v === 'number' ? v : JSON.stringify(v);

function regles(lignes: LigneLue[], ctx: ContexteParametrage): { lignes: LigneAnalysee[]; parametres: unknown } {
  const base = ctx.jeu.parametres;
  const feuilles = aplatir(base);
  const fusion = structuredClone(base ?? {});
  const deja = new Map<string, number>();
  const resultat = lignes.map((lue) => {
    const parametre = texte(lue.valeurs.parametre) ?? '';
    const l = new Ligne(lue, parametre);
    prealable(l, deja, 'REGLES');
    const brut = lue.valeurs.valeur;
    const ancien = feuilles.get(parametre);
    let valeur: unknown = undefined;
    if (base && !feuilles.has(parametre)) l.erreur('parametre', 'erreurs.parametrage.parametreInconnu', { parametre });
    else if (texte(brut) !== null) {
      if (typeof ancien === 'string') valeur = texte(brut);
      else if (typeof brut === 'number') valeur = brut;
      else
        try {
          valeur = JSON.parse(texte(brut)!);
        } catch {
          if (ancien === undefined) valeur = texte(brut);
          else l.erreur('valeur', 'erreurs.parametrage.valeurIllisible', { valeur: texte(brut) });
        }
    }
    if (valeur !== undefined && !l.problemes.length) {
      poser(fusion, parametre, valeur);
      if (JSON.stringify(valeur) !== JSON.stringify(ancien))
        l.differences.push({
          champ: parametre,
          ancienne: ancien === undefined ? null : String(celluleRegle(ancien)),
          nouvelle: String(celluleRegle(valeur)),
        });
    }
    return l.fin(!base, { parametre, valeur }, null);
  });
  const modifiees = resultat.filter(touchee);
  if (modifiees.length) {
    const r = JeuReglesSchema.safeParse(fusion);
    if (!r.success)
      for (const p of problemesZod(r.error)) {
        const chemin = (p as Probleme & { chemin: string }).chemin;
        const cible =
          modifiees.find((x) => chemin.startsWith(x.cle) || x.cle.startsWith(chemin)) ??
          resultat.find((x) => chemin.startsWith(x.cle)) ??
          modifiees[0]!;
        marquer(cible, { colonne: 'valeur', cle: p.cle, params: p.params });
      }
    if (ctx.jeu.enCours !== null)
      for (const l of modifiees)
        marquer(l, { colonne: null, cle: 'erreurs.jeuRegles.brouillonExistant', params: { numero: ctx.jeu.enCours } });
  }
  return { lignes: resultat, parametres: fusion };
}

function enseignants(lignes: LigneLue[], ctx: ContexteParametrage): LigneAnalysee[] {
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const code = majuscules(lue.valeurs.code);
    const l = new Ligne(lue, code ?? '');
    prealable(l, deja, 'ENSEIGNANTS');
    const existant = code ? ctx.enseignants.get(code) : undefined;
    const actif = ouiNon(texte(lue.valeurs.actif));
    if (actif === undefined)
      l.erreur('actif', 'erreurs.parametrage.valeurIllisible', { valeur: texte(lue.valeurs.actif) });
    const v = (c: string, garde: string | null | undefined) => texte(lue.valeurs[c]) ?? garde ?? null;
    const brut = {
      code,
      nom: v('nom', existant?.nom),
      prenoms: v('prenoms', existant?.prenoms),
      grade: v('grade', existant?.grade),
      departement: v('departement', existant?.departement),
      telephone: v('telephone', existant?.telephone),
      courriel: v('courriel', existant?.courriel),
      actif: actif ?? existant?.actif ?? true,
    };
    // Pour un enseignant existant, seules les colonnes changées sont contrôlées (une fiche ancienne reste lisible).
    const change = (c: string) =>
      !existant || chaine(brut[c as keyof typeof brut]) !== chaine(existant[c as keyof typeof existant]);
    const r = EnseignantCreationSchema.safeParse(brut);
    if (!r.success) l.problemes.push(...problemesZod(r.error, change));
    const n = r.success ? { ...brut, ...r.data } : brut;
    if (existant)
      for (const c of ['nom', 'prenoms', 'grade', 'departement', 'telephone', 'courriel', 'actif'] as const)
        l.comparer(c, existant[c], n[c]);
    const desactivation = !!existant && existant.actif && n.actif === false;
    return l.fin(!existant, { ...n }, existant?.id ?? null, desactivation);
  });
}

function affectations(
  lignes: LigneLue[],
  ctx: ContexteParametrage,
  matieresFichier: Set<string>, // « formation|code » des matières créées par le fichier
  enseignantsFichier: Map<string, LigneAnalysee>,
): LigneAnalysee[] {
  const deja = new Map<string, number>();
  const nouveauxResponsables = new Map<string, number>();
  const parFormationCode = new Map<string, string>();
  for (const [cle, m] of ctx.matieres) {
    const [formation, , code] = cle.split('|');
    parFormationCode.set(`${formation}|${code}`, m.id);
  }
  const debutAnnee = ctx.annee.dateDebut.toISOString().slice(0, 10);
  const finAnnee = ctx.annee.dateFin.toISOString().slice(0, 10);
  const desactivees = new Set<string>();
  const enAttente: { ligne: LigneAnalysee; affectationId: string }[] = [];
  const resultat = lignes.map((lue) => {
    const t = (c: string) => texte(lue.valeurs[c]);
    const [formation, matiere, enseignant, role] = ['formation', 'matiere', 'enseignant', 'role'].map((c) =>
      majuscules(lue.valeurs[c]),
    );
    const groupeTd = t('groupeTd');
    const l = new Ligne(lue, [formation, matiere, enseignant, role, groupeTd ?? ''].join('|'));
    prealable(l, deja, 'AFFECTATIONS');
    const actif = ouiNon(t('actif'));
    if (actif === undefined) l.erreur('actif', 'erreurs.parametrage.valeurIllisible', { valeur: t('actif') });
    const dateDebut = dateIso(lue.valeurs.dateDebut);
    if (dateDebut === undefined)
      l.erreur('dateDebut', 'erreurs.parametrage.valeurIllisible', { valeur: t('dateDebut') });
    const existant = ctx.affectations.get(l.cle);
    const donnees = { formation, matiere, enseignant, role, groupeTd, dateDebut };
    if (existant) {
      if (dateDebut && dateDebut !== existant.dateDebut) l.erreur('dateDebut', 'erreurs.parametrage.dateNonModifiable');
      const desactivation = actif === false;
      if (desactivation && !l.problemes.length) desactivees.add(existant.id);
      return l.fin(false, { ...donnees, statutActuel: existant.statut }, existant.id, desactivation);
    }
    if (actif === false) return l.fin(false, donnees, null); // ligne nouvelle déjà inactive : rien à créer
    const cleMatiere = `${formation}|${matiere}`;
    const matiereId = parFormationCode.get(cleMatiere) ?? null;
    if (formation && matiere && !matiereId && !matieresFichier.has(cleMatiere))
      l.erreur('matiere', 'erreurs.parametrage.matiereInconnue', { matiere, formation });
    if (role && !RoleEnseignantSchema.safeParse(role).success)
      l.erreur('role', 'erreurs.parametrage.valeurIllisible', { valeur: role });
    const ensFichier = enseignant ? enseignantsFichier.get(enseignant) : undefined;
    const ensBase = enseignant ? ctx.enseignants.get(enseignant) : undefined;
    const fichierValide = ensFichier !== undefined && valide(ensFichier);
    if (enseignant && !ensBase && !fichierValide)
      l.erreur('enseignant', 'erreurs.parametrage.enseignantInconnu', { code: enseignant });
    else if (enseignant && (fichierValide ? ensFichier.donnees.actif === false : !ensBase?.actif))
      l.erreur('enseignant', 'erreurs.affectation.enseignantInactif');
    if (dateDebut && (dateDebut < debutAnnee || dateDebut > finAnnee))
      l.erreur('dateDebut', 'erreurs.affectation.dateHorsAnnee');
    let responsableEnPlace: string | null = null;
    if (role === 'RESPONSABLE') {
      const premiere = nouveauxResponsables.get(cleMatiere);
      if (premiere !== undefined) l.erreur('role', 'erreurs.parametrage.responsableEnDouble', { matiere, premiere });
      else nouveauxResponsables.set(cleMatiere, lue.numero);
      const r = matiereId ? ctx.responsables.get(matiereId) : undefined;
      if (r) {
        l.erreur('role', 'erreurs.affectation.responsableExistant', { nom: r.nom, depuis: r.depuis });
        responsableEnPlace = r.affectationId;
      }
    }
    const ligne = l.fin(true, donnees, null);
    if (responsableEnPlace) enAttente.push({ ligne, affectationId: responsableEnPlace });
    return ligne;
  });
  // Un responsable clôturé par le même fichier libère la place (RG-40).
  for (const { ligne, affectationId } of enAttente)
    if (desactivees.has(affectationId)) {
      ligne.problemes = ligne.problemes.filter((p) => p.cle !== 'erreurs.affectation.responsableExistant');
      if (!ligne.problemes.length) ligne.statut = 'CREATION';
    }
  return resultat;
}

// Un enseignant n'est désactivé que sans affectation en cours (É-19) : celles que le fichier clôture comptent.
function controlerDesactivations(ctx: ContexteParametrage, ens: LigneAnalysee[], aff: LigneAnalysee[]): void {
  const closes = new Set(aff.filter((l) => l.statut === 'DESACTIVATION').map((l) => l.existantId!));
  for (const l of ens.filter((x) => x.statut === 'DESACTIVATION')) {
    const restantes = ctx.enseignants.get(l.cle)!.affectationsActives.filter((id) => !closes.has(id));
    if (restantes.length) marquer(l, { colonne: 'actif', cle: 'erreurs.enseignant.affectationsEnCours' });
  }
}

function comptes(lignes: LigneLue[], ctx: ContexteParametrage, h: HabilitationsService): LigneAnalysee[] {
  const deja = new Map<string, number>();
  const composes = h.profilsComposes();
  const membres = (p: string) => (Object.hasOwn(composes, p) ? composes[p]! : [p]);
  return lignes.map((lue) => {
    const identifiant = texte(lue.valeurs.identifiant)?.toLowerCase() ?? null;
    const l = new Ligne(lue, identifiant ?? '');
    prealable(l, deja, 'COMPTES');
    const existant = identifiant ? ctx.comptes.get(identifiant) : undefined;
    if (existant?.supprime) l.erreur('identifiant', 'erreurs.api.IDENTIFIANT_DEJA_UTILISE');
    const v = (c: string, garde: string | null | undefined) => texte(lue.valeurs[c]) ?? garde ?? null;
    const brut = {
      identifiant,
      nom: v('nom', existant?.nom),
      prenoms: v('prenoms', existant?.prenoms) ?? '',
      courriel: v('courriel', existant?.courriel),
      telephone: v('telephone', existant?.telephone),
    };
    const change = (c: string) =>
      !existant || chaine(brut[c as keyof typeof brut]) !== chaine(existant[c as keyof typeof existant]);
    const r = CompteCreationSchema.safeParse(brut);
    if (!r.success) l.problemes.push(...problemesZod(r.error, change));
    const n = r.success ? { ...brut, ...r.data } : brut;
    if (existant)
      for (const c of ['nom', 'prenoms', 'courriel', 'telephone'] as const) l.comparer(c, existant[c], n[c]);
    // Profils : seuls les nouveaux sont attribués (aucun retrait par fichier) ; cumuls contrôlés comme à l'écran.
    const actuels = new Set(existant?.profils ?? []);
    const nouveaux: string[] = [];
    for (const p of (texte(lue.valeurs.profils) ?? '').split(/[,;]/).map((x) => x.trim().toUpperCase())) {
      if (!p || actuels.has(p)) continue; // profil déjà détenu : rien à faire
      if (!Object.hasOwn(composes, p) && !h.existe(p))
        l.erreur('profils', 'erreurs.compte.profilInconnu', { profil: p });
      else if (membres(p).some((c) => !actuels.has(c))) nouveaux.push(p);
    }
    const ajoutes = [...new Set(nouveaux.flatMap(membres))];
    const tous = [...new Set([...actuels, ...ajoutes])];
    for (const a of ajoutes)
      for (const b of tous) {
        const cumul = a === b ? null : h.cumul(a, b);
        if (!cumul) continue;
        const params = { profil: h.libelle(a, 'FR'), autre: h.libelle(b, 'FR') };
        const memeCompose = nouveaux.some((p) => Object.hasOwn(composes, p) && membres(p).includes(b));
        if (cumul.nature === 'INCOMPATIBLE' && h.modeSeparation === 'STRICTE')
          l.erreur('profils', 'erreurs.compte.incompatibles.generique', params);
        else if (cumul.nature === 'SOUS_CONDITION' && !memeCompose)
          l.erreur('profils', 'erreurs.parametrage.derogation', params);
      }
    if (nouveaux.length)
      l.differences.push({
        champ: 'profils',
        ancienne: [...actuels].join(', ') || null,
        nouvelle: nouveaux.join(', '),
      });
    return l.fin(!existant, { ...n, profils: nouveaux }, existant?.id ?? null);
  });
}

// ─── Classeur entier ───

export function analyser(
  versionModele: string,
  feuillesLues: Map<FeuilleParametrage, LigneLue[]>,
  ctx: ContexteParametrage,
  profils: readonly string[],
  h: HabilitationsService,
): AnalyseParametrage {
  const statut = (f: FeuilleParametrage): FeuilleAnalysee['statut'] =>
    !feuillesLues.has(f) ? 'ABSENTE' : h.autorise(profils, definition(f).fonction, 'E') ? 'TRAITEE' : 'IGNOREE';
  const lire = (f: FeuilleParametrage) => (statut(f) === 'TRAITEE' ? feuillesLues.get(f)! : []);

  const lf = formations(lire('FORMATIONS'), ctx);
  const lu = ues(lire('UE'), ctx, new Set(lf.filter((l) => l.statut === 'CREATION').map((l) => l.cle)));
  const lm = matieres(lire('MATIERES'), ctx, new Map(lu.map((l) => [l.cle, l])));
  controlerCredits(ctx, lu, lm);
  const lr = regles(lire('REGLES'), ctx);
  const le = enseignants(lire('ENSEIGNANTS'), ctx);
  const matieresCreees = new Set(
    lm
      .filter((l) => l.statut === 'CREATION')
      .map((l) => `${l.donnees.formation as string}|${l.donnees.code as string}`),
  );
  const la = affectations(lire('AFFECTATIONS'), ctx, matieresCreees, new Map(le.map((l) => [l.cle, l])));
  controlerDesactivations(ctx, le, la);
  const lc = comptes(lire('COMPTES'), ctx, h);

  const parFeuille: Record<FeuilleParametrage, LigneAnalysee[]> = {
    FORMATIONS: lf,
    UE: lu,
    MATIERES: lm,
    REGLES: lr.lignes,
    ENSEIGNANTS: le,
    AFFECTATIONS: la,
    COMPTES: lc,
  };
  return {
    versionModele,
    annee: { id: ctx.annee.id, libelle: ctx.annee.libelle },
    parametres: lr.parametres,
    feuilles: FEUILLES.map((d) => ({
      feuille: d.feuille,
      nom: d.nom,
      fonction: d.fonction,
      statut: statut(d.feuille),
      lignes: parFeuille[d.feuille],
    })),
  };
}
