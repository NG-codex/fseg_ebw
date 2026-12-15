import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { useMoratoires } from '../../api/inscriptions';
import { Banner } from '../../components/Banner';
import { Icon } from '../../components/Icon';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ConfirmationMoratoire, type ActionMoratoire } from './ConfirmationMoratoire';
import { DetailMoratoire } from './DetailMoratoire';
import { FenetreMoratoire } from './FenetreMoratoire';
import { useColonnesMoratoires } from './useColonnesMoratoires';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * É-25 Moratoires (`/inscriptions/moratoires`, F-61): decisions of the Dean recorded by GS (E), validated or cancelled
 * by RF (V). `?nouveau=1` (or `?nouveau=<inscription>` from É-07) opens the form, `?detail=<id>` a moratorium.
 */
export function PageMoratoires() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee, label } = useAnnee();
  const nouveau = useUrlModal('nouveau');
  const detail = useUrlModal('detail');
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [action, setAction] = useState<ActionMoratoire | null>(null);
  const { data, isLoading, error } = useMoratoires(annee?.id);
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
        actions={boutonNouveau}
      />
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
          empty={{
            title: t('e25.moratoires.vide.titre', { annee: label }),
            text: t('e25.moratoires.vide.texte'),
            action: boutonNouveau,
          }}
        />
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
    </>
  );
}
