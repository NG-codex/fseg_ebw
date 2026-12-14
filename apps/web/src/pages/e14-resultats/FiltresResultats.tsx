import { SegmentedControl, Select } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { formatCredits } from './format';
import classes from './resultats.module.css';
import type { FiltresResultats as Filtres } from './useFiltresResultats';

/**
 * Filter card of É-14 (mockup V32): formation, UE, matière, and view by matière / UE / semester. The session is
 * chosen here when the page is opened from the menu (/resultats) and the account can list the sessions.
 */
export function FiltresResultats({ filtres, sessionId }: { filtres: Filtres; sessionId: string | undefined }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const libelle = useLibelleSession();
  const { sessions, formations, formation, ues, ueOption, matieres, matiere, vues, vue } = filtres;
  return (
    <section aria-label={t('e14.filtres.aria')} className={classes.filtres}>
      {(!sessionId || sessions.length > 0) && (
        <Select
          className={classes.filtre}
          label={t('e14.filtres.session')}
          placeholder={t('e14.filtres.choisirSession')}
          w={190}
          value={sessionId ?? null}
          data={sessions.map((s) => ({ value: s.id, label: libelle.court(s) }))}
          onChange={(id) => id && navigate(`/sessions/${id}/resultats`)}
          allowDeselect={false}
        />
      )}
      {sessionId && (
        <>
          <Select
            className={classes.filtre}
            label={t('e14.filtres.formation')}
            w={160}
            value={formation?.id ?? null}
            data={formations.map((f) => ({ value: f.id, label: f.libelle }))}
            onChange={filtres.choisirFormation}
            allowDeselect={false}
          />
          {vue !== 'semestre' && (
            <Select
              className={classes.filtre}
              label={t('e14.filtres.ue')}
              w={300}
              value={ueOption?.id ?? null}
              data={ues.map((u) => ({
                value: u.id,
                label: u.credits
                  ? t('e14.filtres.ueOption', { libelle: u.libelle, credits: formatCredits(u.credits) })
                  : u.libelle,
              }))}
              onChange={filtres.choisirUe}
              allowDeselect={false}
            />
          )}
          {vue !== 'semestre' && (
            <Select
              className={classes.filtre}
              label={t('e14.filtres.matiere')}
              w={230}
              value={matiere?.id ?? (vues.includes('ue') ? '' : null)}
              data={[
                ...(vues.includes('ue') ? [{ value: '', label: t('e14.filtres.toutesMatieres') }] : []),
                ...matieres.map((m) => ({ value: m.id, label: m.libelle })),
              ]}
              onChange={(id) => filtres.choisirMatiere(id || null)}
              allowDeselect={false}
            />
          )}
          {vues.length > 1 && (
            <SegmentedControl
              className={classes.mode}
              color="forest"
              aria-label={t('e14.filtres.vue')}
              value={vue}
              onChange={(v) => filtres.choisirVue(v as typeof vue)}
              data={vues.map((v) => ({ value: v, label: t(`e14.vues.${v}`) }))}
            />
          )}
        </>
      )}
    </section>
  );
}
