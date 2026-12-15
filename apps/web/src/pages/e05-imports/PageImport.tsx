import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AssistantImport } from '../../components/AssistantImport';
import { Icon } from '../../components/Icon';
import { useAnnee } from '../../context/annee';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { ECRAN_APRES_IMPORT, TYPES_IMPORT, typeDepuisUrl } from './typesImport';

/** É-05 — import wizard (mockup V19): `/imports/nouveau?type=…&lot=…`. */
export function PageImport() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee } = useAnnee();
  const [params, setParams] = useSearchParams();
  const permis = TYPES_IMPORT.filter((ty) => can(ty.fonction, 'E')).map((ty) => ty.type);
  const demande = typeDepuisUrl(params.get('type'));
  const type = (demande && permis.includes(demande) ? demande : null) ?? permis[0] ?? 'ETUDIANTS';
  const lotId = params.get('lot');

  const setParam = (key: string, value: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: key === 'type' },
    );

  return (
    <>
      <PageHeader
        title={t('e05.titre')}
        subtitle={t('e05.sousTitre')}
        breadcrumbs={[{ label: t('menu.etudiants'), to: '/etudiants' }, { label: t('e05.titre') }]}
        actions={
          <Button component={Link} to="/imports" variant="default" leftSection={<Icon name="history" size={18} />}>
            {t('e05.historiqueLien')}
          </Button>
        }
      />
      <AssistantImport
        types={permis}
        type={type}
        onTypeChange={(ty) => setParam('type', ty)}
        lotId={lotId}
        onLotChange={(id) => setParam('lot', id)}
        anneeId={annee?.id}
        apresImport={(lot) => (
          <Button component={Link} to={ECRAN_APRES_IMPORT[lot.type]} size="xs" variant="default">
            {t(`e05.apres.${lot.type}`)}
          </Button>
        )}
      />
    </>
  );
}
