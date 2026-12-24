// Analyse d'un classeur de paramétrage (É-27, RG-45), feuille par feuille, SANS AUCUNE ÉCRITURE : chaque ligne est
// une création, une modification, une désactivation, une ligne inchangée ou une erreur. Les contrôles sont ceux
// des écrans remplacés : schémas Zod partagés (UeCreationSchema, MatiereCreationSchema, JeuReglesSchema,
// EnseignantCreationSchema, CompteCreationSchema), structure des formations (controleFormation, RG-32), crédits
// des UE (RG-05), semestres verrouillés par une note (RG-45 § 6), un responsable par matière (RG-40),
// incompatibilités de profils (RG-50). Une cellule facultative vide ne change rien ; une ligne absente ne
// supprime rien ; « Actif = N » désactive.
import {
  AnneeCreationSchema,
  CompteCreationSchema,
  EnseignantCreationSchema,
  EtablissementSaisieSchema,
  JeuReglesSchema,
  MatiereCreationSchema,
  RoleEnseignantSchema,
  SignataireSchema,
  TypeDocumentSchema,
  UeCreationSchema,
  type EtablissementSaisie,
  type Signataire,
  type TypeDocument,
  type FeuilleParametrage,
  type StatutLigneParametrage,
  type z,
} from '@fseg/contrats';
import { Prisma } from '../../generated/prisma/client.js';
import { existeCle } from '../../commun/i18n.js';
import type { HabilitationsService } from '../../comptes/habilitations.service.js';
import { controleFormation } from '../../parametrage/maquette.service.js';
import { JEU_REGLES_PAR_DEFAUT } from '../../seed/jeu-regles-defaut.js';
import type { Cellule } from '../lecture-fichier.js';
import {
  definition,
  FEUILLES,
  MAX_LIGNES_ENTETE,
  MAX_LIGNES_PIED,
  NOMS_ETABLISSEMENT,
  PARAMETRES_ETABLISSEMENT,
  type LigneLue,
} from './modele.js';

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
  etablissement: unknown; // nouvelle version de l'identité (feuilles Établissement et Signataires), null sans changement
  feuilles: FeuilleAnalysee[];
}

// ─── Contexte lu en base (année du fichier) ───

type Libelles = { libelle: string; libelleEn: string | null };

export interface ContexteParametrage {
  annee: { id: string; libelle: string; dateDebut: Date; dateFin: Date };
  // Version de référence de l'identité (en vigueur, à défaut la plus récente), au format de la saisie d'É-21.
  etablissement: { numero: number; saisie: EtablissementSaisie } | null;
  annees: Map<string, { id: string; dateDebut: string; dateFin: string }>; // libellé → année
  cycles: Map<string, { id: string; code: string; actif: boolean } & Libelles>;
  niveaux: Map<
    string,
    {
      id: string;
      code: string;
      ordre: number;
      cycle: { code: string; actif: boolean };
      avecFormations?: boolean;
    } & Partial<Libelles>
  >;
  filieres: Map<string, { id: string; code: string } & Partial<Libelles>>;
  specialites: Map<
    string,
    { id: string; code: string; filiereId: string; actif?: boolean; avecFormations?: boolean } & Partial<Libelles>
  >;
  salles: Map<string, { id: string; capacite: number }>; // nom → salle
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
      compte?: string | null; // identifiant du compte lié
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
  // Année sans jeu de règles : le type de chaque valeur (« 10 » texte ou nombre) vient du jeu par défaut.
  const types = base ? feuilles : aplatir(JEU_REGLES_PAR_DEFAUT);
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
      if (typeof types.get(parametre) === 'string') valeur = texte(brut);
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
  // Compte lié → code de l'enseignant : ceux de la base, puis ceux du fichier.
  const lies = new Map([...ctx.enseignants].flatMap(([code, e]) => (e.compte ? [[e.compte, code] as const] : [])));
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
    const compte = texte(lue.valeurs.compte)?.toLowerCase() ?? existant?.compte ?? null;
    if (compte && compte !== existant?.compte) {
      const u = ctx.comptes.get(compte);
      if (!u || u.supprime) l.erreur('compte', 'erreurs.enseignant.compteInconnu');
      else if ((lies.get(compte) ?? code) !== code) l.erreur('compte', 'erreurs.enseignant.compteDejaLie');
      else if (code) lies.set(compte, code);
    }
    const n = { ...(r.success ? { ...brut, ...r.data } : brut), compte };
    if (existant)
      for (const c of ['nom', 'prenoms', 'grade', 'departement', 'telephone', 'courriel', 'actif', 'compte'] as const)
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

// ─── Identité de l'établissement (É-21, F-57) : feuilles Établissement et Signataires ───

// Jour local (AAAA-MM-JJ) : une date d'effet ne peut pas être passée (É-21).
function jourLocal(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

// Valeurs « à plat » d'une version de l'identité : paramètre de la feuille Établissement → texte.
export function etablissementAPlat(e: EtablissementSaisie | null): Map<string, string> {
  const r = new Map<string, string>();
  if (!e) return r;
  for (const n of NOMS_ETABLISSEMENT) if (e[n]) r.set(n, e[n]);
  const lignes = (prefixe: string, valeurs: string[]) => valeurs.forEach((v, i) => r.set(`${prefixe}.${i + 1}`, v));
  lignes('enteteFr', e.lignesEnteteFr);
  lignes('enteteEn', e.lignesEnteteEn);
  lignes('piedFr', e.lignesPiedFr);
  lignes('piedEn', e.lignesPiedEn);
  for (const [type, m] of Object.entries(e.mentionsPiedParType)) {
    if (m?.fr) r.set(`mention.${type}.fr`, m.fr);
    if (m?.en) r.set(`mention.${type}.en`, m.en);
  }
  return r;
}

// Paramètres exigés pour une toute première version (aucune version en base).
const OBLIGATOIRES_ETABLISSEMENT = [
  'nomUniversiteFr',
  'nomUniversiteEn',
  'nomFaculteFr',
  'nomFaculteEn',
  'sigleUniversite',
  'sigleFaculte',
  'enteteFr.1',
  'enteteEn.1',
];

function etablissement(lignes: LigneLue[], ctx: ContexteParametrage) {
  const base = etablissementAPlat(ctx.etablissement?.saisie ?? null);
  const deja = new Map<string, number>();
  const etat = { dateEffet: null as string | null };
  const resultat = lignes.map((lue) => {
    const parametre = texte(lue.valeurs.parametre) ?? '';
    const l = new Ligne(lue, parametre);
    prealable(l, deja, 'ETABLISSEMENT');
    const valeur = texte(lue.valeurs.valeur);
    if (parametre && !PARAMETRES_ETABLISSEMENT.includes(parametre))
      l.erreur('parametre', 'erreurs.parametrage.parametreEtablissementInconnu', { parametre });
    else if (parametre === 'dateEffet') {
      // Date d'effet de la nouvelle version : sans elle, le jour même ; jamais une modification en soi.
      const d = dateIso(lue.valeurs.valeur);
      if (d === undefined) l.erreur('valeur', 'erreurs.parametrage.valeurIllisible', { valeur });
      else if (d !== null && d < jourLocal()) l.erreur('valeur', 'erreurs.etablissement.dateEffetPassee');
      else etat.dateEffet = d;
      return l.fin(false, { parametre, valeur: d ?? null }, null);
    } else if (parametre) l.comparer(parametre, base.get(parametre) ?? null, valeur);
    return l.fin(!ctx.etablissement && valeur !== null, { parametre, valeur }, null);
  });
  return { lignes: resultat, dateEffet: etat.dateEffet };
}

function signataires(lignes: LigneLue[], ctx: ContexteParametrage): LigneAnalysee[] {
  const base = ctx.etablissement?.saisie.signataires ?? {};
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const type = majuscules(lue.valeurs.typeDocument);
    const rang = entier(texte(lue.valeurs.rang));
    const l = new Ligne(lue, `${type ?? ''}|${rang ?? texte(lue.valeurs.rang) ?? ''}`);
    prealable(l, deja, 'SIGNATAIRES');
    const typeValide = type !== null && TypeDocumentSchema.safeParse(type).success;
    if (type && !typeValide) l.erreur('typeDocument', 'erreurs.parametrage.valeurIllisible', { valeur: type });
    if (texte(lue.valeurs.rang) !== null && (!rang || rang < 1 || rang > 6))
      l.erreur('rang', 'erreurs.parametrage.rang', { max: 6 });
    const actif = ouiNon(texte(lue.valeurs.actif));
    if (actif === undefined)
      l.erreur('actif', 'erreurs.parametrage.valeurIllisible', { valeur: texte(lue.valeurs.actif) });
    const existant: Signataire | null = typeValide && rang ? (base[type as TypeDocument]?.[rang - 1] ?? null) : null;
    if (actif === false) return l.fin(false, { type, rang, actif: false }, null, !!existant);
    const brut = {
      qualite: texte(lue.valeurs.qualite) ?? existant?.qualite ?? null,
      qualiteEn: texte(lue.valeurs.qualiteEn) ?? existant?.qualiteEn ?? null,
      nom: texte(lue.valeurs.nom) ?? existant?.nom ?? null,
    };
    if (!l.problemes.length) {
      const r = SignataireSchema.safeParse(brut);
      if (!r.success) l.problemes.push(...problemesZod(r.error));
    }
    if (existant) for (const c of ['qualite', 'qualiteEn', 'nom'] as const) l.comparer(c, existant[c], brut[c]);
    return l.fin(!existant, { type, rang, actif: true, ...brut }, null);
  });
}

// Nouvelle version de l'identité : la version de référence, les paramètres et les signataires changés par le fichier.
// Contrôlée par le schéma de l'écran É-21 ; une erreur est rattachée à la ligne du paramètre en cause.
function fusionnerEtablissement(
  ctx: ContexteParametrage,
  le: LigneAnalysee[],
  ls: LigneAnalysee[],
  dateEffet: string | null,
): EtablissementSaisie | null {
  const toutes = [...le, ...ls];
  const touchees = toutes.filter(touchee).concat(toutes.filter((l) => l.statut === 'DESACTIVATION'));
  if (!touchees.length || toutes.some((l) => l.statut === 'ERREUR')) return null;
  const base = ctx.etablissement?.saisie ?? null;
  const plat = etablissementAPlat(base);
  for (const l of le.filter(touchee)) plat.set(l.donnees.parametre as string, l.donnees.valeur as string);
  if (!base) {
    const manquants = OBLIGATOIRES_ETABLISSEMENT.filter((p) => !plat.has(p));
    for (const parametre of manquants)
      marquer(touchees[0]!, { colonne: null, cle: 'erreurs.parametrage.parametreManquant', params: { parametre } });
    if (manquants.length) return null;
  }
  const lignesDe = (prefixe: string, max: number) =>
    Array.from({ length: max }, (_, i) => plat.get(`${prefixe}.${i + 1}`)).filter((x): x is string => !!x);
  const mentions: Record<string, { fr: string; en: string }> = {};
  for (const t of TypeDocumentSchema.options) {
    const fr = plat.get(`mention.${t}.fr`);
    const en = plat.get(`mention.${t}.en`);
    if (fr || en) mentions[t] = { fr: fr ?? '', en: en ?? '' };
  }
  const liste: Record<string, (Signataire | undefined)[]> = structuredClone(base?.signataires ?? {});
  for (const l of ls.filter((x) => x.statut !== 'INCHANGEE')) {
    const d = l.donnees as { type: string; rang: number; actif: boolean } & Signataire;
    const s = [...(liste[d.type] ?? [])];
    s[d.rang - 1] = d.actif ? { qualite: d.qualite, qualiteEn: d.qualiteEn, nom: d.nom } : undefined;
    liste[d.type] = s;
  }
  const signes: Record<string, Signataire[]> = {};
  for (const [t, s] of Object.entries(liste)) {
    const presents = s.filter((x): x is Signataire => !!x);
    if (presents.length) signes[t] = presents;
  }
  const saisie = {
    ...(base ?? {}),
    langueSaisie: base?.langueSaisie ?? 'fr',
    ...Object.fromEntries(NOMS_ETABLISSEMENT.map((n) => [n, plat.get(n) ?? null])),
    lignesEnteteFr: lignesDe('enteteFr', MAX_LIGNES_ENTETE),
    lignesEnteteEn: lignesDe('enteteEn', MAX_LIGNES_ENTETE),
    lignesPiedFr: lignesDe('piedFr', MAX_LIGNES_PIED),
    lignesPiedEn: lignesDe('piedEn', MAX_LIGNES_PIED),
    mentionsPiedParType: mentions,
    signataires: signes,
    dateEffet: dateEffet ?? jourLocal(),
  };
  // Les logos ne passent pas par le fichier : repris tels quels de la version de référence, hors contrôle.
  const logos = {
    logoCentre: base?.logoCentre ?? null,
    logoCentreSecond: base?.logoCentreSecond ?? null,
    logoGauche: base?.logoGauche ?? null,
    logoDroit: base?.logoDroit ?? null,
  };
  const r = EtablissementSaisieSchema.safeParse({
    ...saisie,
    logoCentre: null,
    logoCentreSecond: null,
    logoGauche: null,
    logoDroit: null,
  });
  if (r.success) return { ...r.data, ...logos };
  for (const p of problemesZod(r.error)) {
    const champ = p.colonne ?? '';
    const prefixe = champ.startsWith('lignesEntete')
      ? `entete${champ.slice(-2)}`
      : champ.startsWith('lignesPied')
        ? `pied${champ.slice(-2)}`
        : champ.startsWith('mentions')
          ? 'mention.'
          : champ;
    const cible =
      (champ === 'signataires' ? ls.find((l) => l.statut !== 'INCHANGEE') : undefined) ??
      le.find((l) => l.statut !== 'INCHANGEE' && String(l.donnees.parametre).startsWith(prefixe)) ??
      touchees[0]!;
    marquer(cible, { colonne: champ === 'signataires' ? null : 'valeur', cle: p.cle, params: p.params });
  }
  return null;
}

// ─── Année (É-03, F-01) : créée « en préparation », ouverte ensuite par le responsable de la faculté ───

function anneesFeuille(lignes: LigneLue[], ctx: ContexteParametrage): LigneAnalysee[] {
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const libelle = texte(lue.valeurs.libelle);
    const l = new Ligne(lue, libelle ?? '');
    prealable(l, deja, 'ANNEE');
    const debut = dateIso(lue.valeurs.dateDebut);
    const fin = dateIso(lue.valeurs.dateFin);
    if (debut === undefined)
      l.erreur('dateDebut', 'erreurs.parametrage.valeurIllisible', { valeur: texte(lue.valeurs.dateDebut) });
    if (fin === undefined)
      l.erreur('dateFin', 'erreurs.parametrage.valeurIllisible', { valeur: texte(lue.valeurs.dateFin) });
    const existant = libelle ? ctx.annees.get(libelle) : undefined;
    if (existant) {
      // Aucun écran ne modifie les dates d'une année : le fichier non plus.
      if ((debut && debut !== existant.dateDebut) || (fin && fin !== existant.dateFin))
        l.erreur('dateDebut', 'erreurs.parametrage.anneeNonModifiable', { annee: libelle });
      return l.fin(false, { libelle }, existant.id);
    }
    if (!l.problemes.length) {
      const r = AnneeCreationSchema.safeParse({ libelle, dateDebut: debut, dateFin: fin });
      if (!r.success) l.problemes.push(...problemesZod(r.error));
    }
    return l.fin(true, { libelle, dateDebut: debut, dateFin: fin }, null);
  });
}

// ─── Référentiel (É-03, F-02) et salles (É-19, F-50) ───

const CODE_REFERENTIEL = /^[A-Z0-9-]{1,10}$/;

// Feuille du référentiel : clé « code » (« nom » pour les salles) ; `lire` rend les valeurs de la ligne (cellule vide :
// valeur actuelle) et signale ses erreurs ; `actif` : colonne Actif (O/N) qui désactive sans supprimer.
function referentiel<E extends { id: string }>(
  lignes: LigneLue[],
  feuille: FeuilleParametrage,
  existants: Map<string, E>,
  champs: string[],
  lire: (lue: LigneLue, l: Ligne, existant: E | undefined) => Record<string, unknown>,
  avecActif = false,
): LigneAnalysee[] {
  const deja = new Map<string, number>();
  return lignes.map((lue) => {
    const code = feuille === 'SALLES' ? texte(lue.valeurs.nom) : majuscules(lue.valeurs.code);
    const l = new Ligne(lue, code ?? '');
    prealable(l, deja, feuille);
    const existant = code ? existants.get(code) : undefined;
    if (!existant && code && feuille !== 'SALLES' && !CODE_REFERENTIEL.test(code))
      l.erreur('code', 'erreurs.parametrage.codeInvalide', { code });
    const donnees = lire(lue, l, existant);
    let desactivation = false;
    if (avecActif) {
      const actif = ouiNon(texte(lue.valeurs.actif));
      if (actif === undefined)
        l.erreur('actif', 'erreurs.parametrage.valeurIllisible', { valeur: texte(lue.valeurs.actif) });
      const actuel = (existant as { actif?: boolean } | undefined)?.actif;
      donnees.actif = actif ?? actuel ?? true;
      desactivation = actuel === true && donnees.actif === false;
    }
    for (const [c, v] of Object.entries(donnees))
      if (typeof v === 'string' && v.length > 150) l.erreur(c, 'erreurs.parametrage.texteLong', { max: 150 });
    if (existant)
      for (const c of [...champs, ...(avecActif ? ['actif'] : [])])
        l.comparer(c, (existant as Record<string, unknown>)[c], donnees[c]);
    return l.fin(!existant, { code, ...donnees }, existant?.id ?? null, desactivation);
  });
}

// Intitulés communs : intitulé (obligatoire) et intitulé anglais (vide : inchangé).
const intitules = (lue: LigneLue, existant: Partial<Libelles> | undefined) => ({
  libelle: texte(lue.valeurs.libelle) ?? existant?.libelle ?? null,
  libelleEn: texte(lue.valeurs.libelleEn) ?? existant?.libelleEn ?? null,
});

// Codes valables après application : en base ou créés sans erreur par la feuille.
const codesValables = (base: Map<string, unknown>, fichier: LigneAnalysee[]) =>
  new Set([...base.keys(), ...fichier.filter((l) => l.statut === 'CREATION').map((l) => l.cle)]);

function niveaux(lignes: LigneLue[], ctx: ContexteParametrage, cycles: Set<string>): LigneAnalysee[] {
  const existants = new Map([...ctx.niveaux].map(([k, n]) => [k, { ...n, cycle: n.cycle.code }]));
  return referentiel(lignes, 'NIVEAUX', existants, ['libelle', 'libelleEn', 'cycle', 'ordre'], (lue, l, e) => {
    const cycle = majuscules(lue.valeurs.cycle) ?? e?.cycle ?? null;
    if (cycle && !cycles.has(cycle))
      l.erreur('cycle', 'erreurs.parametrage.referenceInconnue', { code: cycle, feuille: 'Cycles' });
    const ordreTexte = texte(lue.valeurs.ordre);
    const ordre = entier(ordreTexte);
    if (ordreTexte !== null && (!ordre || ordre < 1))
      l.erreur('ordre', 'erreurs.parametrage.valeurIllisible', { valeur: ordreTexte });
    if (e?.avecFormations && cycle !== e.cycle)
      l.erreur('cycle', 'erreurs.parametrage.rattachementFige', { code: e.code });
    return { ...intitules(lue, e), cycle, ordre: ordre ?? e?.ordre ?? null };
  });
}

function specialites(lignes: LigneLue[], ctx: ContexteParametrage, filieres: Set<string>): LigneAnalysee[] {
  const codeFiliere = new Map([...ctx.filieres.values()].map((f) => [f.id, f.code]));
  const existants = new Map(
    [...ctx.specialites].map(([k, s]) => [k, { ...s, filiere: codeFiliere.get(s.filiereId) ?? null }]),
  );
  return referentiel(
    lignes,
    'SPECIALITES',
    existants,
    ['libelle', 'libelleEn', 'filiere'],
    (lue, l, e) => {
      const filiere = majuscules(lue.valeurs.filiere) ?? e?.filiere ?? null;
      if (filiere && !filieres.has(filiere))
        l.erreur('filiere', 'erreurs.parametrage.referenceInconnue', { code: filiere, feuille: 'Filières' });
      if (e?.avecFormations && filiere !== e.filiere)
        l.erreur('filiere', 'erreurs.parametrage.rattachementFige', { code: e.code });
      return { ...intitules(lue, e), filiere };
    },
    true,
  );
}

function salles(lignes: LigneLue[], ctx: ContexteParametrage): LigneAnalysee[] {
  return referentiel(lignes, 'SALLES', ctx.salles, ['capacite'], (lue, l, e) => {
    const brut = texte(lue.valeurs.capacite);
    const capacite = entier(brut);
    if (brut !== null && (!capacite || capacite < 1)) l.erreur('capacite', 'erreurs.parametrage.capacite');
    return { capacite: capacite ?? e?.capacite ?? null };
  });
}

// Contexte vu par la feuille Formations : le référentiel de la base, complété et corrigé par le fichier (un niveau
// ou une spécialité créés dans le même classeur ; un cycle désactivé ferme ses niveaux).
function avecReferentielDuFichier(
  ctx: ContexteParametrage,
  lc: LigneAnalysee[],
  ln: LigneAnalysee[],
  lf: LigneAnalysee[],
  ls: LigneAnalysee[],
): ContexteParametrage {
  const retenues = (x: LigneAnalysee[]) => x.filter((l) => l.statut !== 'ERREUR' && l.statut !== 'INCHANGEE');
  const cycles = new Map(ctx.cycles);
  for (const l of retenues(lc))
    cycles.set(l.cle, {
      id: cycles.get(l.cle)?.id ?? `@${l.cle}`,
      code: l.cle,
      actif: l.donnees.actif as boolean,
      libelle: l.donnees.libelle as string,
      libelleEn: l.donnees.libelleEn as string | null,
    });
  const niveauxF = new Map(ctx.niveaux);
  for (const l of retenues(ln))
    niveauxF.set(l.cle, {
      id: niveauxF.get(l.cle)?.id ?? `@${l.cle}`,
      code: l.cle,
      ordre: l.donnees.ordre as number,
      cycle: { code: l.donnees.cycle as string, actif: true },
    });
  for (const [k, n] of niveauxF) {
    const c = cycles.get(n.cycle.code);
    if (c) niveauxF.set(k, { ...n, cycle: { code: c.code, actif: c.actif } });
  }
  const filieresF = new Map(ctx.filieres);
  for (const l of retenues(lf)) filieresF.set(l.cle, { id: filieresF.get(l.cle)?.id ?? `@${l.cle}`, code: l.cle });
  const specialitesF = new Map(ctx.specialites);
  for (const l of retenues(ls))
    specialitesF.set(l.cle, {
      id: specialitesF.get(l.cle)?.id ?? `@${l.cle}`,
      code: l.cle,
      filiereId: filieresF.get(l.donnees.filiere as string)?.id ?? '',
    });
  return { ...ctx, cycles, niveaux: niveauxF, filieres: filieresF, specialites: specialitesF };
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

  const lid = etablissement(lire('ETABLISSEMENT'), ctx);
  const lsi = signataires(lire('SIGNATAIRES'), ctx);
  const identite = fusionnerEtablissement(ctx, lid.lignes, lsi, lid.dateEffet);
  const lan = anneesFeuille(lire('ANNEE'), ctx);
  const lcy = referentiel(
    lire('CYCLES'),
    'CYCLES',
    ctx.cycles,
    ['libelle', 'libelleEn'],
    (lue, _l, e) => intitules(lue, e),
    true,
  );
  const lni = niveaux(lire('NIVEAUX'), ctx, codesValables(ctx.cycles, lcy));
  const lfi = referentiel(lire('FILIERES'), 'FILIERES', ctx.filieres, ['libelle', 'libelleEn'], (lue, _l, e) =>
    intitules(lue, e),
  );
  const lsp = specialites(lire('SPECIALITES'), ctx, codesValables(ctx.filieres, lfi));
  const lf = formations(lire('FORMATIONS'), avecReferentielDuFichier(ctx, lcy, lni, lfi, lsp));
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
  const lsa = salles(lire('SALLES'), ctx);

  const parFeuille: Record<FeuilleParametrage, LigneAnalysee[]> = {
    ETABLISSEMENT: lid.lignes,
    SIGNATAIRES: lsi,
    ANNEE: lan,
    CYCLES: lcy,
    NIVEAUX: lni,
    FILIERES: lfi,
    SPECIALITES: lsp,
    FORMATIONS: lf,
    UE: lu,
    MATIERES: lm,
    REGLES: lr.lignes,
    ENSEIGNANTS: le,
    SALLES: lsa,
    AFFECTATIONS: la,
    COMPTES: lc,
  };
  return {
    versionModele,
    annee: { id: ctx.annee.id, libelle: ctx.annee.libelle },
    parametres: lr.parametres,
    etablissement: identite,
    feuilles: FEUILLES.map((d) => ({
      feuille: d.feuille,
      nom: d.nom,
      fonction: d.fonction,
      statut: statut(d.feuille),
      lignes: parFeuille[d.feuille],
    })),
  };
}
