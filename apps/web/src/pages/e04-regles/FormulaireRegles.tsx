import type { JeuRegles } from '@fseg/contrats';
import { NumberInput, Select, TextInput } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { formatAmount, formatNote, localized } from '../../i18n/formats';
import { champ } from '../e03-maquette/champ';
import { centiemePrecedent, formatDecimal } from '../e03-maquette/decimaux';
import { questionsOuvertes } from './choisirVersion';
import classes from './e04.module.css';
import { LectureSeuleSection } from './lectureSeuleSection';
import { SectionRegles } from './SectionRegles';
import { valeursJeuRegles } from './valeurs';

type Props = {
  form: UseFormReturnType<JeuRegles>;
  /** Parameters still PROVISOIRE and their question (`PARAMETRES_PROVISOIRES`). */
  aConfirmer: Record<string, string>;
  lectureSeule: boolean;
};

/** Label spanning the whole field, so that a « to be confirmed » badge sits on its right (V09). */
const etiquettePleine = { label: { display: 'block', width: '100%' } };

/** Values offered by a list: known values of the rule set plus the current one (never lost). */
const options = (connues: readonly string[], actuelle: string, libelle: (v: string) => string) =>
  [...new Set([...connues, actuelle])].map((v) => ({ value: v, label: libelle(v) }));

/** Sections of the rule-set form (V09 and the « Disposition » of É-04); every value comes from `JeuRegles.parametres`. */
export function FormulaireRegles({ form, aConfirmer, lectureSeule }: Props) {
  const { t, i18n } = useTranslation();
  const v = form.values;
  const q = (...cles: string[]) => questionsOuvertes(aConfirmer, cles);
  const chevron = <Icon name="expand_more" size={18} color="var(--fseg-ink-secondary)" />;
  const libelle = (groupe: string) => (valeur: string) =>
    t(`e04.valeurs.${groupe}.${valeur}`, { defaultValue: valeur });
  const ouiNon = [
    { value: 'true', label: t('commun.oui') },
    { value: 'false', label: t('commun.non') },
  ];
  const etiquette = (texte: string, cles: string[]): ReactNode => {
    const questions = q(...cles);
    return questions.length ? (
      <span className={classes.etiquetteBadge}>
        {texte}
        <StatusBadge tone="warning">{t('e04.aConfirmer', { questions: questions.join(', ') })}</StatusBadge>
      </span>
    ) : (
      texte
    );
  };
  const montant = {
    thousandSeparator: i18n.language === 'en' ? ',' : ' ',
    allowDecimal: false,
    allowNegative: false,
    hideControls: true,
  };
  const tranches = (bornes: string[]) =>
    bornes
      .slice(0, -1)
      .map((b, i) => `[${formatDecimal(b)}–${formatDecimal(bornes[i + 1]!)}${i === bornes.length - 2 ? ']' : '['}`)
      .join(', ');
  // Bands from the highest minimum (A+) to the lowest (F); `min` values are only compared, never computed.
  const grille = [...v.grilleNotation].sort((a, b) => Number(b.min) - Number(a.min));

  return (
    // Read-only: each section disables its own fields, so that its header still opens and closes (test report 3.7-a).
    <LectureSeuleSection.Provider value={lectureSeule}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        <SectionRegles
          numero={1}
          titre={t('e04.sections.td')}
          questions={q('td')}
          resume={t('e04.resumes.td', { presence: v.td.presenceMax, cc: v.td.controleContinuMax })}
        >
          <div className={classes.grille3}>
            <NumberInput
              label={t('e04.champs.presenceMax')}
              min={1}
              allowDecimal={false}
              hideControls
              {...champ(form, 'td.presenceMax', t)}
            />
            <NumberInput
              label={t('e04.champs.controleContinuMax')}
              min={1}
              allowDecimal={false}
              hideControls
              {...champ(form, 'td.controleContinuMax', t)}
            />
            <TextInput
              label={t('e04.champs.totalTd')}
              readOnly
              disabled
              className={classes.totalTd}
              value={`${(Number(v.td.presenceMax) || 0) + (Number(v.td.controleContinuMax) || 0)} / 20`}
            />
          </div>
        </SectionRegles>

        <SectionRegles
          numero={2}
          titre={t('e04.sections.arrondi')}
          questions={q('arrondi')}
          resume={t('e04.resumes.arrondi', { count: v.arrondi.decimales })}
        >
          <div className={classes.grille2}>
            <Select
              label={t('e04.champs.decimales')}
              rightSection={chevron}
              data={[0, 1, 2].map((d) => ({
                value: String(d),
                label: t('e04.valeurs.decimales', {
                  count: d,
                  exemple: d === 0 ? '12' : d === 1 ? formatDecimal('12.4') : formatDecimal('12.45'),
                }),
              }))}
              value={String(v.arrondi.decimales)}
              onChange={(d) => d && form.setFieldValue('arrondi.decimales', Number(d))}
            />
            <Select
              label={t('e04.champs.modeArrondi')}
              rightSection={chevron}
              data={options(valeursJeuRegles.arrondiMode, v.arrondi.mode, libelle('arrondiMode'))}
              {...champ(form, 'arrondi.mode', t)}
            />
          </div>
        </SectionRegles>

        <SectionRegles numero={3} titre={t('e04.sections.seuils')} questions={q('seuilValidation')}>
          <div className={classes.grille3}>
            <TextInput label={t('e04.champs.seuilMatiere')} {...champ(form, 'seuilValidation.matiere', t)} />
            <TextInput label={t('e04.champs.seuilUe')} {...champ(form, 'seuilValidation.ue', t)} />
            <Select
              label={etiquette(t('e04.champs.compensation'), ['validation'])}
              styles={etiquettePleine}
              rightSection={chevron}
              data={options(valeursJeuRegles.validation, v.validation, (x) =>
                t(`e04.valeurs.validation.${x}`, { defaultValue: x, seuil: formatDecimal(v.seuilValidation.ue) }),
              )}
              {...champ(form, 'validation', t)}
            />
            <Select
              label={etiquette(t('e04.champs.ponderationUe'), ['ponderationUe'])}
              styles={etiquettePleine}
              rightSection={chevron}
              data={options(valeursJeuRegles.ponderationUe, v.ponderationUe, libelle('ponderationUe'))}
              {...champ(form, 'ponderationUe', t)}
            />
          </div>
        </SectionRegles>

        <div className={classes.paire}>
          <SectionRegles numero={4} titre={t('e04.sections.absence')} questions={q('absenceExamen')}>
            <Select
              label={t('e04.champs.absence')}
              rightSection={chevron}
              data={options(valeursJeuRegles.absenceExamen, v.absenceExamen, libelle('absenceExamen'))}
              {...champ(form, 'absenceExamen', t)}
            />
          </SectionRegles>
          <SectionRegles numero={5} titre={t('e04.sections.rattrapage')} questions={q('rattrapage')}>
            <Select
              label={t('e04.champs.conserveTd')}
              rightSection={chevron}
              data={[
                { value: 'true', label: t('e04.valeurs.conserveTd.true') },
                { value: 'false', label: t('e04.valeurs.conserveTd.false') },
              ]}
              value={String(v.rattrapage.conserveTd)}
              onChange={(x) => x && form.setFieldValue('rattrapage.conserveTd', x === 'true')}
            />
          </SectionRegles>
        </div>

        <SectionRegles
          numero={6}
          titre={t('e04.sections.droits')}
          questions={q('droitsUniversitaires')}
          resume={`${formatAmount(Number(v.droitsUniversitaires.semestre1Min) || 0)} / ${formatAmount(Number(v.droitsUniversitaires.semestre2Min) || 0)}`}
        >
          <div className={classes.grille3}>
            <NumberInput
              label={t('e04.champs.semestre1')}
              {...montant}
              {...champ(form, 'droitsUniversitaires.semestre1Min', t)}
            />
            <NumberInput
              label={t('e04.champs.semestre2')}
              {...montant}
              {...champ(form, 'droitsUniversitaires.semestre2Min', t)}
            />
            <Select
              label={t('e04.champs.cumul')}
              rightSection={chevron}
              data={ouiNon}
              value={String(v.droitsUniversitaires.cumul)}
              onChange={(x) => x && form.setFieldValue('droitsUniversitaires.cumul', x === 'true')}
            />
          </div>
        </SectionRegles>

        <SectionRegles
          numero={7}
          titre={t('e04.sections.bareme')}
          questions={q('grilleNotation')}
          resume={
            grille.length
              ? t('e04.resumes.bareme', {
                  count: grille.length,
                  premiere: grille[0]?.cote,
                  derniere: grille[grille.length - 1]?.cote,
                })
              : t('e04.resumes.aucunBareme')
          }
        >
          {grille.length === 0 ? (
            <span className={classes.liste}>{t('e04.resumes.aucunBareme')}</span>
          ) : (
            <table className={classes.bareme}>
              <thead>
                <tr>
                  <th>{t('e04.bareme.lettre')}</th>
                  <th>{t('e04.bareme.tranche')}</th>
                  <th>{t('e04.bareme.points')}</th>
                  <th>{t('e04.bareme.mention')}</th>
                </tr>
              </thead>
              <tbody>
                {grille.map((tranche, i, triee) => (
                  <tr key={tranche.cote}>
                    <td className={i === triee.length - 1 ? classes.coteEchec : classes.cote}>{tranche.cote}</td>
                    <td>{`${formatNoteBorne(tranche.min)}–${i === 0 ? formatNoteBorne('20') : formatNoteBorne(centiemePrecedent(triee[i - 1]!.min))}`}</td>
                    <td>{formatDecimal(tranche.points)}</td>
                    <td>{localized(tranche.mentionFr, tranche.mentionEn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionRegles>

        <SectionRegles
          numero={8}
          titre={t('e04.sections.statistiques')}
          questions={q('statistiques')}
          ouverteParDefaut={false}
          resume={tranches(v.statistiques.tranchesNotes)}
        >
          <div className={classes.grille2}>
            <div>
              <div className={classes.resultatLibelle}>{t('e04.champs.tranchesNotes')}</div>
              <div className={classes.liste}>{tranches(v.statistiques.tranchesNotes)}</div>
            </div>
            <div>
              <div className={classes.resultatLibelle}>{t('e04.champs.tranchesCredits')}</div>
              <div className={classes.liste}>{tranches(v.statistiques.tranchesCredits)}</div>
            </div>
          </div>
        </SectionRegles>

        <SectionRegles
          numero={9}
          titre={t('e04.sections.delai')}
          questions={q('delaiRequetesJours')}
          ouverteParDefaut={false}
          resume={t('e04.resumes.delai', { count: Number(v.delaiRequetesJours) || 0 })}
        >
          <NumberInput
            label={t('e04.champs.delai')}
            min={1}
            max={60}
            allowDecimal={false}
            w={240}
            {...champ(form, 'delaiRequetesJours', t)}
          />
        </SectionRegles>

        <SectionRegles
          numero={10}
          titre={t('e04.sections.classement')}
          questions={q('classement')}
          ouverteParDefaut={false}
          resume={libelle('classementOrdre')(v.classement.ordre)}
        >
          <div className={classes.grille2}>
            <Select
              label={t('e04.champs.ordre')}
              rightSection={chevron}
              data={options(valeursJeuRegles.classementOrdre, v.classement.ordre, libelle('classementOrdre'))}
              {...champ(form, 'classement.ordre', t)}
            />
            <Select
              label={t('e04.champs.exAequo')}
              rightSection={chevron}
              data={options(valeursJeuRegles.exAequo, v.classement.exAequo, libelle('exAequo'))}
              {...champ(form, 'classement.exAequo', t)}
            />
          </div>
        </SectionRegles>

        <SectionRegles
          numero={11}
          titre={t('e04.sections.saisieTd')}
          questions={q('saisieTdParEnseignant')}
          ouverteParDefaut={false}
          resume={t(v.saisieTdParEnseignant ? 'commun.oui' : 'commun.non')}
        >
          <Select
            label={t('e04.champs.saisieTd')}
            rightSection={chevron}
            w={360}
            data={ouiNon}
            value={String(v.saisieTdParEnseignant)}
            onChange={(x) => x && form.setFieldValue('saisieTdParEnseignant', x === 'true')}
          />
        </SectionRegles>
      </div>
    </LectureSeuleSection.Provider>
  );
}

/** Bound of a grading band with 2 decimals and 2 digits: "7" → "07,00" / "07.00", as on the mockup. */
function formatNoteBorne(valeur: string): string {
  return formatNote(valeur).padStart(5, '0');
}
