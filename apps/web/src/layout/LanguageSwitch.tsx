import { useTranslation } from 'react-i18next';
import { useChangerLangue } from '../api/moi';
import classes from './AppHeader.module.css';

const LANGUAGES = [
  { code: 'fr', text: 'FR' },
  { code: 'en', text: 'EN' },
] as const;

/** Compact FR | EN switch: immediate, without reload or loss of input. */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation();
  const changerLangue = useChangerLangue();
  return (
    <div className={classes.languages} role="group" aria-label={t('gabarit.selecteurLangue')}>
      {LANGUAGES.map((l, i) => (
        <span key={l.code} style={{ display: 'contents' }}>
          {i > 0 && (
            <span className={classes.bar} aria-hidden="true">
              |
            </span>
          )}
          <button
            type="button"
            lang={l.code}
            aria-pressed={i18n.language === l.code}
            className={`${classes.language} ${i18n.language === l.code ? classes.languageActive : ''}`}
            onClick={() => changerLangue.mutate(l.code)}
          >
            {l.text}
          </button>
        </span>
      ))}
    </div>
  );
}
