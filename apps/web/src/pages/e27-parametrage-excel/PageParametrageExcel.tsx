import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLotImport } from '../../api/imports';
import { Banner } from '../../components/Banner';
import { Loading } from '../../components/Loading';
import { SiDroit } from '../../droits/SiDroit';
import { formatDateTime } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { AnalyseClasseur } from './AnalyseClasseur';
import { etapeParametrage } from './analyse';
import { ChargerModele } from './ChargerModele';
import classes from './e27.module.css';
import { EnteteHistorique } from './EnteteHistorique';
import { Etapes } from './Etapes';
import { GenererModele } from './GenererModele';
import { HistoriqueChargements } from './HistoriqueChargements';

/** Loadings shown under the cards of the main view (the history route shows them all). */
const RECENTS = 5;

/**
 * É-27 — settings by Excel template (F-71, RG-45), mockups V50 and V51: generate the workbook, load it filled
 * (`POST /imports`, type PARAMETRAGE), check the analysis sheet by sheet, then apply it in one transaction. The
 * workbook under analysis is named in the address (`?lot=`); `/parametrage/fichier/historique` lists every loading.
 */
export function PageParametrageExcel() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const lotId = params.get('lot');
  const lot = useLotImport(lotId);
  const historique = pathname.endsWith('/historique');
  const titre = t('e27.titre');

  const ouvrir = (id: string | null) => {
    if (historique && id) return navigate(`/parametrage/fichier?lot=${id}`);
    setParams(id ? { lot: id } : {});
  };

  if (historique)
    return (
      <>
        <EnteteHistorique />
        <HistoriqueChargements onOuvrir={ouvrir} sansTitre />
      </>
    );

  return (
    <>
      <PageHeader
        title={titre}
        subtitle={
          lotId
            ? lot.data &&
              t('e27.sousTitreLot', {
                nom: lot.data.nomFichier,
                date: formatDateTime(lot.data.creeLe),
                auteur: lot.data.auteur,
              })
            : t('e27.sousTitre')
        }
        breadcrumbs={[{ label: t('menu.parametrage') }, { label: titre }]}
        actions={
          lot.data && (
            <div className={classes.etapesEntete}>
              <Etapes etape={etapeParametrage(lot.data)} />
            </div>
          )
        }
      />
      <div className={classes.page}>
        {lotId ? (
          lot.isLoading ? (
            <Loading />
          ) : lot.data ? (
            <AnalyseClasseur key={lot.data.id} lot={lot.data} onNouveau={() => ouvrir(null)} />
          ) : (
            <Banner tone="warning">{t('e27.analyse.introuvable')}</Banner>
          )
        ) : (
          <>
            <GenererModele />
            <SiDroit fonction="F-71" niveau="E">
              <ChargerModele onLot={ouvrir} />
            </SiDroit>
            <HistoriqueChargements limite={RECENTS} onOuvrir={ouvrir} />
          </>
        )}
      </div>
    </>
  );
}
