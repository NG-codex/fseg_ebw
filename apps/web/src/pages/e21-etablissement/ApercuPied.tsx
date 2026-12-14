import type { TypeDocument } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../i18n/formats';
import classes from './Etablissement.module.css';
import type { ValeursEtablissement } from './valeursEtablissement';

type Element = keyof ValeursEtablissement['elementsPied'];
const ELEMENTS: Element[] = ['pagination', 'dateEdition', 'referenceCalcul', 'versionEntete', 'empreinte'];
const POSITIONS = ['GAUCHE', 'CENTRE', 'DROITE'] as const;

/**
 * Live preview of the footer of the chosen document type (criterion 10): common lines (French left and English
 * right, or centred), the notice of the type, then the automatic elements at their position.
 */
export function ApercuPied({
  v,
  type,
  version,
}: {
  v: ValeursEtablissement;
  type: TypeDocument;
  version: number | null;
}) {
  const { t } = useTranslation();
  const mention = v.mentionsPiedParType[type];
  const texte = (e: Element) => {
    switch (e) {
      case 'pagination':
        return t('e21.apercu.pied.pagination');
      case 'dateEdition':
        return t('e21.apercu.pied.dateEdition', { date: formatDate(new Date().toISOString()) });
      case 'referenceCalcul':
        return t('e21.apercu.pied.referenceCalcul');
      case 'versionEntete':
        return version ? t('e21.apercu.pied.versionEntete', { version }) : t('e21.apercu.pied.versionBrouillon');
      default:
        return t('e21.apercu.pied.empreinte');
    }
  };
  const en = v.lignesPiedFr.map((l, i) => v.lignesPiedEn[i]?.trim() || l);
  return (
    <div className={`${classes.page} ${classes.pagePied}`}>
      <div className={classes.zoneDocument} aria-hidden="true">
        <span className={classes.barre} />
        <span className={classes.barre} />
      </div>
      <div className={classes.pied}>
        {v.dispositionPied === 'DEUX_COLONNES' ? (
          <div className={classes.piedColonnes}>
            <div>
              {v.lignesPiedFr.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
            <div className={classes.piedDroite}>
              {en.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
          </div>
        ) : (
          <div className={classes.piedCentre}>
            {v.lignesPiedFr.map((l, i) => (
              <p key={i}>{en[i] && en[i] !== l ? `${l} · ${en[i]}` : l}</p>
            ))}
          </div>
        )}
        {mention && (mention.fr.trim() || mention.en.trim()) && (
          <div className={classes.mention}>
            {mention.fr.trim() && <p className={classes.mentionFr}>{mention.fr}</p>}
            {mention.en.trim() && <p className={classes.mentionEn}>{mention.en}</p>}
          </div>
        )}
        <div className={classes.elements}>
          {POSITIONS.map((p) => (
            <div key={p} className={classes[`element${p}`]}>
              {ELEMENTS.filter((e) => v.elementsPied[e].actif && v.elementsPied[e].position === p).map((e) => (
                <p key={e}>{texte(e)}</p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
