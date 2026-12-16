import { useTranslation } from 'react-i18next';
import { BadgesSignalement } from './BadgesSignalement';
import classes from './PageEnTetes.module.css';
import type { EnTeteRecent } from './useSaisieEnTete';

/**
 * Last headers typed on this workstation (header operator): the number and its flags only. The cumulative
 * number ↔ student list is reserved to the control right (criteria 1 and 9).
 */
export function DerniersEnTetes({ recents }: { recents: EnTeteRecent[] }) {
  const { t } = useTranslation();
  return (
    <section className={classes.carte} aria-label={t('e10.derniers.titre')}>
      <header className={classes.carteEntete}>
        <h2 className={classes.carteTitreTexte}>{t('e10.derniers.titre')}</h2>
        <span className={classes.aide}>{t('e10.derniers.aideOperateur')}</span>
      </header>
      {recents.length === 0 ? (
        <p className={classes.vide}>{t('e10.derniers.vide')}</p>
      ) : (
        <table className={classes.table}>
          <thead>
            <tr>
              <th>{t('e10.colonnes.anonymat')}</th>
              <th>{t('e10.colonnes.signalement')}</th>
            </tr>
          </thead>
          <tbody>
            {recents.map((r) => (
              <tr key={r.numeroAnonymat}>
                <td className={`fseg-code ${classes.numero}`}>{r.numeroAnonymat}</td>
                <td>
                  <BadgesSignalement signalements={r.signalements} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
