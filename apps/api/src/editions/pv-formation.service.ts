// PV par formation (PV_RECAPITULATIF ; décision de l'utilisateur du 23/12/2026) : récapitulatif d'une formation
// (niveau, filière, spécialité) pour une session, donc un semestre. Une ligne par étudiant inscrit dans la formation
// et classé par le calcul : moyenne de chaque UE du semestre, moyenne du semestre, crédits acquis et décision, tels
// que la dernière exécution du calcul les a produits (rien n'est recalculé, invariant 6). Refusé comme le PV des
// notes tant qu'il est incomplet (RG-63 : notes, levée de l'anonymat, calcul ; 409 PV_INCOMPLET avec les manques).
// Les résultats retenus (RG-30) n'y figurent que si le jeu de règles le prévoit (`retenue.pvJuryInclutRetenus`),
// comme sur le PV des notes (invariant 14).
import { Injectable } from '@nestjs/common';
import { JeuReglesSchema } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nombre, nomComplet } from '../resultats/resultats.outils.js';
import { ResultatsService } from '../resultats/resultats.service.js';
import { manquesPvExamen, observationsPv, refusPvIncomplet } from './completude-pv.js';
import { formatDate, type Cellule, type Colonne, type DocumentListe } from './gabarits.js';
import { ListesService } from './listes.service.js';

export interface ParametresPvFormation {
  session: string;
  formation: string;
}

const ETATS_DEFINITIFS = new Set(['DELIBEREE', 'PUBLIEE', 'VERROUILLEE']);

const FORMATION = {
  annee: true,
  niveau: { include: { cycle: true } },
  filiere: true,
  specialite: true,
} satisfies Prisma.FormationInclude;

type Libelle = { libelle: string; libelleEn: string | null };
const intitule = (x: Libelle, langue: Langue) => (langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle);
const intituleUe = (x: { intitule: string; intituleEn: string | null }, langue: Langue) =>
  langue === 'EN' && x.intituleEn ? x.intituleEn : x.intitule;
const num = (v: Prisma.Decimal | null): number | null => (v === null ? null : Number(v.toString()));
const majuscules = (texte: string, langue: Langue) => texte.toLocaleUpperCase(langue === 'EN' ? 'en-GB' : 'fr-FR');

@Injectable()
export class PvFormationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resultats: ResultatsService,
    private readonly listes: ListesService,
  ) {}

  // Contrôles à la demande (POST /editions) : formation de l'année de la session (sinon 404), PV complet (RG-63),
  // définitif après délibération ou publication seulement.
  async verifierDemande(p: ParametresPvFormation, definitive: boolean, langue: Langue): Promise<void> {
    const { s, ues } = await this.perimetre(p);
    const calculee = (await this.resultats.derniereExecution(s.id)) !== null;
    const matieres = ues.flatMap((u) => u.matieres);
    refusPvIncomplet(await manquesPvExamen(this.prisma.client, s, calculee, matieres, langue));
    if (definitive && !ETATS_DEFINITIFS.has(s.etat))
      throw erreurs.regleMetier('erreurs.editions.pvDefinitif', undefined, 'definitive');
  }

  async construire(
    p: ParametresPvFormation,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
  ): Promise<DocumentListe> {
    const db = this.prisma.client;
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const etiquette = (cle: string) => t('editions.cartouche.etiquette', { libelle: t(`editions.cartouche.${cle}`) });
    const { s, f, ues } = await this.perimetre(p);
    const e = await this.resultats.derniereExecution(s.id);
    refusPvIncomplet(
      await manquesPvExamen(
        db,
        s,
        e !== null,
        ues.flatMap((u) => u.matieres),
        langue,
      ),
    );
    if (!e) throw erreurs.regleMetier('erreurs.resultats.nonCalcule');
    const jeu = await db.jeuRegles.findUniqueOrThrow({ where: { id: e.jeuReglesId } });
    const publie = !JeuReglesSchema.parse(jeu.parametres).retenue.pvJuryInclutRetenus;

    // Étudiants de la formation classés au semestre par le calcul, triés par noms.
    const semestres = (
      await db.resultat.findMany({
        where: {
          executionId: e.id,
          niveau: 'SEMESTRE',
          referenceId: `S${s.semestre}`,
          inscription: { formationId: f.id },
        },
        include: { inscription: { include: { etudiant: true } } },
      })
    ).sort(
      (a, b) =>
        nomComplet(a.inscription.etudiant).localeCompare(nomComplet(b.inscription.etudiant), 'fr') ||
        a.inscription.etudiant.matricule.localeCompare(b.inscription.etudiant.matricule),
    );
    const { gardees, exclues } = await this.listes.exclureRetenues(
      semestres.map((r) => r.inscriptionId),
      publie,
    );
    const visibles = semestres.filter((r) => gardees.has(r.inscriptionId));
    const parUe = new Map(
      (
        await db.resultat.findMany({
          where: {
            executionId: e.id,
            niveau: 'UE',
            referenceId: { in: ues.map((u) => u.id) },
            inscriptionId: { in: visibles.map((r) => r.inscriptionId) },
          },
          select: { inscriptionId: true, referenceId: true, noteCalculee: true, noteDeliberee: true },
        })
      ).map((r) => [`${r.inscriptionId}|${r.referenceId}`, num(r.noteDeliberee ?? r.noteCalculee)]),
    );

    const parcours = f.specialite ?? f.filiere;
    const sigleFormation = `${f.niveau.code}-${parcours.code}`;
    const colNote = (libelle: string, classe?: string): Colonne => ({
      libelle,
      type: 'note',
      largeur: '58px',
      vide: '—',
      deuxChiffres: true,
      ...(classe ? { classe } : {}),
    });
    const colonnes: Colonne[] = [
      this.col('numero', langue, 'nombre', '30px'),
      this.col('matricule', langue, 'texte', '84px'),
      { ...this.col('nomsPrenoms', langue), classe: 'moyen' },
      ...ues.map((u) => colNote(t('editions.colonnes.ueMoyenne', { code: u.code }))),
      colNote(t('editions.colonnes.moyenneSemestre'), 'gras'),
      { ...this.col('creditsSemestre', langue, 'nombre', '52px'), classe: 'centre' },
      { ...this.col('decision', langue, 'texte', '40px'), classe: 'centre' },
      { ...this.col('mention', langue, 'texte', '70px'), classe: 'centre' },
    ];
    const lignes: Cellule[][] = visibles.map((r, n) => {
      const nom = nomComplet(r.inscription.etudiant);
      return [
        n + 1,
        r.inscription.etudiant.matricule,
        r.inscription.statut === 'REDOUBLANT' ? t('editions.pv.redoublant', { nom }) : nom,
        ...ues.map((u) => parUe.get(`${r.inscriptionId}|${u.id}`) ?? null),
        num(r.noteDeliberee ?? r.noteCalculee),
        num(r.creditsAcquis),
        r.statut ? t(`editions.pv.decisions.${r.statut}`) : null,
        langue === 'EN' ? (r.mentionEn ?? r.mention) : r.mention,
      ];
    });
    const valides = visibles.filter((r) => r.statut === 'VALIDE').length;
    const nonPublies = exclues ? [t('editions.nonPublies', { n: exclues })] : [];
    const decisions = await db.decisionJury.aggregate({
      where: { sessionId: s.id, statut: 'ACTIVE' },
      _max: { dateJury: true },
    });
    const statut = t(`editions.pv.statuts.${o.definitif ? 'DEFINITIF' : 'PROVISOIRE'}`);
    const reference = t('editions.pv.referenceFormation', {
      annee: f.annee.libelle,
      formation: sigleFormation,
      semestre: s.semestre,
      session: t(`editions.pv.sigles.${s.type}`),
    });
    const legende = t('editions.pv.uesLegende', {
      liste: ues
        .map((u) => t('editions.pv.ue', { code: u.code, intitule: intituleUe(u, langue), credits: nombre(u.credits) }))
        .join(' ; '),
    });

    return {
      titre: t('editions.titres.PV_RECAPITULATIF'),
      libelleType: t('editions.pv.libellePiedFormation'),
      cartouche: [],
      dateEdition: t('editions.editionDu', { date: formatDate(o.maintenant) }),
      execution: { id: e.id, reference: e.reference },
      sections: [
        {
          feuille: sigleFormation,
          nouvellePage: false,
          tete: true,
          cartouche: [
            { libelle: etiquette('cycle'), valeur: intitule(f.niveau.cycle, langue) },
            { libelle: etiquette('niveau'), valeur: intitule(f.niveau, langue) },
            { libelle: etiquette('filiere'), valeur: intitule(f.filiere, langue) },
            {
              libelle: etiquette('specialite'),
              valeur: f.specialite ? intitule(f.specialite, langue) : t('editions.cartouche.sansSpecialite'),
            },
            { libelle: etiquette('anneeAcademique'), valeur: f.annee.libelle },
            { libelle: etiquette('semestre'), valeur: t('editions.pv.semestre', { semestre: s.semestre }) },
            { libelle: etiquette('session'), valeur: t(`editions.pv.sessions.${s.type}`) },
            { libelle: etiquette('statut'), valeur: statut },
            { libelle: etiquette('reference'), valeur: reference },
            { libelle: etiquette('calcul'), valeur: e.reference },
            ...(decisions._max.dateJury
              ? [{ libelle: etiquette('dateJury'), valeur: formatDate(decisions._max.dateJury) }]
              : []),
          ],
          cartoucheColonnes: {
            gauche: [
              {
                parties: [
                  { libelle: etiquette('cycle'), valeur: majuscules(intitule(f.niveau.cycle, langue), langue) },
                ],
              },
              {
                parties: [{ libelle: etiquette('niveau'), valeur: f.niveau.code.replace(/\D/g, '') || f.niveau.code }],
              },
              {
                parties: [
                  {
                    libelle: etiquette('specialite'),
                    valeur: `${majuscules(intitule(parcours, langue), langue)} (${parcours.code})`,
                  },
                ],
              },
              {
                parties: [
                  { libelle: etiquette('semestre'), valeur: String(s.semestre) },
                  { libelle: etiquette('anneeAcademique'), valeur: f.annee.libelle },
                  { libelle: etiquette('session'), valeur: majuscules(t(`editions.pv.sessions.${s.type}`), langue) },
                ],
              },
            ],
            droite: [
              {
                style: 'titre',
                parties: [
                  {
                    libelle: etiquette('niveau'),
                    valeur: t('editions.pv.formationTitre', {
                      niveau: majuscules(intitule(f.niveau, langue), langue),
                      parcours: majuscules(intitule(parcours, langue), langue),
                      semestre: s.semestre,
                    }),
                  },
                ],
              },
              { style: 'secondaire', parties: [{ libelle: etiquette('statut'), valeur: statut }] },
              { style: 'espace', parties: [{ libelle: etiquette('reference'), valeur: reference }] },
            ],
          },
          colonnes,
          lignes,
          resume: [
            legende,
            t('editions.effectif', { n: visibles.length }),
            t('editions.pv.validesSemestre', { n: valides }),
            ...nonPublies,
          ],
          imprimes: nonPublies,
          observations: observationsPv(
            await db.epreuve.findMany({
              where: { sessionId: s.id, codeMatiere: { in: ues.flatMap((u) => u.matieres.map((m) => m.code)) } },
              select: { codeMatiere: true, motifLevee: true, alertesLevee: true },
              orderBy: { codeMatiere: 'asc' },
            }),
          ),
        },
      ],
    };
  }

  // Session, formation (de l'année de la session, sinon 404) et UE du semestre de la session, avec leurs matières.
  private async perimetre(p: ParametresPvFormation) {
    const db = this.prisma.client;
    const s = await this.resultats.session(p.session);
    const f = await db.formation.findUnique({ where: { id: p.formation }, include: FORMATION });
    if (!f || f.anneeId !== s.anneeId) throw erreurs.introuvable({ objet: 'Formation' });
    const ues = await db.ue.findMany({
      where: { formationId: f.id, semestre: s.semestre },
      include: {
        matieres: { select: { id: true, code: true, intitule: true, intituleEn: true }, orderBy: { code: 'asc' } },
      },
      orderBy: { code: 'asc' },
    });
    return { s, f, ues };
  }

  private col(cle: string, langue: Langue, type: Colonne['type'] = 'texte', largeur?: string): Colonne {
    return { libelle: traduire(`editions.colonnes.${cle}`, langue), type, ...(largeur ? { largeur } : {}) };
  }
}
