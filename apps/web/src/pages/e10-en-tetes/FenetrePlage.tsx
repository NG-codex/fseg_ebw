import { IntervalleSchema, type Epreuve } from '@fseg/contrats';
import { SegmentedControl, TextInput } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFixerIntervalle } from '../../api/evaluations';
import { useFormations } from '../../api/referentiel';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { formationLabel } from '../../components/formationLabel';
import { notifySuccess } from '../../components/notifications';
import { effectifPlage } from './controlesEnTete';
import classes from './PageEnTetes.module.css';

type Props = { epreuve: Epreuve; anneeId: string | undefined; opened: boolean; onClose: () => void };
type Ligne = { formationId: string | null; libelle: string | null; debut: string; fin: string };

/**
 * Range of the numbers stamped on the answer books (SYGETU screen 401): general or per formation of the épreuve,
 * with the computed number of copies (0401–0542 → 142). Used only to flag a number outside the range; numbers are
 * never generated (Q14). Each range is saved by `PUT /epreuves/{id}/intervalle`.
 */
export function FenetrePlage({ epreuve, anneeId, opened, onClose }: Props) {
  const { t } = useTranslation();
  const enregistrer = useFixerIntervalle(epreuve);
  const { data: toutes = [] } = useFormations(anneeId, opened);
  // Formations of the épreuve: the épreuve names them "L3 CCA", as formationLabel does.
  const formations = useMemo(
    () => toutes.filter((f) => epreuve.formations.includes(formationLabel(f))),
    [toutes, epreuve.formations],
  );
  const parFormationPossible = formations.length > 1;
  const initiales = (parFormation: boolean): Ligne[] => {
    const existante = (id: string | null) => epreuve.intervalles.find((p) => p.formationId === id);
    if (!parFormation) {
      const p = existante(null);
      return [{ formationId: null, libelle: null, debut: p?.debut ?? '', fin: p?.fin ?? '' }];
    }
    return formations.map((f) => {
      const p = existante(f.id);
      return { formationId: f.id, libelle: formationLabel(f), debut: p?.debut ?? '', fin: p?.fin ?? '' };
    });
  };
  const [parFormation, setParFormation] = useState(epreuve.intervalles.some((p) => p.formationId !== null));
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const affichees = lignes ?? initiales(parFormation && parFormationPossible);
  const [tente, setTente] = useState(false);

  const erreurs = affichees.map((l) => {
    const r = IntervalleSchema.safeParse({ debut: l.debut, fin: l.fin, formationId: l.formationId });
    if (r.success) return {};
    const parChamp: Partial<Record<'debut' | 'fin', string>> = {};
    for (const issue of r.error.issues) {
      const champ = issue.path[0] === 'debut' ? 'debut' : 'fin';
      parChamp[champ] ??= t(issue.message);
    }
    return parChamp;
  });

  const changer = (i: number, champ: 'debut' | 'fin', valeur: string) =>
    setLignes(affichees.map((l, j) => (j === i ? { ...l, [champ]: valeur.trim() } : l)));

  const soumettre = async () => {
    setTente(true);
    if (erreurs.some((e) => Object.keys(e).length > 0)) return;
    let version = epreuve.version;
    for (const l of affichees) {
      const resultat = await enregistrer.mutateAsync({
        debut: l.debut,
        fin: l.fin,
        formationId: l.formationId,
        version,
      });
      version = resultat.version;
    }
    notifySuccess(t('e10.plage.enregistree'));
    onClose();
  };

  return (
    <FenetreFormulaire
      opened={opened}
      onClose={onClose}
      title={t('e10.plage.titre', { code: epreuve.codeMatiere })}
      dirty={lignes !== null}
      submitLabel={t('e10.plage.enregistrer')}
      submitting={enregistrer.isPending}
      error={enregistrer.error}
      onSubmit={() => void soumettre().catch(() => undefined)}
    >
      <p className={classes.aide}>{t('e10.plage.texte')}</p>
      {parFormationPossible && (
        <SegmentedControl
          value={parFormation ? 'formation' : 'generale'}
          onChange={(v) => {
            const par = v === 'formation';
            setParFormation(par);
            setLignes(initiales(par));
          }}
          data={[
            { value: 'generale', label: t('e10.plage.generale') },
            { value: 'formation', label: t('e10.plage.parFormation') },
          ]}
        />
      )}
      {affichees.map((l, i) => {
        const effectif = effectifPlage(l.debut, l.fin);
        return (
          <fieldset key={l.formationId ?? 'generale'} className={classes.plage}>
            {l.libelle && <legend className={classes.plageLegende}>{l.libelle}</legend>}
            <TextInput
              label={t('e10.plage.premier')}
              value={l.debut}
              onChange={(e) => changer(i, 'debut', e.currentTarget.value)}
              inputMode="numeric"
              maxLength={4}
              withAsterisk
              error={tente ? erreurs[i]?.debut : undefined}
            />
            <TextInput
              label={t('e10.plage.dernier')}
              value={l.fin}
              onChange={(e) => changer(i, 'fin', e.currentTarget.value)}
              inputMode="numeric"
              maxLength={4}
              withAsterisk
              error={tente ? erreurs[i]?.fin : undefined}
            />
            <p className={classes.effectif} aria-live="polite">
              {effectif === null ? '—' : t('e10.plage.effectif', { count: effectif })}
            </p>
          </fieldset>
        );
      })}
    </FenetreFormulaire>
  );
}
