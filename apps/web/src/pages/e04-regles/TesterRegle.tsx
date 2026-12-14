import { TestRegleSchema, type JeuRegles, type Matiere } from '@fseg/contrats';
import { Button, Select, TextInput } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTesterRegle } from '../../api/parametrage';
import { useFormations, useMaquettes } from '../../api/referentiel';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { StatusBadge } from '../../components/StatusBadge';
import { formationLabel } from '../../components/formationLabel';
import { formatNote, localized } from '../../i18n/formats';
import classes from './e04.module.css';

type Props = {
  anneeId: string | undefined;
  /** Parameters of the form as typed (not saved): the trial uses them. */
  parametres: JeuRegles;
};

type Saisie = { presence: string; controleContinu: string; noteTpe: string; examen: string };
const VIDE: Saisie = { presence: '', controleContinu: '', noteTpe: '', examen: '' };
const CHAMPS = new Set<string>(['presence', 'controleContinu', 'noteTpe', 'examen']);

/** Mark as typed, with a comma or a point: "11,5" → "11.5"; empty → undefined. */
const note = (valeur: string) => valeur.trim().replace(',', '.') || undefined;

/**
 * « Test a rule » (V09): a matière of the maquette, TD marks, TPE mark if any and exam mark → final mark and decision by
 * the engine (`POST /jeux-regles/tester`), with the rules of the form, nothing saved.
 */
export function TesterRegle({ anneeId, parametres }: Props) {
  const { t } = useTranslation();
  const formations = useFormations(anneeId);
  const liste = formations.data ?? [];
  const maquettes = useMaquettes(
    liste.map((f) => f.id),
    liste.length > 0,
  );
  const [matiereId, setMatiereId] = useState<string | null>(null);
  const [saisie, setSaisie] = useState<Saisie>(VIDE);
  const [erreurs, setErreurs] = useState<Partial<Record<keyof Saisie | 'parametres', string>>>({});
  const tester = useTesterRegle();

  const matieres = useMemo(() => {
    const parId = new Map<string, Matiere>();
    const groupes = liste.map((f, i) => ({
      group: formationLabel(f),
      items: (maquettes[i]?.data?.ues ?? []).flatMap((u) =>
        u.matieres.map((m) => {
          parId.set(m.id, m);
          return {
            value: m.id,
            label: `${m.code} – ${localized(m.intitule, m.intituleEn)} (${t('e04.tester.ponderation', { ee: m.poidsEe, td: m.poidsTd })})`,
          };
        }),
      ),
    }));
    return { groupes: groupes.filter((g) => g.items.length > 0), parId };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liste, maquettes.map((q) => q.dataUpdatedAt).join(), t]);

  const matiere = matiereId ? matieres.parId.get(matiereId) : undefined;
  const avecTd = !!matiere && matiere.poidsTd > 0;
  const ccSeul = avecTd && matiere.modeTd === 'CC_SEUL';
  const avecTpe = !!matiere && matiere.poidsTpe > 0;

  const lancer = () => {
    if (!matiere) return;
    const corps = {
      anneeId,
      parametres,
      matiereId: matiere.id,
      ...(avecTd && !ccSeul ? { presence: note(saisie.presence) ?? '' } : {}),
      ...(avecTd ? { controleContinu: note(saisie.controleContinu) ?? '' } : {}),
      ...(avecTpe ? { noteTpe: note(saisie.noteTpe) ?? '' } : {}),
      examen: note(saisie.examen) ?? '',
    };
    const verifie = TestRegleSchema.safeParse(corps);
    if (!verifie.success) {
      const champs: Partial<Record<keyof Saisie | 'parametres', string>> = {};
      for (const issue of verifie.error.issues) {
        const champ = String(issue.path[0]);
        if (CHAMPS.has(champ)) champs[champ as keyof Saisie] = t(issue.message);
        else champs.parametres = t('e04.tester.reglesInvalides');
      }
      setErreurs(champs);
      return;
    }
    setErreurs({});
    tester.mutate(verifie.data);
  };
  const champ = (cle: keyof Saisie, label: string) => (
    <TextInput
      label={label}
      inputMode="decimal"
      value={saisie[cle]}
      error={erreurs[cle]}
      onChange={(e) => {
        const valeur = e.currentTarget.value;
        setSaisie((s) => ({ ...s, [cle]: valeur }));
        tester.reset();
      }}
      onKeyDown={(e) => e.key === 'Enter' && lancer()}
    />
  );
  const resultat = tester.data;

  return (
    <section className={classes.carte} aria-label={t('e04.tester.titre')}>
      <div className={classes.carteTitre}>
        <h2>{t('e04.tester.titre')}</h2>
        <StatusBadge tone="success">{t('e04.tester.simulateur')}</StatusBadge>
      </div>
      <Select
        label={t('contexte.matiere')}
        placeholder={t('e04.tester.choisirMatiere')}
        searchable
        nothingFoundMessage={t('commun.liste.vide')}
        rightSection={<Icon name="expand_more" size={18} color="var(--fseg-ink-secondary)" />}
        data={matieres.groupes}
        value={matiereId}
        onChange={(id) => {
          setMatiereId(id);
          tester.reset();
        }}
      />
      {matiere && (
        <>
          <div className={classes.grille2}>
            {avecTd && !ccSeul && champ('presence', t('e04.tester.presence', { max: parametres.td.presenceMax }))}
            {avecTd &&
              champ(
                'controleContinu',
                t('e04.tester.controleContinu', {
                  max: ccSeul ? parametres.td.ccSeulMax : parametres.td.controleContinuMax,
                }),
              )}
            {avecTpe && champ('noteTpe', t('e04.tester.noteTpe'))}
            {champ('examen', t('e04.tester.examen'))}
          </div>
          <Button
            variant="default"
            leftSection={<Icon name="calculate" size={18} />}
            loading={tester.isPending}
            onClick={lancer}
          >
            {t('e04.tester.calculer')}
          </Button>
        </>
      )}
      {erreurs.parametres && <Banner tone="warning">{erreurs.parametres}</Banner>}
      <ModalError error={tester.error} />
      {resultat && (
        <div className={classes.resultat} aria-live="polite">
          <div>
            <div className={classes.resultatLibelle}>{t('e04.tester.noteFinale')}</div>
            <div className={classes.resultatNote}>
              {resultat.noteFinale === null ? '—' : `${formatNote(resultat.noteFinale)} / 20`}
            </div>
            {resultat.noteTd !== null && (
              <div className={classes.resultatLibelle}>
                {t('e04.tester.noteTd', { note: formatNote(resultat.noteTd) })}
              </div>
            )}
          </div>
          <div className={classes.resultatDroite}>
            <div className={classes.resultatLibelle}>{t('e04.tester.decision')}</div>
            <StatusBadge tone={resultat.decision === 'VALIDE' ? 'success' : 'danger'}>
              {resultat.lettre
                ? `${t(`e04.tester.statuts.${resultat.decision}`)} · ${resultat.lettre}`
                : t(`e04.tester.statuts.${resultat.decision}`)}
            </StatusBadge>
            {resultat.mention && (
              <div className={classes.resultatLibelle}>{localized(resultat.mention.fr, resultat.mention.en)}</div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
