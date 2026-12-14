import type { Formation, Ue } from '@fseg/contrats';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMaquettes } from '../api/referentiel';
import { localized } from '../i18n/formats';
import { formationLabel } from './formationLabel';
import { Icon } from './Icon';
import classes from './SelecteurContexte.module.css';
import type { ContextSelection } from './useContextSelection';

/** Search field for a UE or a matière, with grouped suggestions while typing. */
export function RechercheContexte({
  formations,
  enabled,
  onChoose,
}: {
  formations: Formation[];
  enabled: boolean;
  onChoose: (c: ContextSelection) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const queries = useMaquettes(
    formations.map((f) => f.id),
    enabled && text.length >= 2,
  );
  const results = useMemo(() => {
    const q = normalize(text);
    if (q.length < 2) return { ues: [], matieres: [] };
    const all: { ue: Ue; formation: Formation }[] = queries.flatMap((r, i) =>
      (r.data?.ues ?? []).map((ue) => ({ ue, formation: formations[i]! })),
    );
    return {
      ues: all
        .filter(({ ue }) => normalize(`${ue.code} ${ue.intitule} ${ue.intituleEn ?? ''}`).includes(q))
        .slice(0, 6),
      matieres: all
        .flatMap(({ ue, formation }) => ue.matieres.map((m) => ({ m, ue, formation })))
        .filter(({ m }) => normalize(`${m.code} ${m.intitule} ${m.intituleEn ?? ''}`).includes(q))
        .slice(0, 8),
    };
  }, [text, queries, formations]);

  if (!enabled) return null;
  return (
    <div className={classes.search}>
      <div className={classes.field}>
        <Icon name="search" size={20} color="var(--fseg-primary)" />
        <input
          type="text"
          value={text}
          aria-label={t('contexte.recherche')}
          placeholder={t('contexte.recherche')}
          onChange={(e) => {
            setText(e.currentTarget.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
      </div>
      {open && text.length >= 2 && (
        <div className={classes.suggestions} role="listbox">
          {results.ues.length === 0 && results.matieres.length === 0 && (
            <div className={classes.suggestion}>{t('contexte.aucunResultat')}</div>
          )}
          {results.ues.length > 0 && <div className={classes.group}>{t('contexte.groupeUe')}</div>}
          {results.ues.map(({ ue, formation }) => (
            <button
              key={ue.id}
              type="button"
              role="option"
              aria-selected={false}
              className={classes.suggestion}
              onMouseDown={() => onChoose({ formation: formation.id, semestre: ue.semestre, ue: ue.id })}
            >
              <span>
                <strong className={classes.code}>{ue.code}</strong> – {localized(ue.intitule, ue.intituleEn)}
              </span>
              <span className={classes.secondary}>
                {formationLabel(formation)} · {t('contexte.semestreN', { n: ue.semestre })}
              </span>
            </button>
          ))}
          {results.matieres.length > 0 && <div className={classes.group}>{t('contexte.groupeMatieres')}</div>}
          {results.matieres.map(({ m, ue, formation }) => (
            <button
              key={m.id}
              type="button"
              role="option"
              aria-selected={false}
              className={classes.suggestion}
              onMouseDown={() => onChoose({ formation: formation.id, semestre: ue.semestre, ue: ue.id, matiere: m.id })}
            >
              <span>
                <strong className={classes.code}>{m.code}</strong> – {localized(m.intitule, m.intituleEn)} ·{' '}
                {t('contexte.dansUe', { code: ue.code })}
              </span>
              <span className={classes.secondary}>
                {formationLabel(formation)} · {t('contexte.semestreN', { n: ue.semestre })}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
