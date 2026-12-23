import type { AffectationVue, Compte, HabilitationsVue } from '@fseg/contrats';
import type { TFunction } from 'i18next';
import type { Tone } from '../../components/StatusBadge';
import { formatDate, formatDateTime, formatTime, profilEnToutesLettres } from '../../i18n/formats';

export type EtatAffiche = 'ACTIF' | 'DESACTIVE' | 'BLOQUE' | 'SUPPRIME';

/** Displayed state of an account: an active account blocked after failed sign-ins shows "Blocked until hh:mm". */
export function etatAffiche(u: Pick<Compte, 'statut' | 'bloqueJusqua'>, maintenant = new Date()): EtatAffiche {
  if (u.statut !== 'ACTIF') return u.statut;
  return u.bloqueJusqua && new Date(u.bloqueJusqua) > maintenant ? 'BLOQUE' : 'ACTIF';
}

export const TONS_ETAT: Record<EtatAffiche, Tone> = {
  ACTIF: 'success',
  DESACTIVE: 'neutral',
  BLOQUE: 'warning',
  SUPPRIME: 'danger',
};

export function libelleEtat(u: Pick<Compte, 'statut' | 'bloqueJusqua'>, t: TFunction): string {
  const etat = etatAffiche(u);
  if (etat === 'BLOQUE' && u.bloqueJusqua)
    return t('e20.etats.BLOQUE', { heure: formatTime(new Date(u.bloqueJusqua)) });
  return t(`e20.etats.${etat}`);
}

/** "NGONO Alice": name then given names, as stored. */
export const nomComplet = (u: Pick<Compte, 'nom' | 'prenoms'>) => `${u.nom} ${u.prenoms}`.trim();

/**
 * Label of a profile or a composite profile, in the language of the interface: the labels of habilitations.yaml
 * served by `GET /habilitations` or carried by the affectation, followed by the code, « Responsable des examens (RE) »;
 * otherwise the code (invariant 11).
 */
export function libelleProfil(
  code: string,
  h: HabilitationsVue | undefined,
  porte?: Pick<AffectationVue, 'libelle' | 'libelleEn'>,
): string {
  const def = h?.profils.find((p) => p.code === code) ?? h?.profilsComposes.find((c) => c.code === code) ?? porte;
  return def ? profilEnToutesLettres(code, def.libelle, def.libelleEn) : code;
}

/** Scope of a profile in one line ("L1 · L2 · SEG · MAE1406"); none = the whole faculty. */
export function libellePerimetre(a: Pick<AffectationVue, 'perimetre'>, t: TFunction): string {
  const elements = Object.values(a.perimetre ?? {}).flatMap((v) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [],
  );
  return elements.length ? elements.join(' · ') : t('e20.perimetre.tout');
}

/** Scope of an account: the scopes of its active profiles, without repeats. */
export function perimetreCompte(affectations: AffectationVue[], t: TFunction): string {
  const libelles = [...new Set(affectations.filter((a) => a.actif).map((a) => libellePerimetre(a, t)))];
  return libelles.length ? libelles.join(' ; ') : '—';
}

/** Calendar date of an ISO string → DD/MM/YYYY. */
export const dateCourte = (iso: string) => formatDate(iso.length === 10 ? `${iso}T00:00:00` : iso);

/** Validity of a profile: "From 01/10/2026 to 30/09/2027", "From …", "Until …" or "No limit". */
export function libelleValidite(a: Pick<AffectationVue, 'valideDu' | 'valideAu'>, t: TFunction): string {
  if (a.valideDu && a.valideAu)
    return t('e20.validite.duAu', { du: dateCourte(a.valideDu), au: dateCourte(a.valideAu) });
  if (a.valideDu) return t('e20.validite.du', { du: dateCourte(a.valideDu) });
  if (a.valideAu) return t('e20.validite.au', { au: dateCourte(a.valideAu) });
  return t('e20.validite.sansLimite');
}

/** Last sign-in, or "Never". */
export function libelleDerniereConnexion(iso: string | null, t: TFunction): string {
  return iso ? formatDateTime(iso) : t('e20.jamaisConnecte');
}

/**
 * Reason of an incompatible cumul: the reason written for the pair in the catalogue, otherwise the generic one
 * (`erreurs.compte.incompatibles`, the same texts as the server's 409 `PROFILS_INCOMPATIBLES`).
 */
export function raisonIncompatibilite(
  c: { profil: string; autre: string },
  h: HabilitationsVue | undefined,
  t: TFunction,
): string {
  const params = { profil: libelleProfil(c.profil, h), autre: libelleProfil(c.autre, h) };
  const generique = t('erreurs.compte.incompatibles.generique', params);
  return t(`erreurs.compte.incompatibles.${c.profil}_${c.autre}`, {
    ...params,
    defaultValue: t(`erreurs.compte.incompatibles.${c.autre}_${c.profil}`, { ...params, defaultValue: generique }),
  });
}
