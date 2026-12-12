import type { AnomalieCalcul, SuiviSession } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { compterParCode, grouperAnomalies, lienCorrection } from './anomalies';
import classes from './suivi.module.css';

/** Lines shown before « … and n others ». */
const MAX_LIGNES = 5;

type Props = {
  sessionId: string;
  suivi: SuiviSession | undefined;
  anomalies: AnomalieCalcul[];
  /** The calculation was refused: « Calcul impossible : … » rather than « Anomalies détectées : … ». */
  refuse: boolean;
};

/** Anomalies returned by the engine, grouped per matière, each with a link to the correction screen (É-13). */
export function ListeAnomalies({ sessionId, suivi, anomalies, refuse }: Props) {
  const { t } = useTranslation();
  const epreuves = suivi?.completude.epreuves ?? [];
  const intitules = new Map(epreuves.map((e) => [e.code, `${e.code} – ${e.intitule}`]));
  const epreuveParCode = new Map(epreuves.map((e) => [e.code, e.epreuveId]));
  const resume = compterParCode(anomalies)
    .map(({ code, nombre }) => t(`e13.calcul.codes.${code}`, { count: nombre }))
    .join(', ');
  const groupes = grouperAnomalies(anomalies);
  return (
    <div role={refuse ? 'alert' : 'status'} className={classes.alerte}>
      <Icon name="warning" size={18} />
      <div className={classes.alerteCorps}>
        <span className={classes.alerteTitre}>
          {t(refuse ? 'e13.calcul.impossible' : 'e13.calcul.anomaliesTitre', { resume })}
        </span>
        {groupes.slice(0, MAX_LIGNES).map((g) => {
          const lien = lienCorrection(sessionId, g, epreuveParCode);
          return (
            <span key={`${g.code}-${g.codeMatiere ?? ''}`} className={classes.alerteLigne}>
              {t(`e13.calcul.detail.${g.code}`, {
                count: g.nombre,
                matiere: (g.codeMatiere && (intitules.get(g.codeMatiere) ?? g.codeMatiere)) || g.detail,
              })}
              {lien && <Link to={lien}>{t('e13.calcul.corriger')}</Link>}
            </span>
          );
        })}
        {groupes.length > MAX_LIGNES && (
          <span className={classes.alerteLigne}>
            {t('e13.calcul.etAutres', { count: groupes.length - MAX_LIGNES })}
          </span>
        )}
      </div>
    </div>
  );
}
