import type { LigneProgramme, Programme } from '@fseg/contrats';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { useDroits } from '../../droits/useDroits';
import { BlocProgramme } from './BlocProgramme';
import classes from './e22.module.css';
import { FormulaireRetrait } from './FormulaireRetrait';
import { etatProgramme, syntheseProgramme } from './programme';

/** Programme of the year grouped by level (V26), from the level of registration down to the debts. */
export function PanneauProgramme({ programme, annee }: { programme: Programme; annee: string }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [retrait, setRetrait] = useState<LigneProgramme | null>(null);
  const synthese = syntheseProgramme(programme);
  const modifiable = can('F-58', 'E') && etatProgramme(programme) !== 'VALIDE';
  return (
    <section className={classes.panneau} aria-labelledby="e22-programme">
      <div className={classes.panneauTete}>
        <h2 id="e22-programme" className={classes.panneauTitre}>
          {t('e22.programme.titre', { annee })}
        </h2>
        <span className={classes.panneauInfo}>
          {t('e22.programme.total', { count: synthese.total, aComposer: synthese.aComposer })}
        </span>
      </div>
      {synthese.blocs.length === 0 ? (
        <EmptyState title={t('e22.programme.vide')} text={t('e22.programme.videTexte')} />
      ) : (
        synthese.blocs.map((bloc) => (
          <BlocProgramme key={bloc.niveau} bloc={bloc} onRetirer={modifiable ? setRetrait : undefined} />
        ))
      )}
      <FormulaireRetrait ligne={retrait} onClose={() => setRetrait(null)} />
    </section>
  );
}
