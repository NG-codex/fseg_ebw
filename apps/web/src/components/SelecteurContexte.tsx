import type { Session } from '@fseg/contrats';
import { Select } from '@mantine/core';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormations, useMaquette, useSessions } from '../api/referentiel';
import { useAnnee } from '../context/annee';
import { localized } from '../i18n/formats';
import { BadgeEtatSession } from './BadgeEtatSession';
import { formationLabel } from './formationLabel';
import { Icon } from './Icon';
import classes from './SelecteurContexte.module.css';
import { RechercheContexte } from './RechercheContexte';
import { useContextSelection, type ContextSelection } from './useContextSelection';

type Depth = 'formation' | 'semestre' | 'ue' | 'matiere';

type Props = {
  /** Last level to choose: formation, semestre, UE or matière. */
  depth?: Depth;
  /** Shows the list of sessions of the semester. */
  withSession?: boolean;
  /** Status text right of each matière in the list ("302 copies · 115 without a mark"). */
  matiereStatus?: (matiereId: string) => ReactNode;
};

const RECENT_KEY = 'fseg.contexte.recents';
type Recent = { label: string; selection: ContextSelection };

/**
 * Common context selector (mockup V45), placed under the title of working screens: search for a UE or a
 * matière by code or title, cascading lists (cycle, niveau, spécialité, semestre, UE, matière, session) whose
 * single value is deduced automatically (gold bolt), breadcrumb, session state, recent contexts. The
 * selection is reflected in the address.
 */
export function SelecteurContexte({ depth = 'matiere', withSession = false, matiereStatus }: Props) {
  const { t } = useTranslation();
  const { annee } = useAnnee();
  const { selection, select } = useContextSelection();
  const { data: formations = [] } = useFormations(annee?.id);
  const { data: maquette } = useMaquette(selection.formation);
  const ues = useMemo(() => maquette?.ues ?? [], [maquette]);
  const { data: sessions = [] } = useSessions(annee?.id, withSession);

  // Cycles and levels are known by their code (the formation carries them as labels, without identifier).
  const formation = formations.find((f) => f.id === selection.formation);
  const [cycleCode, setCycleCode] = useState<string | undefined>(formation?.cycle.code);
  const [niveauCode, setNiveauCode] = useState<string | undefined>(formation?.niveau.code);
  useEffect(() => {
    if (formation) {
      setCycleCode(formation.cycle.code);
      setNiveauCode(formation.niveau.code);
    }
  }, [formation]);

  const cycles = uniqueByCode(formations.map((f) => f.cycle));
  const currentCycle = cycleCode ?? (cycles.length === 1 ? cycles[0]!.code : undefined);
  const niveaux = uniqueByCode(formations.filter((f) => f.cycle.code === currentCycle).map((f) => f.niveau)).sort(
    (a, b) => a.ordre - b.ordre,
  );
  const currentNiveau = niveauCode ?? (niveaux.length === 1 ? niveaux[0]!.code : undefined);
  const formationsOfNiveau = formations.filter((f) => f.cycle.code === currentCycle && f.niveau.code === currentNiveau);
  const semestres = [...new Set(ues.map((u) => u.semestre))].sort();
  const uesOfSemestre = ues.filter((u) => u.semestre === selection.semestre);
  const ue = ues.find((u) => u.id === selection.ue);
  const matieres = useMemo(() => ue?.matieres ?? [], [ue]);
  const sessionsOfSemestre = sessions.filter((s) => s.semestre === selection.semestre);

  // A single possible value is deduced and selected automatically (gold bolt).
  useEffect(() => {
    if (!selection.formation && formationsOfNiveau.length === 1) select({ formation: formationsOfNiveau[0]!.id });
    else if (selection.formation && !selection.semestre && semestres.length === 1 && depth !== 'formation')
      select({ semestre: semestres[0] });
    else if (
      selection.semestre &&
      !selection.ue &&
      uesOfSemestre.length === 1 &&
      (depth === 'ue' || depth === 'matiere')
    )
      select({ ue: uesOfSemestre[0]!.id });
    else if (selection.ue && !selection.matiere && matieres.length === 1 && depth === 'matiere')
      select({ matiere: matieres[0]!.id });
    if (withSession && selection.semestre && !selection.session && sessionsOfSemestre.length === 1)
      select({ session: sessionsOfSemestre[0]!.id }, false);
  }, [
    selection,
    formationsOfNiveau,
    semestres,
    uesOfSemestre,
    matieres,
    sessionsOfSemestre,
    depth,
    withSession,
    select,
  ]);

  const matiere = matieres.find((m) => m.id === selection.matiere);
  const session = sessions.find((s) => s.id === selection.session);

  // Remembers the complete context among the recent ones.
  useEffect(() => {
    const complete =
      depth === 'matiere' ? matiere : depth === 'ue' ? ue : depth === 'semestre' ? selection.semestre : formation;
    if (!complete || !formation) return;
    const label = [
      matiere?.code ?? ue?.code ?? formationLabel(formation),
      selection.semestre ? `S${selection.semestre}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const recents = readRecents().filter((r) => r.label !== label);
    localStorage.setItem(RECENT_KEY, JSON.stringify([{ label, selection }, ...recents].slice(0, 5)));
  }, [selection, formation, ue, matiere, depth]);

  const options = (items: { id: string; text: string }[]) => items.map((i) => ({ value: i.id, label: i.text }));
  const list = (
    label: string,
    value: string | undefined,
    data: { value: string; label: string }[],
    onChoose: (v: string) => void,
    width = 120,
  ) => {
    const deduced = data.length === 1;
    return (
      <div className={classes.list}>
        <span className={classes.label}>
          <span>{label}</span>
          {deduced && value && (
            <span title={t('contexte.deduit')}>
              <Icon name="bolt" size={13} color="var(--fseg-gold-accent)" />
            </span>
          )}
        </span>
        <Select
          size="xs"
          aria-label={label}
          placeholder={t('contexte.choisir')}
          value={value ?? null}
          data={data}
          disabled={data.length === 0}
          onChange={(v) => v && onChoose(v)}
          w={width}
          rightSection={<Icon name="expand_more" size={16} color="var(--fseg-ink-secondary)" />}
          styles={{
            input: deduced
              ? { background: 'var(--fseg-surface-muted)', color: 'var(--fseg-ink-secondary)' }
              : { fontWeight: 600 },
          }}
          comboboxProps={{ withinPortal: true }}
        />
      </div>
    );
  };

  const crumbs: { text: string; selection: ContextSelection }[] = [];
  if (formation) {
    crumbs.push({ text: localized(formation.cycle.libelle, formation.cycle.libelleEn), selection: {} });
    crumbs.push({ text: formation.niveau.code, selection: {} });
    crumbs.push({ text: formation.specialite?.code ?? formation.filiere.code, selection: { formation: formation.id } });
  }
  if (selection.semestre)
    crumbs.push({
      text: t('contexte.semestreN', { n: selection.semestre }),
      selection: { formation: selection.formation, semestre: selection.semestre },
    });
  if (ue)
    crumbs.push({
      text: ue.code,
      selection: { formation: selection.formation, semestre: selection.semestre, ue: ue.id },
    });
  if (matiere) crumbs.push({ text: matiere.code, selection });
  if (session) crumbs.push({ text: t(`typesSession.${session.type}`), selection });

  const recents = readRecents();

  return (
    <div className={classes.stack}>
      <div className={classes.band}>
        <RechercheContexte
          formations={formations}
          enabled={depth === 'ue' || depth === 'matiere'}
          onChoose={(c) => select(c)}
        />
        <div className={classes.lists}>
          {list(
            t('contexte.cycle'),
            currentCycle,
            options(cycles.map((c) => ({ id: c.code, text: localized(c.libelle, c.libelleEn) }))),
            (v) => {
              setCycleCode(v);
              setNiveauCode(undefined);
              select({ formation: undefined });
            },
            130,
          )}
          {list(
            t('contexte.niveau'),
            currentNiveau,
            options(niveaux.map((n) => ({ id: n.code, text: n.code }))),
            (v) => {
              setNiveauCode(v);
              select({ formation: undefined });
            },
            90,
          )}
          {list(
            t('contexte.specialite'),
            selection.formation,
            options(formationsOfNiveau.map((f) => ({ id: f.id, text: f.specialite?.code ?? f.filiere.code }))),
            (v) => select({ formation: v }),
            110,
          )}
          {depth !== 'formation' &&
            list(
              t('contexte.semestre'),
              selection.semestre ? String(selection.semestre) : undefined,
              semestres.map((s) => ({ value: String(s), label: String(s) })),
              (v) => select({ semestre: Number(v) }),
              90,
            )}
          {(depth === 'ue' || depth === 'matiere') &&
            list(
              t('contexte.ue'),
              selection.ue,
              options(uesOfSemestre.map((u) => ({ id: u.id, text: u.code }))),
              (v) => select({ ue: v }),
              130,
            )}
          {depth === 'matiere' && (
            <div className={classes.list} style={{ minWidth: 256 }}>
              <span className={classes.label}>{t('contexte.matiere')}</span>
              <Select
                size="xs"
                aria-label={t('contexte.matiere')}
                placeholder={t('contexte.choisir')}
                value={selection.matiere ?? null}
                disabled={matieres.length === 0}
                data={matieres.map((m) => ({
                  value: m.id,
                  label: `${m.code} – ${localized(m.intitule, m.intituleEn)}`,
                }))}
                onChange={(v) => v && select({ matiere: v })}
                renderOption={({ option }) => (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                    <span>{option.label}</span>
                    {matiereStatus && (
                      <span style={{ color: 'var(--fseg-ink-secondary)', whiteSpace: 'nowrap' }}>
                        {matiereStatus(option.value)}
                      </span>
                    )}
                  </div>
                )}
                rightSection={<Icon name="expand_more" size={16} color="var(--fseg-ink-secondary)" />}
                styles={{
                  input: {
                    fontWeight: 600,
                    color: 'var(--fseg-primary)',
                    borderColor: selection.matiere ? 'var(--fseg-primary)' : undefined,
                  },
                }}
                comboboxProps={{ withinPortal: true, width: 420 }}
              />
            </div>
          )}
          {withSession &&
            list(
              t('contexte.session'),
              selection.session,
              sessionsOfSemestre.map((s: Session) => ({ value: s.id, label: t(`typesSession.${s.type}`) })),
              (v) => select({ session: v }, false),
              170,
            )}
        </div>
      </div>

      {crumbs.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <nav aria-label={t('contexte.filAriane')} className={classes.breadcrumb}>
            {crumbs.map((c, i) => (
              <Fragment key={`${c.text}-${i}`}>
                {i > 0 && (
                  <span className={classes.separator} aria-hidden="true">
                    ›
                  </span>
                )}
                <button
                  type="button"
                  className={i === crumbs.length - 1 ? classes.last : undefined}
                  onClick={() => select(c.selection)}
                >
                  {c.text}
                </button>
              </Fragment>
            ))}
          </nav>
          {session && <BadgeEtatSession etat={session.etat} />}
        </div>
      )}
      {recents.length > 0 && (
        <div className={classes.recent}>
          <span>{t('contexte.recents')}</span>
          {recents.map((r) => (
            <button key={r.label} type="button" className={classes.chip} onClick={() => select(r.selection)}>
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function uniqueByCode<T extends { code: string }>(items: T[]): T[] {
  return [...new Map(items.map((i) => [i.code, i])).values()];
}

function readRecents(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as Recent[];
  } catch {
    return [];
  }
}
