import type { Epreuve } from '@fseg/contrats';
import { Button, TextInput } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useImprimerFeuillePresence, useSaisirPresents } from '../../api/evaluations';
import { usePeutEditer } from '../../api/editions';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { FenetreFormulaire } from '../../components/FenetreFormulaire';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatDate } from '../../i18n/formats';
import classes from './PageEnTetes.module.css';
import { presentsEpreuve } from './presents';

type Props = {
  epreuve: Epreuve;
  /** Why the header entry is closed (session state, épreuve checked or lifted): the number cannot change either. */
  raison: string | null;
};

/**
 * Students present at the épreuve (RG-56, decision of 18/12/2026): the number read on the attendance sheet and its
 * reference (`PUT /epreuves/{id}/presents`, F-20 E), compared with the copies; a gap blocks "Terminer la saisie"
 * (no motif: the headers or the number must be corrected). Changing it after "Terminer" reopens the header entry.
 * Also the shortcut to print the attendance sheet, for the accounts whose catalogue offers it.
 */
export function CartePresents({ epreuve, raison }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const saisir = useSaisirPresents(epreuve);
  const imprimer = useImprimerFeuillePresence();
  const peutImprimer = usePeutEditer('FEUILLE_PRESENCE');
  const [ouverte, setOuverte] = useState(false);
  const [nombre, setNombre] = useState('');
  const [reference, setReference] = useState('');
  const [tente, setTente] = useState(false);
  const { presents, copies, ecart } = presentsEpreuve(epreuve);
  const peutSaisir = can('F-20', 'E');
  if (!peutSaisir && !peutImprimer) return null;

  const ouvrir = () => {
    setNombre(presents === null ? '' : String(presents));
    setReference(epreuve.presents?.reference ?? '');
    setTente(false);
    saisir.reset();
    setOuverte(true);
  };
  const nombreValide = /^\d{1,6}$/.test(nombre.trim());
  const enregistrer = () => {
    setTente(true);
    if (!nombreValide) return;
    saisir.mutate(
      { nombre: Number(nombre.trim()), ...(reference.trim() ? { reference: reference.trim() } : {}) },
      {
        onSuccess: () => {
          setOuverte(false);
          notifySuccess(t('e10.presents.enregistre'));
        },
      },
    );
  };
  const lancerImpression = () =>
    imprimer.mutate(
      { epreuve },
      {
        onSuccess: (pret) =>
          notifySuccess(t(pret ? 'e10.presents.feuilleTelechargee' : 'e10.presents.feuilleEnPreparation')),
        onError: notifyError,
      },
    );

  return (
    <section className={classes.carte} aria-label={t('e10.presents.titre')}>
      <header className={classes.carteEntete}>
        <h2 className={classes.carteTitreTexte}>{t('e10.presents.titre')}</h2>
        {presents === null ? (
          <StatusBadge tone="neutral">{t('e10.presents.nonSaisi')}</StatusBadge>
        ) : ecart === 0 ? (
          <StatusBadge tone="success">{t('e10.presents.accord')}</StatusBadge>
        ) : (
          <StatusBadge tone="danger">
            {t('e10.presents.ecart', { ecart: ecart && ecart > 0 ? `+${ecart}` : ecart })}
          </StatusBadge>
        )}
      </header>
      <p className={classes.presentsChiffres}>{t('e10.presents.chiffres', { copies, presents: presents ?? '—' })}</p>
      {epreuve.presents && (
        <p className={classes.aide}>
          {t('e10.presents.saisiPar', {
            reference: epreuve.presents.reference ?? '—',
            nom: epreuve.presents.saisiPar ?? '—',
            date: formatDate(epreuve.presents.saisiLe),
          })}
        </p>
      )}
      {presents !== null && ecart !== 0 && <p className={classes.aide}>{t('e10.presents.ecartBloquant')}</p>}
      {peutSaisir && (
        <ActionDesactivee
          variant="default"
          fullWidth
          reason={raison}
          leftSection={<Icon name="groups" size={18} />}
          onClick={ouvrir}
        >
          {presents === null ? t('e10.presents.saisir') : t('e10.presents.modifier')}
        </ActionDesactivee>
      )}
      {peutImprimer && (
        <Button
          variant="subtle"
          fullWidth
          leftSection={<Icon name="print" size={18} />}
          loading={imprimer.isPending}
          onClick={lancerImpression}
        >
          {t('e10.presents.imprimerFeuille')}
        </Button>
      )}

      <FenetreFormulaire
        opened={ouverte}
        onClose={() => setOuverte(false)}
        title={t('e10.presents.fenetreTitre', { code: epreuve.codeMatiere })}
        dirty={nombre !== (presents === null ? '' : String(presents))}
        submitLabel={t('e10.presents.enregistrer')}
        submitting={saisir.isPending}
        error={saisir.error}
        onSubmit={enregistrer}
      >
        <p className={classes.aide}>{t('e10.presents.texte', { copies })}</p>
        {epreuve.enTetesTermines && <Banner tone="warning">{t('e10.presents.rouvre')}</Banner>}
        <TextInput
          label={t('e10.presents.nombre')}
          value={nombre}
          onChange={(e) => setNombre(e.currentTarget.value)}
          inputMode="numeric"
          maxLength={6}
          withAsterisk
          data-autofocus
          error={tente && !nombreValide ? t('e10.presents.nombreInvalide') : undefined}
        />
        <TextInput
          label={t('e10.presents.reference')}
          placeholder={t('e10.presents.referenceExemple')}
          value={reference}
          onChange={(e) => setReference(e.currentTarget.value)}
          maxLength={80}
        />
      </FenetreFormulaire>
    </section>
  );
}
