import type { CopieAnonyme } from '@fseg/contrats';
import { useMemo, type ChangeEvent, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { GrilleSaisie, type GrilleSaisieHandle, type GridChange, type GridColumn } from '../../components/GrilleSaisie';
import { validateNote } from '../../components/noteValidation';
import { confirmationRequise, presenceCopie } from './planNotesExamen';
import { formatSaisie, sameMark, type SaisiesEnCours } from './saisieNotes';

type Props = {
  copies: CopieAnonyme[];
  saisies: SaisiesEnCours;
  /** Double entry of marks below 10 or from 18 on (criterion 4). */
  doubleSaisie: boolean;
  readOnly: boolean;
  onSave: (changes: GridChange[]) => Promise<void>;
  footer?: ReactNode;
  ref?: Ref<GrilleSaisieHandle>;
};

/**
 * Exam-mark grid (mockup V29): anonymity number (read-only), mark /20, presence; no name and no matricule anywhere
 * (invariant 3). "Absent" disables the mark; with double entry, a second column must repeat the mark.
 */
export function GrilleNotesExamen({ copies, saisies, doubleSaisie, readOnly, onSave, footer, ref }: Props) {
  const { t } = useTranslation();
  const columns = useMemo<GridColumn<CopieAnonyme>[]>(() => {
    const presence = (c: CopieAnonyme) => saisies.get(c.id, 'presence') ?? presenceCopie(c);
    const noteTapee = (c: CopieAnonyme) => saisies.get(c.id, 'note') ?? formatSaisie(c.note);
    const colonnes: GridColumn<CopieAnonyme>[] = [
      {
        id: 'anonymat',
        header: t('e11.colonnes.anonymat'),
        width: doubleSaisie ? '28%' : '33%',
        render: (c) => <span className="fseg-code">{c.numeroAnonymat}</span>,
      },
      {
        id: 'note',
        header: t('e11.colonnes.note'),
        width: doubleSaisie ? '24%' : '33%',
        editor: { type: 'decimal', placeholder: '—' },
        value: (c) => formatSaisie(c.note),
        validate: (v, c) => {
          saisies.set(c.id, 'note', v);
          if (v.trim() === '') return c.note !== null && presence(c) === 'PRESENT' ? t('e11.erreurs.effacement') : null;
          const erreur = validateNote(v);
          if (erreur) return erreur;
          if (doubleSaisie && confirmationRequise(v) && saisies.get(c.id, 'confirmation') === undefined)
            return t('e11.erreurs.confirmer');
          return null;
        },
        disabled: (c) => presence(c) === 'ABSENT',
        ariaLabel: (c) => t('e11.aria.note', { numero: c.numeroAnonymat }),
      },
    ];
    if (doubleSaisie)
      colonnes.push({
        id: 'confirmation',
        header: t('e11.colonnes.confirmation'),
        width: '24%',
        editor: { type: 'decimal', placeholder: '—' },
        value: () => '',
        validate: (v, c) => {
          saisies.set(c.id, 'confirmation', v);
          const note = noteTapee(c);
          return !confirmationRequise(note) || sameMark(v, note) ? null : t('e11.erreurs.saisiesDifferentes');
        },
        disabled: (c) => presence(c) === 'ABSENT',
        ariaLabel: (c) => t('e11.aria.confirmation', { numero: c.numeroAnonymat }),
      });
    colonnes.push({
      id: 'presence',
      header: t('e11.colonnes.presence'),
      editor: {
        type: 'select',
        options: [
          { value: 'PRESENT', label: t('e11.presence.PRESENT') },
          { value: 'ABSENT', label: t('e11.presence.ABSENT') },
        ],
      },
      value: (c) => presenceCopie(c),
      validate: (v, c) => {
        saisies.set(c.id, 'presence', v);
        return null;
      },
      ariaLabel: (c) => t('e11.aria.presence', { numero: c.numeroAnonymat }),
    });
    return colonnes;
  }, [t, doubleSaisie, saisies]);

  // Cross-cell rules (double entry, absent copy) read the values typed in the other cells of the row: they are
  // recorded here, in the capture phase, before the grid re-renders and validates (see GrilleSaisie limits).
  const cellules = useMemo(() => {
    const map = new Map<string, { rowId: string; col: string }>();
    for (const c of copies)
      for (const col of ['note', 'confirmation', 'presence'])
        map.set(t(`e11.aria.${col}`, { numero: c.numeroAnonymat }), { rowId: c.id, col });
    return map;
  }, [copies, t]);
  const enregistrerSaisie = (e: ChangeEvent<HTMLElement>) => {
    const cellule = cellules.get(e.target.getAttribute('aria-label') ?? '');
    if (cellule && 'value' in e.target) saisies.set(cellule.rowId, cellule.col, String(e.target.value));
  };

  return (
    <div onChangeCapture={enregistrerSaisie}>
      <GrilleSaisie
        ref={ref}
        rows={copies}
        getRowId={(c) => c.id}
        getRowLabel={(c) => c.numeroAnonymat}
        columns={columns}
        onSave={onSave}
        readOnly={readOnly}
        footer={footer}
        maxHeight={680}
        ariaLabel={t('e11.aria.grille')}
      />
    </div>
  );
}
