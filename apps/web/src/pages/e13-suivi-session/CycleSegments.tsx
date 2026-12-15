import type { EtatSession } from '@fseg/contrats';
import classes from './suivi.module.css';

/**
 * Life cycle of a session as segments (v3, as « Sessions de l'année » of É-02): steps done in green, the current
 * step in gold, steps to come in grey. Decorative: the step is always written next to it.
 */
export function CycleSegments({ etapes, rang }: { etapes: readonly EtatSession[]; rang: number }) {
  return (
    <div className={classes.segments} aria-hidden="true">
      {etapes.map((etat, i) => (
        <span key={etat} className={i < rang ? classes.fait : i === rang ? classes.ici : undefined} />
      ))}
    </div>
  );
}
