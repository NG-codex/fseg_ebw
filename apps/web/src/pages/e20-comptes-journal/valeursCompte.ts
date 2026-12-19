import {
  CompteCreationSchema,
  IdentifiantCompteSchema,
  type Compte,
  type CompteModification,
  type HabilitationsVue,
} from '@fseg/contrats';
import { ApiError } from '../../api/client';
import type { AffectationEnvoyee, CreationCompte, ModificationCompte } from '../../api/comptes';
import { isMotifValid } from '../../components/motif';
import { derogationRequise, etatProfil, membres, type LigneEnvoi } from './compatibilite';

/**
 * One line of the form (V47): a profile or a composite profile, ticked or not, validity, derogation. No scope of
 * its own: the server refuses any (422 REGLE_METIER, champ `perimetre`) as long as no service applies it.
 */
export type ProfilFormulaire = {
  code: string;
  coche: boolean;
  /** Active affectation of the account for this profile (edit only): unticking it removes it with a motif. */
  affectationId: string | null;
  valideDu: string | null;
  valideAu: string | null;
  derogation: string;
  /** Scope recorded on the affectation before the server refused them: shown, never sent. */
  perimetre: Record<string, unknown> | null;
  /** Message of the server that asked a motif for this line (422 REGLE_METIER, champ `motif`), until it is sent. */
  motifServeur: string | null;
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

function ligne(code: string, a?: Compte['affectations'][number]): ProfilFormulaire {
  return {
    code,
    coche: !!a,
    affectationId: a?.id ?? null,
    valideDu: jour(a?.valideDu ?? null),
    valideAu: jour(a?.valideAu ?? null),
    derogation: a?.derogation ?? '',
    perimetre: a?.perimetre && Object.keys(a.perimetre).length ? a.perimetre : null,
    motifServeur: null,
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

/** What the server records of a line: a change of one of these sends the line again. */
const envoyable = (p: ProfilFormulaire) => JSON.stringify([p.valideDu, p.valideAu, p.derogation.trim()]);

/**
 * Lines as the server will see them: in creation every ticked line is sent; in edit, new or changed lines only,
 * against the account as the server holds it (`initiales`).
 */
export function lignesEnvoi(
  v: Pick<ValeursCompte, 'profils'>,
  initiales?: Pick<ValeursCompte, 'profils'>,
): LigneEnvoi[] {
  return v.profils.map((p) => {
    const avant = initiales?.profils.find((x) => x.code === p.code);
    const envoye = p.coche && (!avant?.coche || envoyable(p) !== envoyable(avant));
    return { code: p.code, coche: p.coche, envoye };
  });
}

/** A motif goes with a line sent when a conditional cumul requires it, or when the server asked for it. */
function motifRequis(h: HabilitationsVue, lignes: readonly LigneEnvoi[], p: ProfilFormulaire, i: number): boolean {
  return derogationRequise(h, lignes, i) || (!!p.motifServeur && !!lignes[i]?.envoye);
}

/**
 * Line refused by the server for want of a motif (422 REGLE_METIER, champ `motif`): an incompatible cumul that
 * the faculty head must approve (separation.approbation_rf, not served by `GET /habilitations`), or a conditional
 * cumul. The server names the profile by its label (`params.profil`): the first line sent that holds it. -1: none.
 */
export function ligneMotifExige(
  h: HabilitationsVue,
  v: Pick<ValeursCompte, 'profils'>,
  initiales: Pick<ValeursCompte, 'profils'> | undefined,
  erreur: unknown,
): number {
  if (!(erreur instanceof ApiError) || erreur.code !== 'REGLE_METIER' || erreur.champ !== 'motif') return -1;
  const libelle = erreur.params?.profil;
  const membre = h.profils.find((p) => p.libelle === libelle || p.libelleEn === libelle)?.code;
  if (!membre) return -1;
  const lignes = lignesEnvoi(v, initiales);
  return v.profils.findIndex((p, i) => lignes[i]!.envoye && membres(h, p.code).includes(membre));
}

/** Lines removed in edit: ticked at opening, unticked now. */
export const retraits = (v: Pick<ValeursCompte, 'profils'>) =>
  v.profils.filter((p) => !p.coche && p.affectationId).map((p) => p.affectationId!);

/** Profiles sent to the server, in the order of the lines, without scope; the motif only where it is required. */
export function demandes(h: HabilitationsVue, v: ValeursCompte, initiales?: ValeursCompte): AffectationEnvoyee[] {
  const lignes = lignesEnvoi(v, initiales);
  return v.profils.flatMap((p, i) =>
    lignes[i]!.envoye
      ? [
          {
            profil: p.code,
            valideDu: p.valideDu,
            valideAu: p.valideAu,
            ...(motifRequis(h, lignes, p, i) ? { motif: p.derogation.trim() } : {}),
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
 * derogation motif of a conditional cumul (criterion 2) or asked by the server, incompatible cumul in STRICTE mode
 * (criterion 1), motif of a removal.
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
    if (motifRequis(h, lignes, p, i) && !isMotifValid(p.derogation))
      erreurs[`profils.${i}.derogation`] = 'e20.erreurs.derogation';
    if (lignes[i]!.envoye && etatProfil(h, p.code, choisis).bloque)
      erreurs[`profils.${i}.coche`] = 'e20.erreurs.incompatible';
  });
  if (!creation && retraits(v).length && !isMotifValid(v.motifRetrait))
    erreurs.motifRetrait = 'erreurs.motif.tropCourt';
  return erreurs;
}
