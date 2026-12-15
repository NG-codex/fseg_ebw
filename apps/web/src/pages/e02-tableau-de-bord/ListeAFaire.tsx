import type { Carte } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { formatNumber } from '../../i18n/formats';
import { lienCarte, menuCarte } from './liensCartes';
import classes from './TableauDeBord.module.css';

/**
 * "To do" (É-02): one line per card served for the account's rights (criterion 1), its count, its label in the
 * plural of the count and the screen where it is handled; the whole line opens that screen with its filters. A card
 * at 0 is never served (criterion 3): nothing pending says so.
 */
export function ListeAFaire({ cartes }: { cartes: Carte[] }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="e02-a-faire" className={classes.colonne}>
      <h2 id="e02-a-faire" className={`fseg-titre ${classes.titreSection}`}>
        {t('e02.aFaire')}
        {cartes.length > 0 && <small>{t('e02.sujets', { count: cartes.length })}</small>}
      </h2>
      <div className={classes.carte}>
        {cartes.length === 0 ? (
          <EmptyState icon="task_alt" title={t('tableau.vide')} />
        ) : (
          <ul className={classes.aFaire}>
            {cartes.map((carte) => (
              <li key={carte.code}>
                <LigneAFaire carte={carte} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function LigneAFaire({ carte }: { carte: Carte }) {
  const { t } = useTranslation();
  const libelle = t(`e02.cartes.${carte.code}`, { count: carte.compteur });
  const menu = menuCarte(carte);
  const lien = lienCarte(carte);
  const contenu = (
    <>
      <span className={`fseg-titre ${classes.nombre}`}>{formatNumber(carte.compteur)}</span>
      <span>
        <span className={classes.quoi}>{libelle}</span>
        {menu && <span className={classes.ou}>{t(menu)}</span>}
      </span>
      {lien && (
        <span className={classes.aller}>
          {t('e02.ouvrir')}
          <Icon name="chevron_right" size={18} />
        </span>
      )}
    </>
  );
  return lien ? (
    <Link
      to={lien}
      className={classes.ligne}
      aria-label={t('e02.ouvrirCarte', { libelle: `${formatNumber(carte.compteur)} ${libelle}` })}
    >
      {contenu}
    </Link>
  ) : (
    <div className={classes.ligne}>{contenu}</div>
  );
}
