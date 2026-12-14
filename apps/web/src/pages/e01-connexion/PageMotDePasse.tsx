import { ChangementMotDePasseSchema, type ChangementMotDePasse } from '@fseg/contrats';
import { Button, PasswordInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useChangementMotDePasse, useMoi } from '../../api/moi';
import { APERCU } from '../../apercu/apercu';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ChoixLangue } from './ChoixLangue';
import { criteresMotDePasse, type CritereMotDePasse } from './criteresMotDePasse';
import { destinationApresConnexion } from './destination';
import classes from './MotDePasse.module.css';
import { useEnTeteLocalise } from './useEnTeteLocalise';

type Valeurs = Omit<ChangementMotDePasse, 'ancienMotDePasse'>;
const CRITERES: CritereMotDePasse[] = ['longueur', 'lettre', 'chiffre', 'identiques'];

/**
 * É-01 Mandatory password change (`/mot-de-passe`, outside the layout), mockup V02: first sign-in or reset,
 * before any other screen (criterion 4). Success → home page.
 */
export function PageMotDePasse() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { data: moi, isPending } = useMoi();
  const changement = useChangementMotDePasse();
  const entete = useEnTeteLocalise();
  const form = useForm<Valeurs>({
    mode: 'controlled',
    initialValues: { nouveauMotDePasse: '', confirmation: '' },
    validate: zod4Resolver(ChangementMotDePasseSchema),
  });

  if (isPending) return <Loading />;
  if (!moi) return <Navigate to="/connexion" replace />;
  if (!moi.doitChangerMotDePasse && !APERCU)
    return <Navigate to={destinationApresConnexion(moi, params.get('retour'))} replace />;

  const criteres = criteresMotDePasse(form.values.nouveauMotDePasse, form.values.confirmation);
  const erreur = (champ: keyof Valeurs) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);

  return (
    <div className={classes.ecran}>
      <main className={classes.carte}>
        <div className={classes.langue}>
          <ChoixLangue variante="clair" />
        </div>
        <div className={classes.logos}>
          {entete?.logoUrl ? <img src={entete.logoUrl} alt={t('e01.logo')} className={classes.logo} /> : <span />}
          <span className={classes.icone} aria-hidden="true">
            <Icon name="bar_chart" size={28} filled />
          </span>
        </div>
        <div className={classes.entete}>
          <h1 className={classes.titre}>{t('e01.motDePasseObligatoire.titre')}</h1>
          <p className={classes.texte}>{t('e01.motDePasseObligatoire.texte')}</p>
        </div>

        {changement.error ? <Banner tone="danger">{errorMessage(changement.error)}</Banner> : null}

        <form className={classes.formulaire} noValidate onSubmit={form.onSubmit((values) => changement.mutate(values))}>
          <PasswordInput
            label={t('e01.motDePasseObligatoire.nouveau')}
            autoComplete="new-password"
            autoFocus
            classNames={{ label: classes.label, input: classes.champ }}
            visibilityToggleButtonProps={{ 'aria-label': t('e01.afficherMotDePasse') }}
            {...form.getInputProps('nouveauMotDePasse')}
            error={erreur('nouveauMotDePasse')}
          />
          <PasswordInput
            label={t('e01.motDePasseObligatoire.confirmation')}
            autoComplete="new-password"
            classNames={{ label: classes.label, input: classes.champ }}
            visibilityToggleButtonProps={{ 'aria-label': t('e01.afficherMotDePasse') }}
            {...form.getInputProps('confirmation')}
            error={erreur('confirmation')}
          />
          <ul className={classes.criteres} aria-label={t('e01.motDePasseObligatoire.regles')}>
            {CRITERES.map((c) => (
              <li key={c} className={criteres[c] ? classes.critereOk : classes.critere}>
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
          <Button type="submit" fullWidth loading={changement.isPending} className={classes.bouton}>
            {t('e01.motDePasseObligatoire.enregistrer')}
          </Button>
        </form>

        {entete && (
          <p className={classes.pied}>
            {t('e01.piedEtablissement', { universite: entete.universite, faculte: entete.faculte })}
          </p>
        )}
      </main>
    </div>
  );
}
