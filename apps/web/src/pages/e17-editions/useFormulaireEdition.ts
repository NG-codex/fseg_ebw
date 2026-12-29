import { DemandeEditionSchema, type DemandeEdition, type EntreeCatalogue, type FormatEdition } from '@fseg/contrats';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAnnee } from '../../context/annee';
import type { TypeParametre, ValeursEdition } from './useOptionsEdition';

export type LangueEdition = EntreeCatalogue['languesPermises'][number];

/** Parameters that depend on another one: changing the key clears the values of these types. */
const DEPENDANCES: Partial<Record<TypeParametre, TypeParametre[]>> = {
  annee: ['session', 'niveau', 'specialite', 'formation', 'ue', 'matiere', 'epreuve'],
  session: ['ue', 'matiere', 'epreuve'],
  semestre: ['ue', 'matiere'],
  niveau: ['specialite'],
  formation: ['ue', 'matiere'],
  ue: ['matiere'],
};

/**
 * Documents whose UE (or formation) and matière are alternatives (one only, server refine): the narrowest choice
 * is sent, the wider one only filters the list below it. Choosing a UE then one of its matières gives the PV of
 * that matière instead of a refusal (test report 9.3-a).
 */
export const CHOIX_LE_PLUS_PRECIS: ReadonlySet<string> = new Set(['RESULTATS_MATIERE', 'PV_NOTES_TD']);
const PLUS_LARGES: Partial<Record<TypeParametre, TypeParametre[]>> = {
  matiere: ['ue', 'formation'],
  ue: ['formation'],
};

/** Language offered first: the interface language when the document exists in it, otherwise the first one. */
function langueParDefaut(document: EntreeCatalogue, langue: string): LangueEdition {
  const preferee: LangueEdition = langue.startsWith('en') ? 'en' : 'fr';
  return document.languesPermises.includes(preferee) ? preferee : (document.languesPermises[0] ?? 'fr');
}

/**
 * State of the parameters column of É-17 for the chosen document: values (the year of the header by default,
 * values passed in the address, e.g. from É-14), language (criterion 8), final edition; required parameters checked
 * before `POST /editions` (the server validates the rest).
 */
export function useFormulaireEdition(document: EntreeCatalogue, initiales: ValeursEdition) {
  const { i18n } = useTranslation();
  const { annee } = useAnnee();
  const [saisies, setSaisies] = useState<ValeursEdition>(() => {
    const v: ValeursEdition = {};
    for (const p of document.parametres) if (initiales[p.nom]) v[p.nom] = initiales[p.nom]!;
    return v;
  });
  // A year parameter takes the year of the header until the user clears it (the years load after the page).
  const [effaces, setEffaces] = useState<ReadonlySet<string>>(() => new Set());
  const valeurs: ValeursEdition = { ...saisies };
  for (const p of document.parametres)
    if (p.type === 'annee' && !valeurs[p.nom] && !effaces.has(p.nom) && annee) valeurs[p.nom] = annee.id;
  const [langue, setLangue] = useState<LangueEdition>(() => langueParDefaut(document, i18n.language));
  const [definitive, setDefinitive] = useState(false);
  const [manquants, setManquants] = useState<string[]>([]);

  const changer = (nom: string, valeur: string | null) => {
    const type = document.parametres.find((p) => p.nom === nom)?.type;
    const dependants = new Set(type ? (DEPENDANCES[type] ?? []) : []);
    setSaisies((prev) => {
      const next = { ...prev };
      if (valeur) next[nom] = valeur;
      else delete next[nom];
      for (const p of document.parametres) if (dependants.has(p.type)) delete next[p.nom];
      return next;
    });
    setEffaces((prev) => {
      const next = new Set(prev);
      if (valeur) next.delete(nom);
      else next.add(nom);
      return next;
    });
    setManquants((m) => m.filter((x) => x !== nom));
  };

  /** Request for the given format, or null with the missing required parameters flagged. */
  const demande = (format: FormatEdition): DemandeEdition | null => {
    const absents = document.parametres.filter((p) => p.obligatoire && !valeurs[p.nom]).map((p) => p.nom);
    setManquants(absents);
    if (absents.length > 0) return null;
    // Only the declared parameters are sent: the server refuses any other (strict schemas).
    const parametres: ValeursEdition = {};
    for (const p of document.parametres) if (valeurs[p.nom]) parametres[p.nom] = valeurs[p.nom]!;
    if (CHOIX_LE_PLUS_PRECIS.has(document.type))
      for (const p of document.parametres) {
        if (!parametres[p.nom]) continue;
        const larges = new Set(PLUS_LARGES[p.type] ?? []);
        for (const q of document.parametres) if (larges.has(q.type)) delete parametres[q.nom];
      }
    const parsed = DemandeEditionSchema.safeParse({
      type: document.type,
      parametres,
      format,
      langue,
      definitive: document.definitivePermise && !document.definitiveImposee && definitive && format === 'pdf',
    });
    return parsed.success ? parsed.data : null;
  };

  return { valeurs, changer, langue, setLangue, definitive, setDefinitive, manquants, demande };
}
