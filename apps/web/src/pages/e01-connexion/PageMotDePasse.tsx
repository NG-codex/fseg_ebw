import { ChangementMotDePasseSchema, type ChangementMotDePasse } from '@fseg/contrats';
import { Button, PasswordInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useChangementMotDePasse, useMoi } from '../../api/moi';
import { APERCU } from '../../apercu/apercu';
import { EcranChargement } from '../../components/EcranChargement';
import { Icon } from '../../components/Icon';
import classes from './Connexion.module.css';
import { criteresMotDePasse, type CritereMotDePasse } from './criteresMotDePasse';
import { destinationApresConnexion } from './destination';
import { EcranConnexion } from './EcranConnexion';

type Valeurs = Omit<ChangementMotDePasse, 'ancienMotDePasse'>;
const CRITERES: CritereMotDePasse[] = ['longueur', 'lettre', 'chiffre', 'identiques'];

/**
 * É-01 Mandatory password change (`/mot-de-passe`, outside the layout): first sign-in or reset, before any other
 * screen (criterion 4), in the card of the sign-in screen. The four rules fill a gold thread as they are met.
 * Success → the page asked before signing in, otherwise the dashboard.
 */
export function PageMotDePasse() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { data: moi, isPending } = useMoi();
  const changement = useChangementMotDePasse();
  const form = useForm<Valeurs>({
    mode: 'controlled',
    initialValues: { nouveauMotDePasse: '', confirmation: '' },
    validate: zod4Resolver(ChangementMotDePasseSchema),
  });

  if (isPending) return <EcranChargement />;
  if (!moi) return <Navigate to="/connexion" replace />;
  if (!moi.doitChangerMotDePasse && !APERCU)
    return (
      <Navigate to={destinationApresConnexion(moi, params.get('retour'))} replace state={{ depuisConnexion: true }} />
    );

  const criteres = criteresMotDePasse(form.values.nouveauMotDePasse, form.values.confirmation);
  const erreur = (champ: keyof Valeurs) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);
  const champ = {
    label: classes.label,
    input: classes.champ,
    innerInput: classes.champInterne,
    error: classes.erreurChamp,
  };

  return (
    <EcranConnexion>
      <h1 className={`fseg-titre ${classes.titre} ${classes.titreLong}`}>{t('e01.motDePasseObligatoire.titre')}</h1>
      <p className={classes.intro}>{t('e01.motDePasseObligatoire.texte')}</p>

      {changement.error ? (
        <div role="alert" className={`${classes.message} ${classes.msgErreur}`}>
          <Icon name="error" size={20} filled />
          <span>{errorMessage(changement.error)}</span>
        </div>
      ) : null}

      <form className={classes.formulaire} noValidate onSubmit={form.onSubmit((values) => changement.mutate(values))}>
        <PasswordInput
          label={t('e01.motDePasseObligatoire.nouveau')}
          autoComplete="new-password"
          autoFocus
          classNames={{ ...champ, visibilityToggle: classes.oeil }}
          visibilityToggleButtonProps={{ 'aria-label': t('e01.afficherMotDePasse') }}
          {...form.getInputProps('nouveauMotDePasse')}
          error={erreur('nouveauMotDePasse')}
        />
        <PasswordInput
          label={t('e01.motDePasseObligatoire.confirmation')}
          autoComplete="new-password"
          classNames={{ ...champ, visibilityToggle: classes.oeil }}
          visibilityToggleButtonProps={{ 'aria-label': t('e01.afficherMotDePasse') }}
          {...form.getInputProps('confirmation')}
          error={erreur('confirmation')}
        />
        <div>
          <div className={classes.filMotDePasse} aria-hidden="true">
            {CRITERES.map((c) => (
              <span key={c} className={criteres[c] ? classes.ok : undefined} />
            ))}
          </div>
          <ul className={classes.criteres} aria-label={t('e01.motDePasseObligatoire.regles')}>
            {CRITERES.map((c) => (
              <li key={c} className={criteres[c] ? classes.critereOk : undefined}>
                <Icon name={criteres[c] ? 'check_circle' : 'radio_button_unchecked'} size={18} filled={criteres[c]} />
                <span>{t(`e01.motDePasseObligatoire.criteres.${c}`)}</span>
                <span className={classes.sr}>
                  {t(
                    criteres[c]
                      ? 'e01.motDePasseObligatoire.critereRespecte'
                      : 'e01.motDePasseObligatoire.critereNonRespecte',
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <Button type="submit" fullWidth loading={changement.isPending} className={classes.bouton}>
          {t('e01.motDePasseObligatoire.enregistrer')}
        </Button>
      </form>
    </EcranConnexion>
  );
}
