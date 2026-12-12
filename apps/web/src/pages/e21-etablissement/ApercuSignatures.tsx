import type { TypeDocument } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import classes from './Etablissement.module.css';
import type { ValeursEtablissement } from './valeursEtablissement';

/** Live preview of the signature blocks of a document type (V05): quality in both languages, name, stamp area. */
export function ApercuSignatures({ v, type }: { v: ValeursEtablissement; type: TypeDocument }) {
  const { t } = useTranslation();
  const signataires = v.signataires[type] ?? [];
  return (
    <div className={`${classes.page} ${classes.pagePied}`}>
      <div className={classes.zoneDocument} aria-hidden="true">
        <span className={classes.barre} />
        <span className={classes.barre} />
      </div>
      {signataires.length === 0 ? (
        <p className={classes.aide}>{t('e21.signataires.aucun')}</p>
      ) : (
        <div className={classes.signatures}>
          {signataires.map((s, i) => (
            <div key={i} className={classes.signature}>
              <p className={classes.qualite}>{s.qualite}</p>
              {s.qualiteEn && <p className={classes.qualiteEn}>{s.qualiteEn}</p>}
              <p className={classes.nomSignataire}>{s.nom ?? ''}</p>
            </div>
          ))}
        </div>
      )}
      <div className={classes.cachet}>
        <Icon name="verified" size={18} />
        <span>{t('e21.signataires.cachet')}</span>
      </div>
      {v.lignesPiedFr.length > 0 && <p className={classes.coordonnees}>{v.lignesPiedFr.join(' · ')}</p>}
    </div>
  );
}
