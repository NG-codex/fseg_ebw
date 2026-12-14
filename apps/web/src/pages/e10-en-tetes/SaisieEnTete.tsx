import type { Epreuve } from '@fseg/contrats';
import { Loader, TextInput } from '@mantine/core';
import { useEffect, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { localized } from '../../i18n/formats';
import { nomComplet } from './libelles';
import classes from './PageEnTetes.module.css';
import type { useSaisieEnTete } from './useSaisieEnTete';

type Props = {
  epreuve: Epreuve;
  saisie: ReturnType<typeof useSaisieEnTete>;
  /** Why the entry is closed (session state, separation of duties); null: entry open. */
  raison: string | null;
};

const surEntree = (action: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  action();
};

/**
 * Entry card of one copy header (mockup V28): large number and matricule fields, then the student found for the
 * matricule, to compare with the handwritten name. Only this header is shown to the operator (invariant 3).
 */
export function SaisieEnTete({ epreuve, saisie, raison }: Props) {
  const { t } = useTranslation();
  const ferme = raison !== null;
  const { champNumero } = saisie;
  // Keyboard mode: the number field is ready as soon as the entry is open.
  useEffect(() => {
    if (!ferme) champNumero.current?.focus();
  }, [ferme, champNumero]);
  const { candidat } = saisie;
  return (
    <section className={classes.carteSaisie} aria-label={t('e10.saisie.aria')}>
      <header className={classes.carteTitre}>
        <span className={classes.carteTitreTexte}>
          <Icon name="assignment" size={20} color="var(--fseg-primary)" />
          {t('e10.saisie.titre', {
            code: epreuve.codeMatiere,
            intitule: localized(epreuve.intitule, epreuve.intituleEn),
          })}
        </span>
        <span className={classes.aide}>{t('e10.saisie.rapide')}</span>
      </header>

      <div className={classes.champs}>
        <TextInput
          ref={saisie.champNumero}
          label={t('e10.saisie.numero')}
          value={saisie.numero}
          onChange={(e) => saisie.setNumero(e.currentTarget.value)}
          onKeyDown={surEntree(saisie.validerNumero)}
          disabled={ferme}
          autoComplete="off"
          size="lg"
          classNames={{ input: classes.champGrand }}
          error={saisie.horsPlage ? t('e10.saisie.horsPlage') : undefined}
        />
        <TextInput
          ref={saisie.champMatricule}
          label={t('e10.saisie.matricule')}
          value={saisie.matricule}
          onChange={(e) => saisie.setMatricule(e.currentTarget.value)}
          onKeyDown={surEntree(saisie.validerMatricule)}
          disabled={ferme}
          autoComplete="off"
          size="lg"
          classNames={{ input: classes.champGrand }}
          rightSection={saisie.recherchePending ? <Loader size="sm" /> : undefined}
        />
      </div>

      {saisie.identification &&
        (candidat ? (
          <div className={candidat.autorise ? classes.identifie : classes.identifieAlerte} role="status">
            <div>
              <p className={classes.identifieLibelle}>{t('e10.saisie.identifie')}</p>
              <p className={classes.identifieNom}>
                {nomComplet(candidat)} – {candidat.formation}
              </p>
            </div>
            {candidat.aDejaUneCopie ? (
              <StatusBadge tone="danger" icon={<Icon name="block" size={16} />}>
                {t('e10.saisie.dejaAssocie')}
              </StatusBadge>
            ) : candidat.autorise ? (
              <StatusBadge tone="success" icon={<Icon name="verified" size={16} />}>
                {t('e10.saisie.autorise')}
              </StatusBadge>
            ) : (
              <StatusBadge tone="warning" icon={<Icon name="warning" size={16} />}>
                {t('e10.saisie.nonAutorise')}
              </StatusBadge>
            )}
          </div>
        ) : (
          <div className={classes.inconnu} role="status">
            <p className={classes.identifieLibelle}>
              {t('e10.saisie.inconnuTitre', { matricule: saisie.matricule.trim().toUpperCase() })}
            </p>
            <p className={classes.aide}>{t('e10.saisie.inconnuTexte')}</p>
          </div>
        ))}

      <p className={classes.aide}>
        {saisie.identification ? t('e10.saisie.consigneEnregistrer') : t('e10.saisie.consigne')}
      </p>
      <div>
        <ActionDesactivee
          size="md"
          reason={raison ?? (saisie.identification ? null : t('e10.saisie.raisonIdentifier'))}
          leftSection={<Icon name="keyboard_return" size={18} />}
          loading={saisie.enregistrement}
          onClick={saisie.validerMatricule}
        >
          {t('e10.saisie.enregistrer')}
        </ActionDesactivee>
      </div>
    </section>
  );
}
