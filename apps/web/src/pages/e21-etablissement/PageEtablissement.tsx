import type { EtablissementVersion, TypeDocument } from '@fseg/contrats';
import { Group, Select, Stack, Tabs } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { useForm } from '@mantine/form';
import 'dayjs/locale/fr';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  useEnregistrerBrouillon,
  useSoumettreVersion,
  useValiderVersion,
  useVersionsEtablissement,
} from '../../api/etablissement';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { FenetreDetail } from '../../components/FenetreDetail';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import { notifyError, notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { SiDroit } from '../../droits/SiDroit';
import { BoutonDemandeCorrection } from '../e30-demandes-correction/BoutonDemandeCorrection';
import { ApercuEntete } from './ApercuEntete';
import { ApercuImprime } from './ApercuImprime';
import { ApercuPied } from './ApercuPied';
import { ApercuSignatures } from './ApercuSignatures';
import classes from './Etablissement.module.css';
import { HistoriqueVersions } from './HistoriqueVersions';
import { dateEffet, statutAffiche, TONS_STATUT } from './statutsVersion';
import { OngletIdentite } from './OngletIdentite';
import { OngletPied } from './OngletPied';
import { OngletSignataires } from './OngletSignataires';
import { TYPES_MENTIONS } from './typesDocuments';
import {
  erreursEtablissement,
  saisie,
  valeursDepuis,
  valeursVides,
  type ValeursEtablissement,
} from './valeursEtablissement';

type Onglet = 'identite' | 'signataires' | 'pied';
const EN_COURS = new Set(['BROUILLON', 'SOUMISE']);

/**
 * É-21 Institution settings (`/parametrage/etablissement`, F-57), mockups V04 and V05 in the v3 look: a versioned identity (header,
 * logos, footer, signatories) edited as a draft by GS, submitted, then approved by RF; live preview on the right;
 * history of versions below. The translation glossary tab (F-68) waits for the `traductions` module (version 1.1).
 */
export function PageEtablissement() {
  const { t, i18n } = useTranslation();
  const { can } = useDroits();
  const { data: versions, isLoading, error, refetch } = useVersionsEtablissement();
  const voir = useUrlModal('version');
  const [onglet, setOnglet] = useState<Onglet>('identite');
  const [typeSignataires, setTypeSignataires] = useState<TypeDocument>('PV_UE');
  const [typePied, setTypePied] = useState<TypeDocument>('RELEVE_NOTES');
  const [confirmerValidation, setConfirmerValidation] = useState(false);
  const [invalide, setInvalide] = useState(false);
  const enregistrer = useEnregistrerBrouillon();
  const soumettre = useSoumettreVersion();
  const valider = useValiderVersion();

  const enVigueur = versions?.find((v) => v.enVigueur);
  const courante: EtablissementVersion | undefined = versions?.find((v) => EN_COURS.has(v.statut));
  const soumise = courante?.statut === 'SOUMISE';
  const peutSaisir = can('F-57', 'E');
  const lectureSeule = !peutSaisir || soumise;

  const form = useForm<ValeursEtablissement>({
    mode: 'controlled',
    initialValues: valeursVides(),
    validate: erreursEtablissement,
  });
  const base = courante ?? enVigueur;
  const cleBase = base ? `${base.id}-${base.statut}` : 'vide';
  useEffect(() => {
    if (!versions) return;
    const valeurs = base ? valeursDepuis(base, !courante) : valeursVides();
    form.setValues(valeurs);
    form.resetDirty(valeurs);
    form.clearErrors();
    // Reset only when the version shown changes (after a save, a submission or an approval).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleBase, !!versions]);

  const ouvrirVersion = useCallback((id: string) => voir.open(id), [voir]);
  const versionVue = useMemo(() => versions?.find((v) => v.id === voir.value), [versions, voir.value]);

  const sauver = (ensuite?: (v: EtablissementVersion) => void) => {
    const resultat = form.validate();
    setInvalide(resultat.hasErrors);
    if (resultat.hasErrors) {
      setOnglet(ongletDe(Object.keys(resultat.errors)[0] ?? ''));
      return;
    }
    enregistrer.mutate(
      { brouillon: courante ?? null, contenu: saisie(form.values) },
      {
        onSuccess: (v) => {
          if (ensuite) ensuite(v);
          else notifySuccess(t('e21.notifications.brouillon'));
        },
        onError: notifyError,
      },
    );
  };
  const soumettreVersion = () =>
    sauver((v) =>
      soumettre.mutate(
        { id: v.id, version: v.version },
        { onSuccess: () => notifySuccess(t('e21.notifications.soumise')), onError: notifyError },
      ),
    );

  // v3: the sentence under the title says which version is in force and which one is being prepared.
  const sousTitre = !versions
    ? undefined
    : courante
      ? enVigueur
        ? t('e21.sousTitre.enCours', { version: courante.numero, vigueur: enVigueur.numero })
        : t('e21.sousTitre.premiere', { version: courante.numero })
      : enVigueur
        ? t('e21.sousTitre.enVigueur', { version: enVigueur.numero, date: dateEffet(enVigueur.dateEffet) })
        : t('e21.sousTitre.aucune');

  const raisonSoumettre = soumise ? t('e21.raisons.dejaSoumise') : null;
  const raisonValider = !soumise ? t('e21.raisons.pasSoumise') : null;

  const apercu =
    onglet === 'signataires' ? (
      <ApercuSignatures v={form.values} type={typeSignataires} />
    ) : onglet === 'pied' ? (
      <ApercuPied v={form.values} type={typePied} version={courante ? null : (enVigueur?.numero ?? null)} />
    ) : (
      <ApercuEntete v={form.values} />
    );

  return (
    <>
      <PageHeader
        title={t('e21.titre')}
        subtitle={sousTitre}
        breadcrumbs={[{ label: t('menu.parametrage') }, { label: t('e21.titre') }]}
        actions={
          <>
            {courante && (
              <StatusBadge tone={TONS_STATUT[courante.statut]}>{t(`e21.statuts.${courante.statut}`)}</StatusBadge>
            )}
            {/* The faculty reports a mistake of the institution's identity to the registrar (RG-57, F-77 E). */}
            <SiDroit fonction="F-77" niveau="E">
              <BoutonDemandeCorrection contextes={[{ objet: 'ETABLISSEMENT' }]} />
            </SiDroit>
          </>
        }
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ModalError error={error} onReload={() => refetch()} />
      ) : (
        <DatesProvider settings={{ locale: i18n.language }}>
          <Stack gap="md">
            {soumise && (
              <Banner tone="warning" title={t('e21.bandeaux.soumiseTitre')}>
                {t(peutSaisir ? 'e21.bandeaux.soumiseSaisie' : 'e21.bandeaux.soumise', {
                  date: dateEffet(courante.dateEffet),
                })}
              </Banner>
            )}
            {/* Returned to draft by a correction request of the Dean (RG-57, F-77): its number, motif and author. */}
            {courante?.statut === 'BROUILLON' && courante.renvoi && (
              <Banner
                tone="warning"
                title={t('e21.bandeaux.renvoyeeTitre')}
                action={
                  <Link to={`/demandes-correction?demande=${courante.renvoi.demandeId}`}>
                    {t('e21.bandeaux.voirDemande')}
                  </Link>
                }
              >
                {t(peutSaisir ? 'e21.bandeaux.renvoyeeSaisie' : 'e21.bandeaux.renvoyee', {
                  numero: courante.renvoi.numero,
                  date: dateEffet(courante.renvoi.le),
                  par: courante.renvoi.par,
                  motif: courante.renvoi.motif,
                })}
              </Banner>
            )}
            {!courante && enVigueur && peutSaisir && (
              <Banner tone="info">{t('e21.bandeaux.nouveauBrouillon', { version: enVigueur.numero })}</Banner>
            )}
            {!peutSaisir && !soumise && <Banner tone="info">{t('e21.bandeaux.lecture')}</Banner>}

            <Tabs value={onglet} onChange={(x) => x && setOnglet(x as Onglet)} color="forest">
              <Tabs.List>
                <Tabs.Tab value="identite">{t('e21.onglets.identite')}</Tabs.Tab>
                <Tabs.Tab value="signataires">{t('e21.onglets.signataires')}</Tabs.Tab>
                <Tabs.Tab value="pied">{t('e21.onglets.pied')}</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value={onglet} pt="md">
                <Stack gap="md">
                  <div className={classes.disposition}>
                    <div>
                      {onglet === 'identite' && <OngletIdentite form={form} lectureSeule={lectureSeule} />}
                      {onglet === 'signataires' && (
                        <OngletSignataires
                          form={form}
                          lectureSeule={lectureSeule}
                          type={typeSignataires}
                          onType={setTypeSignataires}
                        />
                      )}
                      {onglet === 'pied' && <OngletPied form={form} lectureSeule={lectureSeule} />}
                    </div>
                    <aside className={classes.colonneApercu} aria-label={t('e21.apercu.titre')}>
                      <div className={classes.apercuEntete}>
                        <h2 className={classes.carteTitre}>{t(`e21.apercu.titres.${onglet}`)}</h2>
                        <StatusBadge tone="success">{t('e21.apercu.tempsReel')}</StatusBadge>
                      </div>
                      {onglet === 'pied' && (
                        <Select
                          label={t('e21.apercu.pour')}
                          size="xs"
                          allowDeselect={false}
                          value={typePied}
                          onChange={(x) => x && setTypePied(x as TypeDocument)}
                          data={TYPES_MENTIONS.map((ty) => ({ value: ty, label: t(`e21.typesDocument.${ty}`) }))}
                        />
                      )}
                      {onglet === 'signataires' && (
                        <p className={classes.aide}>{t(`e21.typesDocument.${typeSignataires}`)}</p>
                      )}
                      {apercu}
                      <ApercuImprime
                        lireContenu={() => saisie(form.values)}
                        typeInitial={
                          onglet === 'signataires' ? typeSignataires : onglet === 'pied' ? typePied : 'PV_UE'
                        }
                      />
                    </aside>
                  </div>

                  {invalide && Object.keys(form.errors).length > 0 && (
                    <Banner tone="danger">{t('e21.erreurs.formulaire')}</Banner>
                  )}
                  {(peutSaisir || can('F-57', 'V')) && (
                    <div className={classes.barreActions}>
                      {peutSaisir && (
                        <>
                          <ActionDesactivee
                            variant="default"
                            reason={raisonSoumettre}
                            loading={enregistrer.isPending && !soumettre.isPending}
                            onClick={() => sauver()}
                          >
                            {t('e21.actions.enregistrerBrouillon')}
                          </ActionDesactivee>
                          <ActionDesactivee
                            reason={raisonSoumettre}
                            loading={soumettre.isPending}
                            onClick={soumettreVersion}
                          >
                            {t('e21.actions.soumettre')}
                          </ActionDesactivee>
                        </>
                      )}
                      {can('F-57', 'V') && (
                        <>
                          <span className={classes.aide}>{t('e21.actions.doyen')}</span>
                          <ActionDesactivee reason={raisonValider} onClick={() => setConfirmerValidation(true)}>
                            {t('commun.actions.valider')}
                          </ActionDesactivee>
                        </>
                      )}
                    </div>
                  )}
                </Stack>
              </Tabs.Panel>
            </Tabs>

            {versions && versions.length > 0 && <HistoriqueVersions versions={versions} onVoir={ouvrirVersion} />}
          </Stack>
        </DatesProvider>
      )}

      {courante && (
        <ConfirmationSensible
          opened={confirmerValidation}
          onClose={() => {
            setConfirmerValidation(false);
            valider.reset();
          }}
          title={t('e21.validation.titre', { version: courante.numero })}
          consequences={t('e21.validation.consequences', { date: dateEffet(courante.dateEffet) })}
          confirmLabel={t('commun.actions.valider')}
          requireAcknowledgement
          submitting={valider.isPending}
          error={valider.error}
          onConfirm={() =>
            valider.mutate(
              { id: courante.id, version: courante.version },
              {
                onSuccess: () => {
                  setConfirmerValidation(false);
                  notifySuccess(t('e21.notifications.validee', { version: courante.numero }));
                },
              },
            )
          }
        />
      )}

      {versionVue && (
        <FenetreDetail
          opened
          onClose={voir.close}
          size="lg"
          title={
            <Group gap="sm" component="span">
              <span>{t('e21.historique.titreVersion', { version: versionVue.numero })}</span>
              <StatusBadge tone={TONS_STATUT[statutAffiche(versionVue, enVigueur)]}>
                {t(`e21.statuts.${statutAffiche(versionVue, enVigueur)}`)}
              </StatusBadge>
            </Group>
          }
        >
          <dl className={classes.definitions}>
            <dt>{t('e21.historique.dateEffet')}</dt>
            <dd>{dateEffet(versionVue.dateEffet)}</dd>
            <dt>{t('e21.historique.auteur')}</dt>
            <dd>{versionVue.creePar || '—'}</dd>
            <dt>{t('e21.historique.validePar')}</dt>
            <dd>{versionVue.validePar ?? '—'}</dd>
            <dt>{t('e21.champs.sigleFaculte')}</dt>
            <dd>{`${versionVue.sigleUniversite} · ${versionVue.sigleFaculte}`}</dd>
          </dl>
          <ApercuEntete v={valeursDepuis(versionVue, false)} />
          <ApercuPied v={valeursDepuis(versionVue, false)} type="RELEVE_NOTES" version={versionVue.numero} />
        </FenetreDetail>
      )}
    </>
  );
}

/** Tab holding a field in error, to show it after a refused save. */
function ongletDe(champ: string): Onglet {
  if (champ.startsWith('signataires')) return 'signataires';
  if (/^(lignesPied|dispositionPied|mentionsPiedParType|elementsPied)/.test(champ)) return 'pied';
  return 'identite';
}
