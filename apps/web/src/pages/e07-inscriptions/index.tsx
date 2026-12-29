import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useInscription } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import { formatAmount } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { FicheDepuisEcran } from '../e06-etudiants/FicheDepuisEcran';
import { PARAM_FICHE } from '../e06-etudiants/useFicheParMatricule';
import { AnnulationsEnAttente } from './AnnulationsEnAttente';
import { AucuneSelection } from './AucuneSelection';
import type { OngletRecus } from './CarteRecus';
import { recuAttendu } from './apercuRecu';
import { DetailRecu } from './DetailRecu';
import { demandeDocument } from './documents';
import { FenetreDocument } from './FenetreDocument';
import { FenetreInscription } from './FenetreInscription';
import { FenetreRecu } from './FenetreRecu';
import { libelleEtudiant } from './libelles';
import { RechercheEtudiant } from './RechercheEtudiant';
import { SituationEtudiant } from './SituationEtudiant';

/**
 * É-07 Inscription et reçus de paiement (`/inscriptions`, `/inscriptions/:id`). Modals in the address (rule 9):
 * `?inscrire=<étudiant>` registers a student for the year, `?nouveau=recu` records a receipt, `?detail=<paiement>`
 * opens a receipt, `?document=CERTIFICAT_SCOLARITE|RELEVE_NOTES|recu-<paiement>` previews and prints a document of
 * the student; `?onglet=historique` shows every year.
 */
export function PageInscriptions() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = useDroits();
  const [params, setParams] = useSearchParams();
  const inscrire = useUrlModal('inscrire');
  const nouveau = useUrlModal('nouveau');
  const detail = useUrlModal('detail');
  const documentOuvert = useUrlModal('document');
  const fiche = useUrlModal(PARAM_FICHE);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const { data: situation, isLoading, error } = useInscription(id);

  const onglet: OngletRecus = params.get('onglet') === 'historique' ? 'historique' : 'annee';
  const setOnglet = (o: OngletRecus) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (o === 'historique') next.set('onglet', o);
      else next.delete('onglet');
      return next;
    });
  const paiements = situation?.paiements ?? [];
  const paiementOuvert = detail.value ? paiements.find((p) => p.id === detail.value) : undefined;
  const canEnregistrer = can('F-12', 'E');
  // Everything settled: the button disappears. The form itself stays mounted until its own success message.
  const proposerRecu = canEnregistrer && !!situation && recuAttendu(situation);
  const canDocuments = can('F-42', 'E') && can('F-44', 'E');
  const document =
    situation && canDocuments && documentOuvert.value
      ? demandeDocument(documentOuvert.value, situation, i18n.language, t)
      : null;

  const actions = situation && (
    <>
      {can('F-09') && (
        <Button
          variant="default"
          leftSection={<Icon name="badge" size={18} />}
          onClick={() => fiche.open(situation.matricule)}
        >
          {t('e07.actions.fiche')}
        </Button>
      )}
      {can('F-61') && (
        <Button
          variant="default"
          leftSection={<Icon name="schedule" size={18} />}
          component={Link}
          to={
            can('F-61', 'E')
              ? `/inscriptions/moratoires?nouveau=${situation.inscriptionId}`
              : '/inscriptions/moratoires'
          }
        >
          {t('e07.actions.moratoire')}
        </Button>
      )}
      {proposerRecu && (
        <Button leftSection={<Icon name="add_card" size={18} />} onClick={() => nouveau.open('recu')}>
          {t('e07.actions.enregistrerRecu')}
        </Button>
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title={t('e07.titre')}
        subtitle={
          situation
            ? t('e07.sousTitre', {
                paye: formatAmount(situation.droits.paye),
                du: formatAmount(situation.droits.total),
                annee: situation.annee,
              })
            : !id && t('e07.recherche.aide')
        }
        breadcrumbs={[{ label: t('e07.titre') }]}
        actions={actions}
      />
      <RechercheEtudiant
        selection={situation ? libelleEtudiant(situation) : undefined}
        onInscription={(inscriptionId) => navigate(`/inscriptions/${inscriptionId}`)}
        onNonInscrit={can('F-11', 'E') ? (etudiantId) => navigate(`/inscriptions?inscrire=${etudiantId}`) : undefined}
      />
      {!id && params.get('annulation') === 'EN_ATTENTE' && can('F-13', 'V') ? (
        <AnnulationsEnAttente />
      ) : (
        !id && <AucuneSelection />
      )}
      {id && isLoading && <Loading />}
      {id && !!error && <Banner tone="danger">{errorMessage(error)}</Banner>}
      {situation && (
        <SituationEtudiant
          situation={situation}
          onglet={onglet}
          onOngletChange={setOnglet}
          onOpenRecu={(p) => detail.open(p.id)}
          highlightedId={highlighted}
          onEnregistrer={proposerRecu ? () => nouveau.open('recu') : undefined}
          onDocument={canDocuments ? documentOuvert.open : undefined}
        />
      )}

      {inscrire.value && can('F-11', 'E') && (
        <FenetreInscription
          etudiantId={inscrire.value}
          onClose={inscrire.close}
          onSaved={(inscriptionId) => navigate(`/inscriptions/${inscriptionId}`)}
        />
      )}
      {situation && nouveau.value === 'recu' && canEnregistrer && (
        <FenetreRecu opened situation={situation} onClose={nouveau.close} onSaved={setHighlighted} />
      )}
      {paiementOuvert && (
        <DetailRecu
          paiement={paiementOuvert}
          onClose={detail.close}
          onImprimer={canDocuments ? () => documentOuvert.open(`recu-${paiementOuvert.id}`) : undefined}
        />
      )}
      <FicheDepuisEcran />
      {document && (
        <FenetreDocument
          key={documentOuvert.value}
          demande={document.demande}
          titre={document.titre}
          onClose={documentOuvert.close}
        />
      )}
    </>
  );
}
