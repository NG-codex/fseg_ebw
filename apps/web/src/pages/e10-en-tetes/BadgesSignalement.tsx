import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import type { SignalementEnTete } from './controlesEnTete';
import classes from './PageEnTetes.module.css';

const TONS: Record<SignalementEnTete, 'warning' | 'danger'> = {
  NON_AUTORISE: 'warning',
  MATRICULE_INCONNU: 'danger',
  HORS_PLAGE: 'warning',
};

/** Badges of the flags of a header (RG-39). */
export function BadgesSignalement({ signalements }: { signalements: SignalementEnTete[] }) {
  const { t } = useTranslation();
  if (signalements.length === 0) return <span className={classes.attenue}>—</span>;
  return (
    <span className={classes.badges}>
      {signalements.map((s) => (
        <StatusBadge key={s} tone={TONS[s]}>
          {t(`e10.signalements.${s}`)}
        </StatusBadge>
      ))}
    </span>
  );
}
