// Chaînage du journal d'audit (C17, DA-20, partie 60) : chaque ligne porte l'empreinte SHA-256 de la précédente
// et la sienne, calculée sur son contenu canonique. Une ligne modifiée ou supprimée directement en base casse la
// chaîne, ce que la vérification (nocturne et à la demande, F-55) signale.
//
// Contenu canonique d'une ligne : tableau JSON [empreintePrecedente, id, date ISO 8601 à la milliseconde,
// utilisateurId ou null, action, objet, objetId, ancienneValeur, nouvelleValeur, motif ou null], les valeurs JSON
// ayant leurs clés triées. Le tableau JSON lève toute ambiguïté de séparateur ou de valeur nulle. L'adresse IP et
// le poste ne sont pas couverts (renseignements techniques, non probants).
import { createHash } from 'node:crypto';

export const EMPREINTE_INITIALE = '0'.repeat(64);

export interface LigneChainee {
  id: bigint;
  date: Date;
  utilisateurId: string | null;
  action: string;
  objet: string;
  objetId: string;
  ancienneValeur: unknown;
  nouvelleValeur: unknown;
  motif: string | null;
  empreintePrecedente: string;
  empreinte: string;
}

// Valeur telle qu'elle sera relue de la base (JSON), clés triées à toute profondeur.
export function canonique(valeur: unknown): unknown {
  if (valeur === undefined || valeur === null) return null;
  const json = JSON.parse(JSON.stringify(valeur)) as unknown; // Date → chaîne ISO, Decimal → chaîne, undefined retiré
  const trier = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(trier);
    if (v === null || typeof v !== 'object') return v;
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, trier((v as Record<string, unknown>)[k])]),
    );
  };
  return trier(json);
}

export function calculerEmpreinte(l: Omit<LigneChainee, 'empreinte'>): string {
  const contenu = JSON.stringify([
    l.empreintePrecedente,
    l.id.toString(),
    l.date.toISOString(),
    l.utilisateurId ?? null,
    l.action,
    l.objet,
    l.objetId,
    canonique(l.ancienneValeur),
    canonique(l.nouvelleValeur),
    l.motif ?? null,
  ]);
  return createHash('sha256').update(contenu, 'utf8').digest('hex');
}

export type RuptureChaine = { id: string; raison: 'EMPREINTE' | 'CHAINAGE' };

// Vérifie une suite de lignes consécutives (triées par id). `precedente` = empreinte de la ligne qui précède la
// première (64 zéros au début du journal).
export function verifierLignes(lignes: LigneChainee[], precedente = EMPREINTE_INITIALE): RuptureChaine | null {
  let attendue = precedente;
  for (const l of lignes) {
    if (l.empreintePrecedente !== attendue) return { id: l.id.toString(), raison: 'CHAINAGE' };
    if (calculerEmpreinte(l) !== l.empreinte) return { id: l.id.toString(), raison: 'EMPREINTE' };
    attendue = l.empreinte;
  }
  return null;
}
