// PV des notes par matière (RESULTATS_MATIERE, I2-08 ; partie 50, G1 ; É-14 critères 4 et 5) : un PV par matière
// (une matière, ou chaque matière d'une UE, chacun sur une nouvelle page), construit à partir des résultats de la
// dernière exécution du calcul, sans rien recalculer. Cartouche complet (CdCF § 8) : cycle, niveau, filière,
// spécialité, année, semestre, session, statut provisoire ou définitif, UE, matière, crédits, pondération, rang dans
// l'UE, enseignant responsable (RG-40), référence du PV et du calcul ; tableau N°, matricule, noms, Ano, EE, TD,
// Moy, crédit, décision, cote, mention ; étudiants en dette à part (RG-47) ; répartition par tranches (RG-28) en fin.
// Les résultats retenus (RG-30) figurent sur le PV si le jeu de règles le prévoit (`retenue.pvJuryInclutRetenus`).
import { Injectable } from '@nestjs/common';
import { Decimal } from '@fseg/calcul';
import { JeuReglesSchema } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { manquesPvExamen, manquesPvTd, observationsPv, refusPvIncomplet } from './completude-pv.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nombre, nomComplet, pourcentage } from '../resultats/resultats.outils.js';
import { ResultatsService, type ResultatDetaille, type StatistiqueStockee } from '../resultats/resultats.service.js';
import {
  formatDate,
  formatNote,
  type Bilan,
  type Cartouche,
  type CartoucheColonnes,
  type Cellule,
  type Colonne,
  type DocumentListe,
} from './gabarits.js';
import { ListesService } from './listes.service.js';

export interface ParametresPv {
  session: string;
  matiere?: string;
  ue?: string;
}

// PV des notes de TD (PV_NOTES_TD, RG-64) : une matière, une UE, ou une formation et un semestre.
export interface ParametresPvTd {
  matiere?: string;
  ue?: string;
  formation?: string;
  semestre?: number;
}

const ETATS_DEFINITIFS = new Set(['DELIBEREE', 'PUBLIEE', 'VERROUILLEE']);

const MATIERE_PV = {
  ue: {
    include: {
      matieres: { select: { id: true }, orderBy: { code: 'asc' } },
      formation: { include: { annee: true, niveau: { include: { cycle: true } }, filiere: true, specialite: true } },
    },
  },
  // Affectations clôturées comprises : un responsable remplacé reste celui des épreuves passées (É-19 critère 6).
  affectations: {
    where: { role: 'RESPONSABLE', statut: { in: ['VALIDEE', 'CLOTUREE'] } },
    include: { enseignant: true },
  },
} satisfies Prisma.MatiereInclude;
type MatierePv = Prisma.MatiereGetPayload<{ include: typeof MATIERE_PV }>;

type Libelle = { libelle: string; libelleEn: string | null };
const intitule = (x: Libelle, langue: Langue) => (langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle);
const intituleM = (x: { intitule: string; intituleEn: string | null }, langue: Langue) =>
  langue === 'EN' && x.intituleEn ? x.intituleEn : x.intitule;
const num = (v: Prisma.Decimal | null): number | null => (v === null ? null : Number(v.toString()));
const majuscules = (texte: string, langue: Langue) => texte.toLocaleUpperCase(langue === 'EN' ? 'en-GB' : 'fr-FR');

@Injectable()
export class PvService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resultats: ResultatsService,
    private readonly listes: ListesService,
  ) {}

  // Contrôles à la demande (POST /editions) : matières du semestre, PV complet (RG-63 : notes saisies, anonymat levé,
  // résultats calculés ; sinon 409 PV_INCOMPLET avec ce qui manque), définitif après délibération ou publication
  // (provisoire sinon, avec le sigle de la faculté en filigrane, partie 50).
  async verifierDemande(p: ParametresPv, definitive: boolean, langue: Langue): Promise<void> {
    const s = await this.resultats.session(p.session);
    const matieres = await this.matieres(p, s);
    const calculee = (await this.resultats.derniereExecution(s.id)) !== null;
    refusPvIncomplet(await manquesPvExamen(this.prisma.client, s, calculee, matieres, langue));
    if (definitive && !ETATS_DEFINITIFS.has(s.etat))
      throw erreurs.regleMetier('erreurs.editions.pvDefinitif', undefined, 'definitive');
  }

  // PV des notes de TD (RG-64) : notes de TD saisies et validées par le responsable des examens pour chaque matière.
  async verifierDemandeTd(p: ParametresPvTd, langue: Langue): Promise<void> {
    refusPvIncomplet(await manquesPvTd(this.prisma.client, await this.matieresTd(p), langue));
  }

  async construire(
    p: ParametresPv,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
  ): Promise<DocumentListe> {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const s = await this.resultats.session(p.session);
    const e = await this.resultats.derniereExecution(s.id);
    if (!e) throw erreurs.regleMetier('erreurs.resultats.nonCalcule');
    const annee = await this.prisma.client.anneeAcademique.findUniqueOrThrow({ where: { id: s.anneeId } });
    const matieres = await this.matieres(p, s);
    const jeu = await this.prisma.client.jeuRegles.findUniqueOrThrow({ where: { id: e.jeuReglesId } });
    const publie = !JeuReglesSchema.parse(jeu.parametres).retenue.pvJuryInclutRetenus;
    const anonymats = await this.resultats.anonymats(s.id);
    const decisions = await this.prisma.client.decisionJury.aggregate({
      where: { sessionId: s.id, statut: 'ACTIVE' },
      _max: { dateJury: true },
    });
    const statistiques = this.resultats.statistiques(e, 'MATIERE', new Set(matieres.map((m) => m.id)));
    const etiquette = (cle: string) => t('editions.cartouche.etiquette', { libelle: t(`editions.cartouche.${cle}`) });
    const sections: DocumentListe['sections'] = [];
    // Date de l'épreuve de chaque matière dans la session (É-19 critère 6) : le responsable imprimé est celui dont
    // l'affectation était en cours ce jour-là ; sans date d'épreuve, celui de la date du calcul.
    const datesEpreuves = new Map(
      (
        await this.prisma.client.epreuve.findMany({
          where: { sessionId: s.id, matiereId: { in: matieres.map((m) => m.id) }, date: { not: null } },
          select: { matiereId: true, date: true },
        })
      ).map((x) => [x.matiereId, x.date!]),
    );

    for (const [k, m] of matieres.entries()) {
      const f = m.ue.formation;
      const sigleFormation = `${f.niveau.code}-${f.specialite?.code ?? f.filiere.code}`;
      const responsable = this.responsable(m, datesEpreuves.get(m.id) ?? e.creeLe);
      const ponderation =
        m.poidsTpe > 0
          ? t('editions.pv.ponderationTpe', { ee: m.poidsEe, td: m.poidsTd, tpe: m.poidsTpe })
          : t('editions.pv.ponderation', { ee: m.poidsEe, td: m.poidsTd });
      const cartouche: Cartouche = [
        { libelle: etiquette('cycle'), valeur: intitule(f.niveau.cycle, langue) },
        { libelle: etiquette('niveau'), valeur: intitule(f.niveau, langue) },
        { libelle: etiquette('filiere'), valeur: intitule(f.filiere, langue) },
        {
          libelle: etiquette('specialite'),
          valeur: f.specialite ? intitule(f.specialite, langue) : t('editions.cartouche.sansSpecialite'),
        },
        { libelle: etiquette('anneeAcademique'), valeur: annee.libelle },
        { libelle: etiquette('semestre'), valeur: t('editions.pv.semestre', { semestre: s.semestre }) },
        { libelle: etiquette('session'), valeur: t(`editions.pv.sessions.${s.type}`) },
        { libelle: etiquette('statut'), valeur: t(`editions.pv.statuts.${o.definitif ? 'DEFINITIF' : 'PROVISOIRE'}`) },
        {
          libelle: etiquette('ue'),
          valeur: t('editions.pv.ue', {
            code: m.ue.code,
            intitule: intituleM(m.ue, langue),
            credits: nombre(m.ue.credits),
          }),
        },
        {
          libelle: etiquette('matiere'),
          valeur: t('editions.pv.matiere', {
            code: m.code,
            intitule: intituleM(m, langue),
            credits: nombre(m.credits),
            rang: m.ue.matieres.findIndex((x) => x.id === m.id) + 1,
            total: m.ue.matieres.length,
          }),
        },
        { libelle: etiquette('ponderation'), valeur: ponderation },
        { libelle: etiquette('enseignant'), valeur: responsable ?? t('editions.pv.sansResponsable') },
        {
          libelle: etiquette('reference'),
          valeur: t('editions.pv.reference', {
            annee: annee.libelle,
            formation: sigleFormation,
            semestre: s.semestre,
            matiere: m.code,
            session: t(`editions.pv.sigles.${s.type}`),
          }),
        },
        { libelle: etiquette('calcul'), valeur: e.reference },
        ...(decisions._max.dateJury
          ? [{ libelle: etiquette('dateJury'), valeur: formatDate(decisions._max.dateJury) }]
          : []),
      ];

      // Cartouche imprimé (maquette PV-notes-matiere) ; le cartouche en liste ci-dessus reste celui de l'export Excel.
      const credits = (n: string | null) =>
        t(n === '1' ? 'editions.pv.credits.un' : 'editions.pv.credits.plusieurs', { n });
      const parcours = f.specialite ?? f.filiere;
      const colonnesCartouche: CartoucheColonnes = {
        gauche: [
          { parties: [{ libelle: etiquette('cycle'), valeur: majuscules(intitule(f.niveau.cycle, langue), langue) }] },
          { parties: [{ libelle: etiquette('niveau'), valeur: f.niveau.code.replace(/\D/g, '') || f.niveau.code }] },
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
              { libelle: etiquette('anneeAcademique'), valeur: annee.libelle },
              { libelle: etiquette('session'), valeur: majuscules(t(`editions.pv.sessions.${s.type}`), langue) },
            ],
          },
        ],
        droite: [
          {
            style: 'titre',
            parties: [
              {
                libelle: etiquette('matiere'),
                valeur: t('editions.pv.matiereTitre', {
                  code: m.code,
                  intitule: majuscules(intituleM(m, langue), langue),
                  credits: credits(nombre(m.credits)),
                  ponderation,
                }),
              },
            ],
          },
          {
            style: 'secondaire',
            parties: [
              {
                libelle: etiquette('ue'),
                valeur: t('editions.pv.ueLigne', {
                  code: m.ue.code,
                  intitule: majuscules(intituleM(m.ue, langue), langue),
                  credits: credits(nombre(m.ue.credits)),
                  rang: m.ue.matieres.findIndex((x) => x.id === m.id) + 1,
                  total: m.ue.matieres.length,
                }),
              },
            ],
          },
          {
            style: 'espace',
            parties: [{ libelle: etiquette('enseignant'), valeur: responsable ?? t('editions.pv.sansResponsable') }],
          },
        ],
      };

      const toutes = (await this.resultats.lignesMatieres(e.id, [m.id])).filter((l) => !l.dispensee);
      const { gardees, exclues } = await this.listes.exclureRetenues(
        toutes.map((l) => l.inscriptionId),
        publie,
      );
      const visibles = toutes.filter((l) => gardees.has(l.inscriptionId));
      const principales = visibles.filter((l) => l.typeLigne !== 'DETTE');
      const dettes = visibles.filter((l) => l.typeLigne === 'DETTE');
      const ligne = (l: ResultatDetaille, n: number): Cellule[] => {
        const nom = nomComplet(l.inscription.etudiant);
        const moyenne = num(l.noteDeliberee ?? l.noteCalculee);
        return [
          n + 1,
          l.inscription.etudiant.matricule,
          l.inscription.statut === 'REDOUBLANT' ? t('editions.pv.redoublant', { nom }) : nom,
          anonymats.get(`${l.inscriptionId}|${m.code}`) ?? null,
          num(l.noteExamenDeliberee ?? l.noteExamen),
          num(l.noteTd),
          moyenne === null
            ? null
            : `${formatNote(moyenne, langue, true)}${l.mentionRattrapage ? ` ${l.mentionRattrapage}` : ''}`,
          num(l.creditsAcquis),
          l.statut ? t(`editions.pv.decisions.${l.statut}`) : null,
          l.lettre,
          langue === 'EN' ? (l.mentionEn ?? l.mention) : l.mention,
        ];
      };
      const colonnes = this.colonnes(langue);
      const stat = statistiques.find((x) => x.referenceId === m.id);
      const nonPublies = exclues ? [t('editions.nonPublies', { n: exclues })] : [];
      const principale: DocumentListe['sections'][number] = {
        feuille: m.code,
        nouvellePage: k > 0,
        tete: true,
        cartouche,
        cartoucheColonnes: colonnesCartouche,
        colonnes,
        lignes: principales.map(ligne),
        resume: [...(stat ? [this.ligneStatistiques(stat, langue)] : []), ...nonPublies],
      };
      sections.push(principale);
      const derniere: DocumentListe['sections'][number] = dettes.length
        ? {
            titre: t('editions.pv.dettes'),
            feuille: t('editions.pv.feuilleDettes', { code: m.code }),
            nouvellePage: false,
            colonnes: [...colonnes, this.col('niveauInscription', langue, 'texte')],
            lignes: await Promise.all(dettes.map(async (l, n) => [...ligne(l, n), await this.niveau(l)])),
            resume: [],
          }
        : principale;
      if (derniere !== principale) sections.push(derniere);
      // Encadrés sous le tableau (et sous la section des dettes) : statistiques du moteur, moyenne et extrêmes des
      // moyennes de la matière des étudiants du niveau notés, répartition par tranches (RG-28).
      derniere.bilan = this.bilan(stat, principales, langue);
      derniere.imprimes = nonPublies;
      derniere.observations = observationsPv(
        await this.prisma.client.epreuve.findMany({
          where: { sessionId: s.id, codeMatiere: m.code },
          select: { codeMatiere: true, motifLevee: true, alertesLevee: true },
        }),
      );
      sections.push({
        titre: t('editions.pv.repartition'),
        feuille: t('editions.pv.feuilleTranches', { code: m.code }),
        nouvellePage: false,
        excelSeulement: true,
        colonnes: [
          this.col('trancheNotes', langue, 'texte'),
          this.col('effectif', langue, 'nombre'),
          this.col('pourcentage', langue, 'note'),
          this.col('effectifCumule', langue, 'nombre'),
          this.col('pourcentageCumule', langue, 'note'),
        ],
        lignes: (stat?.tranches ?? []).map((x) => [
          t(x.maxInclus ? 'editions.pv.trancheFermee' : 'editions.pv.trancheOuverte', {
            min: nombre(x.min),
            max: nombre(x.max),
          }),
          x.effectif,
          Number(x.pourcentage),
          x.effectifCumule,
          Number(x.pourcentageCumule),
        ]),
        resume: [],
      });
    }
    return {
      titre: t('editions.titres.RESULTATS_MATIERE'),
      libelleType: t('editions.pv.libellePied'),
      cartouche: [],
      dateEdition: t('editions.editionDu', { date: formatDate(o.maintenant) }),
      sections,
      execution: { id: e.id, reference: e.reference },
    };
  }

  // PV des notes de TD (RG-64) : un PV par matière à TD, chacun sur une nouvelle page, au style du PV des notes
  // (en-tête, cartouche sur deux colonnes, tableau) ; notes de TD en vigueur (dernière version) des inscrits qui
  // suivent la matière. Ni anonymat ni session : les notes de TD sont nominatives.
  async construireTd(p: ParametresPvTd, langue: Langue, o: { maintenant: Date }): Promise<DocumentListe> {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const matieres = await this.matieresTd(p);
    refusPvIncomplet(await manquesPvTd(this.prisma.client, matieres, langue));
    const etiquette = (cle: string) => t('editions.cartouche.etiquette', { libelle: t(`editions.cartouche.${cle}`) });
    const sections: DocumentListe['sections'] = [];
    for (const [k, m] of matieres.entries()) {
      const f = m.ue.formation;
      const parcours = f.specialite ?? f.filiere;
      const responsable = this.responsable(m, o.maintenant) ?? t('editions.pv.sansResponsable');
      const credits = (n: string | null) =>
        t(n === '1' ? 'editions.pv.credits.un' : 'editions.pv.credits.plusieurs', { n });
      const ponderation = t('editions.pv.ponderation', { ee: m.poidsEe, td: m.poidsTd });
      const rang = m.ue.matieres.findIndex((x) => x.id === m.id) + 1;
      const inscriptions = await this.prisma.client.inscription.findMany({
        where: { programme: { some: { matiereId: m.id, annulee: false, dispensee: false } } },
        include: { etudiant: true, notesTd: { where: { matiereId: m.id }, orderBy: { version: 'desc' }, take: 1 } },
        orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }, { etudiant: { matricule: 'asc' } }],
      });
      const notees = inscriptions.filter((i) => i.notesTd[0]?.total != null).length;
      const colNote = (cle: string): Colonne => ({
        ...this.col(cle, langue, 'note', '72px'),
        vide: '—',
        deuxChiffres: true,
      });
      sections.push({
        feuille: m.code,
        nouvellePage: k > 0,
        tete: true,
        cartouche: [
          { libelle: etiquette('anneeAcademique'), valeur: f.annee.libelle },
          { libelle: etiquette('semestre'), valeur: t('editions.pv.semestre', { semestre: m.ue.semestre }) },
          { libelle: etiquette('niveau'), valeur: intitule(f.niveau, langue) },
          { libelle: etiquette('specialite'), valeur: intitule(parcours, langue) },
          { libelle: etiquette('ue'), valeur: `${m.ue.code} ${intituleM(m.ue, langue)}` },
          { libelle: etiquette('matiere'), valeur: `${m.code} ${intituleM(m, langue)}` },
          { libelle: etiquette('enseignant'), valeur: responsable },
        ],
        cartoucheColonnes: {
          gauche: [
            {
              parties: [{ libelle: etiquette('cycle'), valeur: majuscules(intitule(f.niveau.cycle, langue), langue) }],
            },
            { parties: [{ libelle: etiquette('niveau'), valeur: f.niveau.code.replace(/\D/g, '') || f.niveau.code }] },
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
                { libelle: etiquette('semestre'), valeur: String(m.ue.semestre) },
                { libelle: etiquette('anneeAcademique'), valeur: f.annee.libelle },
              ],
            },
          ],
          droite: [
            {
              style: 'titre',
              parties: [
                {
                  libelle: etiquette('matiere'),
                  valeur: t('editions.pv.matiereTitre', {
                    code: m.code,
                    intitule: majuscules(intituleM(m, langue), langue),
                    credits: credits(nombre(m.credits)),
                    ponderation,
                  }),
                },
              ],
            },
            {
              style: 'secondaire',
              parties: [
                {
                  libelle: etiquette('ue'),
                  valeur: t('editions.pv.ueLigne', {
                    code: m.ue.code,
                    intitule: majuscules(intituleM(m.ue, langue), langue),
                    credits: credits(nombre(m.ue.credits)),
                    rang,
                    total: m.ue.matieres.length,
                  }),
                },
              ],
            },
            { style: 'espace', parties: [{ libelle: etiquette('enseignant'), valeur: responsable }] },
          ],
        },
        colonnes: [
          this.col('numero', langue, 'nombre', '36px'),
          this.col('matricule', langue, 'texte', '96px'),
          { ...this.col('nomsPrenoms', langue), classe: 'moyen' },
          colNote('presenceParticipation'),
          colNote('controleContinu'),
          { ...colNote('totalTd'), classe: 'gras' },
        ],
        lignes: inscriptions.map((i, n) => {
          const td = i.notesTd[0];
          return [
            n + 1,
            i.etudiant.matricule,
            `${i.etudiant.noms} ${i.etudiant.prenoms}`.trim(),
            num(td?.presenceParticipation ?? null),
            num(td?.controleContinu ?? null),
            num(td?.total ?? null),
          ];
        }),
        resume: [t('editions.effectif', { n: inscriptions.length }), t('editions.resume.notees', { n: notees })],
      });
    }
    return {
      titre: t('editions.titres.PV_NOTES_TD'),
      libelleType: t('editions.pv.libellePiedTd'),
      cartouche: [],
      dateEdition: t('editions.editionDu', { date: formatDate(o.maintenant) }),
      sections,
    };
  }

  // ── interne

  // Matières à TD du PV des notes de TD : la matière, celles de l'UE, ou celles du semestre de la formation.
  private async matieresTd(p: ParametresPvTd): Promise<MatierePv[]> {
    const matieres = await this.prisma.client.matiere.findMany({
      where: p.matiere
        ? { id: p.matiere }
        : p.ue
          ? { ueId: p.ue }
          : { ue: { formationId: p.formation, semestre: p.semestre } },
      include: MATIERE_PV,
      orderBy: { code: 'asc' },
    });
    if (!matieres.length) throw erreurs.introuvable({ objet: p.matiere ? 'Matiere' : p.ue ? 'Ue' : 'Formation' });
    const avecTd = matieres.filter((m) => m.poidsTd > 0);
    if (!avecTd.length) throw erreurs.regleMetier('erreurs.editions.pvTdSansTd', undefined, 'matiere');
    return avecTd;
  }

  // Matières du PV : la matière demandée, ou celles de l'UE par code ; toujours du semestre et de l'année de la session.
  private async matieres(p: ParametresPv, s: { anneeId: string; semestre: number }): Promise<MatierePv[]> {
    const matieres = await this.prisma.client.matiere.findMany({
      where: p.matiere ? { id: p.matiere } : { ueId: p.ue },
      include: MATIERE_PV,
      orderBy: { code: 'asc' },
    });
    if (!matieres.length) throw erreurs.introuvable({ objet: p.matiere ? 'Matiere' : 'Ue' });
    if (matieres.some((m) => m.ue.semestre !== s.semestre || m.ue.formation.anneeId !== s.anneeId))
      throw erreurs.regleMetier('erreurs.resultats.matiereHorsSession', undefined, p.matiere ? 'matiere' : 'ue');
    return matieres;
  }

  // Enseignant responsable validé en cours à la date donnée (RG-40) : date de l'épreuve, du calcul ou de l'édition.
  private responsable(m: MatierePv, date: Date): string | null {
    const a = m.affectations
      .filter((x) => x.dateDebut <= date && (x.dateFin === null || x.dateFin > date))
      .sort((x, y) => y.dateDebut.getTime() - x.dateDebut.getTime())[0];
    return a ? `${a.enseignant.nom} ${a.enseignant.prenoms}`.trim() : null;
  }

  private async niveau(l: ResultatDetaille): Promise<string> {
    const f = await this.prisma.client.formation.findUniqueOrThrow({
      where: { id: l.inscription.formationId },
      include: { niveau: true, filiere: true, specialite: true },
    });
    return `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;
  }

  private ligneStatistiques(x: StatistiqueStockee, langue: Langue): string {
    const taux = pourcentage(x.valides, x.inscrits);
    return traduire('editions.pv.statistiques', langue, {
      inscrits: x.inscrits,
      presents: x.presents,
      absents: x.inscrits - x.presents,
      valides: x.valides,
      taux: taux === null ? '—' : formatNote(Number(taux), langue),
    });
  }

  private bilan(stat: StatistiqueStockee | undefined, lignes: ResultatDetaille[], langue: Langue): Bilan {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const moyennes = lignes
      .map((l) => l.noteDeliberee ?? l.noteCalculee)
      .filter((v): v is Prisma.Decimal => v !== null)
      .map((v) => new Decimal(v.toString()));
    const note = (d: Decimal | null) => (d === null ? '—' : formatNote(Number(d.toFixed(2)), langue, true));
    const moyenne = moyennes.length
      ? moyennes
          .reduce((a, b) => a.plus(b), new Decimal(0))
          .div(moyennes.length)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : null;
    const taux = stat ? pourcentage(stat.valides, stat.inscrits) : null;
    const v = (cle: string, valeur: string | number) => ({
      libelle: t(`editions.pv.bilan.${cle}`),
      valeur: String(valeur),
    });
    return {
      titreStatistiques: t('editions.pv.bilan.titreStatistiques'),
      statistiques: [
        v('inscrits', stat?.inscrits ?? 0),
        v('presents', stat?.presents ?? 0),
        v('absents', stat ? stat.inscrits - stat.presents : 0),
        v('valides', stat?.valides ?? 0),
        v('taux', taux === null ? '—' : t('editions.pv.bilan.pourcent', { valeur: formatNote(Number(taux), langue) })),
        v('moyenne', note(moyenne)),
        v('plusHaute', note(moyennes.length ? Decimal.max(...moyennes) : null)),
        v('plusBasse', note(moyennes.length ? Decimal.min(...moyennes) : null)),
      ],
      titreTranches: t('editions.pv.bilan.titreTranches'),
      tranches: (stat?.tranches ?? []).map((x) => ({
        libelle: t(x.maxInclus ? 'editions.pv.bilan.trancheFermee' : 'editions.pv.bilan.trancheOuverte', {
          min: formatNombreTranche(x.min, langue),
          max: formatNombreTranche(x.max, langue),
        }),
        effectif: x.effectif,
      })),
    };
  }

  // Colonnes du PV (maquette PV-notes-matiere) : largeurs en pixels CSS de la maquette, notes sur deux chiffres.
  private colonnes(langue: Langue): Colonne[] {
    const note = (cle: string): Colonne => ({
      ...this.col(cle, langue, 'note', '64px'),
      vide: '—',
      deuxChiffres: true,
    });
    return [
      this.col('numero', langue, 'nombre', '36px'),
      this.col('matricule', langue, 'texte', '96px'),
      { ...this.col('nomsPrenoms', langue), classe: 'moyen' },
      { ...this.col('anonymat', langue, 'texte', '56px'), classe: 'nombre' },
      note('examen'),
      note('td'),
      { ...this.col('moyenne', langue, 'texte', '64px'), classe: 'nombre gras', vide: '—' },
      this.col('credit', langue, 'nombre', '56px'),
      { ...this.col('decision', langue, 'texte', '48px'), classe: 'centre gras' },
      { ...this.col('cote', langue, 'texte', '96px'), vide: '—' },
      this.col('mention', langue, 'texte', '96px'),
    ];
  }

  private col(cle: string, langue: Langue, type: Colonne['type'] = 'texte', largeur?: string): Colonne {
    return { libelle: traduire(`editions.colonnes.${cle}`, langue), type, ...(largeur ? { largeur } : {}) };
  }
}

// Borne d'une tranche (« 2 », « 2,5 ») : séparateur décimal de la langue du document.
function formatNombreTranche(v: string, langue: Langue): string {
  return new Intl.NumberFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 2 }).format(Number(v));
}
