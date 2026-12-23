import type { Compte, HabilitationsVue } from '@fseg/contrats';
import { Button, Group, Tabs } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useChangerStatutCompte,
  useDebloquerCompte,
  useReinitialiserMotDePasse,
  useCompte,
  useSupprimerCompte,
} from '../../api/comptes';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Loading } from '../../components/Loading';
import { notifyError, notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useDroits } from '../../droits/useDroits';
import { formatNumber } from '../../i18n/formats';
import {
  etatAffiche,
  libelleDerniereConnexion,
  libelleEtat,
  libellePerimetre,
  libelleProfil,
  libelleValidite,
  nomComplet,
  TONS_ETAT,
} from './affichage';
import { DecisionProfil } from './DecisionProfil';
import classes from './Comptes.module.css';
import { HistoriqueCompte } from './HistoriqueCompte';
import type { RemiseMotDePasse } from './MotDePasseRemis';

type Confirmation = 'desactiver' | 'activer' | 'supprimer' | 'reinitialiser' | null;

type Props = {
  id: string;
  onClose: () => void;
  onModifier: () => void;
  onMotDePasse: (remise: RemiseMotDePasse) => void;
  habilitations: HabilitationsVue | undefined;
};

/**
 * Account detail in a `FenetreDetail` (V52, rule 9): identity, security, profiles, history, and the life-cycle
 * buttons of its status (RG-46). Deactivating or deleting one's own account or the last active administrator
 * is shown disabled with its reason (criterion 8).
 */
export function DetailCompte({ id, onClose, onModifier, onMotDePasse, habilitations }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { data: compte, isLoading, error } = useCompte(id);
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const statut = useChangerStatutCompte();
  const supprimer = useSupprimerCompte();
  const reinitialiser = useReinitialiserMotDePasse();
  const debloquer = useDebloquerCompte();

  const fermerConfirmation = () => {
    setConfirmation(null);
    statut.reset();
    supprimer.reset();
    reinitialiser.reset();
  };

  const titre = compte ? (
    <Group gap="sm" component="span">
      <span>{t('e20.detail.titre', { identifiant: compte.identifiant })}</span>
      <StatusBadge tone={TONS_ETAT[etatAffiche(compte)]}>{libelleEtat(compte, t)}</StatusBadge>
    </Group>
  ) : (
    t('e20.detail.chargement')
  );

  return (
    <>
      <FenetreDetail
        opened
        onClose={onClose}
        title={titre}
        size="lg"
        error={error}
        actions={
          compte && (
            <ActionsCompte
              compte={compte}
              onModifier={onModifier}
              onConfirmer={setConfirmation}
              onDebloquer={() =>
                debloquer.mutate(compte.id, {
                  onSuccess: () => notifySuccess(t('e20.notifications.debloque', { identifiant: compte.identifiant })),
                  onError: notifyError,
                })
              }
              debloquage={debloquer.isPending}
            />
          )
        }
      >
        {isLoading ? (
          <Loading />
        ) : compte ? (
          <Tabs defaultValue="informations" color="forest">
            <Tabs.List>
              <Tabs.Tab value="informations">{t('e20.detail.ongletInformations')}</Tabs.Tab>
              {can('F-55') && <Tabs.Tab value="historique">{t('e20.detail.ongletHistorique')}</Tabs.Tab>}
            </Tabs.List>
            <Tabs.Panel value="informations" pt="md">
              <div className={classes.detailGrille}>
                <section className={classes.carteDetail}>
                  <h3 className={classes.carteDetailTitre}>{t('e20.detail.identite')}</h3>
                  <dl className={classes.definitions}>
                    <dt>{t('e20.champs.identifiant')}</dt>
                    <dd>{compte.identifiant}</dd>
                    <dt>{t('e20.champs.nomComplet')}</dt>
                    <dd>{nomComplet(compte)}</dd>
                    <dt>{t('e20.champs.courriel')}</dt>
                    <dd>{compte.courriel ?? '—'}</dd>
                    <dt>{t('e20.champs.telephone')}</dt>
                    <dd>{compte.telephone ?? '—'}</dd>
                    <dt>{t('e20.champs.langue')}</dt>
                    <dd>{t(`e20.langues.${compte.langue.toUpperCase()}`)}</dd>
                  </dl>
                </section>
                <section className={classes.carteDetail}>
                  <h3 className={classes.carteDetailTitre}>{t('e20.detail.securite')}</h3>
                  <dl className={classes.definitions}>
                    <dt>{t('e20.detail.derniereConnexion')}</dt>
                    <dd>{libelleDerniereConnexion(compte.derniereConnexion, t)}</dd>
                    <dt>{t('e20.detail.motDePasse')}</dt>
                    <dd>
                      {t(
                        compte.doitChangerMotDePasse
                          ? 'e20.detail.motDePasseProvisoire'
                          : 'e20.detail.motDePasseChoisi',
                      )}
                    </dd>
                    {compte.statutMotif && (
                      <>
                        <dt>{t('e20.detail.motifStatut')}</dt>
                        <dd>{compte.statutMotif}</dd>
                      </>
                    )}
                  </dl>
                </section>
              </div>
              <section className={`${classes.carteDetail} ${classes.carteDetailLarge}`}>
                <h3 className={classes.carteDetailTitre}>{t('e20.detail.profils')}</h3>
                {compte.affectations.length === 0 ? (
                  <p className={classes.blocTexte}>{t('e20.detail.aucunProfil')}</p>
                ) : (
                  <ul className={classes.listeProfils}>
                    {compte.affectations.map((a) => (
                      <li key={a.id} className={a.actif ? undefined : classes.profilInactif}>
                        <div className={classes.listeProfilsNom}>
                          <span>{libelleProfil(a.profil, habilitations, a)}</span>
                          {a.enAttenteValidation && (
                            <StatusBadge tone="warning">{t('e20.detail.enAttenteValidation')}</StatusBadge>
                          )}
                          {!a.actif && <StatusBadge tone="neutral">{t('e20.detail.profilRetire')}</StatusBadge>}
                        </div>
                        <div className={classes.listeProfilsInfo}>
                          <span>{`${libelleValidite(a, t)} · ${t('e20.detail.perimetre', { perimetre: libellePerimetre(a, t) })}`}</span>
                          {a.derogation && (
                            <span className={classes.derogation}>
                              {t('e20.detail.derogation', { motif: a.derogation })}
                            </span>
                          )}
                          {a.derogationDoyen && a.motifValidation && (
                            <span className={classes.derogation}>
                              {t('e20.detail.motifDoyen', { motif: a.motifValidation })}
                            </span>
                          )}
                        </div>
                        {a.enAttenteValidation && can('F-53', 'V') && (
                          <DecisionProfil
                            affectation={a}
                            identifiant={compte.identifiant}
                            habilitations={habilitations}
                            incompatibleAvec={compte.cumuls
                              .filter((c) => c.nature === 'INCOMPATIBLE' && c.profils.includes(a.profil))
                              .flatMap((c) => c.profils.filter((p) => p !== a.profil))}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </Tabs.Panel>
            {can('F-55') && (
              <Tabs.Panel value="historique" pt="md">
                <HistoriqueCompte utilisateurId={compte.id} />
              </Tabs.Panel>
            )}
          </Tabs>
        ) : null}
      </FenetreDetail>

      {compte && (
        <>
          <ConfirmationSensible
            opened={confirmation === 'desactiver' || confirmation === 'activer'}
            onClose={fermerConfirmation}
            title={t(
              confirmation === 'activer' ? 'e20.confirmations.activerTitre' : 'e20.confirmations.desactiverTitre',
              {
                identifiant: compte.identifiant,
              },
            )}
            consequences={t(confirmation === 'activer' ? 'e20.confirmations.activer' : 'e20.confirmations.desactiver')}
            confirmLabel={t(confirmation === 'activer' ? 'commun.actions.activer' : 'commun.actions.desactiver')}
            requireMotif
            submitting={statut.isPending}
            error={statut.error}
            onConfirm={(motif) =>
              statut.mutate(
                {
                  id: compte.id,
                  action: confirmation === 'activer' ? 'activer' : 'desactiver',
                  motif,
                  version: compte.version,
                },
                {
                  onSuccess: () => {
                    notifySuccess(
                      t(confirmation === 'activer' ? 'e20.notifications.active' : 'e20.notifications.desactive', {
                        identifiant: compte.identifiant,
                      }),
                    );
                    fermerConfirmation();
                  },
                },
              )
            }
          />
          <ConfirmationSensible
            opened={confirmation === 'supprimer'}
            onClose={fermerConfirmation}
            title={t('e20.confirmations.supprimerTitre', { identifiant: compte.identifiant })}
            consequences={
              compte.jamaisUtilise
                ? t('e20.confirmations.supprimerJamaisUtilise')
                : t('e20.confirmations.supprimerUtilise', {
                    count: compte.operationsJournal ?? 0,
                    nombre: formatNumber(compte.operationsJournal ?? 0),
                  })
            }
            confirmLabel={t('e20.confirmations.supprimerBouton')}
            requireMotif
            confirmWord={compte.identifiant}
            submitting={supprimer.isPending}
            error={supprimer.error}
            onConfirm={(motif) =>
              supprimer.mutate(
                { id: compte.id, motif, identifiant: compte.identifiant, version: compte.version },
                {
                  onSuccess: () => {
                    notifySuccess(t('e20.notifications.supprime', { identifiant: compte.identifiant }));
                    fermerConfirmation();
                    onClose();
                  },
                },
              )
            }
          />
          <ConfirmationSensible
            opened={confirmation === 'reinitialiser'}
            onClose={fermerConfirmation}
            title={t('e20.confirmations.reinitialiserTitre', { identifiant: compte.identifiant })}
            consequences={t('e20.confirmations.reinitialiser')}
            confirmLabel={t('e20.actions.reinitialiser')}
            confirmIcon="lock_reset"
            submitting={reinitialiser.isPending}
            error={reinitialiser.error}
            onConfirm={() =>
              reinitialiser.mutate(compte.id, {
                onSuccess: (r) => {
                  fermerConfirmation();
                  onMotDePasse({
                    identifiant: compte.identifiant,
                    nomComplet: nomComplet(compte),
                    motDePasse: r.motDePasseProvisoire,
                    le: new Date().toISOString(),
                  });
                },
              })
            }
          />
        </>
      )}
    </>
  );
}

type ActionsProps = {
  compte: Compte;
  onModifier: () => void;
  onConfirmer: (c: Confirmation) => void;
  onDebloquer: () => void;
  debloquage: boolean;
};

/** Footer buttons by status (RG-46 table of the spec); none for a deleted account. */
function ActionsCompte({ compte, onModifier, onConfirmer, onDebloquer, debloquage }: ActionsProps) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const etat = etatAffiche(compte);
  if (etat === 'SUPPRIME') return null;
  const gerer = can('F-52', 'E');
  const modifier = gerer || can('F-53', 'E');
  const raisonProtection = compte.proprecompte
    ? t('erreurs.api.PROPRE_COMPTE')
    : compte.dernierAdministrateur
      ? t('erreurs.api.DERNIER_ADMINISTRATEUR')
      : null;
  if (!modifier) return null;
  return (
    <div className={classes.piedDetail}>
      <Group gap="sm">
        <Button variant="default" onClick={onModifier}>
          {t('commun.actions.modifier')}
        </Button>
        {gerer && etat !== 'DESACTIVE' && (
          <Button variant="default" onClick={() => onConfirmer('reinitialiser')}>
            {t('e20.actions.reinitialiser')}
          </Button>
        )}
        {gerer && etat === 'BLOQUE' && (
          <Button variant="light" color="gold" loading={debloquage} onClick={onDebloquer}>
            {t('e20.actions.debloquer')}
          </Button>
        )}
      </Group>
      {gerer && (
        <Group gap="sm">
          {etat === 'DESACTIVE' ? (
            <Button onClick={() => onConfirmer('activer')}>{t('commun.actions.activer')}</Button>
          ) : (
            <ActionDesactivee variant="default" reason={raisonProtection} onClick={() => onConfirmer('desactiver')}>
              {t('commun.actions.desactiver')}
            </ActionDesactivee>
          )}
          <ActionDesactivee color="brick" reason={raisonProtection} onClick={() => onConfirmer('supprimer')}>
            {t('commun.actions.supprimer')}
          </ActionDesactivee>
        </Group>
      )}
    </div>
  );
}
