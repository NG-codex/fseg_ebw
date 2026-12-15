import type { Programme } from '@fseg/contrats';
import type { FicheEtudiant } from '../../api/etudiants';
import classes from './e22.module.css';
import { PanneauAcquis } from './PanneauAcquis';
import { PanneauProgramme } from './PanneauProgramme';
import { SyntheseProgramme } from './SyntheseProgramme';

type Props = { programme: Programme; etudiantId: string; inscription: FicheEtudiant['inscriptions'][number] };

/** Body of the student's study record (V26): summary, thread of the years with the credits, programme by level. */
export function ContenuParcours({ programme, etudiantId, inscription }: Props) {
  return (
    <div className={classes.contenu}>
      <SyntheseProgramme programme={programme} />
      <div className={classes.grille}>
        <PanneauAcquis etudiantId={etudiantId} enCours={inscription} />
        <PanneauProgramme programme={programme} annee={inscription.annee} />
      </div>
    </div>
  );
}
