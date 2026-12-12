import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import classes from './e27.module.css';

/** Steps of the loading (V50, V51): upload › analysis › application; done steps are ticked. */
export function Etapes({ etape }: { etape: 1 | 2 | 3 }) {
  const { t } = useTranslation();
  const noms = [t('e27.etapes.depot'), t('e27.etapes.analyse'), t('e27.etapes.application')];
  return (
    <ol className={classes.etapes} aria-label={t('e27.etapes.libelle')}>
      {noms.map((nom, i) => {
        const n = i + 1;
        const etat = n < etape ? 'faite' : n === etape ? 'courante' : 'aVenir';
        return (
          <Fragment key={nom}>
            {i > 0 && (
              <li aria-hidden="true" className={classes.etapeSeparateur}>
                ›
              </li>
            )}
            <li className={classes.etape} data-etat={etat} aria-current={etat === 'courante' ? 'step' : undefined}>
              <span className={classes.etapeNumero}>{etat === 'faite' ? <Icon name="check" size={14} /> : n}</span>
              {nom}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
