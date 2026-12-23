import { NativeSelect } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useTableauDeBord } from '../api/tableauDeBord';
import { APERCU } from '../apercu/apercu';
import { etapesCycle, rangDansCycle, sessionCourante } from '../components/cycleSession';
import { Icon } from '../components/Icon';
import { useAnnee } from '../context/annee';
import classes from './AppHeader.module.css';
import { Cloche } from './Cloche';
import { LanguageSwitch } from './LanguageSwitch';
import { RechercheRapide } from './RechercheRapide';

/** 64 px header (v3): academic year (a choice when there are several), the session the year is at, quick search, FR | EN. */
export function AppHeader() {
  const { t } = useTranslation();
  const { annees, annee, label, select } = useAnnee();

  return (
    <header className={classes.header}>
      {annees.length > 1 ? (
        <NativeSelect
          aria-label={t('gabarit.anneeAcademique')}
          value={annee?.id ?? ''}
          onChange={(e) => select(e.currentTarget.value)}
          data={annees.map((a) => ({ value: a.id, label: a.libelle }))}
          leftSection={<Icon name="calendar_month" size={18} color="var(--fseg-primary)" />}
          rightSection={<Icon name="expand_more" size={18} />}
          classNames={{ input: classes.annee }}
        />
      ) : (
        label && (
          <span className={`${classes.annee} ${classes.anneeFixe}`} aria-label={t('gabarit.anneeAcademique')}>
            <Icon name="calendar_month" size={18} color="var(--fseg-primary)" />
            {label}
          </span>
        )
      )}
      <SessionEnCours anneeId={annee?.id} />
      <div className={classes.droite}>
        {APERCU && <span className={classes.apercu}>{t('apercu.badge')}</span>}
        <RechercheRapide />
        <Cloche />
        <LanguageSwitch />
      </div>
    </header>
  );
}

/** Session the year is at (same data as É-02), with the steps of its cycle as dots. */
function SessionEnCours({ anneeId }: { anneeId: string | undefined }) {
  const { t } = useTranslation();
  const { data } = useTableauDeBord(anneeId);
  const session = sessionCourante(data?.sessions ?? []);
  if (!session) return null;
  const rang = rangDansCycle(session);
  return (
    <p className={classes.session}>
      <span className={classes.pastille} aria-hidden="true" />
      <span>
        {t('gabarit.sessionEnCours', {
          session: t(`typesSession.${session.type}`),
          semestre: session.semestre,
          etat: t(`etatsSession.${session.etat}`, { defaultValue: session.etat }),
        })}
      </span>
      <span className={classes.etapes} aria-hidden="true">
        {etapesCycle(session.type).map((etat, i) => (
          <span key={etat} className={i < rang ? classes.fait : i === rang ? classes.ici : undefined} />
        ))}
      </span>
    </p>
  );
}
