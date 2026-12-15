import type { GrilleNotesTd as Grille, LigneNoteTd } from '@fseg/contrats';
import { useMemo, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { GrilleSaisie, type GrilleSaisieHandle, type GridChange, type GridColumn } from '../../components/GrilleSaisie';
import { validateNote } from '../../components/noteValidation';
import { formatNote } from '../../i18n/formats';
import { formatMax, toCents } from '../e11-notes-examen/saisieNotes';
import { EtatLigneTd } from './EtatLigneTd';
import classes from './PageNotesTd.module.css';
import { valeurCellule } from './planNotesTd';

type Props = {
  grille: Grille;
  lignes: LigneNoteTd[];
  readOnly: boolean;
  onSave: (changes: GridChange[]) => Promise<void>;
  footer?: ReactNode;
  ref?: Ref<GrilleSaisieHandle>;
};

/**
 * TD grid (mockups V27, V27b): matricule | names | presence and participation /8 | continuous assessment /12 |
 * total /20 | row state. A matière in CC_SEUL mode has a single column "continuous assessment /20" (RG-01).
 */
export function GrilleNotesTd({ grille, lignes, readOnly, onSave, footer, ref }: Props) {
  const { t } = useTranslation();
  const ccSeul = grille.matiere.modeTd === 'CC_SEUL';
  const columns = useMemo<GridColumn<LigneNoteTd>[]>(() => {
    const { bornes } = grille.matiere;
    const borne = (max: string) => (v: string) => {
      if (v.trim() === '') return null;
      const erreur = validateNote(v);
      if (erreur) return erreur;
      return (toCents(v) ?? 0) > (toCents(max) ?? 0) ? t('e09.erreurs.maximum', { max: formatMax(max) }) : null;
    };
    const ccMax = String(bornes.controleContinuMax);
    const presenceMax = String(bornes.presenceMax ?? 0);
    const colonnes: GridColumn<LigneNoteTd>[] = [
      {
        id: 'matricule',
        header: t('e09.colonnes.matricule'),
        render: (l) => <span className={`fseg-code ${classes.matricule}`}>{l.matricule}</span>,
      },
      {
        id: 'noms',
        header: t('e09.colonnes.noms'),
        render: (l) => (
          <span className={classes.nom}>
            <strong>{l.noms}</strong> {l.prenoms}
          </span>
        ),
      },
    ];
    if (!ccSeul)
      colonnes.push({
        id: 'presence',
        header: t('e09.colonnes.presence', { max: formatMax(presenceMax) }),
        editor: { type: 'decimal', width: 96 },
        value: (l) => valeurCellule(l.presenceParticipation),
        validate: (v) => borne(presenceMax)(v),
        ariaLabel: (l) => t('e09.aria.presence', { matricule: l.matricule }),
      });
    colonnes.push({
      id: 'cc',
      header: t('e09.colonnes.cc', { max: formatMax(ccMax) }),
      editor: { type: 'decimal', width: ccSeul ? 112 : 96 },
      value: (l) => valeurCellule(l.controleContinu),
      validate: (v) => borne(ccMax)(v),
      ariaLabel: (l) => t('e09.aria.cc', { matricule: l.matricule }),
    });
    if (!ccSeul)
      colonnes.push({
        id: 'total',
        header: t('e09.colonnes.total'),
        alignRight: true,
        render: (l) =>
          l.total !== null ? t('e09.total', { total: formatNote(l.total) }) : <span className={classes.vide}>—</span>,
      });
    colonnes.push({
      id: 'etat',
      header: t('e09.colonnes.etat'),
      render: (l) => <EtatLigneTd matiereId={grille.matiere.id} ligne={l} ccSeul={ccSeul} />,
    });
    return colonnes;
  }, [t, grille, ccSeul]);

  return (
    <GrilleSaisie
      ref={ref}
      rows={lignes}
      getRowId={(l) => l.inscriptionId}
      getRowLabel={(l) => l.matricule}
      columns={columns}
      onSave={onSave}
      readOnly={readOnly}
      footer={footer}
      maxHeight={640}
      ariaLabel={t('e09.aria.grille')}
    />
  );
}
