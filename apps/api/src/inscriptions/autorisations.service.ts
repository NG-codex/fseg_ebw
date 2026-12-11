// Autorisations à composer (É-08, F-15) : pour chaque inscription de l'année, la règle du moteur de calcul
// (RG-08, RG-09, RG-24, RG-29, RG-52) appliquée aux paiements, aux frais de l'année et aux moratoires, avec les
// seuils du jeu de règles en vigueur. Les montants et la décision viennent du serveur ; l'interface n'en recalcule rien.
import { Injectable } from '@nestjs/common';
import { autorisationComposer } from '@fseg/calcul';
import type { Autorisations, AutorisationsRequete, LigneAutorisation } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Nouvel étudiant (RG-52) : entré à la faculté cette année, c'est-à-dire matricule dont les deux premiers chiffres
// sont ceux de l'année d'entrée (RG-34) égaux à ceux du début de l'année académique (« 26EM… » en 2026-2027).
export function estNouvelEtudiant(matricule: string, libelleAnnee: string): boolean {
  const entree = /^(\d{2})/.exec(matricule)?.[1];
  const debut = /^\d{2}(\d{2})/.exec(libelleAnnee)?.[1];
  return entree !== undefined && entree === debut;
}

@Injectable()
export class AutorisationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly annees: AnneesService,
  ) {}

  async lister(r: AutorisationsRequete): Promise<Autorisations> {
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const jeu = await this.annees.jeuReglesEnVigueur(annee.id);
    if (!jeu) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');

    const formation: Prisma.FormationWhereInput = {
      anneeId: annee.id,
      ...(r.formation ? { id: r.formation } : {}),
      ...(r.niveau ? { niveau: { code: r.niveau } } : {}),
      ...(r.specialite ? (r.specialite === '-' ? { specialiteId: null } : { specialite: { code: r.specialite } }) : {}),
    };
    const inscriptions = await this.prisma.client.inscription.findMany({
      where: { formation },
      include: {
        etudiant: true,
        formation: { include: { niveau: true, specialite: true } },
        paiements: true,
        moratoires: true,
      },
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }],
    });

    const maintenant = new Date();
    const elements: LigneAutorisation[] = inscriptions.map((i) => {
      const resultat = autorisationComposer(
        {
          semestre: r.semestre,
          statutInscription: i.statut,
          nouvelEtudiant: estNouvelEtudiant(i.etudiant.matricule, annee.libelle),
          fraisMedicaux: i.fraisMedicaux,
          paiements: i.paiements,
          moratoires: i.moratoires.map((m) => ({
            id: m.id,
            semestres: m.semestres,
            statut: m.statut,
            valide: m.valideParId !== null,
            echeance: m.echeance,
          })),
          dateReference: maintenant,
        },
        jeu.parametres,
      );
      // Moratoire montré : celui qui autorise, sinon un moratoire actif en attente de validation (É-08 critère 5).
      const m =
        i.moratoires.find((x) => x.id === resultat.parMoratoire) ??
        i.moratoires.find((x) => x.statut === 'ACTIF' && x.valideParId === null && x.semestres.includes(r.semestre));
      return {
        inscriptionId: i.id,
        etudiantId: i.etudiantId,
        matricule: i.etudiant.matricule,
        noms: i.etudiant.noms,
        prenoms: i.etudiant.prenoms,
        formationId: i.formationId,
        niveau: i.formation.niveau.code,
        specialite: i.formation.specialite?.code ?? null,
        totalDroits: resultat.totalDroits,
        seuil: resultat.seuil,
        resteAPayer: resultat.resteAPayer,
        fraisAnnee: i.fraisMedicaux,
        autorise: resultat.autorise,
        motifs: resultat.motifs,
        moratoire: m
          ? {
              id: m.id,
              referenceDecision: m.referenceDecision,
              echeance: m.echeance.toISOString(),
              valide: m.valideParId !== null,
            }
          : null,
      };
    });
    const autorises = elements.filter((e) => e.autorise).length;
    const d = jeu.parametres.droitsUniversitaires;
    return {
      anneeId: annee.id,
      semestre: r.semestre,
      seuil: r.semestre === 1 ? d.semestre1Min : d.semestre2Min,
      inscrits: elements.length,
      autorises,
      nonAutorises: elements.length - autorises,
      elements,
    };
  }
}
