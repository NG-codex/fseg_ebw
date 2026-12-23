// Circuit des examens d'une épreuve (décision de l'utilisateur du 23/12/2026, É-02 « À qui le tour », DA-72) :
//   1. l'opérateur des en-têtes saisit le nombre d'émargés (RG-59), puis les en-têtes, et valide (RG-53) ;
//   2. l'opérateur des notes saisit les notes et valide ;
//   3. le responsable des examens contrôle et pointe (RG-31), renvoie en saisie celui que l'erreur concerne (RG-60)
//      ou lève l'anonymat.
// L'étape vient de cette seule fonction ; le droit attendu à chaque étape est celui de l'action qui la fait avancer,
// lu dans la machine à états de la session (sessions.etats.ts), jamais un code de profil (invariant 11).
import type { DroitAttendu, EtapeCircuit } from '@fseg/contrats';
import { ACTIONS_SESSION } from '../sessions/sessions.etats.js';

// Ce que l'épreuve a franchi ; `*Renvoyes` : la dernière trace de la saisie est un renvoi du responsable des examens
// (journal : EPREUVE_*_RENVOYE* plus récent que EPREUVE_*_TERMINE*).
export interface EtatCircuit {
  nombrePresents: number | null;
  enTetesTermines: boolean;
  notesTerminees: boolean;
  controlee: boolean;
  associationsPointees: boolean;
  notesPointees: boolean;
  anonymatLeve: boolean;
  enTetesRenvoyes: boolean;
  notesRenvoyees: boolean;
}

export interface PositionCircuit {
  etape: EtapeCircuit;
  renvoi: boolean;
}

// Étape où en est l'épreuve ; null quand le circuit est achevé (anonymat levé). Les saisies sont attendues dans
// l'ordre du circuit : tant que les en-têtes ne sont pas validés, c'est à l'opérateur des en-têtes, même si des
// notes sont déjà saisies ; un renvoi en saisie ramène l'épreuve à l'étape renvoyée.
export function positionCircuit(e: EtatCircuit): PositionCircuit | null {
  if (e.anonymatLeve) return null;
  if (e.nombrePresents === null) return { etape: 'EMARGES', renvoi: false };
  if (!e.enTetesTermines) return { etape: 'EN_TETES', renvoi: e.enTetesRenvoyes };
  if (!e.notesTerminees) return { etape: 'NOTES', renvoi: e.notesRenvoyees };
  if (!e.controlee || !e.associationsPointees || !e.notesPointees) return { etape: 'CONTROLE', renvoi: false };
  return { etape: 'LEVEE', renvoi: false };
}

const droit = (d: DroitAttendu): DroitAttendu => ({ fonction: d.fonction, niveau: d.niveau });

// Droit attendu à chaque étape (habilitations.yaml) : émargés et en-têtes F-20 E, notes F-23 E, contrôle F-25 V,
// levée F-26 E.
export const DROIT_ETAPE: Readonly<Record<EtapeCircuit, DroitAttendu>> = {
  EMARGES: droit(ACTIONS_SESSION.SAISIR_PRESENTS.droit),
  EN_TETES: droit(ACTIONS_SESSION.TERMINER_EN_TETES.droit),
  NOTES: droit(ACTIONS_SESSION.TERMINER_NOTES.droit),
  CONTROLE: droit(ACTIONS_SESSION.CONTROLER.droit),
  LEVEE: droit(ACTIONS_SESSION.LEVER_ANONYMAT_EPREUVE.droit),
};

// Droits du circuit, sans doublon, dans l'ordre des étapes.
export function droitsCircuit(): DroitAttendu[] {
  const vus = new Set<string>();
  return Object.values(DROIT_ETAPE).filter((d) => {
    const cle = `${d.fonction} ${d.niveau}`;
    if (vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}

// Actions du journal qui disent si une saisie a été renvoyée depuis sa dernière validation.
export const ACTIONS_RENVOI = {
  enTetes: { renvoi: 'EPREUVE_EN_TETES_RENVOYES', validation: 'EPREUVE_EN_TETES_TERMINES' },
  notes: { renvoi: 'EPREUVE_NOTES_RENVOYEES', validation: 'EPREUVE_NOTES_TERMINEES' },
} as const;

// Lignes du journal d'une épreuve, de la plus récente à la plus ancienne : la saisie est renvoyée si la plus récente
// des deux actions (renvoi, validation) est le renvoi.
export function renvoyee(actions: readonly string[], saisie: keyof typeof ACTIONS_RENVOI): boolean {
  const { renvoi, validation } = ACTIONS_RENVOI[saisie];
  return actions.find((a) => a === renvoi || a === validation) === renvoi;
}
