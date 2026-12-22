import { Button } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useEcrituresMaquette } from '../../api/parametrage';
import { useFormations, useMaquette } from '../../api/referentiel';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Banner } from '../../components/Banner';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { notifyError } from '../../components/notifications';
import { StatusBadge } from '../../components/StatusBadge';
import { useContextSelection } from '../../components/useContextSelection';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { formatNumber, localized } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { BoutonDemandeCorrection } from '../e30-demandes-correction/BoutonDemandeCorrection';
import { ArbreFormations } from './ArbreFormations';
import { ordonnerFormations } from './ordonnerFormations';
import { CarteUe } from './CarteUe';
import { ControleMaquetteFenetre } from './ControleMaquetteFenetre';
import { formatDecimal, sommeDecimaux } from './decimaux';
import classes from './e03.module.css';
import { FormationFormulaire } from './FormationFormulaire';
import { MatiereFenetre } from './MatiereFenetre';
import { nomFormation } from './nomFormation';
import { OngletsE03 } from './OngletsE03';
import { semestreAffiche } from './semestre';
import { UeFormulaire } from './UeFormulaire';

/** É-03, V07 — maquette of the year: formation tree, UE cards and their matières (code, title, %EE, %TD, %TPE, credits). */
export function VueMaquette() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { annee, label } = useAnnee();
  const { selection, select } = useContextSelection();
  const formations = useFormations(annee?.id);
  const liste = useMemo(() => ordonnerFormations(formations.data ?? []), [formations.data]);
  const formation = liste.find((f) => f.id === selection.formation);
  const maquette = useMaquette(formation?.id);
  const { validerMaquette } = useEcrituresMaquette(formation?.id);
  const editionUe = useUrlModal('editionUe');
  const nouvelleMatiere = useUrlModal('nouvelleMatiere');
  const ficheMatiere = useUrlModal('fiche');
  const nouvelleFormation = useUrlModal('nouvelleFormation');
  const [controleOuvert, setControleOuvert] = useState(false);

  // First formation of the tree selected by default.
  useEffect(() => {
    if (!formation && liste.length > 0) select({ formation: liste[0]!.id });
  }, [formation, liste, select]);

  const cloturee = annee?.statut === 'CLOTUREE';
  const raisonLecture = cloturee ? t('e03.maquette.anneeCloturee', { annee: annee?.libelle }) : null;
  const ecrire = can('F-03', 'E');
  const triees = useMemo(
    () => [...(maquette.data?.ues ?? [])].sort((a, b) => a.semestre - b.semestre || a.code.localeCompare(b.code)),
    [maquette.data],
  );
  const sansResponsable = maquette.data?.sansResponsable ?? 0;
  const semestres = [...new Set(triees.map((u) => u.semestre))].map((s) =>
    formation ? semestreAffiche(formation.niveau.ordre, s) : s,
  );
  const matiereOuverte = triees
    .flatMap((u) => u.matieres.map((m) => ({ m, u })))
    .find((x) => x.m.id === ficheMatiere.value);
  const ueNouvelleMatiere = triees.find((u) => u.id === nouvelleMatiere.value);
  const ueEditee = editionUe.value === 'nouvelle' ? null : triees.find((u) => u.id === editionUe.value);
  const formationCourte = formation
    ? `${localized(formation.niveau.libelle, formation.niveau.libelleEn)} – ${formation.specialite?.code ?? formation.filiere.code}`
    : '';
  const nbMatieres = triees.reduce((n, u) => n + u.matieres.length, 0);
  const totalCredits = formatDecimal(sommeDecimaux(triees.map((u) => u.credits)));
  // Summary sentence (v3): formations of the year, then the selected maquette in figures.
  const sousTitre = label
    ? [
        t('e03.maquette.sousTitre', { count: liste.length, n: formatNumber(liste.length), annee: label }),
        formation && triees.length > 0
          ? t('e03.maquette.resume', {
              formation: formationCourte,
              ues: t('e03.maquette.nbUes', { count: triees.length, n: formatNumber(triees.length) }),
              matieres: t('e03.maquette.nbMatieres', { count: nbMatieres, n: formatNumber(nbMatieres) }),
              credits: t('e03.maquette.credits', { n: totalCredits }),
            })
          : null,
      ]
        .filter(Boolean)
        .join(' ')
    : undefined;

  return (
    <>
      <PageHeader
        title={t('e03.maquette.titre', { annee: label ?? '' })}
        subtitle={formations.isLoading ? undefined : sousTitre}
        breadcrumbs={[{ label: t('menu.parametrage') }, { label: t('e03.maquette.titre', { annee: label ?? '' }) }]}
        actions={
          <>
            {/* The faculty reports a mistake of the maquette to the registrar (RG-57, F-77 E). */}
            <SiDroit fonction="F-77" niveau="E">
              <BoutonDemandeCorrection contextes={[{ objet: 'MAQUETTE' }]} />
            </SiDroit>
            {/* No « maquette » import type in the backend yet (F-06 will follow): the workbook of É-27 replaces it. */}
            <SiDroit fonction="F-71" niveau="E">
              {raisonLecture ? (
                <ActionDesactivee
                  variant="default"
                  leftSection={<Icon name="upload_file" size={20} />}
                  reason={raisonLecture}
                >
                  {t('e03.maquette.importer')}
                </ActionDesactivee>
              ) : (
                <Button
                  component={Link}
                  to="/parametrage/fichier"
                  variant="default"
                  leftSection={<Icon name="upload_file" size={20} />}
                >
                  {t('e03.maquette.importer')}
                </Button>
              )}
            </SiDroit>
            <SiDroit fonction="F-03" niveau="E">
              <ActionDesactivee
                leftSection={<Icon name="task_alt" size={20} />}
                reason={raisonLecture ?? (!formation ? t('e03.maquette.choisirFormation') : null)}
                loading={validerMaquette.isPending}
                onClick={() =>
                  validerMaquette.mutate(undefined, { onSuccess: () => setControleOuvert(true), onError: notifyError })
                }
              >
                {t('e03.maquette.valider')}
              </ActionDesactivee>
            </SiDroit>
          </>
        }
      />
      <OngletsE03 />
      {cloturee && <Banner tone="info">{raisonLecture}</Banner>}

      {formations.isLoading ? (
        <Loading />
      ) : liste.length === 0 ? (
        <section className={classes.carte}>
          <EmptyState
            icon="account_tree"
            title={label ? t('e03.maquette.aucuneFormation', { annee: label }) : t('e03.maquette.sansAnnee')}
            text={t('e03.maquette.aucuneFormationTexte')}
            action={
              can('F-02', 'E') && !cloturee ? (
                <Button
                  variant="default"
                  leftSection={<Icon name="add" size={18} />}
                  onClick={() => nouvelleFormation.open()}
                >
                  {t('e03.formation.nouvelle')}
                </Button>
              ) : undefined
            }
          />
        </section>
      ) : (
        <div className={classes.disposition}>
          <ArbreFormations
            formations={liste}
            selectionnee={formation?.id}
            onSelect={(id) => select({ formation: id })}
            onNouvelle={can('F-02', 'E') && !cloturee ? () => nouvelleFormation.open() : undefined}
          />
          {formation && (
            <div className={classes.colonne}>
              <section className={classes.carte}>
                <div className={classes.enteteMaquette}>
                  <div>
                    <h2 className={classes.titreFormation}>{nomFormation(formation)}</h2>
                    {sansResponsable > 0 && (
                      <div className={classes.signal}>
                        <StatusBadge tone="warning" icon={<Icon name="person_off" size={14} />}>
                          {t('e03.maquette.sansResponsable', {
                            count: sansResponsable,
                            n: formatNumber(sansResponsable),
                          })}
                        </StatusBadge>
                      </div>
                    )}
                  </div>
                  <div className={classes.ueActions}>
                    {ecrire && (
                      <ActionDesactivee
                        size="xs"
                        variant="default"
                        leftSection={<Icon name="add" size={16} />}
                        reason={raisonLecture}
                        onClick={() => editionUe.open('nouvelle')}
                      >
                        {t('e03.ue.ajouter')}
                      </ActionDesactivee>
                    )}
                  </div>
                </div>
              </section>

              {maquette.isLoading ? (
                <Loading />
              ) : triees.length === 0 ? (
                <section className={classes.carte}>
                  <EmptyState
                    icon="menu_book"
                    title={t('e03.maquette.aucuneUe')}
                    text={t('e03.maquette.aucuneUeTexte')}
                  />
                </section>
              ) : (
                triees.map((ue) => (
                  <CarteUe
                    key={ue.id}
                    ue={ue}
                    semestre={semestreAffiche(formation.niveau.ordre, ue.semestre)}
                    raisonLecture={raisonLecture}
                    onModifier={() => editionUe.open(ue.id)}
                    onAjouterMatiere={() => nouvelleMatiere.open(ue.id)}
                    onOuvrirMatiere={(id) => ficheMatiere.open(id)}
                  />
                ))
              )}

              {triees.length > 0 && (
                <section className={`${classes.carte} ${classes.total}`}>
                  <span>
                    {t('e03.maquette.totalAnnuel', {
                      formation: formationCourte,
                      semestres: semestres.join(t('e03.maquette.et')),
                    })}
                  </span>
                  <span className={classes.totalValeur}>{t('e03.maquette.credits', { n: totalCredits })}</span>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {formation && annee && (
        <>
          <UeFormulaire
            opened={editionUe.opened && (editionUe.value === 'nouvelle' || !!ueEditee)}
            onClose={editionUe.close}
            formation={formation}
            ue={ueEditee ?? null}
            ecriture={ecrire && !cloturee}
          />
          <MatiereFenetre
            opened={(nouvelleMatiere.opened && !!ueNouvelleMatiere) || (ficheMatiere.opened && !!matiereOuverte)}
            onClose={() => (nouvelleMatiere.opened ? nouvelleMatiere.close() : ficheMatiere.close())}
            formation={formation}
            ue={(nouvelleMatiere.opened ? ueNouvelleMatiere : matiereOuverte?.u) ?? null}
            matiere={nouvelleMatiere.opened ? null : (matiereOuverte?.m ?? null)}
            ecriture={ecrire && !cloturee}
          />
          <ControleMaquetteFenetre
            opened={controleOuvert}
            onClose={() => setControleOuvert(false)}
            formation={formation}
            controle={validerMaquette.data}
          />
        </>
      )}
      {annee && (
        <FormationFormulaire
          opened={nouvelleFormation.opened}
          onClose={nouvelleFormation.close}
          anneeId={annee.id}
          onSaved={(id) => select({ formation: id })}
        />
      )}
    </>
  );
}
