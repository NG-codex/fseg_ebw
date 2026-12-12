import type { Tone } from '../../components/StatusBadge';
import type { EtatProgramme } from './programme';

/** "ESSOMBA Luc". */
export const nomEtudiant = (e: { noms: string; prenoms: string }) => [e.noms, e.prenoms].filter(Boolean).join(' ');

export const TON_ETAT: Record<EtatProgramme, Tone> = { A_GENERER: 'danger', A_VALIDER: 'warning', VALIDE: 'success' };
