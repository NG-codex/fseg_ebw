import { ConnexionSchema, type Connexion } from '@fseg/contrats';
import { Button, PasswordInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { useConnexion } from '../../api/moi';
import { Icon } from '../../components/Icon';
import { formatTime } from '../../i18n/formats';
import classes from './Connexion.module.css';
import { messageConnexion } from './messageConnexion';

/** Notice shown above the form: session expired after inactivity, or signed out on purpose. */
export type AvisConnexion = 'expiree' | 'deconnecte' | null;

/** End of a temporary block sent by the server (`TROP_DE_TENTATIVES`, `params.jusqua`), if still to come. */
function finDuBlocage(error: unknown, maintenant: number): Date | null {
  if (!(error instanceof ApiError) || error.code !== 'TROP_DE_TENTATIVES') return null;
  const fin = error.params?.jusqua;
  const date = typeof fin === 'string' ? new Date(fin) : null;
  return date && !Number.isNaN(date.getTime()) && date.getTime() > maintenant ? date : null;
}

/**
 * Sign-in form (É-01) in the card: title, the way to get a name, notice, error, name and password (shown or
 * hidden, Caps Lock warning), "forgot password" help, button. During a temporary block the button says until
 * when and stays disabled. On success the server sets the session cookie; the page then redirects.
 */
export function CarteConnexion({ avis }: { avis: AvisConnexion }) {
  const { t } = useTranslation();
  const connexion = useConnexion();
  const [aideOuverte, setAideOuverte] = useState(false);
  const [majuscule, setMajuscule] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const form = useForm<Connexion>({
    mode: 'controlled',
    initialValues: { identifiant: '', motDePasse: '' },
    validate: zod4Resolver(ConnexionSchema),
  });

  const blocage = finDuBlocage(connexion.error, maintenant);
  // The button comes back by itself at the end of the block.
  useEffect(() => {
    if (!blocage) return;
    const attente = setTimeout(() => setMaintenant(Date.now()), blocage.getTime() - Date.now() + 500);
    return () => clearTimeout(attente);
  }, [blocage]);

  const erreur = (champ: keyof Connexion) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);
  const lireMajuscule = (e: KeyboardEvent<HTMLInputElement>) => setMajuscule(e.getModifierState('CapsLock'));
  const champ = { label: classes.label, input: classes.champ, error: classes.erreurChamp };

  return (
    <>
      <h1 className={`fseg-titre ${classes.titre}`}>{t('e01.titre')}</h1>
      <p className={classes.intro}>{t('e01.intro')}</p>

      {connexion.error ? (
        <div role="alert" className={`${classes.message} ${classes.msgErreur}`}>
          <Icon name="error" size={20} filled />
          <span>{messageConnexion(connexion.error, t)}</span>
        </div>
      ) : avis === 'expiree' ? (
        <div role="status" className={`${classes.message} ${classes.msgAttention}`}>
          <Icon name="schedule" size={20} />
          <span>{t('e01.sessionExpiree')}</span>
        </div>
      ) : avis === 'deconnecte' ? (
        <div role="status" className={`${classes.message} ${classes.msgInfo}`}>
          <Icon name="check_circle" size={20} filled />
          <span>{t('e01.deconnecte')}</span>
        </div>
      ) : null}

      <form
        className={classes.formulaire}
        noValidate
        onSubmit={form.onSubmit((values) => connexion.mutate(ConnexionSchema.parse(values)))}
      >
        <TextInput
          label={t('e01.identifiant')}
          autoComplete="username"
          autoFocus
          classNames={champ}
          {...form.getInputProps('identifiant')}
          error={erreur('identifiant')}
        />
        <div>
          <PasswordInput
            label={t('e01.motDePasse')}
            autoComplete="current-password"
            classNames={{ ...champ, innerInput: classes.champInterne, visibilityToggle: classes.oeil }}
            visibilityToggleButtonProps={{ 'aria-label': t('e01.afficherMotDePasse') }}
            onKeyDown={lireMajuscule}
            onKeyUp={lireMajuscule}
            {...form.getInputProps('motDePasse')}
            error={erreur('motDePasse')}
          />
          {majuscule && (
            <p className={classes.majuscule} role="status">
              <Icon name="keyboard_capslock" size={18} />
              {t('e01.majActivee')}
            </p>
          )}
        </div>

        <button
          type="button"
          className={classes.lien}
          onClick={() => setAideOuverte((o) => !o)}
          aria-expanded={aideOuverte}
        >
          {t('e01.motDePasseOublie')}
        </button>
        {aideOuverte && (
          <div role="note" className={classes.aide}>
            {t('e01.aideMotDePasseOublie')}
          </div>
        )}

        <Button type="submit" fullWidth loading={connexion.isPending} disabled={!!blocage} className={classes.bouton}>
          {blocage ? t('e01.bloqueBouton', { heure: formatTime(blocage) }) : t('e01.seConnecter')}
        </Button>
      </form>
    </>
  );
}
