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
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={i18n.language === l.code}
          className={classes.language}
          onClick={() => changerLangue.mutate(l.code)}
        >
          {l.text}
        </button>
      ))}
    </div>
  );
}
