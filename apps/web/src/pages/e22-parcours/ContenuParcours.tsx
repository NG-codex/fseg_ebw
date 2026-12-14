import type { Programme } from '@fseg/contrats';
import classes from './e22.module.css';
import { PanneauAcquis } from './PanneauAcquis';
import { PanneauProgramme } from './PanneauProgramme';
import { SyntheseProgramme } from './SyntheseProgramme';

type Props = { programme: Programme; etudiantId: string; annee: string };

/** Body of the student's study record (V26): summary, acquired panel, programme by level. */
export function ContenuParcours({ programme, etudiantId, annee }: Props) {
  return (
    <div className={classes.contenu}>
      <SyntheseProgramme programme={programme} />
      <div className={classes.grille}>
        <PanneauAcquis etudiantId={etudiantId} />
        <PanneauProgramme programme={programme} annee={annee} />
      </div>
    </div>
  );
}
