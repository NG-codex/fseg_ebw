// Tableau de bord (É-02, I1-11 et I2-10) : cartes « À faire » calculées côté serveur. Chaque carte est attachée à
// un DROIT de habilitations.yaml, jamais à un code de profil (invariant 11) : un profil ajouté par la FSEG voit les
// cartes de ses droits sans changement de code. Lecture seule ; les cartes qui dépendent de fonctions encore à
// venir (notes de TD, requêtes, préinscription) lisent les tables existantes et valent 0 tant qu'elles sont vides.
// Anonymat (DA-42) : les cartes des opérateurs ne portent que des compteurs par épreuve ou par matière ; la
// réponse entière est validée par le schéma strict TableauDeBordSchema avant d'être servie.
import { Injectable } from '@nestjs/common';
import {
  TableauDeBordSchema,
  type AQuiLeTour,
  type Carte,
  type EpreuveCircuit,
  type CodeCarte,
  type DetailCarte,
  type SessionTableau,
  type TableauDeBord,
} from '@fseg/contrats';
import { Prisma, type AnneeAcademique } from '../generated/prisma/client.js';
import type { UtilisateurConnecte } from '../auth/sessions.service.js';
import type { Langue } from '../commun/i18n.js';
import type { NiveauDroit } from '../comptes/droits.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import {
  ACTIONS_RENVOI,
  DROIT_ETAPE,
  droitsCircuit,
  positionCircuit,
  renvoyee,
} from '../evaluations/circuit.regles.js';
import { AutorisationsService } from '../inscriptions/autorisations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ORDRE_ETATS } from '../sessions/sessions.etats.js';

type Droit = [fonction: `F-${string}`, niveau: NiveauDroit];

// Statuts d'inscription dont le programme est fait à la main puis validé (RG-19).
const STATUTS_A_PROGRAMME = ['REDOUBLANT', 'PASSAGE_CONDITIONNEL'] as const;

// États de session où le circuit des examens se déroule (saisies, contrôle, levée épreuve par épreuve).
const ETATS_CIRCUIT = ['OUVERTE', 'SAISIE', 'CONTROLEE'] as const;

// Fonctions d'import (É-05, É-27) : un import en attente se voit avec l'un de ces droits.
const DROITS_IMPORT: Droit[] = [
  ['F-06', 'E'],
  ['F-07', 'E'],
  ['F-17', 'E'],
  ['F-59', 'E'],
  ['F-71', 'E'],
];

interface LigneDetail {
  id: string;
  code: string;
  intitule: string;
  intitule_en: string | null;
  compteur: bigint | number;
}

interface Calcul {
  code: CodeCarte;
  droits: Droit[]; // la carte est servie si l'un de ces droits est accordé
  ecran: string;
  // Compteur, détails et compléments ; `filtres` : filtres à pré-remplir sur l'écran cible.
  calculer: () => Promise<{ compteur: number; details?: DetailCarte[]; complements?: Record<string, number> }>;
  filtres?: Record<string, string>;
}

function details(lignes: LigneDetail[]): { compteur: number; details: DetailCarte[] } {
  const d = lignes
    .map((l) => ({
      id: l.id,
      code: l.code,
      intitule: l.intitule,
      intituleEn: l.intitule_en,
      compteur: Number(l.compteur),
    }))
    .filter((l) => l.compteur > 0)
    .sort((a, b) => a.code.localeCompare(b.code));
  return { compteur: d.reduce((s, l) => s + l.compteur, 0), details: d };
}

@Injectable()
export class TableauService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly habilitations: HabilitationsService,
    private readonly annees: AnneesService,
    private readonly autorisations: AutorisationsService,
  ) {}

  async lire(u: UtilisateurConnecte, langue: Langue, anneeId?: string): Promise<TableauDeBord> {
    const profils = u.profils.map((p) => p.code);
    const annee = await this.annee(anneeId);
    const accorde = (droits: Droit[]) => droits.some(([f, n]) => this.habilitations.autorise(profils, f, n));

    const cartes: Carte[] = [];
    for (const c of this.calculs(u, profils, annee)) {
      if (!accorde(c.droits)) continue;
      const r = await c.calculer();
      if (r.compteur <= 0) continue; // É-02 critère 3
      cartes.push({
        code: c.code,
        compteur: r.compteur,
        ecran: c.ecran,
        filtres: c.filtres ?? {},
        details: r.details ?? [],
        complements: r.complements ?? {},
      });
    }

    return TableauDeBordSchema.parse({
      utilisateur: { nom: u.nom, prenoms: u.prenoms },
      profils: profils.map((code) => ({ code, libelle: this.habilitations.libelle(code, langue) })),
      annee: annee ? { id: annee.id, libelle: annee.libelle } : null,
      cartes,
      // Avancement des sessions : à qui lit la liste des sessions (F-76 L) ou en suit la complétude (F-28 L) ; ni
      // l'administrateur ni l'enseignant ne le reçoivent (audit des accès du 18/12/2026).
      sessions:
        annee &&
        accorde([
          ['F-76', 'L'],
          ['F-28', 'L'],
        ])
          ? await this.sessions(annee.id)
          : [],
      indicateurs: annee && accorde([['F-47', 'L']]) ? await this.indicateurs(annee.id) : null,
      // « À qui le tour » (DA-72) : au compte qui a un droit du circuit des examens.
      aQuiLeTour: accorde(droitsCircuit().map((d): Droit => [d.fonction as `F-${string}`, d.niveau]))
        ? await this.aQuiLeTour(annee?.id ?? null, (d) => accorde([d]))
        : null,
    });
  }

  // Année demandée, sinon l'année ouverte ; sans année ouverte, les cartes de l'année valent 0.
  private async annee(anneeId?: string): Promise<AnneeAcademique | null> {
    if (anneeId) return this.annees.anneeOuOuverte(anneeId);
    return this.prisma.client.anneeAcademique.findFirst({
      where: { statut: 'OUVERTE' },
      orderBy: { dateDebut: 'desc' },
    });
  }

  private async sessions(anneeId: string): Promise<SessionTableau[]> {
    const sessions = await this.prisma.client.session.findMany({
      where: { anneeId },
      orderBy: [{ semestre: 'asc' }, { type: 'asc' }],
    });
    return sessions.map((s) => ({
      id: s.id,
      semestre: s.semestre,
      type: s.type,
      etat: s.etat,
      progression: Math.round((ORDRE_ETATS.indexOf(s.etat) * 100) / (ORDRE_ETATS.length - 1)),
    }));
  }

  // « À qui le tour » (É-02, DA-72) : épreuves en cours (anonymat non levé) des sessions de l'année ouvertes au
  // circuit, leur étape (circuit.regles.ts, renvoi lu dans le journal) et le droit attendu ; celles qui attendent le
  // compte d'abord. Épreuves et matières seulement : ni copie ni identité (invariant 3).
  private async aQuiLeTour(anneeId: string | null, accorde: (d: Droit) => boolean): Promise<AQuiLeTour> {
    const roles = droitsCircuit().map((d) => ({
      ...d,
      profils: this.habilitations.profils
        .filter((p) => this.habilitations.autorise([p], d.fonction, d.niveau))
        .map((code) => ({
          code,
          libelle: this.habilitations.libelle(code, 'FR'),
          libelleEn: this.habilitations.libelle(code, 'EN'),
        })),
    }));
    if (!anneeId) return { epreuves: [], roles };
    const db = this.prisma.client;
    const epreuves = await db.epreuve.findMany({
      where: { anonymatLeve: false, session: { anneeId, etat: { in: [...ETATS_CIRCUIT] } } },
      include: {
        session: { select: { semestre: true, type: true } },
        matiere: { select: { intitule: true, intituleEn: true } },
      },
    });
    const journal = epreuves.length
      ? await db.journalAudit.findMany({
          where: {
            objet: 'Epreuve',
            objetId: { in: epreuves.map((e) => e.id) },
            action: { in: Object.values(ACTIONS_RENVOI).flatMap((a) => [a.renvoi, a.validation]) },
          },
          orderBy: { id: 'desc' },
          select: { objetId: true, action: true },
        })
      : [];
    const actions = new Map<string, string[]>();
    for (const l of journal) actions.set(l.objetId, [...(actions.get(l.objetId) ?? []), l.action]);

    const lignes: EpreuveCircuit[] = [];
    for (const e of epreuves) {
      const trace = actions.get(e.id) ?? [];
      const position = positionCircuit({
        nombrePresents: e.nombrePresents,
        enTetesTermines: e.enTetesTerminesLe !== null,
        notesTerminees: e.notesTermineesLe !== null,
        controlee: e.notesValidees,
        associationsPointees: e.associationsPointeesLe !== null,
        notesPointees: e.notesPointeesLe !== null,
        anonymatLeve: e.anonymatLeve,
        enTetesRenvoyes: renvoyee(trace, 'enTetes'),
        notesRenvoyees: renvoyee(trace, 'notes'),
      });
      if (!position) continue;
      const attendu = DROIT_ETAPE[position.etape];
      lignes.push({
        epreuveId: e.id,
        sessionId: e.sessionId,
        semestre: e.session.semestre,
        type: e.session.type,
        code: e.codeMatiere,
        intitule: e.matiere.intitule,
        intituleEn: e.matiere.intituleEn,
        etape: position.etape,
        renvoi: position.renvoi,
        attendu,
        pourMoi: accorde([attendu.fonction as `F-${string}`, attendu.niveau]),
      });
    }
    lignes.sort(
      (a, b) =>
        Number(b.pourMoi) - Number(a.pourMoi) ||
        a.semestre - b.semestre ||
        a.type.localeCompare(b.type) ||
        a.code.localeCompare(b.code),
    );
    return { epreuves: lignes, roles };
  }

  // Indicateurs clés (É-02 § 4) : mêmes décisions que les listes d'autorisation (É-08). Sans jeu de règles en
  // vigueur, les autorisations ne se calculent pas : indicateurs absents.
  private async indicateurs(anneeId: string): Promise<TableauDeBord['indicateurs']> {
    try {
      const [s1, s2] = await Promise.all([
        this.autorisations.lister({ annee: anneeId, semestre: 1 }),
        this.autorisations.lister({ annee: anneeId, semestre: 2 }),
      ]);
      return { inscrits: s1.inscrits, payantsS1: s1.autorises, payantsS2: s2.autorises };
    } catch {
      return null;
    }
  }

  private calculs(u: UtilisateurConnecte, profils: string[], annee: AnneeAcademique | null): Calcul[] {
    const db = this.prisma.client;
    const anneeId = annee?.id ?? '';
    const zero = async () => ({ compteur: 0 });
    const pourAnnee = (f: Calcul['calculer']): Calcul['calculer'] => (annee ? f : zero);
    const filtresAnnee: Record<string, string> = annee ? { annee: annee.id } : {};
    const inscriptionsAProgramme: Prisma.InscriptionWhereInput = {
      formation: { anneeId },
      statut: { in: [...STATUTS_A_PROGRAMME] },
    };
    const nombre = async (p: Promise<number>) => ({ compteur: await p });

    return [
      // ── Scolarité (GS)
      {
        code: 'IMPORTS_EN_ATTENTE',
        droits: DROITS_IMPORT,
        ecran: 'E-05',
        filtres: { statut: 'ANALYSE' },
        calculer: () => nombre(db.lotImport.count({ where: { statut: 'ANALYSE', auteurId: u.id } })),
      },
      {
        code: 'ETUDIANTS_SECOURS_NON_CONFIRMES',
        droits: [['F-08bis', 'E']],
        ecran: 'E-06',
        filtres: { secours: 'NON_CONFIRME' },
        calculer: () => nombre(db.etudiant.count({ where: { confirmeParImport: false } })),
      },
      {
        code: 'REQUETES_NON_TRANSMISES',
        droits: [['F-37', 'E']],
        ecran: 'E-16',
        filtres: { ...filtresAnnee, statut: 'RECUE' },
        calculer: pourAnnee(() => nombre(db.requete.count({ where: { statut: 'RECUE', session: { anneeId } } }))),
      },
      {
        code: 'DOSSIERS_PREINSCRIPTION',
        droits: [['F-63', 'E']],
        ecran: 'E-23',
        filtres: { statut: 'SOUMIS' },
        calculer: pourAnnee(async () => {
          const where: Prisma.DossierPreinscriptionWhereInput = { statut: 'SOUMIS', campagne: { anneeId } };
          const [compteur, doublonsPossibles] = await Promise.all([
            db.dossierPreinscription.count({ where }),
            db.dossierPreinscription.count({ where: { ...where, doublonPossibleAvecId: { not: null } } }),
          ]);
          return { compteur, complements: { doublonsPossibles } };
        }),
      },
      {
        code: 'PROGRAMMES_A_GENERER',
        droits: [['F-58', 'E']],
        ecran: 'E-22',
        filtres: { ...filtresAnnee, programme: 'A_GENERER' },
        calculer: pourAnnee(() =>
          nombre(db.inscription.count({ where: { ...inscriptionsAProgramme, programme: { none: {} } } })),
        ),
      },
      // ── Saisie nominative et notes de TD (OSE)
      {
        code: 'EN_TETES_MANQUANTS',
        droits: [['F-20', 'E']],
        ecran: 'E-10',
        filtres: filtresAnnee,
        calculer: pourAnnee(() => this.enTetesManquants(anneeId)),
      },
      {
        code: 'NOTES_TD_MANQUANTES',
        droits: [['F-16', 'E']],
        ecran: 'E-09',
        filtres: filtresAnnee,
        calculer: pourAnnee(() => this.notesTdManquantes(anneeId, u.id, profils)),
      },
      // ── Saisie anonyme (OSN)
      {
        code: 'COPIES_SANS_NOTE',
        droits: [['F-23', 'E']],
        ecran: 'E-11',
        filtres: filtresAnnee,
        calculer: pourAnnee(() => this.copiesSansNote(anneeId)),
      },
      // ── Contrôle (RE)
      {
        code: 'EPREUVES_A_CONTROLER',
        droits: [['F-25', 'V']],
        ecran: 'E-12',
        filtres: filtresAnnee,
        calculer: pourAnnee(() => this.epreuvesAControler(anneeId)),
      },
      {
        code: 'NOTES_TD_A_VALIDER',
        droits: [['F-18', 'V']],
        ecran: 'E-09',
        filtres: { ...filtresAnnee, validee: 'false' },
        calculer: pourAnnee(() => this.notesTdAValider(anneeId)),
      },
      {
        code: 'REQUETES_A_TRAITER',
        droits: [['F-38', 'V']],
        ecran: 'E-16',
        filtres: { ...filtresAnnee, statut: 'RECUE,EN_COURS' },
        calculer: pourAnnee(() =>
          nombre(db.requete.count({ where: { statut: { in: ['RECUE', 'EN_COURS'] }, session: { anneeId } } })),
        ),
      },
      {
        code: 'PROGRAMMES_A_VALIDER',
        droits: [['F-58', 'V']],
        ecran: 'E-22',
        filtres: { ...filtresAnnee, programme: 'A_VALIDER' },
        calculer: pourAnnee(() =>
          nombre(
            db.inscription.count({
              where: { ...inscriptionsAProgramme, programmeValideParId: null, programme: { some: {} } },
            }),
          ),
        ),
      },
      {
        code: 'ACQUIS_A_VALIDER',
        droits: [['F-59', 'V']],
        ecran: 'E-22',
        filtres: { acquis: 'A_VALIDER' },
        calculer: () => nombre(db.acquis.count({ where: { origine: 'HISTORIQUE', valideParId: null, annule: false } })),
      },
      // Saisies de secours à valider (F-08 bis V, point 10.8-b) : celles d'un autre compte (quatre yeux) ne se
      // distinguent qu'au journal ; la carte les compte toutes, la validation refuse celles du compte lui-même.
      {
        code: 'SECOURS_A_VALIDER',
        droits: [['F-08bis', 'V']],
        ecran: 'E-06',
        filtres: { secours: 'A_VALIDER' },
        calculer: () =>
          nombre(
            db.etudiant.count({ where: { origine: 'SECOURS', secoursValideParId: null, confirmeParImport: false } }),
          ),
      },
      // ── Jury (SJ)
      {
        code: 'SESSIONS_PV_PROVISOIRE',
        droits: [['F-34', 'E']],
        ecran: 'E-15',
        filtres: filtresAnnee,
        calculer: pourAnnee(() => nombre(db.session.count({ where: { anneeId, etat: 'PV_PROVISOIRE' } }))),
      },
      // ── Validations en attente (RF et autres validateurs)
      {
        code: 'ANNULATIONS_PAIEMENT',
        droits: [['F-13', 'V']],
        ecran: 'E-07',
        filtres: { annulation: 'EN_ATTENTE' },
        calculer: () => nombre(db.paiement.count({ where: { statut: 'VALIDE', annulationDemandeeLe: { not: null } } })),
      },
      {
        code: 'ANNEES_A_VALIDER',
        droits: [['F-01', 'V']],
        ecran: 'E-03',
        filtres: { statut: 'EN_PREPARATION' },
        calculer: () => nombre(db.anneeAcademique.count({ where: { statut: 'EN_PREPARATION' } })),
      },
      {
        code: 'JEUX_REGLES_A_VALIDER',
        droits: [['F-05', 'V']],
        ecran: 'E-04',
        filtres: { statut: 'EN_ATTENTE' },
        calculer: () => nombre(db.jeuRegles.count({ where: { statut: 'EN_ATTENTE' } })),
      },
      {
        code: 'PROFILS_A_VALIDER',
        droits: [['F-53', 'V']],
        ecran: 'E-20',
        filtres: { affectation: 'A_VALIDER' },
        calculer: () =>
          nombre(
            db.affectationRole.count({
              where: {
                actif: true,
                valideParId: null,
                utilisateur: { statut: { not: 'SUPPRIME' } },
                // Profils de validation_affectation (RE, SJ) et cumuls incompatibles à valider par le Doyen (DA-64).
                OR: [
                  { profil: { in: this.habilitations.profils.filter((p) => this.habilitations.aValider(p)) } },
                  { validationRequise: true },
                ],
              },
            }),
          ),
      },
      {
        code: 'AFFECTATIONS_A_VALIDER',
        droits: [['F-67', 'V']],
        ecran: 'E-19',
        filtres: { ...filtresAnnee, statut: 'PROPOSEE' },
        calculer: pourAnnee(() =>
          nombre(
            db.affectationEnseignement.count({
              where: { statut: 'PROPOSEE', matiere: { ue: { formation: { anneeId } } } },
            }),
          ),
        ),
      },
      {
        code: 'ETABLISSEMENT_A_VALIDER',
        droits: [['F-57', 'V']],
        ecran: 'E-21',
        filtres: { statut: 'SOUMISE' },
        calculer: () => nombre(db.etablissement.count({ where: { statut: 'SOUMISE' } })),
      },
      {
        code: 'MORATOIRES_A_VALIDER',
        droits: [['F-61', 'V']],
        ecran: 'E-25',
        filtres: { statut: 'A_VALIDER' },
        calculer: () => nombre(db.moratoire.count({ where: { statut: 'ACTIF', valideParId: null } })),
      },
      {
        code: 'CORRECTIONS_A_VALIDER',
        droits: [['F-65', 'V']],
        ecran: 'E-24',
        filtres: { statut: 'DEMANDEE' },
        calculer: () => nombre(db.correctionIdentite.count({ where: { statut: 'DEMANDEE' } })),
      },
      // Demandes de publication en attente de la décision du responsable de la faculté (F-40 V, point 6.36-b), hors
      // les siennes (quatre yeux) : la liste des sessions de l'année porte le repère « Demande en attente ».
      {
        code: 'PUBLICATIONS_A_DECIDER',
        droits: [['F-40', 'V']],
        ecran: 'E-13',
        filtres: filtresAnnee,
        calculer: pourAnnee(async () => {
          const sessions = await db.session.findMany({ where: { anneeId }, select: { id: true } });
          return nombre(
            db.demandePublication.count({
              where: {
                statut: 'EN_ATTENTE',
                sessionId: { in: sessions.map((x) => x.id) },
                demandeParId: { not: u.id },
              },
            }),
          );
        }),
      },
      // ── Demandes de correction (RG-57) : droits de traitement de la section demandes_correction de
      // habilitations.yaml ; seules comptent les demandes des objets que le compte traite, hors les siennes.
      {
        code: 'DEMANDES_CORRECTION',
        droits: this.droitsTraitementCorrections(),
        ecran: 'E-30',
        filtres: { statut: 'EN_ATTENTE' },
        calculer: () => {
          const objets = this.habilitations
            .objetsDemandeCorrection()
            .filter((o) => this.habilitations.peutTraiterCorrection(profils, o));
          return nombre(
            db.demandeCorrection.count({
              where: { statut: 'EN_ATTENTE', objet: { in: objets }, demandeParId: { not: u.id } },
            }),
          );
        },
      },
    ];
  }

  private droitsTraitementCorrections(): Droit[] {
    return this.habilitations
      .objetsDemandeCorrection()
      .map((o) => this.habilitations.regleDemandeCorrection(o).traiter)
      .filter((t) => t !== null)
      .map((t) => [t.fonction as `F-${string}`, t.niveau]);
  }

  // Étudiants sans en-tête, par épreuve (É-10) : lignes de programme qui composent la matière de l'épreuve (même
  // règle que lignesComposant) sans copie non annulée, dans les sessions normales où les en-têtes se saisissent
  // (OUVERTE, SAISIE). Compteurs seulement.
  private async enTetesManquants(anneeId: string) {
    const lignes = await this.prisma.client.$queryRaw<LigneDetail[]>`
      SELECT e.id, e.code_matiere AS code, me.intitule, me.intitule_en, count(lp.id) AS compteur
      FROM epreuve e
      JOIN session s ON s.id = e.session_id
      JOIN matiere me ON me.id = e.matiere_id
      JOIN matiere m ON m.code = e.code_matiere
      JOIN ue u ON u.id = m.ue_id AND u.semestre = s.semestre
      JOIN formation f ON f.id = u.formation_id AND f.annee_id = s.annee_id
      JOIN ligne_programme lp ON lp.matiere_id = m.id AND NOT lp.annulee AND NOT lp.dispensee
      JOIN inscription i ON i.id = lp.inscription_id
      JOIN formation fi ON fi.id = i.formation_id AND fi.annee_id = s.annee_id
      WHERE s.annee_id = ${anneeId} AND s.type = 'NORMALE' AND s.etat IN ('OUVERTE', 'SAISIE')
        AND (i.statut = 'NOUVEAU' OR i.programme_valide_par_id IS NOT NULL)
        AND NOT EXISTS (
          SELECT 1 FROM copie c WHERE c.epreuve_id = e.id AND c.inscription_id = i.id AND NOT c.annulee)
      GROUP BY e.id, e.code_matiere, me.intitule, me.intitule_en`;
    return details(lignes);
  }

  // Notes de TD manquantes, par matière (É-09) : lignes de programme (non dispensées, programme utilisable) d'une
  // matière avec TD sans aucune note de TD. Périmètre « matieres » (enseignant, si le jeu de règles lui ouvre la
  // saisie) : ses matières d'affectation VALIDEE en cours (RG-40).
  private async notesTdManquantes(anneeId: string, utilisateurId: string, profils: string[]) {
    const perimetres = this.habilitations.perimetres(profils, 'F-16', 'E');
    let restriction = Prisma.empty;
    if (perimetres !== null) {
      if (!perimetres.has('matieres') || !(await this.saisieTdParEnseignant(anneeId))) return { compteur: 0 };
      restriction = Prisma.sql`AND EXISTS (
        SELECT 1 FROM affectation_enseignement a JOIN enseignant en ON en.id = a.enseignant_id
        WHERE a.matiere_id = m.id AND a.statut = 'VALIDEE' AND a.date_fin IS NULL AND en.utilisateur_id = ${utilisateurId})`;
    }
    const lignes = await this.prisma.client.$queryRaw<LigneDetail[]>`
      SELECT m.id, m.code, m.intitule, m.intitule_en, count(lp.id) AS compteur
      FROM ligne_programme lp
      JOIN matiere m ON m.id = lp.matiere_id
      JOIN inscription i ON i.id = lp.inscription_id
      JOIN formation fi ON fi.id = i.formation_id
      WHERE fi.annee_id = ${anneeId} AND NOT lp.annulee AND NOT lp.dispensee AND m.poids_td > 0
        AND (i.statut = 'NOUVEAU' OR i.programme_valide_par_id IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM note_td n WHERE n.inscription_id = lp.inscription_id AND n.matiere_id = m.id)
        ${restriction}
      GROUP BY m.id, m.code, m.intitule, m.intitule_en`;
    return details(lignes);
  }

  private async saisieTdParEnseignant(anneeId: string): Promise<boolean> {
    const jeu = await this.annees.jeuReglesEnVigueur(anneeId);
    return jeu?.parametres.saisieTdParEnseignant === true;
  }

  // Copies sans note, par épreuve (É-11) : copies non annulées sans aucune note, sessions en SAISIE.
  private async copiesSansNote(anneeId: string) {
    const lignes = await this.prisma.client.$queryRaw<LigneDetail[]>`
      SELECT e.id, e.code_matiere AS code, me.intitule, me.intitule_en, count(c.id) AS compteur
      FROM copie c
      JOIN epreuve e ON e.id = c.epreuve_id
      JOIN session s ON s.id = e.session_id
      JOIN matiere me ON me.id = e.matiere_id
      WHERE s.annee_id = ${anneeId} AND s.etat = 'SAISIE' AND NOT c.annulee
        AND NOT EXISTS (SELECT 1 FROM note_examen n WHERE n.copie_id = c.id)
      GROUP BY e.id, e.code_matiere, me.intitule, me.intitule_en`;
    return details(lignes);
  }

  // Épreuves à contrôler (É-12) : sessions en SAISIE, épreuve non contrôlée dont toutes les copies non annulées
  // (au moins une) ont une note. Le détail compte les copies de chaque épreuve ; le compteur, les épreuves.
  private async epreuvesAControler(anneeId: string) {
    const lignes = await this.prisma.client.$queryRaw<LigneDetail[]>`
      SELECT e.id, e.code_matiere AS code, me.intitule, me.intitule_en, count(c.id) AS compteur
      FROM epreuve e
      JOIN session s ON s.id = e.session_id
      JOIN matiere me ON me.id = e.matiere_id
      JOIN copie c ON c.epreuve_id = e.id AND NOT c.annulee
      WHERE s.annee_id = ${anneeId} AND s.etat = 'SAISIE' AND NOT e.notes_validees
      GROUP BY e.id, e.code_matiere, me.intitule, me.intitule_en
      HAVING bool_and(EXISTS (SELECT 1 FROM note_examen n WHERE n.copie_id = c.id))`;
    const d = details(lignes);
    return { compteur: d.details.length, details: d.details };
  }

  // Notes de TD à valider, par matière (É-09) : version courante (la plus haute) non validée.
  private async notesTdAValider(anneeId: string) {
    const lignes = await this.prisma.client.$queryRaw<LigneDetail[]>`
      SELECT m.id, m.code, m.intitule, m.intitule_en, count(*) AS compteur
      FROM (
        SELECT DISTINCT ON (n.inscription_id, n.matiere_id) n.matiere_id, n.validee
        FROM note_td n
        JOIN inscription i ON i.id = n.inscription_id
        JOIN formation fi ON fi.id = i.formation_id
        WHERE fi.annee_id = ${anneeId}
        ORDER BY n.inscription_id, n.matiere_id, n.version DESC
      ) courante
      JOIN matiere m ON m.id = courante.matiere_id
      WHERE NOT courante.validee
      GROUP BY m.id, m.code, m.intitule, m.intitule_en`;
    return details(lignes);
  }
}
