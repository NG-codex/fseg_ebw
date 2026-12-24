// Autorisations à composer (É-08, F-15) : pour chaque inscription de l'année, la règle du moteur de calcul
// (RG-08, RG-09, RG-24, RG-29, RG-52) appliquée aux paiements, aux frais de l'année et aux moratoires, avec les
// seuils du jeu de règles en vigueur. Les montants et la décision viennent du serveur ; l'interface n'en recalcule rien.
import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { autorisationComposer, type ResultatAutorisation } from '@fseg/calcul';
import type { Autorisations, AutorisationsRequete, JeuRegles, LigneAutorisation } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Nouvel étudiant (RG-52) : entré à la faculté cette année, c'est-à-dire matricule dont les deux premiers chiffres
// sont ceux de l'année d'entrée (RG-34) égaux à ceux du début de l'année académique (« 26EM… » en 2026-2027).
export function estNouvelEtudiant(matricule: string, libelleAnnee: string): boolean {
  const entree = /^(\d{2})/.exec(matricule)?.[1];
  const debut = /^\d{2}(\d{2})/.exec(libelleAnnee)?.[1];
  return entree !== undefined && entree === debut;
}

// Données d'une inscription dont la règle a besoin (paiements et moratoires chargés).
export interface InscriptionAEvaluer {
  statut: 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';
  fraisMedicaux: 'PAYES_PREINSCRIPTION' | 'PAYES' | 'NON_PAYES';
  paiements: { nature: 'DROITS_UNIVERSITAIRES' | 'FRAIS_MEDICAUX'; montant: number; statut: 'VALIDE' | 'ANNULE' }[];
  moratoires: {
    id: string;
    semestres: number[];
    statut: 'ACTIF' | 'REGULARISE' | 'EXPIRE' | 'ANNULE' | 'REFUSE';
    valideParId: string | null;
    echeance: Date;
  }[];
}

// Autorisation d'une inscription pour un semestre (règle du moteur de calcul, seuils du jeu de règles).
export function evaluerAutorisation(
  i: InscriptionAEvaluer,
  matricule: string,
  libelleAnnee: string,
  semestre: 1 | 2,
  parametres: JeuRegles,
  maintenant = new Date(),
): ResultatAutorisation {
  return autorisationComposer(
    {
      semestre,
      statutInscription: i.statut,
      nouvelEtudiant: estNouvelEtudiant(matricule, libelleAnnee),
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
    parametres,
  );
}

const COLONNES_EXPORT = [
  'matricule',
  'noms',
  'prenoms',
  'niveau',
  'specialite',
  'totalDroits',
  'seuil',
  'resteAPayer',
  'fraisAnnee',
  'autorise',
  'motifs',
  'moratoire',
  'echeance',
] as const;

const AVEC_SITUATION = {
  etudiant: true,
  formation: { include: { niveau: true, specialite: true } },
  paiements: true,
  moratoires: true,
} satisfies Prisma.InscriptionInclude;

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
      include: AVEC_SITUATION,
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }],
    });

    const maintenant = new Date();
    const elements: LigneAutorisation[] = inscriptions.map((i) => {
      const resultat = evaluerAutorisation(
        i,
        i.etudiant.matricule,
        annee.libelle,
        r.semestre,
        jeu.parametres,
        maintenant,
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
              referenceDecision: m.reference ?? m.referenceDecision ?? '',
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

  // Export Excel de la liste (É-08, F-44) : mêmes filtres et mêmes décisions que GET /autorisations, en-têtes et
  // libellés dans la langue de l'utilisateur ; une ligne par inscrit, autorisés d'abord.
  async exporter(r: AutorisationsRequete, langue: Langue): Promise<Buffer> {
    const liste = await this.lister(r);
    const t = (cle: string, params?: Record<string, unknown>) =>
      traduire(`autorisations.export.${cle}`, langue, params);
    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet(t('feuille', { semestre: r.semestre }));
    // Extraction de travail, non enregistrée au centre des éditions : statut en tête, sans référence (DA-82).
    feuille.addRow([traduire('editions.statuts.PROVISOIRE', langue)]).font = { bold: true };
    feuille.addRow(COLONNES_EXPORT.map((c) => t(`colonnes.${c}`)));
    feuille.getRow(2).font = { bold: true };
    const lignes = [...liste.elements].sort((a, b) => Number(b.autorise) - Number(a.autorise));
    for (const l of lignes) {
      const m = l.moratoire;
      feuille.addRow([
        l.matricule,
        l.noms,
        l.prenoms,
        l.niveau,
        l.specialite ?? '',
        l.totalDroits,
        l.seuil,
        l.resteAPayer,
        t(`frais.${l.fraisAnnee}`),
        t(l.autorise ? 'oui' : 'non'),
        l.motifs.map((x) => t(`motifs.${x}`)).join(', '),
        m ? (m.valide ? m.referenceDecision : t('moratoireEnAttente', { reference: m.referenceDecision })) : '',
        m ? m.echeance.slice(0, 10).split('-').reverse().join('/') : '',
      ]);
    }
    feuille.columns.forEach((c) => (c.width = 18));
    return Buffer.from(await classeur.xlsx.writeBuffer());
  }

  // Autorisation à composer de quelques inscriptions d'une même année (saisie des en-têtes, É-10, RG-39) :
  // même règle et mêmes seuils que la liste d'É-08. 422 si l'année n'a pas de jeu de règles validé.
  async autorisationsDe(
    anneeId: string,
    inscriptionIds: string[],
    semestre: 1 | 2,
  ): Promise<Map<string, { autorise: boolean; motifs: string[] }>> {
    const annee = await this.annees.anneeOuOuverte(anneeId);
    const jeu = await this.annees.jeuReglesEnVigueur(annee.id);
    if (!jeu) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');
    const inscriptions = await this.prisma.client.inscription.findMany({
      where: { id: { in: inscriptionIds } },
      include: AVEC_SITUATION,
    });
    const maintenant = new Date();
    return new Map(
      inscriptions.map((i) => {
        const r = evaluerAutorisation(i, i.etudiant.matricule, annee.libelle, semestre, jeu.parametres, maintenant);
        return [i.id, { autorise: r.autorise, motifs: r.motifs }];
      }),
    );
  }
}
