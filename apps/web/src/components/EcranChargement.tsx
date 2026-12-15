import { useTranslation } from 'react-i18next';
import logoFaculte from '../assets/logo-fseg.png';
import logoUniversite from '../assets/logo-universite.jpeg';

/**
 * Start-up screen: the forest green of the sign-in screen, the two logos and a gold thread that runs while the
 * account is being checked. Same look as the screen written in index.html, shown before the application loads
 * (its styles are there too), so that nothing flashes between the two.
 */
export function EcranChargement() {
  const { t } = useTranslation();
  return (
    <div className="fseg-demarrage" role="status" aria-live="polite">
      <div className="fseg-demarrage-logos" aria-hidden="true">
        <img src={logoFaculte} alt="" />
        <img src={logoUniversite} alt="" />
      </div>
      <div className="fseg-demarrage-fil" aria-hidden="true">
        <span />
      </div>
      <p className="fseg-demarrage-texte">{t('gabarit.demarrage')}</p>
    </div>
  );
}
