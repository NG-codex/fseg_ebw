import { Checkbox } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import classes from './Editions.module.css';

type Props = { checked: boolean; onChange: (v: boolean) => void; raison: string | null };

/**
 * « Édition définitive » (F-36 V, PV and transcripts): removes the PROVISOIRE watermark, archives the document with
 * its fingerprint. Shown disabled with its reason when the session state does not allow it (criterion 4).
 */
export function CaseDefinitif({ checked, onChange, raison }: Props) {
  const { t } = useTranslation();
  return (
    <div className={classes.definitif}>
      <div className={classes.definitifBox}>
        <Checkbox
          checked={checked && !raison}
          onChange={(e) => onChange(e.currentTarget.checked)}
          disabled={!!raison}
          color="forest"
          label={<span className={classes.definitifTitre}>{t('e17.definitif.titre')}</span>}
          description={<span className={classes.definitifAide}>{raison ?? t('e17.definitif.aide')}</span>}
        />
      </div>
    </div>
  );
}
