// Délibération d'une session (RG-10, RG-13, regles-de-gestion § 5, É-13, É-15) : PV provisoire (CALCULEE →
// PV_PROVISOIRE, F-33 E), décisions collectives du jury (PV_PROVISOIRE ou DELIBEREE, F-34 E) et clôture de la
// délibération (PV_PROVISOIRE → DELIBEREE, F-34 E). Seules les sessions dont le type figure dans
// `deliberation.sessions` du jeu de règles sont délibérées (RG-10 : le rattrapage) ; les autres se publient après
// le calcul. Une décision est une ENTRÉE du moteur (invariant 6) : elle est enregistrée avec son motif, puis le
// moteur recalcule la session dans la même transaction (nouvelle exécution, l'ancienne conservée), avec le journal.
// Les décisions individuelles (F-35) restent fermées tant que `deliberation.individuelles` est faux (Q8).
import { Injectable } from '@nestjs/common';
import type {
  DecisionCollective,
  DecisionJuryVue,
  Session as SessionVue,
  TransitionDeliberation,
} from '@fseg/contrats';
import type { Prisma, Session } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { libelleFormation } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { CalculService } from './calcul.service.js';

const OPTIONS_TX = { maxWait: 10_000, timeout: 120_000 };
type Tx = Prisma.TransactionClient;

// Message d'une référence qui ne désigne pas ce que la portée vise (RG-13).
const REFERENCE_INCONNUE: Record<DecisionCollective['portee'], string> = {
  NOTE_EXAMEN: 'erreurs.deliberation.referenceMatiere',
  MATIERE: 'erreurs.deliberation.referenceMatiere',
  UE: 'erreurs.deliberation.referenceUe',
  SEMESTRE: 'erreurs.deliberation.referenceFormation',
  CREDITS_ANNUELS: 'erreurs.deliberation.referenceFormation',
};

@Injectable()
export class DeliberationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionsService,
    private readonly annees: AnneesService,
    private readonly calcul: CalculService,
  ) {}

  // CALCULEE → PV_PROVISOIRE : la session est prête pour le jury (le PV des notes et la fiche de délibération se
  // tirent depuis les éditions, RESULTATS_MATIERE). Hors état : 409 ETAT_SESSION_INVALIDE.
  async pvProvisoire(id: string, d: TransitionDeliberation): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrirDeliberee(tx, id, 'EDITER_PV_PROVISOIRE', d.version);
      await this.sessions.changerEtat(tx, s, 'EDITER_PV_PROVISOIRE', d.motif);
    });
    return this.sessions.lire(id);
  }

  // PV_PROVISOIRE → DELIBEREE : le jury a statué ; la publication (F-40 V) suit.
  async deliberer(id: string, d: TransitionDeliberation): Promise<SessionVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrirDeliberee(tx, id, 'DELIBERER', d.version);
      await this.sessions.changerEtat(tx, s, 'DELIBERER', d.motif);
    });
    return this.sessions.lire(id);
  }

  async lister(id: string): Promise<DecisionJuryVue[]> {
    const decisions = await this.prisma.client.decisionJury.findMany({
      where: { sessionId: id },
      orderBy: [{ ordre: 'asc' }, { creeLe: 'asc' }],
    });
    // Libellé de la matière, de l'UE ou de la formation visée et nom de l'auteur, pour la liste d'É-15.
    const references = [...new Set(decisions.map((x) => x.referenceId))];
    const selection = { id: true, code: true, intitule: true, intituleEn: true } as const;
    const [matieres, ues, formations, auteurs] = await Promise.all([
      this.prisma.client.matiere.findMany({ where: { id: { in: references } }, select: selection }),
      this.prisma.client.ue.findMany({ where: { id: { in: references } }, select: selection }),
      this.prisma.client.formation.findMany({
        where: { id: { in: references } },
        include: { niveau: true, filiere: true, specialite: true },
      }),
      this.prisma.client.utilisateur.findMany({
        where: { id: { in: [...new Set(decisions.map((x) => x.saisieParId))] } },
      }),
    ]);
    const anglais = contexteCourant()?.langue === 'EN';
    const libelles = new Map(
      [...matieres, ...ues].map((r) => [
        r.id,
        { code: r.code, intitule: anglais && r.intituleEn ? r.intituleEn : r.intitule },
      ]),
    );
    // Formation (SEMESTRE, CREDITS_ANNUELS) : « L1 ECO » et l'intitulé de la spécialité, sinon de la filière.
    for (const f of formations) {
      const p = f.specialite ?? f.filiere;
      libelles.set(f.id, { code: libelleFormation(f), intitule: anglais && p.libelleEn ? p.libelleEn : p.libelle });
    }
    const noms = new Map(auteurs.map((u) => [u.id, `${u.prenoms} ${u.nom}`.trim()]));
    return decisions.map((x) => ({
      id: x.id,
      type: x.type,
      portee: x.portee,
      referenceId: x.referenceId,
      borneInferieure: x.borneInferieure?.toFixed(2) ?? null,
      borneSuperieure: x.borneSuperieure?.toFixed(2) ?? null,
      noteAttribuee: x.noteAttribuee?.toFixed(2) ?? null,
      creditsAttribues: x.creditsAttribues,
      motif: x.motif,
      dateJury: x.dateJury.toISOString(),
      ordre: x.ordre,
      statut: x.statut,
      reference: libelles.get(x.referenceId) ?? null, // null : toute la session (décisions antérieures au 23/12/2026)
      auteur: noms.get(x.saisieParId) ?? null,
    }));
  }

  // Décision collective (RG-13), appliquée après les précédentes (ordre croissant), puis recalcul par le moteur dans
  // la même transaction : si le recalcul est impossible, rien n'est enregistré. La session change de version.
  async decider(id: string, d: DecisionCollective): Promise<DecisionJuryVue[]> {
    await this.prisma.client.$transaction(async (tx) => {
      const s = await this.ouvrirDeliberee(tx, id, 'SAISIR_DECISIONS', d.version);
      await this.verifierReference(tx, s, d);
      const n = await tx.session.updateMany({
        where: { id, version: s.version },
        data: { version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      const derniere = await tx.decisionJury.findFirst({ where: { sessionId: id }, orderBy: { ordre: 'desc' } });
      const credits = d.portee === 'CREDITS_ANNUELS';
      const decision = await tx.decisionJury.create({
        data: {
          sessionId: id,
          type: 'COLLECTIVE',
          portee: d.portee,
          referenceId: d.referenceId,
          borneInferieure: credits ? String(d.creditsInferieur) : d.borneInferieure!,
          borneSuperieure: credits ? String(d.creditsSuperieur) : d.borneSuperieure!,
          noteAttribuee: credits ? null : d.noteAttribuee!,
          creditsAttribues: credits ? d.creditsAttribues! : null,
          motif: d.motif,
          dateJury: new Date(d.dateJury),
          ordre: (derniere?.ordre ?? 0) + 1,
          saisieParId: contexteCourant()!.utilisateurId!,
        },
      });
      const recalcul = await this.calcul.executer(tx, s);
      await this.audit.ecrire(tx, {
        action: 'DECISION_JURY_ENREGISTREE',
        objet: 'Session',
        objetId: id,
        nouvelleValeur: { decisionId: decision.id, portee: d.portee, referenceId: d.referenceId, recalcul },
        motif: d.motif,
      });
    }, OPTIONS_TX);
    return this.lister(id);
  }

  // La référence doit désigner, dans l'année de la session, ce que la portée vise (RG-13) : la matière (NOTE_EXAMEN,
  // MATIERE), l'UE (UE) ou la formation (SEMESTRE, CREDITS_ANNUELS) ; sinon le moteur n'appliquerait la décision à
  // personne. Les crédits annuels sont le bilan de l'année : session du semestre 2 seulement. Sinon 422.
  private async verifierReference(tx: Tx, s: Session, d: DecisionCollective): Promise<void> {
    if (d.portee === 'CREDITS_ANNUELS' && s.semestre !== 2)
      throw erreurs.regleMetier('erreurs.deliberation.creditsSemestre2', undefined, 'portee');
    const annee = { anneeId: s.anneeId };
    const trouvee =
      d.portee === 'NOTE_EXAMEN' || d.portee === 'MATIERE'
        ? await tx.matiere.count({ where: { id: d.referenceId, ue: { formation: annee } } })
        : d.portee === 'UE'
          ? await tx.ue.count({ where: { id: d.referenceId, formation: annee } })
          : await tx.formation.count({ where: { id: d.referenceId, ...annee } });
    if (trouvee === 0) throw erreurs.regleMetier(REFERENCE_INCONNUE[d.portee], undefined, 'referenceId');
    // Crédits accordés plafonnés au total de l'année de la formation, somme des crédits de ses UE des deux semestres
    // (maquette, RG-05) : 60 en licence. Une décision ne se supprime pas, une faute de frappe y resterait (8.0-c).
    if (d.portee === 'CREDITS_ANNUELS') {
      const somme = await tx.ue.aggregate({ where: { formationId: d.referenceId }, _sum: { credits: true } });
      const total = Number(somme._sum.credits ?? 0);
      if (d.creditsAttribues! > total)
        throw erreurs.regleMetier('erreurs.deliberation.creditsSuperieursAnnee', { total }, 'creditsAttribues');
    }
  }

  // RG-10 : une session dont le type n'est pas délibéré (la session normale, même rouverte) refuse PV provisoire,
  // décisions du jury et délibération avec un message clair (422), avant le contrôle de l'état (409) ; la table des
  // états ferme aussi ces actions à son cycle.
  private async ouvrirDeliberee(
    tx: Tx,
    id: string,
    action: 'EDITER_PV_PROVISOIRE' | 'SAISIR_DECISIONS' | 'DELIBERER',
    version?: number,
  ): Promise<Session> {
    const session = await tx.session.findUnique({ where: { id } });
    if (!session) throw erreurs.introuvable({ objet: 'Session' });
    await this.verifierDeliberee(session);
    return this.sessions.ouvrir(tx, id, action, { exclusif: true, version });
  }

  private async verifierDeliberee(s: Session): Promise<void> {
    const jeu = await this.annees.jeuReglesEnVigueur(s.anneeId);
    if (!jeu) throw erreurs.regleMetier('erreurs.resultats.sansJeuRegles');
    if (!(jeu.parametres.deliberation.sessions as readonly string[]).includes(s.type))
      throw erreurs.regleMetier('erreurs.session.deliberationNonPrevue');
  }
}
