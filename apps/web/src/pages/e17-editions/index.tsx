import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useCatalogueEditions, useMesEditions } from '../../api/editions';
import { EmptyState } from '../../components/EmptyState';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { SiDroit } from '../../droits/SiDroit';
import { PageHeader } from '../../layout/PageHeader';
import { ApercuEdition } from './ApercuEdition';
import { CatalogueEditions } from './CatalogueEditions';
import { ChampVerification } from './ChampVerification';
import { colonnesEditions } from './colonnesEditions';
import { EditionDocument } from './EditionDocument';
import classes from './Editions.module.css';
import { useLibelleParametres } from './useLibelleParametres';
import type { ValeursEdition } from './useOptionsEdition';
import { VerificationDocument } from './VerificationDocument';

/**
 * É-17 Centre des éditions (/editions, v3): catalogue of the documents the account may produce, their parameters,
 * the first page of the PDF produced by the server, « Mes dernières éditions » and the verification of a final
 * document. `?type=RESULTATS_MATIERE&session=…&matiere=…` opens a document with its parameters (from É-14).
 */
export function PageEditions() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const verifier = useUrlModal('verifier');
  const catalogue = useCatalogueEditions();
  const recentes = useMesEditions();
  const libelleParametres = useLibelleParametres();
  const documents = catalogue.data;
  const document = documents?.find((d) => d.type === params.get('type')) ?? documents?.[0];
  const initiales = useMemo(() => {
    const v: ValeursEdition = {};
    for (const [cle, valeur] of params) if (cle !== 'type' && cle !== 'verifier') v[cle] = valeur;
    return v;
  }, [params]);
  const colonnes = useMemo(() => colonnesEditions(t, libelleParametres), [t, libelleParametres]);

  const choisir = (type: string) => setParams(new URLSearchParams({ type }));
  const sousTitre = !documents
    ? undefined
    : documents.length === 0
      ? t('e17.catalogue.vide')
      : t('e17.sousTitre', { count: documents.length });

  return (
    <>
      <PageHeader
        title={t('e17.titre')}
        subtitle={sousTitre}
        breadcrumbs={[{ label: t('e17.titre') }]}
        actions={
          <SiDroit fonction="F-44">
            <ChampVerification onVerifier={(r) => verifier.open(r)} />
          </SiDroit>
        }
      />
      <div className={classes.grid}>
        <CatalogueEditions
          documents={documents}
          loading={catalogue.isLoading}
          selected={document?.type ?? null}
          onSelect={choisir}
        />
        {document ? (
          <EditionDocument key={document.type} document={document} initiales={initiales} />
        ) : (
          <>
            <section className={classes.card} aria-labelledby="e17-parametres">
              <div className={classes.cardHeader}>
                <h2 id="e17-parametres" className={classes.cardTitle}>
                  {t('e17.parametres.titre')}
                </h2>
              </div>
              <EmptyState icon="print" title={t('e17.catalogue.choisir')} />
            </section>
            <ApercuEdition
              libelle={undefined}
              enCours={false}
              pourcentage={0}
              fichier={null}
              echec={null}
              erreur={null}
            />
          </>
        )}
      </div>
      <TableauListe
        ariaLabel={t('e17.recentes.titre')}
        title={t('e17.recentes.titre')}
        count={recentes.data ? t('e17.recentes.compte', { count: recentes.data.length }) : undefined}
        columns={colonnes}
        data={recentes.data ?? []}
        getRowId={(e) => e.id}
        loading={recentes.isLoading}
        empty={{ title: t('e17.recentes.vide') }}
      />
      {verifier.value && (
        <VerificationDocument key={verifier.value} reference={verifier.value} onClose={verifier.close} />
      )}
    </>
  );
}
