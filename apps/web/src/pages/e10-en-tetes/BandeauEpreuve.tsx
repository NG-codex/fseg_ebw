import type { Epreuve, Session } from '@fseg/contrats';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BadgeEtatSession } from '../../components/BadgeEtatSession';
import { Icon } from '../../components/Icon';
import { localized } from '../../i18n/formats';
import classes from './PageEnTetes.module.css';

type Props = {
  epreuve: Epreuve;
  session: Session | undefined;
  /** É-11: the "Anonymous entry" chip (no identity on the screen, invariant 3). */
  anonyme?: boolean;
  /** Further chips (range of numbers on É-10). */
  children?: ReactNode;
};

/**
 * Context of the épreuve as chips (v3 "Saisie des notes", mockup V29): session and semester, formations, matière,
 * then the session state. Shown above the entry, whether the épreuve comes from the selector or a direct link.
 */
export function BandeauEpreuve({ epreuve, session, anonyme = false, children }: Props) {
  const { t } = useTranslation();
  const semestre = t('contexte.semestreN', { n: epreuve.semestre });
  return (
    <section className="fseg-puces" aria-label={t('e10.bandeau.aria')}>
      <span className="fseg-puce">
        <Icon name="event_note" size={18} color="var(--fseg-primary)" />
        {session
          ? t('e10.bandeau.session', { session: t(`typesSession.${session.type}`), n: epreuve.semestre })
          : semestre}
      </span>
      {epreuve.formations.length > 0 && (
        <span className="fseg-puce">
          <Icon name="school" size={18} color="var(--fseg-primary)" />
          {epreuve.formations.join(', ')}
        </span>
      )}
      <span className="fseg-puce">
        <Icon name="menu_book" size={18} color="var(--fseg-primary)" />
        <span className={`fseg-code ${classes.puceCode}`}>{epreuve.codeMatiere}</span>
        {localized(epreuve.intitule, epreuve.intituleEn)}
      </span>
      {anonyme && (
        <span className="fseg-puce">
          <Icon name="visibility_off" size={18} color="var(--fseg-primary)" />
          {t('e11.puces.anonyme')}
        </span>
      )}
      {children}
      {session && <BadgeEtatSession etat={session.etat} />}
    </section>
  );
}
