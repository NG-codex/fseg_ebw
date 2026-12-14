import { ConnexionSchema, type Connexion } from '@fseg/contrats';
import { Button, PasswordInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConnexion } from '../../api/moi';
import { Icon } from '../../components/Icon';
import classes from './Connexion.module.css';
import { messageConnexion } from './messageConnexion';

const SECTION = 'calc(80 * var(--px))';
/** Icon size following the scale of the screen (see Connexion.module.css). */
const icone = (taille: number) => ({ fontSize: `max(20px, calc(${taille} * var(--px)))` });

/**
 * Sign-in card (V01): "Welcome", name and password in rounded fields with their icon (labels kept for screen
 * readers), password shown or hidden, "forgot password" help, button, error, and the secure access mention. On
 * success the session cookie is set by the server and the account is reloaded; the page then redirects.
 */
export function CarteConnexion({ sessionExpiree }: { sessionExpiree: boolean }) {
  const { t } = useTranslation();
  const connexion = useConnexion();
  const [aideOuverte, setAideOuverte] = useState(false);
  const form = useForm<Connexion>({
    mode: 'controlled',
    initialValues: { identifiant: '', motDePasse: '' },
    validate: zod4Resolver(ConnexionSchema),
  });
  const erreur = (champ: keyof Connexion) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);
  const champ = {
    label: classes.masque,
    input: classes.champ,
    section: classes.iconeChamp,
    error: classes.erreurChamp,
  };

  return (
    <main className={classes.carte}>
      <header className={classes.carteEntete}>
        <h2 className={classes.bienvenue}>{t('e01.bienvenue')}</h2>
        <p className={classes.invitation}>{t('e01.invitation')}</p>
      </header>

      {sessionExpiree && !connexion.error && (
        <div role="status" className={classes.avertissement}>
          <Icon name="schedule" size={18} />
          <span>{t('e01.sessionExpiree')}</span>
        </div>
      )}

      <form
        className={classes.formulaire}
        noValidate
        onSubmit={form.onSubmit((values) => connexion.mutate(ConnexionSchema.parse(values)))}
      >
        <TextInput
          label={t('e01.identifiant')}
          placeholder={t('e01.placeholderIdentifiant')}
          autoComplete="username"
          autoFocus
          leftSection={<Icon name="person" filled style={icone(30)} />}
          leftSectionWidth={SECTION}
          classNames={champ}
          {...form.getInputProps('identifiant')}
          error={erreur('identifiant')}
        />
        <PasswordInput
          label={t('e01.motDePasse')}
          placeholder={t('e01.motDePasse')}
          autoComplete="current-password"
          leftSection={<Icon name="lock" filled style={icone(30)} />}
          leftSectionWidth={SECTION}
          rightSectionWidth={SECTION}
          classNames={{ ...champ, innerInput: classes.champInterne, visibilityToggle: classes.oeil }}
          visibilityToggleButtonProps={{ 'aria-label': t('e01.afficherMotDePasse') }}
          {...form.getInputProps('motDePasse')}
          error={erreur('motDePasse')}
        />

        <div className={classes.ligneOubli}>
          <button
            type="button"
            className={classes.lienOublie}
            onClick={() => setAideOuverte((o) => !o)}
            aria-expanded={aideOuverte}
          >
            {t('e01.motDePasseOublie')}
          </button>
        </div>
        {aideOuverte && (
          <div role="note" className={classes.aide}>
            {t('e01.aideMotDePasseOublie')}
          </div>
        )}

        <Button
          type="submit"
          fullWidth
          loading={connexion.isPending}
          className={classes.bouton}
          leftSection={<Icon name="login" style={icone(28)} />}
        >
          {t('e01.seConnecter')}
        </Button>

        {connexion.error && (
          <div role="alert" className={classes.erreur}>
            <Icon name="error" size={18} />
            <span>{messageConnexion(connexion.error, t)}</span>
          </div>
        )}
      </form>

      <div className={classes.separateur} aria-hidden="true" />
      <p className={classes.acces}>
        <Icon name="verified_user" filled style={icone(26)} />
        {t('e01.accesSecurise')}
      </p>
    </main>
  );
}
