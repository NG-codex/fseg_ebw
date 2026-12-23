import type { HabilitationsVue } from '@fseg/contrats';
import { Checkbox, Group, SimpleGrid, Textarea, Tooltip } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import type { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { libellePerimetre, libelleProfil, raisonIncompatibilite } from './affichage';
import classes from './Comptes.module.css';
import { aValiderParDoyen, etatProfil, membres } from './compatibilite';
import { choixDe, lignesEnvoi, motifFacultatif, motifRequis, selection, type ValeursCompte } from './valeursCompte';

type Props = {
  form: UseFormReturnType<ValeursCompte>;
  index: number;
  habilitations: HabilitationsVue;
  /** Values of the account as the server holds it (edit): the lines kept as they are need no derogation. */
  initiales?: ValeursCompte;
  disabled: boolean;
};

/**
 * One line of the account form (V47): a profile or a composite profile, its box and validity. A composite profile
 * (Agent CISI) once ticked lists its member profiles to tick, at least one: only those are attributed (DA-64). An
 * incompatible cumul is disabled with its reason in STRICTE mode or flagged in EQUIPE_REDUITE mode, where it waits
 * for the validation of the Dean (optional motif of the administrator); a conditional cumul asks for the derogation
 * motif (RG-50), as does the server when it asks one (its message then explains why). A scope recorded earlier is
 * only shown: the server takes none.
 */
export function BlocProfil({ form, index, habilitations: h, initiales, disabled }: Props) {
  const { t } = useTranslation();
  const p = form.values.profils[index]!;
  const libelle = libelleProfil(p.code, h);
  const composes = membres(h, p.code);
  const compose = h.profilsComposes.some((c) => c.code === p.code);
  const choix = choixDe(form.values);
  // A ticked composite profile stands for its ticked members only; unticked, for all of them.
  const representes = p.coche ? membres(h, p.code, choix) : composes;
  const aValider = representes.some((m) => h.profils.find((x) => x.code === m)?.aValider);
  // Unticked, a composite profile has no member chosen yet: nothing to block before the choice (DA-64).
  const etat = etatProfil(h, p.code, selection(form.values), p.coche || !compose ? choix : { ...choix, [p.code]: [] });
  const lignes = lignesEnvoi(form.values, initiales);
  const derogation = motifRequis(h, form.values, lignes, index);
  const facultatif = motifFacultatif(h, form.values, lignes, index);
  const verrouille = etat.bloque && !p.coche;
  // Reasons are shown on a blocked box (STRICTE) or on a ticked line whose cumul is only flagged (EQUIPE_REDUITE).
  const montrerRaisons = verrouille || (p.coche && etat.incompatibleAvec.length > 0);
  const raisons = etat.incompatibleAvec.map((c) => raisonIncompatibilite(c, h, t));
  const doyen = etat.incompatibleAvec.some((c) => aValiderParDoyen(h, c));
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
        <p id={`profil-${p.code}-raison`} className={etat.bloque ? classes.raison : classes.raisonAlerte}>
          <Icon name={etat.bloque ? 'info' : 'warning'} size={16} />
          <span>
            {etat.bloque
              ? raisons.join(' ')
              : t(doyen ? 'e20.profils.cumulValidationDoyen' : 'e20.profils.cumulEquipeReduite', {
                  raisons: raisons.join(' '),
                })}
          </span>
        </p>
      )}
      {p.coche && (
        <div className={classes.profilDetail}>
          {compose && (
            <Checkbox.Group
              label={t('e20.profils.choixCompose')}
              description={t('e20.profils.choixComposeAide')}
              withAsterisk
              value={p.choisis}
              onChange={(v) =>
                form.setFieldValue(
                  champ('choisis'),
                  composes.filter((m) => v.includes(m)),
                )
              }
              error={erreur('choisis')}
            >
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={6} mt={6}>
                {composes.map((m) => (
                  <Checkbox key={m} value={m} disabled={disabled} label={libelleProfil(m, h)} />
                ))}
              </SimpleGrid>
            </Checkbox.Group>
          )}
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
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
          </SimpleGrid>
          {p.perimetre && (
            <p className={classes.raisonAlerte}>
              <Icon name="info" size={16} />
              <span>
                {t('e20.profils.perimetreEnregistre', { perimetre: libellePerimetre({ perimetre: p.perimetre }, t) })}
              </span>
            </p>
          )}
          {(derogation || facultatif) && (
            <Textarea
              label={t(derogation ? 'e20.profils.derogation' : 'e20.profils.derogationFacultative')}
              withAsterisk={derogation}
              autosize
              minRows={2}
              disabled={disabled}
              description={[
                ...etat.conditions.map((c) =>
                  t('e20.profils.condition', { profil: libelleProfil(c.autre, h), condition: c.condition }),
                ),
                p.motifServeur,
              ]
                .filter(Boolean)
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
