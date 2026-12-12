import type { Programme } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { formatDate } from '../../i18n/formats';
import classes from './e22.module.css';
import { etatProgramme, syntheseProgramme } from './programme';

/** Summary banner of the programme (V26): matières to sit by level, exemptions, state of the validation. */
export function SyntheseProgramme({ programme }: { programme: Programme }) {
  const { t } = useTranslation();
  const s = syntheseProgramme(programme);
  const etat = etatProgramme(programme);
  const detail =
    s.parNiveau.length > 1
      ? ` (${s.parNiveau.map((n) => t('e22.synthese.enNiveau', { n: n.n, niveau: n.code })).join(', ')})`
      : '';
  return (
    <div className={classes.synthese} role="status">
      <span className={classes.syntheseTexte}>
        <Icon name="fact_check" size={20} />
        {t('e22.synthese.aComposer', { count: s.aComposer })}
        {detail} · {t('e22.synthese.dispenses', { count: s.dispenses })}
      </span>
      <span className={classes.puce}>
        {etat === 'VALIDE'
          ? programme.valideLe
            ? t('e22.synthese.valide', { date: formatDate(programme.valideLe), auteur: programme.validePar ?? '' })
            : t('e22.synthese.utilisable')
          : etat === 'A_VALIDER'
            ? t('e22.synthese.aValider')
            : t('e22.synthese.aGenerer')}
      </span>
    </div>
  );
}
