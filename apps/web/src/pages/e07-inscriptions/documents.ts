import type { DemandeEdition, SituationFinanciere } from '@fseg/contrats';
import type { TFunction } from 'i18next';
import { nomComplet } from './libelles';

/**
 * Request of a document of the student from the `?document=` value of the address: the certificate of enrolment or
 * the transcript of the inscription, or `recu-<paiement>` for the faculty's receipt of one payment. Always definitive
 * for the receipt and the certificate (server), provisional transcript until the results are published; in the
 * language of the interface.
 */
export function demandeDocument(
  valeur: string,
  situation: SituationFinanciere,
  langueInterface: string,
  t: TFunction,
): { demande: DemandeEdition; titre: string } | null {
  const langue = langueInterface.startsWith('en') ? 'en' : 'fr';
  const commun = { langue, definitive: false, format: 'pdf' } as const;
  const nom = nomComplet(situation);
  if (valeur.startsWith('recu-')) {
    const paiement = situation.paiements.find((p) => p.id === valeur.slice('recu-'.length));
    if (!paiement) return null;
    return {
      demande: { ...commun, type: 'RECU_PAIEMENT', parametres: { paiement: paiement.id } },
      titre: t('e07.documents.titreRecu', { numero: paiement.numeroRecu, nom }),
    };
  }
  if (valeur !== 'CERTIFICAT_SCOLARITE' && valeur !== 'RELEVE_NOTES') return null;
  return {
    demande: { ...commun, type: valeur, parametres: { inscription: situation.inscriptionId } },
    titre: t('e07.documents.titreDocument', { document: t(`editions.libelles.${valeur}`), nom }),
  };
}
