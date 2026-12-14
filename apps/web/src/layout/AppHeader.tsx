import { NativeSelect } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useDeconnexion, useMoi } from '../api/moi';
import { APERCU } from '../apercu/apercu';
import { Icon } from '../components/Icon';
import { useAnnee } from '../context/annee';
import { localized } from '../i18n/formats';
import classes from './AppHeader.module.css';
import { LanguageSwitch } from './LanguageSwitch';
import { initiales, nomCourt } from './nomUtilisateur';

/** 64 px header: application name, academic year, FR | EN, user and profiles, sign-out. */
export function AppHeader() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: moi } = useMoi();
  const { annees, annee, label, select } = useAnnee();
  const deconnexion = useDeconnexion();

  return (
    <header className={classes.header}>
      <span className={classes.appName}>{t('gabarit.nomApplication')}</span>
      <div className={classes.right}>
        {annees.length > 1 ? (
          <NativeSelect
            aria-label={t('gabarit.anneeAcademique')}
            value={annee?.id ?? ''}
            onChange={(e) => select(e.currentTarget.value)}
            data={annees.map((a) => ({ value: a.id, label: t('gabarit.annee', { code: a.libelle }) }))}
            rightSection={<Icon name="expand_more" size={18} />}
            styles={{ input: { fontWeight: 600 } }}
          />
        ) : (
          label && <span className={classes.year}>{t('gabarit.annee', { code: label })}</span>
        )}
        <LanguageSwitch />
        <div className={classes.divider} aria-hidden="true" />
        {APERCU ? (
          <span className={classes.apercu}>{t('apercu.badge')}</span>
        ) : (
          moi && (
            <div className={classes.user}>
              <div className={classes.initials} aria-hidden="true">
                {initiales(moi)}
              </div>
              <div>
                <p className={classes.userName}>{nomCourt(moi)}</p>
                <p className={classes.profiles}>
                  {moi.profils.map((p) => localized(p.libelle, p.libelleEn)).join(' · ')}
                </p>
              </div>
            </div>
          )
        )}
        <button
          type="button"
          className={classes.signOut}
          onClick={() => deconnexion.mutate(undefined, { onSettled: () => navigate('/connexion') })}
        >
          <Icon name="logout" size={16} />
          <span>{t('gabarit.seDeconnecter')}</span>
        </button>
      </div>
    </header>
  );
}
