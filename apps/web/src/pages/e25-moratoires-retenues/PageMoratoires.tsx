import { MoratoireSchema } from '@fseg/contrats';
import { Button, Group, Select, Tabs } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useMoratoires, type StatutMoratoire } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ConfirmationMoratoire, type ActionMoratoire } from './ConfirmationMoratoire';
import { FicheDepuisEcran } from '../e06-etudiants/FicheDepuisEcran';
import { DetailMoratoire } from './DetailMoratoire';
import { FenetreMoratoire } from './FenetreMoratoire';
import { FenetrePieces } from './FenetrePieces';
import { OngletRetenues } from './OngletRetenues';
import { useColonnesMoratoires } from './useColonnesMoratoires';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Statuses the server filters on (`GET /moratoires?statut=`), in the order of the contract. */
const STATUTS = MoratoireSchema.shape.statut.options;
const estStatut = (v: string | null): v is StatutMoratoire => STATUTS.some((s) => s === v);

/**
 * É-25 Moratoires (`/inscriptions/moratoires`, F-61): decisions of the Dean recorded by GS (E), validated or cancelled
 * by RF (V). `?nouveau=1` (or `?nouveau=<inscription>` from É-07) opens the form, `?detail=<id>` a moratorium,
 * `?statut=` filters on a status of the server; an unknown status is ignored, with a note, and the year is shown.
 */
export function PageMoratoires() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee, label } = useAnnee();
  const nouveau = useUrlModal('nouveau');
  const detail = useUrlModal('detail');
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [piecesOuvertes, setPiecesOuvertes] = useState(false);
  const [action, setAction] = useState<ActionMoratoire | null>(null);
  const [params, setParams] = useSearchParams();
  const statutDemande = params.get('statut');
  const statut = estStatut(statutDemande) ? statutDemande : undefined;
  const choisirStatut = (valeur: string | null) =>
    setParams(
      (actuels) => {
        const suivants = new URLSearchParams(actuels);
        if (valeur) suivants.set('statut', valeur);
        else suivants.delete('statut');
        return suivants;
      },
      { replace: true },
    );
  const { data, isLoading, error } = useMoratoires(annee?.id, statut);
  const colonnes = useColonnesMoratoires((moratoire) => setAction({ type: 'valider', moratoire }));

  const lignes = data ?? [];
  const enAttente = lignes.filter((m) => m.statut === 'EN_ATTENTE').length;
  const ouvert = lignes.find((m) => m.id === detail.value);
  const canSaisir = can('F-61', 'E');
  const boutonNouveau = canSaisir && (
    <Button leftSection={<Icon name="add" size={18} />} onClick={() => nouveau.open('1')}>
      {t('e25.moratoires.nouveau')}
    </Button>
  );
  // The list of documents of the file (RG-61): set by the registry (F-80 E), read by who records or decides.
  const boutonPieces = can('F-61', 'L') && (
    <Button variant="default" leftSection={<Icon name="checklist" size={18} />} onClick={() => setPiecesOuvertes(true)}>
      {t('e25.pieces.bouton')}
    </Button>
  );

  const listeMoratoires = (
    <>
      {statutDemande !== null && !statut && <Banner tone="info">{t('e25.moratoires.filtres.inconnu')}</Banner>}
      {error ? (
        <Banner tone="danger">{errorMessage(error)}</Banner>
      ) : (
        <TableauListe
          ariaLabel={t('e25.moratoires.aria')}
          columns={colonnes}
          data={lignes}
          getRowId={(m) => m.id}
          loading={isLoading}
          onRowClick={(m) => detail.open(m.id)}
          highlightedRowId={highlighted}
          filters={
            <Select
              aria-label={t('e25.moratoires.filtres.statut')}
              placeholder={t('e25.moratoires.filtres.tous')}
              clearable
              w={260}
              data={STATUTS.map((s) => ({ value: s, label: t(`e25.moratoires.statuts.${s}`) }))}
              value={statut ?? null}
              onChange={choisirStatut}
            />
          }
          empty={
            statut
              ? {
                  title: t('e25.moratoires.filtres.videTitre', {
                    statut: t(`e25.moratoires.statuts.${statut}`),
                    annee: label,
                  }),
                  text: t('e25.moratoires.filtres.videTexte'),
                }
              : {
                  title: t('e25.moratoires.vide.titre', { annee: label }),
                  text: t('e25.moratoires.vide.texte'),
                  action: boutonNouveau,
                }
          }
        />
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title={t('e25.moratoires.titre')}
        subtitle={
          data &&
          t(enAttente > 0 ? 'e25.moratoires.sousTitreAttente' : 'e25.moratoires.sousTitre', {
            count: data.length,
            annee: label,
            attente: enAttente,
          })
        }
        breadcrumbs={[
          { label: t('e07.titre'), to: can('F-14') ? '/inscriptions' : undefined },
          { label: t('e25.moratoires.titre') },
        ]}
        actions={
          <Group gap="sm">
            {boutonPieces}
            {boutonNouveau}
          </Group>
        }
      />
      {can('F-62', 'L') ? (
        <Tabs defaultValue="moratoires" keepMounted={false}>
          <Tabs.List mb="md">
            <Tabs.Tab value="moratoires">{t('e25.onglets.moratoires')}</Tabs.Tab>
            <Tabs.Tab value="retenues">{t('e25.onglets.retenues')}</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="moratoires">{listeMoratoires}</Tabs.Panel>
          <Tabs.Panel value="retenues">
            <OngletRetenues />
          </Tabs.Panel>
        </Tabs>
      ) : (
        listeMoratoires
      )}
      {nouveau.value && canSaisir && (
        <FenetreMoratoire
          inscriptionId={UUID.test(nouveau.value) ? nouveau.value : undefined}
          onClose={nouveau.close}
          onSaved={(id) => {
            setHighlighted(id);
            nouveau.close();
          }}
        />
      )}
      {ouvert && (
        <DetailMoratoire
          moratoire={ouvert}
          onClose={detail.close}
          onValider={(moratoire) => setAction({ type: 'valider', moratoire })}
          onRefuser={(moratoire) => setAction({ type: 'refuser', moratoire })}
          onAnnuler={(moratoire) => setAction({ type: 'annuler', moratoire })}
        />
      )}
      <ConfirmationMoratoire action={action} onClose={() => setAction(null)} />
      {piecesOuvertes && <FenetrePieces onClose={() => setPiecesOuvertes(false)} />}
      <FicheDepuisEcran matricules={lignes.map((m) => m.matricule)} />
    </>
  );
}
