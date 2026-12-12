import type { HabilitationsVue } from '@fseg/contrats';
import { Checkbox, Group, SimpleGrid, TagsInput, Textarea, Tooltip } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import type { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { libelleProfil, raisonIncompatibilite } from './affichage';
import classes from './Comptes.module.css';
import { derogationRequise, etatProfil, membres } from './compatibilite';
import { lignesEnvoi, selection, type ValeursCompte } from './valeursCompte';

type Props = {
  form: UseFormReturnType<ValeursCompte>;
  index: number;
  habilitations: HabilitationsVue;
  /** Values at opening (edit): the lines kept as they are need no derogation. */
  initiales?: ValeursCompte;
  disabled: boolean;
};

/**
 * One line of the account form (V47): a profile or a composite profile, its box, validity and scope; an
 * incompatible cumul is disabled with its reason in STRICTE mode or flagged in EQUIPE_REDUITE mode; a conditional
 * cumul asks for the derogation motif (RG-50).
 */
export function BlocProfil({ form, index, habilitations: h, initiales, disabled }: Props) {
  const { t } = useTranslation();
  const p = form.values.profils[index]!;
  const libelle = libelleProfil(p.code, h);
  const composes = membres(h, p.code);
  const compose = h.profilsComposes.some((c) => c.code === p.code);
  const aValider = composes.some((m) => h.profils.find((x) => x.code === m)?.aValider);
  const etat = etatProfil(h, p.code, selection(form.values));
  const derogation = derogationRequise(h, lignesEnvoi(form.values, initiales), index);
  const verrouille = etat.bloque && !p.coche;
  // Reasons are shown on a blocked box (STRICTE) or on a ticked line whose cumul is only flagged (EQUIPE_REDUITE).
  const montrerRaisons = verrouille || (p.coche && etat.incompatibleAvec.length > 0);
  const raisons = etat.incompatibleAvec.map((c) => raisonIncompatibilite(c, h, t));
  const champ = (cle: string) => `profils.${index}.${cle}`;
  const erreur = (cle: string) => {
    const e = form.errors[champ(cle)];
    return e ? t(String(e)) : undefined;
  };
  const etatClasse = verrouille
    ? classes.profilBloque
    : p.coche && (derogation || etat.incompatibleAvec.length)
      ? classes.profilAlerte
      : p.coche
        ? classes.profilCoche
        : '';

  const caseACocher = (
    <Checkbox
      checked={p.coche}
      disabled={disabled || verrouille}
      onChange={(e) => form.setFieldValue(champ('coche'), e.currentTarget.checked)}
      aria-describedby={montrerRaisons ? `profil-${p.code}-raison` : undefined}
      label={
        <Group gap={8} wrap="wrap">
          <span className={classes.profilLibelle}>{libelle}</span>
          {aValider && <StatusBadge tone="warning">{t('e20.profils.validationRequise')}</StatusBadge>}
          {p.coche && etat.conditions.length > 0 && (
            <StatusBadge tone="warning">{t('e20.profils.sousCondition')}</StatusBadge>
          )}
        </Group>
      }
      description={
        compose ? t('e20.profils.compose', { profils: composes.map((m) => libelleProfil(m, h)).join(', ') }) : undefined
      }
      error={erreur('coche')}
    />
  );

  return (
    <div className={`${classes.profil} ${etatClasse}`}>
      {verrouille ? (
        <Tooltip label={raisons.join(' ')} multiline maw={360}>
          <div>{caseACocher}</div>
        </Tooltip>
      ) : (
        caseACocher
      )}
      {montrerRaisons && (
        <p id={`profil-${p.code}-raison`} className={verrouille ? classes.raison : classes.raisonAlerte}>
          <Icon name={verrouille ? 'info' : 'warning'} size={16} />
          <span>
            {verrouille ? raisons.join(' ') : t('e20.profils.cumulEquipeReduite', { raisons: raisons.join(' ') })}
          </span>
        </p>
      )}
      {p.coche && (
        <div className={classes.profilDetail}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 5 }} spacing="sm">
            <DateInput
              label={t('e20.profils.valideDu')}
              valueFormat="DD/MM/YYYY"
              clearable
              disabled={disabled}
              value={p.valideDu}
              onChange={(v) => form.setFieldValue(champ('valideDu'), v)}
              error={erreur('valideDu')}
            />
            <DateInput
              label={t('e20.profils.valideAu')}
              valueFormat="DD/MM/YYYY"
              clearable
              disabled={disabled}
              value={p.valideAu}
              onChange={(v) => form.setFieldValue(champ('valideAu'), v)}
              error={erreur('valideAu')}
            />
            <TagsInput
              label={t('e20.profils.niveaux')}
              placeholder={p.niveaux.length ? undefined : t('e20.perimetre.tous')}
              disabled={disabled}
              value={p.niveaux}
              onChange={(v) => form.setFieldValue(champ('niveaux'), v)}
            />
            <TagsInput
              label={t('e20.profils.filieres')}
              placeholder={p.filieres.length ? undefined : t('e20.perimetre.toutes')}
              disabled={disabled}
              value={p.filieres}
              onChange={(v) => form.setFieldValue(champ('filieres'), v)}
            />
            <TagsInput
              label={t('e20.profils.matieres')}
              placeholder={p.matieres.length ? undefined : t('e20.perimetre.toutes')}
              disabled={disabled}
              value={p.matieres}
              onChange={(v) => form.setFieldValue(champ('matieres'), v)}
            />
          </SimpleGrid>
          {derogation && (
            <Textarea
              label={t('e20.profils.derogation')}
              withAsterisk
              autosize
              minRows={2}
              disabled={disabled}
              description={etat.conditions
                .map((c) => t('e20.profils.condition', { profil: libelleProfil(c.autre, h), condition: c.condition }))
                .join(' ')}
              value={p.derogation}
              onChange={(e) => form.setFieldValue(champ('derogation'), e.currentTarget.value)}
              error={erreur('derogation')}
            />
          )}
        </div>
      )}
    </div>
  );
}
