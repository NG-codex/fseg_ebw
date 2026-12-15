import { Button } from '@mantine/core';
import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAffectations, useEcrituresAffectations } from '../../api/enseignants';
import { useFormations, useMaquette } from '../../api/referentiel';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useContextSelection } from '../../components/useContextSelection';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { formatNumber, localized } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { semestreAffiche } from '../e03-maquette/semestre';
import { formationLongue } from './libelles';
import { AffectationFormulaire } from './AffectationFormulaire';
import { compteurs, lignesParUe, type LigneMatiere } from './affectationsParMatiere';
import classes from './affectations.module.css';
import { FiltresAffectations } from './FiltresAffectations';
import { MatiereAffectations } from './MatiereAffectations';
import { OngletsE19 } from './OngletsE19';
import { ValidationLot } from './ValidationLot';

/**
 * É-19 — assignment of teachers to the matières of the maquette, by matière (mockup V43, RG-40). The print and Excel
 * export of the distribution wait for an edition route.
 */
export function PageAffectations() {
  const { t } = useTranslation();
  const { annee, annees } = useAnnee();
  const { selection } = useContextSelection();
  const { data: formations = [] } = useFormations(annee?.id);
  const formation = formations.find((f) => f.id === selection.formation);
  const maquette = useMaquette(formation?.id);
  const ues = useMemo(() => maquette.data?.ues ?? [], [maquette.data]);
  const affectations = useAffectations({ annee: annee?.id, formation: formation?.id }, !!annee && !!formation);
  const { reprendre } = useEcrituresAffectations();
  const affecter = useUrlModal('affecter');
  const consulter = useUrlModal('intervenants');
  const valider = useUrlModal('valider');
  const [confirmerReprise, setConfirmerReprise] = useState(false);
  const [filtreUe, setFiltreUe] = useState<string | null>(null);

  const toutes = useMemo(() => affectations.data ?? [], [affectations.data]);
  const groupes = useMemo(
    () => lignesParUe(ues, toutes).filter((g) => !filtreUe || g.ue.id === filtreUe),
    [ues, toutes, filtreUe],
  );
  const nombres = compteurs(groupes, toutes);
  const lignes = groupes.flatMap((g) => g.lignes);
  const ligneAffectee = lignes.find((l) => l.matiere.id === affecter.value) ?? null;
  const ligneConsultee = lignes.find((l) => l.matiere.id === consulter.value) ?? null;
  const precedente = annees.find((a) => annee && a.libelle < annee.libelle);
  const chargement = maquette.isLoading || affectations.isLoading;

  // Summary sentence (v3): the counters of the formation chosen, otherwise the formations of the year.
  const sousTitre = formation
    ? chargement
      ? undefined
      : [
          t('e19.affectations.sousTitre', {
            count: nombres.matieres,
            n: formatNumber(nombres.matieres),
            avec: formatNumber(nombres.avecResponsable),
            formation: formationLongue(formation),
          }),
          nombres.sansResponsable > 0
            ? t('e19.affectations.sousTitreSans', {
                count: nombres.sansResponsable,
                n: formatNumber(nombres.sansResponsable),
              })
            : null,
          nombres.aValider > 0
            ? t('e19.affectations.sousTitreAValider', { count: nombres.aValider, n: formatNumber(nombres.aValider) })
            : null,
        ]
          .filter(Boolean)
          .join(' ')
    : annee
      ? t('e19.affectations.sousTitreFormations', {
          count: formations.length,
          n: formatNumber(formations.length),
          annee: annee.libelle,
        })
      : undefined;

  return (
    <>
      <PageHeader
        title={t('e19.affectations.titre')}
        subtitle={sousTitre}
        breadcrumbs={[
          { label: t('menu.parametrage') },
          { label: t('e19.enseignants.titre') },
          { label: t('e19.affectations.titre') },
        ]}
        actions={
          <>
            {precedente && (
              <SiDroit fonction="F-67" niveau="E">
                <Button
                  variant="default"
                  leftSection={<Icon name="history" size={18} />}
                  onClick={() => setConfirmerReprise(true)}
                >
                  {t('e19.affectations.reprendre', { annee: precedente.libelle })}
                </Button>
              </SiDroit>
            )}
            <SiDroit fonction="F-67" niveau="V">
              <Button
                leftSection={<Icon name="check_circle" size={18} />}
                disabled={nombres.aValider === 0}
                onClick={() => valider.open()}
              >
                {t('e19.affectations.validerSelection')}
              </Button>
            </SiDroit>
          </>
        }
      />
      <OngletsE19 />

      <section className={classes.carte} aria-label={t('e19.affectations.titre')}>
        <FiltresAffectations formations={formations} ues={ues} filtreUe={filtreUe} onFiltreUe={setFiltreUe} />
        {!formation ? (
          <EmptyState
            icon="account_tree"
            title={t('e19.affectations.choisirFormation')}
            text={t('e19.affectations.choisirFormationTexte')}
          />
        ) : chargement ? (
          <Loading />
        ) : lignes.length === 0 ? (
          <EmptyState
            icon="menu_book"
            title={t('e19.affectations.aucuneMatiere')}
            text={t('e19.affectations.aucuneMatiereTexte')}
          />
        ) : (
          <table className={classes.tableau}>
            <thead>
              <tr>
                <th>{t('e19.affectations.colonnes.matiere')}</th>
                <th className={classes.centre}>{t('e19.affectations.colonnes.credits')}</th>
                <th>{t('e19.affectations.colonnes.responsable')}</th>
                <th>{t('e19.affectations.colonnes.autres')}</th>
                <th>{t('e19.affectations.colonnes.etat')}</th>
                <th className={classes.droite}>{t('e19.affectations.colonnes.action')}</th>
              </tr>
            </thead>
            <tbody>
              {groupes.map(({ ue, lignes: lignesUe }) => (
                <Fragment key={ue.id}>
                  <tr className={classes.groupe}>
                    <td colSpan={6}>
                      {t('e19.affectations.groupeUe', {
                        code: ue.code,
                        intitule: localized(ue.intitule, ue.intituleEn),
                        credits: formatNumber(Number(ue.credits)),
                        semestre: semestreAffiche(formation.niveau.ordre, ue.semestre),
                      })}
                    </td>
                  </tr>
                  {lignesUe.map((ligne) => (
                    <LigneAffectation
                      key={ligne.matiere.id}
                      ligne={ligne}
                      selected={affecter.value === ligne.matiere.id}
                      onConsulter={() => consulter.open(ligne.matiere.id)}
                      onAffecter={() => affecter.open(ligne.matiere.id)}
                    />
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {formation && (
        <>
          <AffectationFormulaire
            opened={affecter.opened && !!ligneAffectee}
            onClose={affecter.close}
            ligne={ligneAffectee}
            formation={formation}
            formations={formations}
            affectations={toutes}
          />
          <MatiereAffectations
            opened={consulter.opened && !!ligneConsultee}
            onClose={consulter.close}
            ligne={ligneConsultee}
            formation={formation}
            onAffecter={(matiereId) => {
              consulter.close();
              affecter.open(matiereId);
            }}
          />
          <ValidationLot
            opened={valider.opened}
            onClose={valider.close}
            affectations={toutes.filter(
              (a) => a.statut === 'PROPOSEE' && lignes.some((l) => l.matiere.id === a.matiere.id),
            )}
          />
        </>
      )}
      {precedente && annee && (
        <ConfirmationSensible
          opened={confirmerReprise}
          onClose={() => setConfirmerReprise(false)}
          title={t('e19.affectations.reprendre', { annee: precedente.libelle })}
          consequences={t('e19.affectations.repriseConsequences', { source: precedente.libelle, cible: annee.libelle })}
          confirmLabel={t('e19.affectations.reprendreConfirmer')}
          confirmIcon="history"
          submitting={reprendre.isPending}
          error={reprendre.error}
          onConfirm={() =>
            reprendre.mutate(
              { anneeSource: precedente.id, anneeCible: annee.id },
              {
                onSuccess: (bilan) => {
                  notifySuccess(
                    t('e19.affectations.repriseFaite', {
                      annee: precedente.libelle,
                      count: bilan.creees,
                      n: formatNumber(bilan.creees),
                    }),
                  );
                  setConfirmerReprise(false);
                },
              },
            )
          }
        />
      )}
    </>
  );
}

/** One matière row: responsible teacher or "without responsible" flag, other teachers, state, "Assign" action. */
function LigneAffectation({
  ligne,
  selected,
  onConsulter,
  onAffecter,
}: {
  ligne: LigneMatiere;
  selected: boolean;
  onConsulter: () => void;
  onAffecter: () => void;
}) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { matiere, responsable, autres, etat } = ligne;
  return (
    <tr
      className={`${classes.ligne} ${selected ? classes.selection : ''}`}
      onClick={onConsulter}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onConsulter()}
    >
      <td>
        <div className={`fseg-code ${classes.code}`}>{matiere.code}</div>
        <div className={classes.intitule}>{localized(matiere.intitule, matiere.intituleEn)}</div>
      </td>
      <td className={classes.centre}>{formatNumber(Number(matiere.credits))}</td>
      <td>
        {responsable ? (
          <span className={classes.responsable}>
            <strong>{responsable.enseignant.nom}</strong> {responsable.enseignant.prenoms}
          </span>
        ) : (
          <StatusBadge tone="warning">{t('e19.affectations.sansResponsable')}</StatusBadge>
        )}
      </td>
      <td>
        {autres.length === 0 ? (
          <span className={classes.aucun}>{t('commun.aucun')}</span>
        ) : (
          <div className={classes.intervenants}>
            {autres.map((a) => (
              <span key={a.id} className={a.role === 'CO_INTERVENANT' ? classes.puceVerte : classes.puce}>
                {a.role === 'CHARGE_TD' && a.groupeTd
                  ? t('e19.affectations.tdGroupe', { groupe: a.groupeTd, nom: a.enseignant.nom })
                  : t('e19.affectations.intervenant', { role: t(`e19.roles.${a.role}`), nom: a.enseignant.nom })}
              </span>
            ))}
          </div>
        )}
      </td>
      <td>
        {etat ? (
          <StatusBadge tone={etat === 'VALIDEE' ? 'success' : 'warning'}>{t(`e19.statuts.${etat}`)}</StatusBadge>
        ) : (
          '—'
        )}
      </td>
      <td className={classes.droite}>
        {can('F-67', 'E') && (
          <Button
            size="xs"
            variant={selected ? 'filled' : 'default'}
            onClick={(e) => {
              e.stopPropagation();
              onAffecter();
            }}
          >
            {t('e19.affectations.affecter')}
          </Button>
        )}
      </td>
    </tr>
  );
}
