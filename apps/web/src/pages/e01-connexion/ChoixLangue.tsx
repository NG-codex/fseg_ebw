import { useTranslation } from 'react-i18next';
import { useChangerLangue } from '../../api/moi';
import classes from './ChoixLangue.module.css';

const LANGUES = [
  { code: 'fr', texte: 'FR' },
  { code: 'en', texte: 'EN' },
] as const;

/**
 * FR | EN switch offered before signing in (criterion 6): immediate, remembered on the workstation; once signed
 * in, the language stored in the account prevails. `sombre`: on the forest green of the sign-in screen (V01).
 */
export function ChoixLangue({ variante }: { variante: 'sombre' | 'clair' }) {
  const { t, i18n } = useTranslation();
  const changerLangue = useChangerLangue();
  return (
    <div className={`${classes.groupe} ${classes[variante]}`} role="group" aria-label={t('gabarit.selecteurLangue')}>
      {LANGUES.map((l, i) => (
        <span key={l.code} className={classes.element}>
          {i > 0 && (
            <span className={classes.barre} aria-hidden="true">
              |
            </span>
          )}
          <button
            type="button"
            lang={l.code}
            aria-pressed={i18n.language === l.code}
            className={`${classes.langue} ${i18n.language === l.code ? classes.active : ''}`}
            onClick={() => changerLangue.mutate(l.code)}
          >
            {l.texte}
          </button>
        </span>
      ))}
    </div>
  );
}
