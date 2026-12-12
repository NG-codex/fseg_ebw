import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/Banner';
import classes from './PageEnTetes.module.css';
import type { Retour } from './useSaisieEnTete';

/**
 * Outcome of the last header (mockup V28): refusals (duplicate number, student already numbered) in red; saved
 * with a flag (not authorised, unknown matricule, outside the range) in orange or red (RG-39).
 */
export function RetourEnTete({ retour }: { retour: Retour | null }) {
  const { t } = useTranslation();
  if (!retour) return null;
  if (retour.type === 'refus')
    return (
      <Banner tone="danger" icon="block">
        {retour.messages.map((m) => (
          <span key={m} className={classes.ligneRetour}>
            {t('e10.retour.refus', { message: m })}
          </span>
        ))}
      </Banner>
    );
  if (retour.signalements.length === 0)
    return <Banner tone="success">{t('e10.retour.enregistre', { numero: retour.numeroAnonymat })}</Banner>;
  return (
    <>
      {retour.signalements.map((s) => (
        <Banner key={s} tone={s === 'MATRICULE_INCONNU' ? 'danger' : 'warning'}>
          {t(`e10.retour.${s}`, { numero: retour.numeroAnonymat, matricule: retour.matricule })}
        </Banner>
      ))}
    </>
  );
}
