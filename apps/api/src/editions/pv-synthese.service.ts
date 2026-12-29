// PV de synthèse (I3-05, W-09 ; maquettes PV-semestriel, PV-annuel et PV-cycle) : A4 paysage, une ligne par étudiant
// de la formation.
//   PV semestriel (PV_SYNTHESE_SEMESTRIELLE) : un semestre après rattrapage et délibération ; notes finales des
//     matières regroupées par UE, crédits de chaque UE, moyenne, cote, total et pourcentage des crédits, sans décision.
//   PV annuel (PV_SYNTHESE_GENERALE, RG-16) : les deux semestres, la moyenne, la cote et les crédits de l'année, la
//     mention et la décision de fin d'année.
//   PV récapitulatif du cycle (PV_RECAPITULATIF_CYCLE, RG-38) : dernière année du cycle (L3, M2) ; chaque année du
//     cycle (moyenne, crédits, année d'obtention), total des crédits, moyenne et cote du cycle, mention, décision.
//     Une année antérieure à l'application (aucun résultat du moteur) est lue dans les acquis repris validés par RE
//     (RG-26, parcours/annees-reprises.ts) ; les acquis repris en attente de validation ne comptent pas et sont
//     signalés sous le bilan.
// Le résultat d'un semestre est celui de la dernière exécution du rattrapage si l'étudiant y figure, sinon celui de la
// session normale (comme le relevé de notes). Rien n'est saisi ni recalculé ici (invariant 6) : les moyennes de
// l'année et du cycle sont des agrégats des moyennes produites par le moteur, calculés par @fseg/calcul (RG-16,
// RG-38). Refusés (409 PV_INCOMPLET avec la liste des manques) tant que les sessions des semestres ne sont pas
// délibérées (W-09, étape 1). Résultats retenus (RG-30) : exclus si le jeu de règles le prévoit (invariant 14).
import { Injectable } from '@nestjs/common';
import { apprecier, Decimal, moyennePonderee, pourcentageCredits } from '@fseg/calcul';
import { JeuReglesSchema, type JeuRegles, type ManquePv } from '@fseg/contrats';
import type { Prisma, StatutResultat } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { anneesReprises, creditsRequisFormation, type AnneeRepriseLue } from '../parcours/annees-reprises.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nomComplet } from '../resultats/resultats.outils.js';
import { observationsPv, refusPvIncomplet } from './completude-pv.js';
import { formatDate, type Cellule, type Colonne, type DocumentListe, type Section } from './gabarits.js';
import { ListesService } from './listes.service.js';

export type TypePvSynthese = 'PV_SYNTHESE_SEMESTRIELLE' | 'PV_SYNTHESE_GENERALE' | 'PV_RECAPITULATIF_CYCLE';
export interface ParametresPvSynthese {
  formation: string;
  semestre?: number; // PV semestriel seulement
}

type Semestre = 1 | 2;
const SEMESTRES: Semestre[] = [1, 2];
// États où les résultats d'une session font foi pour un PV de synthèse (W-09, étape 1 : DELIBEREE au moins).
const ETATS_DELIBERES = new Set(['DELIBEREE', 'PUBLIEE', 'VERROUILLEE']);

const FORMATION = {
  annee: true,
  niveau: { include: { cycle: true } },
  filiere: true,
  specialite: true,
} satisfies Prisma.FormationInclude;
type FormationLue = Prisma.FormationGetPayload<{ include: typeof FORMATION }>;

const SESSION = { executions: { orderBy: { numero: 'desc' }, take: 1 } } satisfies Prisma.SessionInclude;
type SessionLue = Prisma.SessionGetPayload<{ include: typeof SESSION }>;

// Résultat de fin de semestre d'un étudiant (rattrapage s'il y figure, sinon session normale).
export interface SemestreFinal {
  semestre: Semestre;
  sessionId: string;
  executionId: string;
  rattrapage: boolean;
  moyenne: Decimal | null;
  lettre: string | null;
  credits: Decimal; // crédits du semestre
  creditsAcquis: Decimal;
  pourcentage: Decimal | null;
  statut: StatutResultat | null;
}

// Ligne de la synthèse de l'année d'une formation (fonction réutilisable : PV annuel, PV du cycle, listes du jury).
export interface EtudiantFinAnnee {
  inscriptionId: string;
  etudiantId: string;
  matricule: string;
  nom: string; // NOMS Prénoms
  redoublant: boolean;
  semestres: Record<Semestre, SemestreFinal | null>;
  moyenne: Decimal | null; // moyenne de l'année : moyennes des deux semestres pondérées par leurs crédits (RG-16)
  lettre: string | null; // cote de la moyenne (RG-27)
  mention: string | null;
  mentionEn: string | null;
  creditsRequis: Decimal; // crédits des deux semestres
  creditsAcquis: Decimal; // crédits de l'année après décision du jury (bilan ANNEE du moteur), sinon somme des semestres
  pourcentage: Decimal | null; // % des crédits capitalisés, à une décimale
  // Décision de fin d'année (RG-12) : null tant que la règle de passage n'est pas fixée par la FSEG.
  // A CONFIRMER (Q7) : le moteur ne calcule pas le passage (bilan ANNEE sans statut, anomalie REGLE_NON_DEFINIE).
  decision: null;
}

export interface SyntheseAnnuelle {
  formation: FormationLue;
  creditsSemestres: Record<Semestre, Decimal>;
  etudiants: EtudiantFinAnnee[]; // triés par noms
  exclues: number; // résultats retenus non imprimés (RG-30)
  regleNonDefinie: boolean; // passage non calculé (Q7)
  execution: { id: string; reference: string } | null; // dernière exécution du semestre le plus avancé
  sessions: SessionLue[]; // sessions de l'année (avec leur dernière exécution)
  jeu: JeuRegles | null;
}

// Manques d'un PV de synthèse (W-09, étape 1) : pour chaque semestre, la session normale doit exister ; elle et, s'il
// existe, le rattrapage doivent être délibérés (DELIBEREE, PUBLIEE ou VERROUILLEE) et calculés.
export function manquesSessions(
  sessions: { semestre: number; type: string; etat: string; executions: unknown[] }[],
  semestres: number[],
  libelleSession: (type: string) => string,
): ManquePv[] {
  const manques: ManquePv[] = [];
  for (const n of semestres) {
    const code = `S${n}`;
    const duSemestre = sessions.filter((s) => s.semestre === n);
    if (!duSemestre.some((s) => s.type === 'NORMALE'))
      manques.push({ code, intitule: libelleSession('NORMALE'), motif: 'SESSION_ABSENTE' });
    for (const s of [...duSemestre].sort((a, b) => a.type.localeCompare(b.type)))
      if (!ETATS_DELIBERES.has(s.etat) || s.executions.length === 0)
        manques.push({ code, intitule: libelleSession(s.type), motif: 'SESSION_NON_DELIBEREE' });
  }
  return manques;
}

// Répartition des étudiants par pourcentage de crédits capitalisés (bilan du PV semestriel) et taux moyen.
export function repartitionCredits(pourcentages: (Decimal | null)[]): {
  complets: number;
  de80: number;
  de50: number;
  moins50: number;
  tauxMoyen: Decimal | null;
} {
  const connus = pourcentages.filter((p): p is Decimal => p !== null);
  const r = { complets: 0, de80: 0, de50: 0, moins50: 0 };
  for (const p of connus) {
    if (p.gte(100)) r.complets++;
    else if (p.gte(80)) r.de80++;
    else if (p.gte(50)) r.de50++;
    else r.moins50++;
  }
  const tauxMoyen = connus.length
    ? connus
        .reduce((s, p) => s.plus(p), new Decimal(0))
        .div(connus.length)
        .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    : null;
  return { ...r, tauxMoyen };
}

const dec = (v: Prisma.Decimal | null | undefined): Decimal | null => (v == null ? null : new Decimal(v.toString()));
const num = (v: Decimal | null | undefined): number | null => (v == null ? null : v.toNumber());
type Libelle = { libelle: string; libelleEn: string | null };
const intitule = (x: Libelle, langue: Langue) => (langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle);
const intituleUe = (x: { intitule: string; intituleEn: string | null }, langue: Langue) =>
  langue === 'EN' && x.intituleEn ? x.intituleEn : x.intitule;
const majuscules = (texte: string, langue: Langue) => texte.toLocaleUpperCase(langue === 'EN' ? 'en-GB' : 'fr-FR');
const fmt1 = (v: Decimal | null, langue: Langue) =>
  v === null
    ? '—'
    : new Intl.NumberFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(v.toNumber());
const fmtNote = (v: Decimal, langue: Langue) =>
  new Intl.NumberFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    minimumIntegerDigits: 2,
  }).format(v.toNumber());
const entier = (v: Decimal) => v.toDecimalPlaces(2).toNumber();

@Injectable()
export class PvSyntheseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly listes: ListesService,
  ) {}

  // ─── fonction réutilisable : synthèse de l'année d'une formation ───

  // Étudiants de la formation (de son année) avec, pour chaque semestre, le résultat de fin de semestre, puis la
  // moyenne, la cote, la mention, les crédits capitalisés (et leur pourcentage) de l'année et la décision de fin
  // d'année (null tant que Q7 n'est pas tranchée). `publie` : exclure les résultats retenus (RG-30, invariant 14) ;
  // par défaut, selon le jeu de règles (`retenue.pvJuryInclutRetenus`). Ne vérifie pas l'état des sessions : voir
  // `manquesSessions`.
  async syntheseAnnuelle(formationId: string, o: { publie?: boolean } = {}): Promise<SyntheseAnnuelle> {
    const db = this.prisma.client;
    const f = await db.formation.findUnique({ where: { id: formationId }, include: FORMATION });
    if (!f) throw erreurs.introuvable({ objet: 'Formation' });
    const sessions = await db.session.findMany({ where: { anneeId: f.anneeId }, include: SESSION });
    const ues = await db.ue.findMany({ where: { formationId: f.id }, select: { semestre: true, credits: true } });
    const creditsSemestres: Record<Semestre, Decimal> = { 1: new Decimal(0), 2: new Decimal(0) };
    for (const u of ues)
      if (u.semestre === 1 || u.semestre === 2)
        creditsSemestres[u.semestre] = creditsSemestres[u.semestre].plus(u.credits.toString());

    // Résultats de fin de semestre : la session normale, puis le rattrapage qui la remplace pour ses étudiants.
    const finals = new Map<string, Record<Semestre, SemestreFinal | null>>();
    const identites = new Map<string, { etudiantId: string; matricule: string; nom: string; redoublant: boolean }>();
    const executionsS2 = new Map<string, string>(); // inscription → exécution de fin du semestre 2
    let execution: SyntheseAnnuelle['execution'] = null;
    let jeuId: string | null = null;
    for (const n of SEMESTRES)
      for (const type of ['NORMALE', 'RATTRAPAGE'] as const) {
        const s = sessions.find((x) => x.semestre === n && x.type === type);
        const e = s?.executions[0];
        if (!s || !e) continue;
        execution = { id: e.id, reference: e.reference };
        jeuId = e.jeuReglesId;
        const rs = await db.resultat.findMany({
          where: { executionId: e.id, niveau: 'SEMESTRE', referenceId: `S${n}`, inscription: { formationId: f.id } },
          include: { inscription: { include: { etudiant: true } } },
        });
        for (const r of rs) {
          const credits = dec(r.credits) ?? creditsSemestres[n];
          const acquis = dec(r.creditsAcquis) ?? new Decimal(0);
          const ligne = finals.get(r.inscriptionId) ?? { 1: null, 2: null };
          ligne[n] = {
            semestre: n,
            sessionId: s.id,
            executionId: e.id,
            rattrapage: type === 'RATTRAPAGE',
            moyenne: dec(r.noteDeliberee ?? r.noteCalculee),
            lettre: r.lettre,
            credits,
            creditsAcquis: acquis,
            pourcentage: pourcentageCredits(acquis, credits),
            statut: r.statut,
          };
          finals.set(r.inscriptionId, ligne);
          if (n === 2) executionsS2.set(r.inscriptionId, e.id);
          identites.set(r.inscriptionId, {
            etudiantId: r.inscription.etudiantId,
            matricule: r.inscription.etudiant.matricule,
            nom: nomComplet(r.inscription.etudiant),
            redoublant: r.inscription.statut === 'REDOUBLANT',
          });
        }
      }
    const jeu = jeuId
      ? JeuReglesSchema.parse((await db.jeuRegles.findUniqueOrThrow({ where: { id: jeuId } })).parametres)
      : null;
    const publie = o.publie ?? (jeu ? !jeu.retenue.pvJuryInclutRetenus : true);
    const { gardees, exclues } = await this.listes.exclureRetenues([...finals.keys()], publie);

    // Bilan de l'année du moteur (crédits après décision CREDITS_ANNUELS du jury), produit avec le semestre 2.
    const bilans = new Map(
      (
        await db.resultat.findMany({
          where: {
            executionId: { in: [...new Set(executionsS2.values())] },
            niveau: 'ANNEE',
            inscriptionId: { in: [...gardees] },
          },
          select: { inscriptionId: true, executionId: true, creditsAcquis: true },
        })
      ).map((r) => [`${r.executionId}|${r.inscriptionId}`, dec(r.creditsAcquis)]),
    );
    const requis = creditsSemestres[1].plus(creditsSemestres[2]);
    const etudiants: EtudiantFinAnnee[] = [...gardees].map((id) => {
      const semestres = finals.get(id)!;
      const ident = identites.get(id)!;
      const moyenne =
        jeu && semestres[1] && semestres[2]
          ? moyennePonderee(
              SEMESTRES.map((n) => ({ credits: semestres[n]!.credits, moyenne: semestres[n]!.moyenne })),
              jeu,
            )
          : null;
      const appreciation = moyenne && jeu ? apprecier(moyenne, jeu.grilleNotation) : null;
      const bilan = bilans.get(`${executionsS2.get(id)}|${id}`) ?? null;
      const somme = SEMESTRES.reduce((s, n) => s.plus(semestres[n]?.creditsAcquis ?? 0), new Decimal(0));
      const creditsAcquis = bilan ?? somme;
      return {
        inscriptionId: id,
        ...ident,
        semestres,
        moyenne,
        lettre: appreciation?.cote ?? null,
        mention: appreciation?.mentionFr ?? null,
        mentionEn: appreciation?.mentionEn ?? null,
        creditsRequis: requis,
        creditsAcquis,
        pourcentage: pourcentageCredits(creditsAcquis, requis),
        decision: null, // A CONFIRMER (Q7)
      };
    });
    etudiants.sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.matricule.localeCompare(b.matricule));
    return {
      formation: f,
      creditsSemestres,
      etudiants,
      exclues,
      regleNonDefinie: true,
      execution,
      sessions,
      jeu,
    };
  }

  // ─── demande (POST /editions) ───

  async verifierDemande(type: TypePvSynthese, p: ParametresPvSynthese, langue: Langue): Promise<void> {
    const f = await this.formation(p.formation);
    if (type === 'PV_RECAPITULATIF_CYCLE') await this.exigerFinDeCycle(f);
    const sessions = await this.prisma.client.session.findMany({ where: { anneeId: f.anneeId }, include: SESSION });
    refusPvIncomplet(manquesSessions(sessions, this.semestresDe(type, p), (t) => this.libelleSession(t, langue)));
  }

  async construire(
    type: TypePvSynthese,
    p: ParametresPvSynthese,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
  ): Promise<DocumentListe> {
    await this.verifierDemande(type, p, langue);
    if (type === 'PV_SYNTHESE_SEMESTRIELLE') return this.semestriel(p.formation, p.semestre as Semestre, langue, o);
    if (type === 'PV_SYNTHESE_GENERALE') return this.annuel(p.formation, langue, o);
    return this.cycle(p.formation, langue, o);
  }

  // ─── PV semestriel (maquette PV-semestriel) ───

  private async semestriel(
    formationId: string,
    n: Semestre,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
  ): Promise<DocumentListe> {
    const db = this.prisma.client;
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const s = await this.syntheseAnnuelle(formationId);
    const f = s.formation;
    const lignesEtudiants = s.etudiants.filter((e) => e.semestres[n]);
    const ues = await db.ue.findMany({
      where: { formationId: f.id, semestre: n },
      include: {
        matieres: {
          select: { id: true, code: true, intitule: true, intituleEn: true, credits: true },
          orderBy: { code: 'asc' },
        },
      },
      orderBy: { code: 'asc' },
    });
    const finDe = new Map(lignesEtudiants.map((e) => [e.inscriptionId, e.semestres[n]!.executionId]));
    const executions = [...new Set(finDe.values())];
    const parMatiere = new Map<string, { note: Decimal | null; r: boolean; jury: boolean; absent: boolean }>();
    const parUe = new Map<string, Decimal | null>();
    for (const r of await db.resultat.findMany({
      where: {
        executionId: { in: executions },
        niveau: { in: ['MATIERE', 'UE'] },
        inscriptionId: { in: lignesEtudiants.map((e) => e.inscriptionId) },
      },
    })) {
      if (finDe.get(r.inscriptionId) !== r.executionId) continue; // autre session que celle de fin de semestre
      const cle = `${r.inscriptionId}|${r.referenceId}`;
      if (r.niveau === 'UE') parUe.set(cle, dec(r.creditsAcquis));
      else
        parMatiere.set(cle, {
          note: dec(r.noteDeliberee ?? r.noteCalculee),
          r: Boolean(r.mentionRattrapage),
          jury: r.noteDeliberee !== null || r.noteExamenDeliberee !== null,
          absent: r.statut === 'ABSENT',
        });
    }
    const cellule = (inscriptionId: string, matiereId: string): Cellule => {
      const m = parMatiere.get(`${inscriptionId}|${matiereId}`);
      if (!m) return null;
      if (m.absent && m.note === null) return t('editions.synthese.absent');
      if (m.note === null) return null;
      if (!m.r && !m.jury) return entier(m.note);
      return `${fmtNote(m.note, langue)}${m.jury ? '*' : ''}${m.r ? ` ${t('editions.synthese.rattrapage')}` : ''}`;
    };
    const credits = s.creditsSemestres[n];
    const colonnes: Colonne[] = [
      this.col(t('editions.colonnes.numero'), 'nombre', '28px'),
      this.col(t('editions.colonnes.matricule'), 'texte', '80px'),
      { ...this.col(t('editions.colonnes.nomsPrenoms')), classe: 'moyen' },
      ...ues.flatMap((u) => [
        ...u.matieres.map((m) => ({ ...this.note(m.code, '56px'), groupe: u.code })),
        { ...this.col(t('editions.synthese.cred'), 'nombre', '40px'), classe: 'gras', groupe: u.code },
      ]),
      { ...this.note(t('editions.synthese.moy20'), '48px', 'gras'), groupe: t('editions.synthese.semestre') },
      {
        ...this.col(t('editions.synthese.cote'), 'texte', '40px'),
        classe: 'gras droite',
        groupe: t('editions.synthese.semestre'),
      },
      {
        ...this.col(t('editions.synthese.totalCredits', { credits: entier(credits) }), 'nombre', '48px'),
        classe: 'gras',
        groupe: t('editions.synthese.semestre'),
      },
      {
        ...this.col(t('editions.synthese.pourcentCredits'), 'texte', '56px'),
        classe: 'droite',
        groupe: t('editions.synthese.semestre'),
      },
    ];
    const lignes: Cellule[][] = lignesEtudiants.map((e, i) => {
      const fin = e.semestres[n]!;
      return [
        i + 1,
        e.matricule,
        e.redoublant ? t('editions.pv.redoublant', { nom: e.nom }) : e.nom,
        ...ues.flatMap((u) => [
          ...u.matieres.map((m) => cellule(e.inscriptionId, m.id)),
          num(parUe.get(`${e.inscriptionId}|${u.id}`) ?? null),
        ]),
        num(fin.moyenne),
        fin.lettre,
        num(fin.creditsAcquis),
        fmt1(fin.pourcentage, langue),
      ];
    });
    const rep = repartitionCredits(lignesEtudiants.map((e) => e.semestres[n]!.pourcentage));
    const effectif = lignesEtudiants.length;
    const part = (k: number) => t('editions.synthese.effectifPart', { n: k, pct: fmt1(this.pct(k, effectif), langue) });
    const bilan = [
      { libelle: t('editions.synthese.effectif'), valeur: String(effectif) },
      { libelle: t('editions.synthese.complets'), valeur: part(rep.complets) },
      { libelle: t('editions.synthese.de80'), valeur: part(rep.de80) },
      { libelle: t('editions.synthese.de50'), valeur: part(rep.de50) },
      { libelle: t('editions.synthese.moins50'), valeur: part(rep.moins50) },
      { libelle: t('editions.synthese.tauxMoyen'), valeur: `${fmt1(rep.tauxMoyen, langue)} %` },
    ];
    const sessionsSemestre = s.sessions.filter((x) => x.semestre === n);
    const section: Section = {
      feuille: `${f.niveau.code}-S${n}`,
      nouvellePage: false,
      tete: true,
      cartouche: this.cartoucheExcel(f, langue, o.definitif, [
        { libelle: t('editions.cartouche.semestre'), valeur: String(n) },
      ]),
      cartoucheLigne: [
        ...this.identification(f, langue, true),
        { libelle: this.etiquette('semestre', langue), valeur: String(n) },
        { libelle: this.etiquette('anneeAcademique', langue), valeur: f.annee.libelle },
        { libelle: t('editions.synthese.apresRattrapage'), valeur: '' },
      ],
      legendeUes: ues.map((u) => ({
        titre: t('editions.synthese.ueLegende', {
          code: u.code,
          intitule: intituleUe(u, langue),
          credits: entier(new Decimal(u.credits.toString())),
        }),
        detail: u.matieres
          .map((m) =>
            t('editions.synthese.matiereLegende', {
              code: m.code,
              intitule: intituleUe(m, langue),
              credits: entier(new Decimal(m.credits.toString())),
            }),
          )
          .join(', '),
        poids: Math.max(1, u.matieres.length + 1),
      })),
      colonnes,
      lignes,
      resume: [
        ...bilan.map((b) => `${b.libelle} ${b.valeur}`),
        ...(s.exclues ? [t('editions.nonPublies', { n: s.exclues })] : []),
      ],
      tableauBilan: [{ cellules: bilan }],
      legende: [t('editions.synthese.legendeSemestre')],
      imprimes: s.exclues ? [t('editions.nonPublies', { n: s.exclues })] : [],
      observations: await this.observations(
        sessionsSemestre.map((x) => x.id),
        ues.flatMap((u) => u.matieres.map((m) => m.code)),
      ),
    };
    return this.document('PV_SYNTHESE_SEMESTRIELLE', langue, o, s.execution, [section]);
  }

  // ─── PV annuel (maquette PV-annuel, RG-16) ───

  private async annuel(
    formationId: string,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
  ): Promise<DocumentListe> {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const s = await this.syntheseAnnuelle(formationId);
    const f = s.formation;
    const requis = s.creditsSemestres[1].plus(s.creditsSemestres[2]);
    const groupeS = (n: Semestre) => t('editions.synthese.semestreN', { n });
    const groupeA = t('editions.synthese.annee');
    const colonnes: Colonne[] = [
      this.col(t('editions.colonnes.numero'), 'nombre', '28px'),
      this.col(t('editions.colonnes.matricule'), 'texte', '80px'),
      { ...this.col(t('editions.colonnes.nomsPrenoms')), classe: 'moyen' },
      ...SEMESTRES.flatMap((n) => [
        { ...this.note(t('editions.synthese.moy'), '48px'), groupe: groupeS(n) },
        {
          ...this.col(t('editions.synthese.creditsSur', { credits: entier(s.creditsSemestres[n]) }), 'nombre', '56px'),
          groupe: groupeS(n),
        },
        { ...this.col('%', 'texte', '44px'), classe: 'droite', groupe: groupeS(n) },
      ]),
      { ...this.note(t('editions.synthese.moyAnnuelle'), '64px', 'gras'), groupe: groupeA },
      { ...this.col(t('editions.synthese.cote'), 'texte', '44px'), classe: 'gras droite', groupe: groupeA },
      {
        ...this.col(t('editions.synthese.creditsSur', { credits: entier(requis) }), 'nombre', '56px'),
        classe: 'gras',
        groupe: groupeA,
      },
      { ...this.col('%', 'texte', '44px'), classe: 'droite', groupe: groupeA },
      this.col(t('editions.colonnes.mention'), 'texte', '80px'),
      { ...this.col(t('editions.colonnes.decision')), classe: 'gras' },
    ];
    const lignes: Cellule[][] = s.etudiants.map((e, i) => [
      i + 1,
      e.matricule,
      e.redoublant ? t('editions.pv.redoublant', { nom: e.nom }) : e.nom,
      ...SEMESTRES.flatMap((n) => {
        const x = e.semestres[n];
        return [num(x?.moyenne), num(x?.creditsAcquis), fmt1(x?.pourcentage ?? null, langue)];
      }),
      num(e.moyenne),
      e.lettre,
      num(e.creditsAcquis),
      fmt1(e.pourcentage, langue),
      langue === 'EN' ? (e.mentionEn ?? e.mention) : e.mention,
      t('editions.synthese.decisionAConfirmer'), // A CONFIRMER (Q7) : règle de passage RG-12 non fixée
    ]);
    const effectif = s.etudiants.length;
    const mentions = this.mentions(s.etudiants, langue);
    const taux = repartitionCredits(s.etudiants.map((e) => e.pourcentage)).tauxMoyen;
    const section: Section = {
      feuille: `${f.niveau.code}-${f.annee.libelle.replace('/', '-')}`,
      nouvellePage: false,
      tete: true,
      cartouche: this.cartoucheExcel(f, langue, o.definitif, []),
      cartoucheLigne: [
        ...this.identification(f, langue, true),
        { libelle: this.etiquette('anneeAcademique', langue), valeur: f.annee.libelle },
        { libelle: t('editions.synthese.deuxSemestres'), valeur: '' },
      ],
      colonnes,
      lignes,
      resume: [
        t('editions.effectif', { n: effectif }),
        t('editions.synthese.decisionsAConfirmer', { n: effectif }),
        ...mentions.map((m) => `${m.libelle} ${m.valeur}`),
        `${t('editions.synthese.tauxMoyenAnnee')} ${fmt1(taux, langue)} %`,
        ...(s.exclues ? [t('editions.nonPublies', { n: s.exclues })] : []),
      ],
      tableauBilan: [
        {
          titre: t('editions.synthese.decisions'),
          poids: 7,
          cellules: [
            { libelle: t('editions.synthese.aConfirmer'), valeur: part100(effectif, effectif, langue) },
            { libelle: t('editions.synthese.total'), valeur: String(effectif) },
          ],
        },
        { titre: t('editions.synthese.mentions'), poids: 5, cellules: mentions },
      ],
      legende: [`${t('editions.synthese.tauxMoyenAnnee')} ${fmt1(taux, langue)} %`],
      legendeGras: true,
      imprimes: s.exclues ? [t('editions.nonPublies', { n: s.exclues })] : [],
      observations: await this.observations(
        s.sessions.map((x) => x.id),
        (
          await this.prisma.client.matiere.findMany({ where: { ue: { formationId: f.id } }, select: { code: true } })
        ).map((m) => m.code),
      ),
    };
    return this.document('PV_SYNTHESE_GENERALE', langue, o, s.execution, [section]);
  }

  // ─── PV récapitulatif du cycle (maquette PV-cycle, RG-38) ───

  private async cycle(
    formationId: string,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
  ): Promise<DocumentListe> {
    const db = this.prisma.client;
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const s = await this.syntheseAnnuelle(formationId);
    const f = s.formation;
    const niveaux = await db.niveau.findMany({
      where: { cycleId: f.niveau.cycleId, ordre: { lte: f.niveau.ordre } },
      orderBy: { ordre: 'asc' },
    });
    // Années antérieures : l'inscription la plus récente de l'étudiant à chaque niveau du cycle, et la synthèse de
    // sa formation (calculée une fois par formation).
    const syntheses = new Map<string, Promise<SyntheseAnnuelle>>([[f.id, Promise.resolve(s)]]);
    const synthese = (id: string) => {
      let x = syntheses.get(id);
      if (!x) syntheses.set(id, (x = this.syntheseAnnuelle(id)));
      return x;
    };
    const anterieures = await db.inscription.findMany({
      where: {
        etudiantId: { in: s.etudiants.map((e) => e.etudiantId) },
        formation: { niveauId: { in: niveaux.filter((x) => x.id !== f.niveauId).map((x) => x.id) } },
      },
      select: {
        id: true,
        etudiantId: true,
        anneeLibelle: true,
        formationId: true,
        formation: { select: { niveauId: true } },
      },
      orderBy: { anneeLibelle: 'desc' },
    });
    // Années antérieures à l'application : acquis repris validés par RE (RG-26) ; en attente : non comptés, signalés.
    const reprises = s.jeu ? await anneesReprises(db, anterieures, s.jeu) : new Map<string, AnneeRepriseLue>();
    const enAttente = new Set<string>();
    let avecReprises = false;
    type Annee = { moyenne: Decimal | null; credits: Decimal; requis: Decimal | null; annee: string } | null;
    const parEtudiant = new Map<string, Annee[]>();
    for (const e of s.etudiants) {
      const annees: Annee[] = [];
      for (const niv of niveaux) {
        if (niv.id === f.niveauId) {
          annees.push({
            moyenne: e.moyenne,
            credits: e.creditsAcquis,
            requis: e.creditsRequis,
            annee: f.annee.libelle,
          });
          continue;
        }
        const i = anterieures.find((x) => x.etudiantId === e.etudiantId && x.formation.niveauId === niv.id);
        const ligne = i ? (await synthese(i.formationId)).etudiants.find((x) => x.inscriptionId === i.id) : undefined;
        const reprise = i && !ligne ? reprises.get(i.id) : undefined;
        if (reprise?.enAttente) enAttente.add(e.matricule);
        if (reprise?.valides) avecReprises = true;
        annees.push(
          ligne
            ? {
                moyenne: ligne.moyenne,
                credits: ligne.creditsAcquis,
                requis: ligne.creditsRequis,
                annee: i!.anneeLibelle,
              }
            : reprise?.valides
              ? {
                  moyenne: reprise.moyenne,
                  credits: reprise.creditsAcquis,
                  requis: reprise.creditsRequis,
                  annee: i!.anneeLibelle,
                }
              : null,
        );
      }
      parEtudiant.set(e.inscriptionId, annees);
    }
    const requisCycle = await this.creditsRequisCycle(f, niveaux, anterieures);
    const attente = enAttente.size
      ? [t('editions.synthese.acquisEnAttente', { matricules: [...enAttente].sort().join(', ') })]
      : [];
    const groupeC = t('editions.synthese.cycle');
    const colonnes: Colonne[] = [
      this.col(t('editions.colonnes.numero'), 'nombre', '24px'),
      this.col(t('editions.colonnes.matricule'), 'texte', '64px'),
      { ...this.col(t('editions.colonnes.nomsPrenoms')), classe: 'moyen' },
      ...niveaux.flatMap((niv) => {
        const g = intitule(niv, langue);
        return [
          { ...this.note(t('editions.synthese.moy'), '44px'), groupe: g },
          { ...this.col(t('editions.synthese.credits'), 'nombre', '44px'), groupe: g },
          { ...this.col(t('editions.synthese.anneeAca'), 'texte', '60px'), classe: 'centre', groupe: g },
        ];
      }),
      {
        ...this.col(
          requisCycle
            ? t('editions.synthese.creditsSur', { credits: entier(requisCycle) })
            : t('editions.synthese.credits'),
          'nombre',
          '56px',
        ),
        classe: 'gras',
        groupe: groupeC,
      },
      { ...this.col('%', 'texte', '40px'), classe: 'droite', groupe: groupeC },
      { ...this.note(t('editions.synthese.moyCycle'), '56px', 'gras'), groupe: groupeC },
      { ...this.col(t('editions.synthese.cote'), 'texte', '36px'), classe: 'gras droite', groupe: groupeC },
      this.col(t('editions.colonnes.mention'), 'texte', '64px'),
      { ...this.col(t('editions.colonnes.decision')), classe: 'gras' },
    ];
    const recap = s.etudiants.map((e) => {
      const annees = parEtudiant.get(e.inscriptionId)!;
      const total = annees.reduce((x, a) => x.plus(a?.credits ?? 0), new Decimal(0));
      const moyenne =
        s.jeu && annees.every((a) => a !== null && a.requis !== null)
          ? moyennePonderee(
              annees.map((a) => ({ credits: a!.requis!, moyenne: a!.moyenne })),
              s.jeu,
            )
          : null;
      const appr = moyenne && s.jeu ? apprecier(moyenne, s.jeu.grilleNotation) : null;
      return { e, annees, total, moyenne, appr, pct: requisCycle ? pourcentageCredits(total, requisCycle) : null };
    });
    const lignes: Cellule[][] = recap.map(({ e, annees, total, moyenne, appr, pct }, i) => [
      i + 1,
      e.matricule,
      e.nom,
      ...annees.flatMap((a) => [num(a?.moyenne), num(a?.credits), a?.annee ?? '—']),
      num(total),
      fmt1(pct, langue),
      num(moyenne),
      appr?.cote ?? null,
      appr ? (langue === 'EN' ? appr.mentionEn : appr.mentionFr) : null,
      t('editions.synthese.decisionAConfirmer'), // A CONFIRMER (Q7) : règle de diplomation non fixée
    ]);
    const mentions = this.mentionsDe(
      recap.map((r) => (r.appr ? (langue === 'EN' ? r.appr.mentionEn : r.appr.mentionFr) : null)),
    );
    const parcours = f.specialite ?? f.filiere;
    const section: Section = {
      feuille: `${f.niveau.cycle.code}-${parcours.code}`,
      nouvellePage: false,
      tete: true,
      cartouche: this.cartoucheExcel(f, langue, o.definitif, []),
      cartoucheLigne: [
        ...this.identification(f, langue, false),
        { libelle: t('editions.synthese.promotion'), valeur: f.annee.libelle },
        { libelle: t('editions.synthese.creditsRequis'), valeur: requisCycle ? String(entier(requisCycle)) : '—' },
      ],
      colonnes,
      lignes,
      resume: [
        t('editions.effectif', { n: recap.length }),
        t('editions.synthese.decisionsAConfirmer', { n: recap.length }),
        ...mentions.map((m) => `${m.libelle} ${m.valeur}`),
        ...(s.exclues ? [t('editions.nonPublies', { n: s.exclues })] : []),
        ...attente,
      ],
      tableauBilan: [
        {
          poids: 6,
          cellules: [
            { libelle: t('editions.synthese.effectif'), valeur: String(recap.length) },
            { libelle: t('editions.synthese.aConfirmer'), valeur: String(recap.length) },
          ],
        },
        { poids: 6, titre: t('editions.synthese.mentions'), cellules: mentions },
      ],
      legende: [t('editions.synthese.legendeCycle'), ...(avecReprises ? [t('editions.synthese.anneesReprises')] : [])],
      legendeItalique: true,
      imprimes: [...(s.exclues ? [t('editions.nonPublies', { n: s.exclues })] : []), ...attente],
    };
    return this.document('PV_RECAPITULATIF_CYCLE', langue, o, s.execution, [section], {
      titre: t('editions.titres.PV_RECAPITULATIF_CYCLE', {
        cycle: majuscules(intitule(f.niveau.cycle, langue), langue),
      }),
    });
  }

  // ─── outils ───

  private document(
    type: TypePvSynthese,
    langue: Langue,
    o: { maintenant: Date; definitif: boolean },
    execution: SyntheseAnnuelle['execution'],
    sections: Section[],
    autres: { titre?: string } = {},
  ): DocumentListe {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    return {
      titre: autres.titre ?? t(`editions.titres.${type}`),
      libelleType: t(`editions.libelles.${type}`),
      cartouche: [],
      dateEdition: t('editions.editionDu', { date: formatDate(o.maintenant) }),
      ...(execution ? { execution } : {}),
      sections,
      // Zone de signature proposée par le document (maquettes) ; l'établissement peut la remplacer (É-21).
      signatures: [{ qualite: t('editions.synthese.membresJury'), nom: null }],
    };
  }

  private async formation(id: string): Promise<FormationLue> {
    const f = await this.prisma.client.formation.findUnique({ where: { id }, include: FORMATION });
    if (!f) throw erreurs.introuvable({ objet: 'Formation' });
    return f;
  }

  // PV du cycle : seulement pour une formation de la dernière année de son cycle (L3, M2).
  private async exigerFinDeCycle(f: FormationLue): Promise<void> {
    const dernier = await this.prisma.client.niveau.findFirst({
      where: { cycleId: f.niveau.cycleId },
      orderBy: { ordre: 'desc' },
    });
    if (dernier && dernier.id !== f.niveauId)
      throw erreurs.regleMetier('erreurs.editions.pvCycleDerniereAnnee', { niveau: f.niveau.code }, 'formation');
  }

  private semestresDe(type: TypePvSynthese, p: ParametresPvSynthese): number[] {
    return type === 'PV_SYNTHESE_SEMESTRIELLE' ? [p.semestre ?? 1] : SEMESTRES;
  }

  private libelleSession(type: string, langue: Langue): string {
    return traduire(`editions.synthese.sessions.${type}`, langue);
  }

  // Crédits requis du cycle : pour chaque niveau du cycle jusqu'à celui de la formation, les crédits de la formation
  // de ce niveau dans l'année de la formation (même filière, de préférence même spécialité). Un niveau de tronc
  // commun est rattaché à une autre filière que la spécialité (L1 et L2 SEG sous une L3 ECO) : la formation de ce
  // niveau est alors celle de la filière où les étudiants du PV y étaient inscrits (la plus fréquente), dans l'année
  // de la formation, à défaut la maquette de leur propre inscription (creditsRequisFormation). Null si un niveau n'en
  // a aucune.
  private async creditsRequisCycle(
    f: FormationLue,
    niveaux: { id: string }[],
    anterieures: { formationId: string; formation: { niveauId: string } }[],
  ): Promise<Decimal | null> {
    const db = this.prisma.client;
    let total = new Decimal(0);
    for (const niv of niveaux) {
      const somme = (ues: { credits: Prisma.Decimal }[]) =>
        ues.reduce((s, u) => s.plus(u.credits.toString()), new Decimal(0));
      const candidates = await db.formation.findMany({
        where: { anneeId: f.anneeId, niveauId: niv.id, filiereId: f.filiereId },
        select: { specialiteId: true, ues: { select: { credits: true } } },
      });
      const retenue =
        candidates.find((c) => c.specialiteId === f.specialiteId) ??
        candidates.find((c) => c.specialiteId === null) ??
        candidates[0];
      if (retenue) {
        total = total.plus(somme(retenue.ues));
        continue;
      }
      // Formation la plus fréquente des étudiants à ce niveau.
      const frequences = new Map<string, number>();
      for (const i of anterieures.filter((x) => x.formation.niveauId === niv.id))
        frequences.set(i.formationId, (frequences.get(i.formationId) ?? 0) + 1);
      const suivie = [...frequences.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!suivie) return null;
      const origine = await db.formation.findUniqueOrThrow({
        where: { id: suivie },
        select: { filiereId: true, specialiteId: true },
      });
      const memeFiliere = await db.formation.findMany({
        where: { anneeId: f.anneeId, niveauId: niv.id, filiereId: origine.filiereId },
        select: { specialiteId: true, ues: { select: { credits: true } } },
      });
      const correspondante = memeFiliere.find((c) => c.specialiteId === origine.specialiteId) ?? memeFiliere[0];
      const requis = correspondante ? somme(correspondante.ues) : await creditsRequisFormation(db, suivie);
      if (requis === null) return null;
      total = total.plus(requis);
    }
    return total;
  }

  private async observations(sessionIds: string[], codes: string[]): Promise<string[]> {
    return observationsPv(
      await this.prisma.client.epreuve.findMany({
        where: { sessionId: { in: sessionIds }, codeMatiere: { in: codes } },
        select: { codeMatiere: true, motifLevee: true, alertesLevee: true },
        orderBy: { codeMatiere: 'asc' },
      }),
    );
  }

  private etiquette(cle: string, langue: Langue): string {
    return traduire('editions.cartouche.etiquette', langue, { libelle: traduire(`editions.cartouche.${cle}`, langue) });
  }

  // Cartouche sur une ligne : cycle, niveau (son numéro), spécialité (ou filière) et son code.
  private identification(f: FormationLue, langue: Langue, avecNiveau: boolean) {
    const parcours = f.specialite ?? f.filiere;
    return [
      { libelle: this.etiquette('cycle', langue), valeur: majuscules(intitule(f.niveau.cycle, langue), langue) },
      ...(avecNiveau
        ? [{ libelle: this.etiquette('niveau', langue), valeur: f.niveau.code.replace(/\D/g, '') || f.niveau.code }]
        : []),
      {
        libelle: this.etiquette('specialite', langue),
        valeur: `${majuscules(intitule(parcours, langue), langue)} (${parcours.code})`,
      },
    ];
  }

  // Cartouche en liste de l'export Excel (le PDF imprime le cartouche sur une ligne).
  private cartoucheExcel(
    f: FormationLue,
    langue: Langue,
    definitif: boolean,
    autres: { libelle: string; valeur: string }[],
  ) {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const etiquette = (cle: string) => this.etiquette(cle, langue);
    return [
      { libelle: etiquette('cycle'), valeur: intitule(f.niveau.cycle, langue) },
      { libelle: etiquette('niveau'), valeur: intitule(f.niveau, langue) },
      { libelle: etiquette('filiere'), valeur: intitule(f.filiere, langue) },
      {
        libelle: etiquette('specialite'),
        valeur: f.specialite ? intitule(f.specialite, langue) : t('editions.cartouche.sansSpecialite'),
      },
      { libelle: etiquette('anneeAcademique'), valeur: f.annee.libelle },
      ...autres.map((a) => ({ libelle: t('editions.cartouche.etiquette', { libelle: a.libelle }), valeur: a.valeur })),
      {
        libelle: etiquette('statut'),
        valeur: t(`editions.pv.statuts.${definitif ? 'DEFINITIF' : 'PROVISOIRE'}`),
      },
    ];
  }

  private mentions(etudiants: EtudiantFinAnnee[], langue: Langue) {
    return this.mentionsDe(etudiants.map((e) => (langue === 'EN' ? (e.mentionEn ?? e.mention) : e.mention)));
  }

  // Effectif par mention, dans l'ordre de première apparition de la grille (les mentions viennent du jeu de règles).
  private mentionsDe(mentions: (string | null)[]): { libelle: string; valeur: string }[] {
    const compte = new Map<string, number>();
    for (const m of mentions) if (m) compte.set(m, (compte.get(m) ?? 0) + 1);
    return [...compte.entries()].map(([m, n]) => ({ libelle: `${m} :`, valeur: String(n) }));
  }

  private pct(n: number, total: number): Decimal | null {
    return total ? new Decimal(n).times(100).div(total).toDecimalPlaces(1, Decimal.ROUND_HALF_UP) : null;
  }

  private col(libelle: string, type: Colonne['type'] = 'texte', largeur?: string): Colonne {
    return { libelle, type, ...(largeur ? { largeur } : {}) };
  }

  private note(libelle: string, largeur: string, classe?: string): Colonne {
    return { libelle, type: 'note', largeur, vide: '—', deuxChiffres: true, ...(classe ? { classe } : {}) };
  }
}

function part100(n: number, total: number, langue: Langue): string {
  const pct = total ? new Decimal(n).times(100).div(total).toDecimalPlaces(1, Decimal.ROUND_HALF_UP) : null;
  return traduire('editions.synthese.effectifPart', langue, { n, pct: fmt1(pct, langue) });
}
