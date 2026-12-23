import { useTranslation } from 'react-i18next';
import type { FicheEtudiant } from '../../api/etudiants';
import { formatDate } from '../../i18n/formats';
import classes from './e06.module.css';
import { PanneauOnglet } from './PanneauOnglet';

/**
 * History tab: origin of the record, validation of an emergency entry, registrations, blockings and unblockings of
 * the registration number (F-69, with reason and author) and identity corrections (F-65: requested, validated or
 * rejected, field, old and new value). Blockings and corrections are sent by the server with their right (DA-68).
 */
export function OngletHistorique({ etudiant }: { etudiant: FicheEtudiant }) {
  const { t } = useTranslation();
  const auteur = (nom: string | null) => (nom ? ` (${t('e06.historique.par', { nom })})` : '');
  const evenements = [
    ...etudiant.inscriptions.map((i) => ({
      cle: i.id,
      date: i.date,
      texte: t('e06.historique.inscription', { annee: i.annee }),
    })),
    ...(etudiant.secours?.valideLe
      ? [{ cle: 'secours', date: etudiant.secours.valideLe, texte: t('e06.historique.secoursValide') }]
      : []),
    ...(etudiant.blocages ?? []).flatMap((b) => [
      {
        cle: `${b.id}-bloque`,
        date: b.bloqueLe,
        texte:
          t('e06.historique.blocage', { motif: b.motif, reference: b.referenceDecision ?? '-' }) + auteur(b.bloquePar),
      },
      ...(b.levee && b.leveLe
        ? [
            {
              cle: `${b.id}-leve`,
              date: b.leveLe,
              texte: t('e06.historique.deblocage', { motif: b.motifLevee ?? '-' }) + auteur(b.levePar),
            },
          ]
        : []),
    ]),
    ...(etudiant.corrections ?? []).flatMap((c) => {
      const champ = t(`e06.historique.champs.${c.champ}`, { defaultValue: c.champ });
      const valeurs = { champ, ancienne: c.ancienneValeur, nouvelle: c.nouvelleValeur };
      return [
        {
          cle: `${c.id}-demande`,
          date: c.demandeLe,
          texte: t('e06.historique.correctionDemandee', { ...valeurs, motif: c.motif }) + auteur(c.demandePar),
        },
        ...(c.statut !== 'DEMANDEE' && c.traiteLe
          ? [
              {
                cle: `${c.id}-traitee`,
                date: c.traiteLe,
                texte:
                  (c.statut === 'VALIDEE'
                    ? t('e06.historique.correctionValidee', valeurs)
                    : t('e06.historique.correctionRejetee', { ...valeurs, motif: c.motifRejet ?? '-' })) +
                  auteur(c.traitePar),
              },
            ]
          : []),
      ];
    }),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <PanneauOnglet titre={t('e06.historique.titre')}>
      <ol className={classes.chronologie}>
        {evenements.map((e) => (
          <li key={e.cle} className={classes.evenement}>
            <span className={classes.evenementDate}>{formatDate(e.date)}</span>
            <span>{e.texte}</span>
          </li>
        ))}
        <li className={classes.evenement}>
          <span className={classes.evenementDate}>—</span>
          <span>{t(`e06.historique.creation.${etudiant.origine}`, { matricule: etudiant.matricule, numero: '' })}</span>
        </li>
      </ol>
    </PanneauOnglet>
  );
}
