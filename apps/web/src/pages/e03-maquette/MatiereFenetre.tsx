import { MatiereCreationSchema, type Formation, type Matiere, type Ue } from '@fseg/contrats';
import { NumberInput, Radio, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useEcrituresMaquette } from '../../api/parametrage';
import { Banner } from '../../components/Banner';
import { FenetreDetail } from '../../components/FenetreDetail';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { localized } from '../../i18n/formats';
import { champ } from './champ';
import { formatDecimal } from './decimaux';
import classes from './e03.module.css';
import { semestreAffiche } from './semestre';

type Props = {
  opened: boolean;
  onClose: () => void;
  formation: Formation;
  ue: Ue | null;
  /** Matière shown, or null for a new matière of the UE. */
  matiere: Matiere | null;
  /** Write right (F-03 E) and year still open: form; otherwise read-only detail. */
  ecriture: boolean;
};

type ModeTd = Matiere['modeTd'];
const MODES_TD: readonly ModeTd[] = ['PRESENCE_ET_CC', 'CC_SEUL'];
const PONDERATION = 'erreurs.maquette.ponderation';

/** Values of the form; credits typed as text ("3", "4.5"), checked by `MatiereCreationSchema` (RG-02). */
type SaisieMatiere = {
  code: string;
  intitule: string;
  intituleEn: string;
  credits: string;
  poidsEe: number;
  poidsTd: number;
  poidsTpe: number;
  modeTd: ModeTd;
};

const VIDE: SaisieMatiere = {
  code: '',
  intitule: '',
  intituleEn: '',
  credits: '',
  poidsEe: 70,
  poidsTd: 30,
  poidsTpe: 0,
  modeTd: 'PRESENCE_ET_CC',
};

/**
 * Matière modal (mockup V08, `lg`): UE of attachment and its context (deduced), code, titles, credits, %EE / %TD / %TPE
 * with their total (RG-02), TD mode. Once a mark exists in the semester (`Ue.verrouillee`), credits, weighting and TD
 * option are frozen (RG-45 § 6); the code never changes. A matière is never deleted (no route, invariant 1).
 */
export function MatiereFenetre({ opened, onClose, formation, ue, matiere, ecriture }: Props) {
  const { t } = useTranslation();
  const { creerMatiere, modifierMatiere } = useEcrituresMaquette(formation.id);
  const mutation = matiere ? modifierMatiere : creerMatiere;
  const form = useForm<SaisieMatiere>({
    mode: 'controlled',
    initialValues: VIDE,
    validate: zod4Resolver(MatiereCreationSchema),
  });

  useEffect(() => {
    if (!opened) return;
    mutation.reset();
    const values: SaisieMatiere = matiere
      ? {
          code: matiere.code,
          intitule: matiere.intitule,
          intituleEn: matiere.intituleEn ?? '',
          credits: matiere.credits,
          poidsEe: matiere.poidsEe,
          poidsTd: matiere.poidsTd,
          poidsTpe: matiere.poidsTpe,
          modeTd: matiere.modeTd,
        }
      : VIDE;
    form.setInitialValues(values);
    form.setValues(values);
    form.resetDirty(values);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, matiere?.id, ue?.id]);

  if (!ue) return null;
  const branche = formation.specialite ?? formation.filiere;
  const v = form.values;
  const total = (Number(v.poidsEe) || 0) + (Number(v.poidsTd) || 0) + (Number(v.poidsTpe) || 0);
  const figee = !!matiere && ue.verrouillee;
  const erreurPonderation = form.errors.poidsEe === PONDERATION;

  const rattachement = (
    <div className={classes.blocUe}>
      <TextInput
        label={t('e03.matiere.ueRattachement')}
        readOnly
        value={`${ue.code} – ${localized(ue.intitule, ue.intituleEn)}`}
        styles={{ input: { fontWeight: 600 } }}
        variant="filled"
      />
      <div className={classes.grille3}>
        {[
          [
            t('contexte.semestre'),
            t('contexte.semestreN', { n: semestreAffiche(formation.niveau.ordre, ue.semestre) }),
          ],
          [t('contexte.niveau'), localized(formation.niveau.libelle, formation.niveau.libelleEn)],
          [t('contexte.specialite'), branche.code],
        ].map(([label, valeur]) => (
          <TextInput
            key={label}
            readOnly
            variant="filled"
            value={valeur}
            label={
              <span className={classes.deduit}>
                {label}
                <span title={t('contexte.deduit')}>
                  <Icon name="bolt" size={13} color="var(--fseg-gold-accent)" />
                </span>
              </span>
            }
            styles={{ input: { color: 'var(--fseg-ink-secondary)' } }}
          />
        ))}
      </div>
    </div>
  );

  const titre = (
    <>
      <Icon name="menu_book" size={22} color="var(--fseg-primary)" />
      {t('e03.matiere.titre')}
    </>
  );

  if (!ecriture && matiere)
    return (
      <FenetreDetail opened={opened} onClose={onClose} title={titre} size="lg">
        {rattachement}
        <div className={classes.grilleMatiere}>
          <TextInput label={t('e03.matiere.champs.code')} readOnly value={matiere.code} />
          <TextInput label={t('e03.matiere.champs.intitule')} readOnly value={matiere.intitule} />
          <TextInput label={t('e03.matiere.champs.credits')} readOnly value={formatDecimal(matiere.credits)} />
        </div>
        <TextInput label={t('e03.matiere.champs.intituleEn')} readOnly value={matiere.intituleEn ?? '—'} />
        <div className={classes.grille4}>
          <TextInput label={t('e03.matiere.champs.ee')} readOnly value={String(matiere.poidsEe)} />
          <TextInput label={t('e03.matiere.champs.td')} readOnly value={String(matiere.poidsTd)} />
          <TextInput label={t('e03.matiere.champs.tpe')} readOnly value={String(matiere.poidsTpe)} />
          <TextInput
            label={t('e03.matiere.champs.mode')}
            readOnly
            value={matiere.poidsTd > 0 ? t(`e03.modesTd.${matiere.modeTd}`) : t('e03.matiere.sansTd')}
          />
        </div>
      </FenetreDetail>
    );

  const submit = form.onSubmit((values) => {
    const body = MatiereCreationSchema.parse({ ...values, intituleEn: values.intituleEn.trim() || null });
    const fini = () => {
      notifySuccess(t(matiere ? 'e03.matiere.modifiee' : 'e03.matiere.creee', { code: body.code }));
      onClose();
    };
    if (matiere) {
      const { credits, poidsEe, poidsTd, poidsTpe, modeTd } = body;
      modifierMatiere.mutate(
        {
          id: matiere.id,
          version: matiere.version,
          intitule: body.intitule,
          intituleEn: body.intituleEn,
          ...(figee ? {} : { credits, poidsEe, poidsTd, poidsTpe, modeTd }),
        },
        { onSuccess: fini },
      );
    } else creerMatiere.mutate({ ...body, ueId: ue.id }, { onSuccess: fini });
  });

  return (
    <>
      <FenetreFormulaire
        opened={opened}
        onClose={onClose}
        size="lg"
        title={titre}
        dirty={form.isDirty()}
        onSubmit={submit}
        submitting={mutation.isPending}
        error={mutation.error}
      >
        {rattachement}
        {figee && <Banner tone="warning">{t('e03.matiere.figee', { code: matiere.code })}</Banner>}
        <div className={classes.grilleMatiere}>
          <TextInput
            label={t('e03.matiere.champs.code')}
            withAsterisk
            data-autofocus
            disabled={!!matiere}
            {...champ(form, 'code', t)}
            onChange={(e) => form.setFieldValue('code', e.currentTarget.value.toUpperCase())}
          />
          <TextInput label={t('e03.matiere.champs.intitule')} withAsterisk {...champ(form, 'intitule', t)} />
          <TextInput
            label={t('e03.matiere.champs.credits')}
            withAsterisk
            disabled={figee}
            {...champ(form, 'credits', t)}
          />
        </div>
        <TextInput
          label={t('e03.matiere.champs.intituleEn')}
          description={t('e03.champs.intituleEnAide')}
          {...champ(form, 'intituleEn', t)}
        />
        <div className={classes.grille4}>
          {(['poidsEe', 'poidsTd', 'poidsTpe'] as const).map((champPoids) => (
            <NumberInput
              key={champPoids}
              label={t(
                `e03.matiere.champs.${champPoids === 'poidsEe' ? 'ee' : champPoids === 'poidsTd' ? 'td' : 'tpe'}`,
              )}
              min={0}
              max={100}
              allowDecimal={false}
              allowNegative={false}
              hideControls
              disabled={figee}
              {...champ(form, champPoids, t)}
              {...(champPoids === 'poidsEe' && erreurPonderation ? { error: undefined } : {})}
            />
          ))}
          <TextInput
            label={t('e03.matiere.champs.total')}
            readOnly
            disabled
            className={total === 100 ? classes.totalOk : classes.totalKo}
            value={`${total} %`}
            error={
              erreurPonderation && total !== 100
                ? t(PONDERATION, { code: v.code || t('e03.matiere.cetteMatiere'), total })
                : undefined
            }
          />
        </div>
        <Radio.Group
          label={<span className={classes.etiquette}>{t('e03.matiere.champs.mode')}</span>}
          value={v.modeTd}
          onChange={(m) => form.setFieldValue('modeTd', m === 'CC_SEUL' ? 'CC_SEUL' : 'PRESENCE_ET_CC')}
        >
          <div className={classes.modes}>
            {MODES_TD.map((mode) => (
              <label key={mode} className={v.modeTd === mode ? classes.modeActif : classes.mode}>
                <Radio value={mode} disabled={figee || Number(v.poidsTd) === 0} aria-label={t(`e03.modesTd.${mode}`)} />
                {t(`e03.modesTd.${mode}`)}
              </label>
            ))}
          </div>
        </Radio.Group>
        <div className={classes.info}>
          <Icon name="info" size={18} />
          <span>
            <Trans
              i18nKey="e03.matiere.aideTd"
              components={{
                lien: (
                  <Link to="/referentiels/enseignants/affectations" style={{ fontWeight: 700, color: 'inherit' }} />
                ),
              }}
            />
          </span>
        </div>
      </FenetreFormulaire>
    </>
  );
}
