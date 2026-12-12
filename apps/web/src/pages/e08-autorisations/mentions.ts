import type { LigneAutorisation } from '@fseg/contrats';
import type { TFunction } from 'i18next';
import type { Tone } from '../../components/StatusBadge';
import { formatDate } from '../../i18n/formats';

export type Mention = { tone: Tone; texte: string };

/**
 * "Mention" column of the permission lists (mockup V22): threshold reached, or moratorium (number and deadline, RG-29);
 * for a student not allowed, what is missing (RG-08: fees, pre-registration slip, medical fees) and a moratorium
 * recorded but not yet validated, which has no effect (É-08 criterion 5).
 */
export function mentions(t: TFunction, ligne: LigneAutorisation): Mention[] {
  const { moratoire } = ligne;
  if (ligne.autorise) {
    if (moratoire?.valide)
      return [
        {
          tone: 'warning',
          texte: t('e08.mention.moratoire', {
            reference: moratoire.referenceDecision,
            date: formatDate(moratoire.echeance),
          }),
        },
      ];
    return [{ tone: 'success', texte: t('e08.mention.seuilAtteint') }];
  }
  const liste: Mention[] = [];
  if (moratoire && !moratoire.valide)
    liste.push({
      tone: 'warning',
      texte: t('e08.mention.moratoireNonValide', { reference: moratoire.referenceDecision }),
    });
  for (const motif of ligne.motifs) {
    const cle =
      motif === 'DROITS'
        ? ligne.totalDroits === 0
          ? 'aucunPaiement'
          : 'seuilNonAtteint'
        : motif === 'PREINSCRIPTION'
          ? 'preinscription'
          : 'fraisMedicaux';
    liste.push({ tone: 'danger', texte: t(`e08.mention.${cle}`) });
  }
  return liste.length ? liste : [{ tone: 'danger', texte: t('e08.mention.nonAutorise') }];
}
