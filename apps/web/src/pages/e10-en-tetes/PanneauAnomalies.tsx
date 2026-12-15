import type { Epreuve } from '@fseg/contrats';
import { Tooltip, UnstyledButton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { anomaliesEpreuve } from './controlesEnTete';
import classes from './PageEnTetes.module.css';

export type TypeAnomalie = 'sansEnTete' | 'sansAutorisation' | 'nonRattaches';

type Props = {
  epreuve: Epreuve;
  /** The detail of a list is built from the correspondence, served to the control right only (F-20 V). */
  controle: boolean;
  onOuvrir: (type: TypeAnomalie) => void;
};

const STYLES: Record<TypeAnomalie, string | undefined> = {
  sansEnTete: classes.anomalie,
  sansAutorisation: classes.anomalieAlerte,
  nonRattaches: classes.anomalieDanger,
};

/**
 * "Anomalies and remaining headers" (mockup V28), counted from the épreuve. The lists of copies without
 * authorisation and of unlinked headers open for the control right; the server serves no list of the students
 * without a header: that button stays disabled. A list is tinted only when it holds something (v3: one salient thing).
 */
export function PanneauAnomalies({ epreuve, controle, onOuvrir }: Props) {
  const { t } = useTranslation();
  const nombres = anomaliesEpreuve(epreuve);
  const types: TypeAnomalie[] = ['sansEnTete', 'sansAutorisation', 'nonRattaches'];
  return (
    <section className={classes.carte} aria-label={t('e10.anomalies.titre')}>
      <h2 className={classes.carteTitreTexte}>{t('e10.anomalies.titre')}</h2>
      {types.map((type) => {
        const raison =
          type === 'sansEnTete' ? t('e10.anomalies.listeIndisponible') : controle ? null : t('e10.anomalies.reserve');
        return (
          <Tooltip key={type} label={raison} disabled={!raison} multiline maw={300}>
            <UnstyledButton
              className={nombres[type] > 0 ? STYLES[type] : classes.anomalie}
              onClick={() => !raison && onOuvrir(type)}
              aria-disabled={!!raison}
              data-disabled={raison ? true : undefined}
            >
              <span>{t(`e10.anomalies.${type}`, { n: nombres[type] })}</span>
              <Icon name="chevron_right" size={20} />
            </UnstyledButton>
          </Tooltip>
        );
      })}
    </section>
  );
}
