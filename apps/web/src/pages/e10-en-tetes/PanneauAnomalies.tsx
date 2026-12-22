import { Tooltip, UnstyledButton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import classes from './PageEnTetes.module.css';

export type TypeAnomalie = 'sansEnTete' | 'sansAutorisation' | 'nonRattaches';

type Props = {
  /** Number of each list (`anomaliesEpreuve`). */
  nombres: Record<TypeAnomalie, number>;
  /** The detail of two lists is built from the correspondence, served to the control right only (F-20 V). */
  controle: boolean;
  /** Header rights (F-20): the list of the expected students without a header opens; it holds no anonymity number. */
  lireSansEnTete: boolean;
  onOuvrir: (type: TypeAnomalie) => void;
};

const STYLES: Record<TypeAnomalie, string | undefined> = {
  sansEnTete: classes.anomalie,
  sansAutorisation: classes.anomalieAlerte,
  nonRattaches: classes.anomalieDanger,
};

/**
 * "Anomalies and remaining headers" (mockup V28). The students without a header open for anyone in charge of the
 * headers (`GET /epreuves/{id}/sans-en-tete`); the copies without authorisation and the unlinked headers open for
 * the control right. A list is tinted only when it holds something (v3: one salient thing).
 */
export function PanneauAnomalies({ nombres, controle, lireSansEnTete, onOuvrir }: Props) {
  const { t } = useTranslation();
  const types: TypeAnomalie[] = ['sansEnTete', 'sansAutorisation', 'nonRattaches'];
  return (
    <section className={classes.carte} aria-label={t('e10.anomalies.titre')}>
      <h2 className={classes.carteTitreTexte}>{t('e10.anomalies.titre')}</h2>
      {types.map((type) => {
        const raison =
          type === 'sansEnTete'
            ? lireSansEnTete
              ? null
              : t('e10.anomalies.reserveEnTetes')
            : controle
              ? null
              : t('e10.anomalies.reserve');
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
