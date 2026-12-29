import { EtablissementSaisieSchema, type EtablissementVersion } from '@fseg/contrats';
import type { SaisieEtablissement } from '../../api/etablissement';
import { estMessageZodParDefaut } from '../../i18n/messagesZod';

/**
 * Form values of a version: the fields of `EtablissementChampsSchema`, the contact line as text ('' = none) and the
 * effective date as "YYYY-MM-DD".
 */
export type ValeursEtablissement = Omit<
  EtablissementVersion,
  | 'id'
  | 'numero'
  | 'version'
  | 'statut'
  | 'enVigueur'
  | 'creePar'
  | 'creeLe'
  | 'soumiseLe'
  | 'validePar'
  | 'valideLe'
  | 'renvoi'
  | 'coordonneesEntete'
  | 'dateEffet'
> & { coordonneesEntete: string; dateEffet: string };

/** Today as "YYYY-MM-DD", local time (minimum effective date of a version). */
export function aujourdhuiIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "YYYY-MM-DD" of a date sent by the API (ISO date-time or date). */
const jour = (iso: string) => (iso.length > 10 ? aujourdhuiIso(new Date(iso)) : iso);

const position = (p: 'GAUCHE' | 'CENTRE' | 'DROITE', actif = true) => ({ actif, position: p });

/** Empty version: first setting of the institution (every text is typed by GS; nothing is invented here). */
export function valeursVides(): ValeursEtablissement {
  return {
    langueSaisie: 'fr',
    nomUniversiteFr: '',
    nomUniversiteEn: '',
    nomFaculteFr: '',
    nomFaculteEn: '',
    sigleUniversite: '',
    sigleFaculte: '',
    lignesEnteteFr: [''],
    lignesEnteteEn: [''],
    disposition: 'TEXTE_LOGO_TEXTE',
    logoCentre: null,
    logoCentreSecond: null,
    logoGauche: null,
    logoDroit: null,
    coordonneesEntete: '',
    lignesPiedFr: [],
    lignesPiedEn: [],
    dispositionPied: 'DEUX_COLONNES',
    mentionsPiedParType: {},
    elementsPied: {
      pagination: position('DROITE'),
      dateEdition: position('GAUCHE'),
      referenceCalcul: position('GAUCHE'),
      versionEntete: position('CENTRE', false),
      empreinte: position('DROITE', false),
    },
    signataires: {},
    dateEffet: aujourdhuiIso(),
  };
}

/** Values of an existing version; a new draft built from the version in force starts today. */
export function valeursDepuis(v: EtablissementVersion, nouveauBrouillon: boolean): ValeursEtablissement {
  const effet = jour(v.dateEffet);
  return {
    langueSaisie: v.langueSaisie,
    nomUniversiteFr: v.nomUniversiteFr,
    nomUniversiteEn: v.nomUniversiteEn,
    nomFaculteFr: v.nomFaculteFr,
    nomFaculteEn: v.nomFaculteEn,
    sigleUniversite: v.sigleUniversite,
    sigleFaculte: v.sigleFaculte,
    lignesEnteteFr: [...v.lignesEnteteFr],
    lignesEnteteEn: v.lignesEnteteFr.map((_, i) => v.lignesEnteteEn[i] ?? ''),
    disposition: v.disposition,
    logoCentre: v.logoCentre,
    logoCentreSecond: v.logoCentreSecond,
    logoGauche: v.logoGauche,
    logoDroit: v.logoDroit,
    coordonneesEntete: v.coordonneesEntete ?? '',
    lignesPiedFr: [...v.lignesPiedFr],
    lignesPiedEn: v.lignesPiedFr.map((_, i) => v.lignesPiedEn[i] ?? ''),
    dispositionPied: v.dispositionPied,
    mentionsPiedParType: structuredClone(v.mentionsPiedParType),
    elementsPied: structuredClone(v.elementsPied),
    signataires: structuredClone(v.signataires),
    dateEffet: nouveauBrouillon || effet < aujourdhuiIso() ? aujourdhuiIso() : effet,
  };
}

/** Body sent to the API: empty notices and signatory lists dropped, empty contact line → null. */
export function saisie(v: ValeursEtablissement): SaisieEtablissement {
  const mentions = Object.fromEntries(
    Object.entries(v.mentionsPiedParType).filter(([, m]) => m && (m.fr.trim() || m.en.trim())),
  );
  const signataires = Object.fromEntries(
    Object.entries(v.signataires).filter(([, liste]) => liste && liste.length > 0),
  );
  return {
    ...v,
    coordonneesEntete: v.coordonneesEntete.trim() || null,
    mentionsPiedParType: mentions,
    signataires,
  };
}

/** Errors by field path (catalogue keys), from the shared schema; effective date today or later (É-21). */
export function erreursEtablissement(v: ValeursEtablissement): Record<string, string> {
  const r = EtablissementSaisieSchema.safeParse(saisie(v));
  const erreurs: Record<string, string> = {};
  if (!r.success)
    for (const issue of r.error.issues)
      erreurs[issue.path.join('.')] ??=
        issue.message.startsWith('erreurs.') && !estMessageZodParDefaut(issue.message)
          ? issue.message
          : issue.code === 'too_big'
            ? 'e21.erreurs.tropLong'
            : 'erreurs.champ.obligatoire';
  if (v.dateEffet < aujourdhuiIso()) erreurs.dateEffet = 'erreurs.etablissement.dateEffetPassee';
  return erreurs;
}

/** Removes line `index` of a FR/EN pair of lists. */
export function retirerLigne(fr: string[], en: string[], index: number) {
  return { fr: fr.filter((_, i) => i !== index), en: en.filter((_, i) => i !== index) };
}

/** Swaps lines `index` and `index + sens` of a FR/EN pair of lists. */
export function deplacerLigne(fr: string[], en: string[], index: number, sens: -1 | 1) {
  const cible = index + sens;
  const echange = (l: string[]) => l.map((x, i) => (i === index ? l[cible]! : i === cible ? l[index]! : x));
  return { fr: echange(fr), en: echange(en) };
}
