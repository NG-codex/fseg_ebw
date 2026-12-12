import { useTranslation } from 'react-i18next';
import { logoUrl } from '../../api/etablissement';
import classes from './Etablissement.module.css';
import type { ValeursEtablissement } from './valeursEtablissement';

const CARTOUCHE = ['cycle', 'specialite', 'niveau', 'semestre', 'session', 'annee'] as const;
const COLONNES = ['numero', 'matricule', 'nom', 'moyenne', 'decision'] as const;

function Logo({ reference, libelle }: { reference: string | null; libelle: string }) {
  const url = logoUrl(reference);
  return url ? (
    <img src={url} alt={libelle} className={classes.apercuLogo} />
  ) : (
    <span className={classes.apercuLogoVide} aria-hidden="true" />
  );
}

/**
 * Live preview of the header on a PV page (V04): French column left, logo(s) centre, English column right, or
 * logo · text · logo. Student data are not invented: the table and the box show neutral placeholders.
 * Lines wrap and are never cut (criterion 4).
 */
export function ApercuEntete({ v }: { v: ValeursEtablissement }) {
  const { t } = useTranslation();
  const fr = v.lignesEnteteFr.filter((l) => l.trim());
  const en = v.lignesEnteteFr.map((l, i) => v.lignesEnteteEn[i]?.trim() || l).filter((l) => l.trim());
  const logo = t('e21.apercu.logo');
  return (
    <div className={classes.page}>
      {v.disposition === 'TEXTE_LOGO_TEXTE' ? (
        <div className={classes.entete3}>
          <div className={classes.enteteColonne}>
            {fr.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
          <div className={classes.enteteLogos}>
            <Logo reference={v.logoCentre} libelle={logo} />
            {v.logoCentreSecond && (
              <>
                <span className={classes.filetVertical} aria-hidden="true" />
                <Logo reference={v.logoCentreSecond} libelle={logo} />
              </>
            )}
          </div>
          <div className={classes.enteteColonne}>
            {en.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        </div>
      ) : (
        <div className={classes.entete3}>
          <div className={classes.enteteLogos}>
            <Logo reference={v.logoGauche} libelle={logo} />
          </div>
          <div className={classes.enteteColonne}>
            {fr.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
            {en.map((l, i) => (
              <p key={`en-${i}`} className={classes.enteteAnglais}>
                {l}
              </p>
            ))}
          </div>
          <div className={classes.enteteLogos}>
            <Logo reference={v.logoDroit} libelle={logo} />
          </div>
        </div>
      )}
      {v.coordonneesEntete.trim() && <p className={classes.coordonnees}>{v.coordonneesEntete}</p>}
      <p className={classes.titrePv}>{t('e21.apercu.titrePv')}</p>
      <dl className={classes.cartouche}>
        {CARTOUCHE.map((c) => (
          <div key={c}>
            <dt>{t(`e21.apercu.cartouche.${c}`)}</dt>
            <dd>
              <span className={classes.barre} aria-hidden="true" />
            </dd>
          </div>
        ))}
      </dl>
      <table className={classes.tableApercu} aria-label={t('e21.apercu.tableau')}>
        <thead>
          <tr>
            {COLONNES.map((c) => (
              <th key={c} scope="col">
                {t(`e21.apercu.colonnes.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((r) => (
            <tr key={r}>
              {COLONNES.map((c) => (
                <td key={c}>
                  <span className={classes.barre} aria-hidden="true" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
