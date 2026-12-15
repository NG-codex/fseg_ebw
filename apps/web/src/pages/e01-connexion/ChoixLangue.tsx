import { useTranslation } from 'react-i18next';
import { useChangerLangue } from '../../api/moi';
import classes from './ChoixLangue.module.css';

const LANGUES = [
  { code: 'fr', texte: 'FR' },
  { code: 'en', texte: 'EN' },
] as const;

/**
 * FR | EN switch offered before signing in (criterion 6), on the forest green: immediate, remembered on the
 * workstation; once signed in, the language stored in the account prevails.
 */
export function ChoixLangue() {
  const { t, i18n } = useTranslation();
  const changerLangue = useChangerLangue();
  return (
    <div className={classes.groupe} role="group" aria-label={t('gabarit.selecteurLangue')}>
      {LANGUES.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={i18n.language === l.code}
          className={classes.langue}
          onClick={() => changerLangue.mutate(l.code)}
        >
          {l.texte}
        </button>
      ))}
    </div>
  );
}
