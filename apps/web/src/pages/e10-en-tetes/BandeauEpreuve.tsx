import type { Epreuve, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { BadgeEtatSession } from '../../components/BadgeEtatSession';
import { Icon } from '../../components/Icon';
import { localized } from '../../i18n/formats';
import classes from './PageEnTetes.module.css';

/**
 * Context band of an épreuve opened by a direct link (mockup V29): matière – UE – formations – semester – session,
 * with the session state (BandeauContexte of the common frame).
 */
export function BandeauEpreuve({ epreuve, session }: { epreuve: Epreuve; session: Session | undefined }) {
  const { t } = useTranslation();
  const parts = [
    `${epreuve.codeMatiere} ${localized(epreuve.intitule, epreuve.intituleEn)}`,
    t('e10.bandeau.ue', { code: epreuve.ue }),
    epreuve.formations.join(', '),
    t('contexte.semestreN', { n: epreuve.semestre }),
    session ? t(`typesSession.${session.type}`) : null,
  ].filter(Boolean);
  return (
    <section className={classes.bandeau} aria-label={t('e10.bandeau.aria')}>
      <div className={classes.bandeauTexte}>
        <Icon name="menu_book" size={22} color="var(--fseg-primary)" />
        <span>{parts.join(' – ')}</span>
      </div>
      {session && <BadgeEtatSession etat={session.etat} />}
    </section>
  );
}
