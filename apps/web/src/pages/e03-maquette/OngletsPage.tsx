import { Link } from 'react-router-dom';
import classes from './OngletsPage.module.css';

export type Onglet = { label: string; to: string; active: boolean; visible?: boolean };

/** Links between the views of one screen (years and maquettes; teachers, assignments and rooms), gold active rule. */
export function OngletsPage({ onglets, ariaLabel }: { onglets: Onglet[]; ariaLabel: string }) {
  const visibles = onglets.filter((o) => o.visible !== false);
  if (visibles.length < 2) return null;
  return (
    <nav aria-label={ariaLabel} className={classes.bar}>
      {visibles.map((o) => (
        <Link
          key={o.to}
          to={o.to}
          aria-current={o.active ? 'page' : undefined}
          className={`${classes.tab} ${o.active ? classes.active : ''}`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
