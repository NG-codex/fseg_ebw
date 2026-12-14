import type { Moi } from '@fseg/contrats';
import habilitations from '../../../../docs/habilitations.yaml?raw';

/**
 * Preview account (mode "apercu" only): no name, no profile, every right on every function of
 * docs/habilitations.yaml, so that each screen shows all its actions. Never used outside the preview.
 */
export function compteApercu(langue: Moi['langue']): Moi {
  const droits: Moi['droits'] = {};
  for (const [, fonction] of habilitations.matchAll(/^\s+(F-\w+):/gm)) droits[fonction!] = ['E', 'V', 'L'];
  return {
    id: 'apercu',
    identifiant: 'apercu',
    nom: '',
    prenoms: '',
    langue,
    doitChangerMotDePasse: false,
    profils: [],
    droits,
    phaseLivree: 1,
  };
}
