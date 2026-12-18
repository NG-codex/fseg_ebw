// Jeu de règles de l'année (É-04, F-05) : versions successives, jamais modifiées une fois validées (DA-03).
// Circuit : brouillon (scolarité, E) → en attente de validation → validé par le responsable des examens (V), qui
// devient la version en vigueur ; l'ancienne reste dans l'historique et les ExecutionCalcul gardent la leur
// (É-04 critère 3). Une version en vigueur est « figée » dès qu'une note existe dans l'année : la faire évoluer,
// c'est créer une nouvelle version. Le calcul d'essai (« Tester ») applique RG-01 à RG-04, RG-06 et RG-27 aux
// paramètres du formulaire, sans rien enregistrer ; le moteur complet est dans packages/calcul (I2-01).
import { Injectable } from '@nestjs/common';
import {
  JeuReglesSchema,
  PARAMETRES_PROVISOIRES,
  z,
  type JeuRegles,
  type JeuReglesCreation,
  type JeuReglesVue,
  type ResultatTest,
  type TestRegle,
} from '@fseg/contrats';
import { Prisma, type JeuRegles as JeuReglesLigne } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AnneesService } from './annees.service.js';

const D = Prisma.Decimal;

@Injectable()
export class JeuxReglesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
  ) {}

  // GET /jeux-regles?annee= (F-05 L) : toutes les versions de l'année, la plus récente d'abord.
  async lister(anneeId?: string): Promise<JeuReglesVue[]> {
    const annee = await this.annees.anneeOuOuverte(anneeId);
    const jeux = await this.prisma.client.jeuRegles.findMany({
      where: { anneeId: annee.id },
      orderBy: { version: 'desc' },
    });
    return this.vues(annee.id, jeux);
  }

  private async vues(anneeId: string, jeux: JeuReglesLigne[]): Promise<JeuReglesVue[]> {
    const enVigueur = await this.annees.jeuReglesEnVigueur(anneeId);
    const notes = enVigueur ? await this.annees.notesExistent(anneeId) : false;
    const ids = [...new Set(jeux.flatMap((j) => [j.creeParId, j.valideParId]).filter((x): x is string => !!x))];
    const noms = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.prenoms} ${u.nom}`.trim(),
      ]),
    );
    return jeux.map((j) => ({
      id: j.id,
      anneeId: j.anneeId,
      numero: j.version,
      statut:
        j.statut !== 'VALIDE'
          ? j.statut
          : j.id === enVigueur?.id
            ? j.fige || notes
              ? 'FIGEE'
              : 'EN_VIGUEUR'
            : 'REMPLACEE',
      parametres: j.parametres as Record<string, unknown>,
      dateEffet: j.dateEffet.toISOString(),
      creePar: noms.get(j.creeParId) ?? null,
      creeLe: j.creeLe.toISOString(),
      soumisLe: j.soumisLe?.toISOString() ?? null,
      validePar: j.valideParId ? (noms.get(j.valideParId) ?? null) : null,
      valideLe: j.valideLe?.toISOString() ?? null,
      version: j.revision,
    }));
  }

  private async vue(id: string): Promise<JeuReglesVue> {
    const j = await this.prisma.client.jeuRegles.findUniqueOrThrow({ where: { id } });
    return (await this.vues(j.anneeId, [j]))[0]!;
  }

  // POST /jeux-regles (F-05 E) : nouvelle version brouillon ; sans paramètres, copie de la dernière version.
  async creer(d: JeuReglesCreation): Promise<JeuReglesVue> {
    const annee = await this.annees.anneeOuOuverte(d.anneeId);
    this.annees.exigerModifiable(annee);
    const id = await this.prisma.client.$transaction(async (tx) => {
      const enCours = await tx.jeuRegles.findFirst({
        where: { anneeId: annee.id, statut: { in: ['BROUILLON', 'EN_ATTENTE'] } },
      });
      if (enCours) throw erreurs.regleMetier('erreurs.jeuRegles.brouillonExistant', { numero: enCours.version });
      const dernier = await tx.jeuRegles.findFirst({ where: { anneeId: annee.id }, orderBy: { version: 'desc' } });
      const parametres = d.parametres ?? dernier?.parametres;
      if (!parametres) throw erreurs.regleMetier('erreurs.jeuRegles.aucunJeu', undefined, 'parametres');
      const j = await tx.jeuRegles.create({
        data: {
          anneeId: annee.id,
          version: (dernier?.version ?? 0) + 1,
          parametres: parametres as Prisma.InputJsonValue,
          dateEffet: new Date(),
          creeParId: contexteCourant()!.utilisateurId!,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'JEU_REGLES_CREE',
        objet: 'JeuRegles',
        objetId: j.id,
        nouvelleValeur: { anneeId: annee.id, version: j.version, parametres },
      });
      return j.id;
    });
    return this.vue(id);
  }

  // PATCH /jeux-regles/{id} (F-05 E) : brouillon seulement.
  modifier(id: string, parametres: JeuRegles, version: number): Promise<JeuReglesVue> {
    return this.changer(id, version, 'JEU_REGLES_MODIFIE', 'BROUILLON', (avant) => ({
      ancienne: { parametres: avant.parametres },
      nouvelle: { parametres },
      data: { parametres: parametres as Prisma.InputJsonValue },
    }));
  }

  // POST /jeux-regles/{id}/soumettre (F-05 E) : « En attente de validation ».
  soumettre(id: string, version?: number): Promise<JeuReglesVue> {
    return this.changer(id, version, 'JEU_REGLES_SOUMIS', 'BROUILLON', () => ({
      nouvelle: { statut: 'EN_ATTENTE' },
      data: { statut: 'EN_ATTENTE', soumisParId: contexteCourant()!.utilisateurId!, soumisLe: new Date() },
    }));
  }

  // POST /jeux-regles/{id}/valider (F-05 V) : la version entre en vigueur ; la précédente, si des notes existent,
  // est marquée figée (les calculs déjà enregistrés la gardent).
  valider(id: string, version?: number, motif?: string): Promise<JeuReglesVue> {
    return this.changer(
      id,
      version,
      'JEU_REGLES_VALIDE',
      'EN_ATTENTE',
      (avant) => {
        JeuReglesSchema.parse(avant.parametres); // une version invalide ne peut pas entrer en vigueur
        const maintenant = new Date();
        return {
          nouvelle: { statut: 'VALIDE', dateEffet: maintenant },
          data: {
            statut: 'VALIDE',
            dateEffet: maintenant,
            valideParId: contexteCourant()!.utilisateurId!,
            valideLe: maintenant,
          },
        };
      },
      motif,
      async (tx, avant) => {
        // Quatre yeux (F-05) : pas par celui qui a créé, modifié ou soumis la version (la transaction est annulée).
        this.habilitations.exigerAutreAuteur('F-05', [
          avant.creeParId,
          avant.soumisParId,
          ...(await this.audit.auteurs(tx, 'JeuRegles', id, ['JEU_REGLES_MODIFIE'])),
        ]);
        if (await this.annees.notesExistent(avant.anneeId, undefined, tx))
          await tx.jeuRegles.updateMany({
            where: { anneeId: avant.anneeId, statut: 'VALIDE', id: { not: id } },
            data: { fige: true },
          });
      },
    );
  }

  private async changer(
    id: string,
    version: number | undefined,
    action: string,
    statutAttendu: JeuReglesLigne['statut'],
    effet: (avant: JeuReglesLigne) => {
      ancienne?: unknown;
      nouvelle: unknown;
      data: Prisma.JeuReglesUpdateManyMutationInput;
    },
    motif?: string,
    ensuite?: (tx: Prisma.TransactionClient, avant: JeuReglesLigne) => Promise<void>,
  ): Promise<JeuReglesVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.jeuRegles.findUnique({ where: { id }, include: { annee: true } });
      if (!avant) throw erreurs.introuvable({ objet: 'JeuRegles' });
      this.annees.exigerModifiable(avant.annee);
      if (version !== undefined && version !== avant.revision) throw erreurs.versionPerimee();
      if (avant.statut !== statutAttendu) throw erreurs.etatInvalide({ statut: avant.statut });
      const e = effet(avant);
      const n = await tx.jeuRegles.updateMany({
        where: { id, revision: avant.revision },
        data: { ...e.data, revision: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      if (ensuite) await ensuite(tx, avant);
      await this.audit.ecrire(tx, {
        action,
        objet: 'JeuRegles',
        objetId: id,
        ancienneValeur: e.ancienne ?? { statut: avant.statut },
        nouvelleValeur: e.nouvelle,
        motif: motif ?? null,
      });
    });
    return this.vue(id);
  }

  // GET /jeux-regles/schema (F-05 L) : schéma JSON des paramètres (valeurs permises des listes) et paramètres
  // provisoires, avec la question de la FSEG qui les fixera.
  schema(): { schema: unknown; provisoires: typeof PARAMETRES_PROVISOIRES } {
    return { schema: z.toJSONSchema(JeuReglesSchema, { unrepresentable: 'any' }), provisoires: PARAMETRES_PROVISOIRES };
  }

  // POST /jeux-regles/tester : note finale et décision d'une matière avec les règles fournies (É-04 critère 2).
  async tester(d: TestRegle): Promise<ResultatTest> {
    const parametres = d.parametres ?? (await this.parametresDe(d));
    let poids = { ee: d.poidsEe ?? 0, td: d.poidsTd ?? 0, tpe: d.poidsTpe ?? 0, mode: d.modeTd ?? 'PRESENCE_ET_CC' };
    let code = '—';
    if (d.matiereId) {
      const m = await this.prisma.client.matiere.findUnique({ where: { id: d.matiereId } });
      if (!m) throw erreurs.introuvable({ objet: 'Matiere' });
      poids = { ee: m.poidsEe, td: m.poidsTd, tpe: m.poidsTpe, mode: m.modeTd };
      code = m.code;
    }
    const total = poids.ee + poids.td + poids.tpe;
    if (total !== 100) throw erreurs.regleMetier('erreurs.maquette.ponderation', { code, total }, 'poidsEe');

    // RG-01 : note de TD (présence + contrôle continu, ou contrôle continu seul ramené sur 20) ; RG-03 : sans TD.
    let noteTd: Prisma.Decimal | null = null;
    if (poids.td > 0) {
      const td = parametres.td;
      if (d.noteTd !== undefined) noteTd = new D(d.noteTd);
      else if (poids.mode === 'CC_SEUL' && d.controleContinu !== undefined) {
        if (new D(d.controleContinu).greaterThan(td.ccSeulMax))
          throw erreurs.regleMetier('erreurs.jeuRegles.testBornesTd', {
            presenceMax: 0,
            controleContinuMax: td.ccSeulMax,
          });
        noteTd = new D(d.controleContinu).times(20).dividedBy(td.ccSeulMax);
      } else if (poids.mode === 'PRESENCE_ET_CC' && d.presence !== undefined && d.controleContinu !== undefined) {
        if (
          new D(d.presence).greaterThan(td.presenceMax) ||
          new D(d.controleContinu).greaterThan(td.controleContinuMax)
        )
          throw erreurs.regleMetier('erreurs.jeuRegles.testBornesTd', {
            presenceMax: td.presenceMax,
            controleContinuMax: td.controleContinuMax,
          });
        noteTd = new D(d.presence).plus(d.controleContinu);
      } else throw erreurs.regleMetier('erreurs.jeuRegles.testNoteTd', undefined, 'noteTd');
    }
    if (poids.tpe > 0 && d.noteTpe === undefined)
      throw erreurs.regleMetier('erreurs.jeuRegles.testNoteTpe', undefined, 'noteTpe');

    const noteTdTexte = noteTd?.toString() ?? null;
    // RG-06 : absent à l'examen → pas de note, matière non validée.
    if (d.examen === null)
      return { noteTd: noteTdTexte, noteFinale: null, decision: 'ABSENT', lettre: null, points: null, mention: null };

    // RG-02 et RG-04 : moyenne pondérée, arrondie une seule fois, au plus proche (HALF_UP).
    const finale = new D(d.examen)
      .times(poids.ee)
      .plus((noteTd ?? new D(0)).times(poids.td))
      .plus(new D(d.noteTpe ?? 0).times(poids.tpe))
      .dividedBy(100)
      .toDecimalPlaces(parametres.arrondi.decimales, D.ROUND_HALF_UP);
    // RG-27 : tranche de plus grand minimum inférieur ou égal à la note.
    const tranche = [...parametres.grilleNotation].reverse().find((t) => finale.greaterThanOrEqualTo(t.min))!;
    return {
      noteTd: noteTdTexte,
      noteFinale: finale.toFixed(parametres.arrondi.decimales),
      decision: finale.greaterThanOrEqualTo(parametres.seuilValidation.matiere) ? 'VALIDE' : 'NON_VALIDE',
      lettre: tranche.cote,
      points: tranche.points,
      mention: { fr: tranche.mentionFr, en: tranche.mentionEn },
    };
  }

  private async parametresDe(d: TestRegle): Promise<JeuRegles> {
    if (d.jeuId) {
      const j = await this.prisma.client.jeuRegles.findUnique({ where: { id: d.jeuId } });
      if (!j) throw erreurs.introuvable({ objet: 'JeuRegles' });
      return JeuReglesSchema.parse(j.parametres);
    }
    const annee = await this.annees.anneeOuOuverte(d.anneeId);
    const enVigueur = await this.annees.jeuReglesEnVigueur(annee.id);
    if (!enVigueur) throw erreurs.regleMetier('erreurs.jeuRegles.aucunJeu');
    return enVigueur.parametres;
  }
}
