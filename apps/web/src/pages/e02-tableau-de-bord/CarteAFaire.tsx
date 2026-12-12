import type { Carte } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { formatNumber } from '../../i18n/formats';
import { lienCarte } from './liensCartes';
import classes from './TableauDeBord.module.css';

/** "To do" card (V03): count, label in the plural of the count, link to the target screen with its filters. */
export function CarteAFaire({ carte }: { carte: Carte }) {
  const { t } = useTranslation();
  const libelle = t(`e02.cartes.${carte.code}`, { count: carte.compteur });
  const lien = lienCarte(carte);
  return (
    <article className={classes.carte}>
      <div className={classes.carteCorps}>
        <span className={classes.nombre}>{formatNumber(carte.compteur)}</span>
        <p className={classes.libelle}>{libelle}</p>
      </div>
      {lien && (
        <footer className={classes.cartePied}>
          <Link
            to={lien}
            className={classes.lien}
            aria-label={t('e02.ouvrirCarte', { libelle: `${carte.compteur} ${libelle}` })}
          >
            <span>{t('e02.ouvrir')}</span>
            <Icon name="arrow_forward" size={18} />
          </Link>
        </footer>
      )}
    </article>
  );
}
