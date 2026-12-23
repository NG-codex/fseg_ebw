import type { Session } from '@fseg/contrats';
import { Select } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import type { FiltresResultats } from '../e14-resultats/useFiltresResultats';
import classes from './seance.module.css';

type Props = {
  filtres: FiltresResultats;
  /** Sessions open to the jury, plus the session shown when it is not (so that the list names it). */
  sessions: Session[];
  sessionId: string | undefined;
};

/**
 * Filters of É-15: the session (only those open to the jury), then the formation, the UE and the matière whose PV
 * is shown. « All the matières of the UE » shows the UE (F-30), for a decision on a UE.
 */
export function FiltresJury({ filtres, sessions, sessionId }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const libelle = useLibelleSession();
  const { formations, formation, ues, ueOption, matieres, matiere, vues } = filtres;
  return (
    <div role="group" aria-label={t('e15.filtres.aria')} className={classes.filtres}>
      <Select
        aria-label={t('e15.filtres.session')}
        placeholder={t('e15.filtres.choisirSession')}
        w={230}
        value={sessionId ?? null}
        data={sessions.map((s) => ({ value: s.id, label: libelle.court(s) }))}
        onChange={(id) => id && navigate(`/sessions/${id}/jury`)}
        allowDeselect={false}
      />
      {sessionId && (
        <>
          <Select
            aria-label={t('e15.filtres.formation')}
            placeholder={t('e15.filtres.formation')}
            w={180}
            value={formation?.id ?? null}
            data={formations.map((f) => ({ value: f.id, label: f.libelle }))}
            onChange={filtres.choisirFormation}
            allowDeselect={false}
          />
          <Select
            aria-label={t('e15.filtres.ue')}
            placeholder={t('e15.filtres.ue')}
            w={260}
            value={ueOption?.id ?? null}
            data={ues.map((u) => ({ value: u.id, label: u.libelle }))}
            onChange={filtres.choisirUe}
            allowDeselect={false}
          />
          <Select
            aria-label={t('e15.filtres.matiere')}
            placeholder={t('e15.filtres.matiere')}
            w={260}
            value={matiere?.id ?? (vues.includes('ue') ? '' : null)}
            data={[
              ...(vues.includes('ue') ? [{ value: '', label: t('e15.filtres.toutesMatieres') }] : []),
              ...matieres.map((m) => ({ value: m.id, label: m.libelle })),
            ]}
            onChange={(id) => filtres.choisirMatiere(id || null)}
            allowDeselect={false}
          />
        </>
      )}
    </div>
  );
}
