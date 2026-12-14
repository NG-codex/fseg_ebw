import { useTranslation } from 'react-i18next';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { codeDecision, type StatutResultat } from './format';

const TONS: Record<string, Tone> = { VA: 'success', VC: 'info', NV: 'danger', AB: 'neutral', INC: 'warning' };

type Props = { statut: StatutResultat | null; parCompensation?: boolean };

/** Decision badge (mockup V32): always a text, its meaning in the tooltip of the legend. No result yet: « — ». */
export function BadgeDecision({ statut, parCompensation = false }: Props) {
  const { t } = useTranslation();
  if (!statut) return <>—</>;
  const code = codeDecision(statut, parCompensation);
  return (
    <span title={t(`e14.legende.${code}`)}>
      <StatusBadge tone={TONS[code]}>{t(`e14.codes.${code}`)}</StatusBadge>
    </span>
  );
}
