import type { Acquis } from '@fseg/contrats';
import type { FicheEtudiant } from '../../api/etudiants';

/** One point of the study record thread (record tab, v3). */
export type AnneeParcours = {
  annee: string;
  /** Formation of the registration of that year, when the application has it. */
  formation: string | null;
  statut: FicheEtudiant['inscriptions'][number]['statut'] | null;
  /** Credits earned that year (cancelled elements excluded). */
  credits: number;
  /** Acquired elements (UE and matières) that year. */
  elements: number;
  enAttente: number;
  /** Latest year of registration, still without any credit: the year under way. */
  enCours: boolean;
};

/** Years of registration and years with credits, oldest first (the thread reads downwards to today). */
export function anneesParcours(acquis: Acquis[], inscriptions: FicheEtudiant['inscriptions']): AnneeParcours[] {
  const parAnnee = new Map<string, AnneeParcours>();
  const ligne = (annee: string): AnneeParcours => {
    const vue = parAnnee.get(annee);
    if (vue) return vue;
    const neuve = { annee, formation: null, statut: null, credits: 0, elements: 0, enAttente: 0, enCours: false };
    parAnnee.set(annee, neuve);
    return neuve;
  };
  for (const i of inscriptions) Object.assign(ligne(i.annee), { formation: i.formation, statut: i.statut });
  for (const a of acquis) {
    if (a.annule) continue;
    const l = ligne(a.anneeLibelle);
    l.credits += Number(a.creditsAcquis ?? 0);
    l.elements += 1;
    if (!a.valide) l.enAttente += 1;
  }
  const annees = [...parAnnee.values()].sort((a, b) => a.annee.localeCompare(b.annee));
  const derniere = annees.at(-1);
  if (derniere && derniere.elements === 0 && derniere.formation) derniere.enCours = true;
  return annees;
}
