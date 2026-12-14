import {
  CompteCreationSchema,
  IdentifiantCompteSchema,
  type Compte,
  type CompteModification,
  type HabilitationsVue,
} from '@fseg/contrats';
import type { AffectationEnvoyee, CreationCompte, ModificationCompte } from '../../api/comptes';
import { isMotifValid } from '../../components/motif';
import { derogationRequise, etatProfil, type LigneEnvoi } from './compatibilite';

/** Scope keys edited by the form; the other keys of a scope are kept as they are. */
const CLES_PERIMETRE = ['niveaux', 'filieres', 'matieres'] as const;

/** One line of the form (V47): a profile or a composite profile, ticked or not, validity, scope, derogation. */
export type ProfilFormulaire = {
  code: string;
  coche: boolean;
  /** Active affectation of the account for this profile (edit only): unticking it removes it with a motif. */
  affectationId: string | null;
  valideDu: string | null;
  valideAu: string | null;
  derogation: string;
  niveaux: string[];
  filieres: string[];
  matieres: string[];
  autres: Record<string, unknown>;
};

export type ValeursCompte = {
  identifiant: string;
  nom: string;
  prenoms: string;
  courriel: string;
  telephone: string;
  langue: 'fr' | 'en';
  profils: ProfilFormulaire[];
  /** Motif of the removal of profiles (edit only, RG-46). */
  motifRetrait: string;
};

const jour = (iso: string | null) => (iso ? iso.slice(0, 10) : null);
const chaines = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function ligne(code: string, a?: Compte['affectations'][number]): ProfilFormulaire {
  const perimetre = a?.perimetre ?? {};
  const autres = Object.fromEntries(
    Object.entries(perimetre).filter(([k]) => !(CLES_PERIMETRE as readonly string[]).includes(k)),
  );
  return {
    code,
    coche: !!a,
    affectationId: a?.id ?? null,
    valideDu: jour(a?.valideDu ?? null),
    valideAu: jour(a?.valideAu ?? null),
    derogation: a?.derogation ?? '',
    niveaux: chaines(perimetre.niveaux),
    filieres: chaines(perimetre.filieres),
    matieres: chaines(perimetre.matieres),
    autres,
  };
}

/** Initial values: one line per profile then per composite profile of habilitations.yaml, in their order. */
export function valeursInitiales(h: HabilitationsVue, compte?: Compte): ValeursCompte {
  const actives = (compte?.affectations ?? []).filter((a) => a.actif);
  const codes = [
    ...h.profils.map((p) => p.code),
    ...h.profilsComposes.map((c) => c.code),
    ...actives.map((a) => a.profil),
  ];
  return {
    identifiant: compte?.identifiant ?? '',
    nom: compte?.nom ?? '',
    prenoms: compte?.prenoms ?? '',
    courriel: compte?.courriel ?? '',
    telephone: compte?.telephone ?? '',
    langue: compte?.langue ?? 'fr',
    profils: [...new Set(codes)].map((code) =>
      ligne(
        code,
        actives.find((a) => a.profil === code),
      ),
    ),
    motifRetrait: '',
  };
}

export const selection = (v: Pick<ValeursCompte, 'profils'>) => v.profils.filter((p) => p.coche).map((p) => p.code);

/** Lines as the server will see them: in creation every ticked line is sent; in edit, new or changed lines only. */
export function lignesEnvoi(
  v: Pick<ValeursCompte, 'profils'>,
  initiales?: Pick<ValeursCompte, 'profils'>,
): LigneEnvoi[] {
  return v.profils.map((p) => {
    const avant = initiales?.profils.find((x) => x.code === p.code);
    const envoye = p.coche && (!avant?.coche || JSON.stringify(p) !== JSON.stringify(avant));
    return { code: p.code, coche: p.coche, envoye };
  });
}

/** Lines removed in edit: ticked at opening, unticked now. */
export const retraits = (v: Pick<ValeursCompte, 'profils'>) =>
  v.profils.filter((p) => !p.coche && p.affectationId).map((p) => p.affectationId!);

function perimetre(p: ProfilFormulaire): Record<string, string[]> | null {
  const valeurs: Record<string, unknown> = { ...p.autres };
  for (const cle of CLES_PERIMETRE) if (p[cle].length) valeurs[cle] = p[cle];
  const sortie = Object.fromEntries(Object.entries(valeurs).map(([k, x]) => [k, chaines(x)]));
  return Object.keys(sortie).length ? sortie : null;
}

/** Profiles sent to the server, in the order of the lines; the derogation motif only where it is required. */
export function demandes(h: HabilitationsVue, v: ValeursCompte, initiales?: ValeursCompte): AffectationEnvoyee[] {
  const lignes = lignesEnvoi(v, initiales);
  return v.profils.flatMap((p, i) =>
    lignes[i]!.envoye
      ? [
          {
            profil: p.code,
            perimetre: perimetre(p),
            valideDu: p.valideDu,
            valideAu: p.valideAu,
            ...(derogationRequise(h, lignes, i) ? { motif: p.derogation.trim() } : {}),
          },
        ]
      : [],
  );
}

const vide = (s: string) => (s.trim() ? s.trim() : null);

export function identite(v: ValeursCompte, version: number): CompteModification {
  return {
    nom: v.nom.trim(),
    prenoms: v.prenoms.trim(),
    courriel: vide(v.courriel),
    telephone: vide(v.telephone),
    langue: v.langue,
    version,
  };
}

export function nouveauCompte(h: HabilitationsVue, v: ValeursCompte): CreationCompte {
  return {
    identifiant: v.identifiant.trim(),
    nom: v.nom.trim(),
    prenoms: v.prenoms.trim(),
    courriel: vide(v.courriel),
    telephone: vide(v.telephone),
    langue: v.langue,
    profils: demandes(h, v),
  };
}

/** What an edit sends: the identity if it changed, the new or changed profiles, the removed ones with their motif. */
export function modification(
  h: HabilitationsVue,
  compte: Compte,
  v: ValeursCompte,
  initiales: ValeursCompte,
  droits: { identite: boolean; profils: boolean },
): ModificationCompte {
  const champs = (x: ValeursCompte) => JSON.stringify(identite(x, compte.version));
  const retires = droits.profils ? retraits(v) : [];
  return {
    id: compte.id,
    identite: droits.identite && champs(v) !== champs(initiales) ? identite(v, compte.version) : undefined,
    ajouts: droits.profils ? demandes(h, v, initiales) : [],
    retraits: retires,
    motifRetrait: retires.length ? v.motifRetrait.trim() : undefined,
  };
}

/**
 * Errors of the form, as catalogue keys by field path: identity (schemas of @fseg/contrats), validity dates,
 * derogation motif of a conditional cumul (criterion 2), incompatible cumul in STRICTE mode (criterion 1),
 * motif of a removal.
 */
export function erreursCompte(
  h: HabilitationsVue,
  v: ValeursCompte,
  initiales?: ValeursCompte,
): Record<string, string> {
  const erreurs: Record<string, string> = {};
  const creation = !initiales;
  if (creation) {
    const id = IdentifiantCompteSchema.safeParse(v.identifiant);
    if (!id.success) erreurs.identifiant = id.error.issues[0]?.message ?? 'erreurs.champ.obligatoire';
  }
  if (!v.nom.trim()) erreurs.nom = 'erreurs.champ.obligatoire';
  const courriel = CompteCreationSchema.shape.courriel.safeParse(vide(v.courriel));
  if (!courriel.success) erreurs.courriel = courriel.error.issues[0]?.message ?? 'erreurs.compte.courriel';
  const telephone = CompteCreationSchema.shape.telephone.safeParse(vide(v.telephone));
  if (!telephone.success) erreurs.telephone = telephone.error.issues[0]?.message ?? 'erreurs.etudiant.telephone';
  const choisis = selection(v);
  const lignes = lignesEnvoi(v, initiales);
  v.profils.forEach((p, i) => {
    if (!p.coche) return;
    if (p.valideDu && p.valideAu && p.valideAu <= p.valideDu)
      erreurs[`profils.${i}.valideAu`] = 'erreurs.compte.validite';
    if (derogationRequise(h, lignes, i) && !isMotifValid(p.derogation))
      erreurs[`profils.${i}.derogation`] = 'e20.erreurs.derogation';
    if (lignes[i]!.envoye && etatProfil(h, p.code, choisis).bloque)
      erreurs[`profils.${i}.coche`] = 'e20.erreurs.incompatible';
  });
  if (!creation && retraits(v).length && !isMotifValid(v.motifRetrait))
    erreurs.motifRetrait = 'erreurs.motif.tropCourt';
  return erreurs;
}
