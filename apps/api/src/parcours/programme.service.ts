// Programme de l'inscription (I1-12 ; RG-19 à RG-22, RG-25, É-22, F-58) : génération des lignes par la fonction
// pure `genererProgramme` du moteur (COURANTE ; REDOUBLANT : REPRISE ou dispense par les acquis selon
// `redoublement.conserveAcquis`, note de TD reportée selon `tdMatiereReprise`), dettes saisies à la main
// (PASSAGE_CONDITIONNEL, motif et référence du PV, limites `dettes.maxUe` / `maxCredits`), retrait ou dispense
// motivés, validation et réouverture par le responsable des examens. Jamais de suppression : une ligne se retire
// (`annulee`) ou se dispense, avec motif et journal. Tant qu'un programme à valider ne l'est pas, une nouvelle
// génération recalcule ses lignes générées (E13 → E14 quand `conserveAcquis` change, critère 2 d'É-22).
import { Injectable } from '@nestjs/common';
import { Decimal, genererProgramme } from '@fseg/calcul';
import type {
  AjoutDette,
  BilanGeneration,
  GenerationProgrammes,
  JeuRegles,
  Programme,
  RetraitLigne,
} from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { acquisUtilisables } from './acquis.service.js';
import { libelleFormation, programmeUtilisable, validationRequise } from './programme.regles.js';

type Tx = Prisma.TransactionClient;

const AVEC_PROGRAMME = {
  formation: { include: { niveau: true, filiere: true, specialite: true, annee: true } },
  programme: {
    include: {
      matiere: { include: { ue: { include: { formation: { include: { niveau: true } } } } } },
      acquisSource: true,
    },
  },
} satisfies Prisma.InscriptionInclude;

const dejaValide = () => new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.programme.dejaValide' });

@Injectable()
export class ProgrammeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
  ) {}

  private auteur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  async lire(inscriptionId: string): Promise<Programme> {
    const i = await this.prisma.client.inscription.findUnique({
      where: { id: inscriptionId },
      include: AVEC_PROGRAMME,
    });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    const validePar = i.programmeValideParId
      ? await this.prisma.client.utilisateur.findUnique({ where: { id: i.programmeValideParId } })
      : null;
    // RG-25 : inscriptions antérieures du même étudiant au même niveau.
    const anterieures = await this.prisma.client.inscription.count({
      where: {
        etudiantId: i.etudiantId,
        id: { not: i.id },
        formation: { niveauId: i.formation.niveauId, annee: { dateDebut: { lt: i.formation.annee.dateDebut } } },
      },
    });
    const jeu = await this.annees.jeuReglesEnVigueur(i.formation.anneeId);
    const maximum = jeu?.parametres.redoublement.redoublementsMax ?? null;
    const lignes = [...i.programme].sort(
      (a, b) =>
        b.matiere.ue.formation.niveau.ordre - a.matiere.ue.formation.niveau.ordre ||
        a.matiere.ue.semestre - b.matiere.ue.semestre ||
        a.matiere.code.localeCompare(b.matiere.code),
    );
    return {
      inscriptionId: i.id,
      statutInscription: i.statut,
      formation: libelleFormation(i.formation),
      niveau: i.formation.niveau.code,
      validationRequise: validationRequise(i.statut),
      utilisable: programmeUtilisable(i) && lignes.length > 0,
      valideLe: i.programmeValideLe?.toISOString() ?? null,
      validePar: validePar ? `${validePar.prenoms} ${validePar.nom}`.trim() : null,
      redoublements: {
        nombre: anterieures,
        maximum,
        depassement: maximum !== null && i.statut === 'REDOUBLANT' && anterieures > maximum,
      },
      lignes: lignes.map((l) => ({
        id: l.id,
        matiereId: l.matiereId,
        code: l.matiere.code,
        intitule: l.matiere.intitule,
        intituleEn: l.matiere.intituleEn,
        ue: l.matiere.ue.code,
        semestre: l.matiere.ue.semestre,
        credits: l.matiere.credits.toFixed(2),
        niveau: l.matiere.ue.formation.niveau.code,
        type: l.type,
        dispensee: l.dispensee,
        acquis: l.acquisSource
          ? {
              id: l.acquisSource.id,
              annee: l.acquisSource.anneeLibelle,
              noteFinale: l.acquisSource.noteFinale?.toFixed(2) ?? null,
            }
          : null,
        noteTdReportee: l.noteTdReportee?.toFixed(2) ?? null,
        annulee: l.annulee,
        motif: l.motif,
        referencePv: l.referencePv,
      })),
    };
  }

  async generer(inscriptionId: string): Promise<Programme> {
    const i = await this.prisma.client.inscription.findUnique({
      where: { id: inscriptionId },
      include: { formation: true },
    });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    if (i.programmeValideParId) throw dejaValide();
    const regles = await this.regles(i.formation.anneeId);
    await this.prisma.client.$transaction((tx) => this.genererUne(tx, inscriptionId, regles));
    return this.lire(inscriptionId);
  }

  // Génération groupée (É-22 « Générer les programmes du niveau ») : une formation, un niveau de l'année ou l'année.
  async genererPlusieurs(g: GenerationProgrammes): Promise<BilanGeneration> {
    const where: Prisma.InscriptionWhereInput = g.formation
      ? { formationId: g.formation }
      : { formation: { anneeId: g.annee, ...(g.niveau ? { niveauId: g.niveau } : {}) } };
    const inscriptions = await this.prisma.client.inscription.findMany({
      where,
      orderBy: { id: 'asc' },
      include: { formation: true },
    });
    const aGenerer = inscriptions.filter((i) => !i.programmeValideParId);
    const regles = new Map<string, JeuRegles['redoublement'] | null>();
    for (const i of aGenerer)
      if (!regles.has(i.formation.anneeId)) regles.set(i.formation.anneeId, await this.regles(i.formation.anneeId));
    let lignesCreees = 0;
    let generees = 0;
    await this.prisma.client.$transaction(
      async (tx) => {
        for (const i of aGenerer) {
          const n = await this.genererUne(tx, i.id, regles.get(i.formation.anneeId)!);
          lignesCreees += n;
          if (n > 0) generees += 1;
        }
      },
      { timeout: 120_000, maxWait: 10_000 },
    );
    return { inscriptions: generees, lignesCreees, programmesValidesIgnores: inscriptions.length - aGenerer.length };
  }

  // Règles de redoublement du jeu en vigueur ; sans jeu de règles, seuls les programmes NOUVEAU se génèrent.
  private async regles(anneeId: string): Promise<JeuRegles['redoublement'] | null> {
    return (await this.annees.jeuReglesEnVigueur(anneeId))?.parametres.redoublement ?? null;
  }

  // Lignes de la formation (RG-19, RG-20, RG-21) ; renvoie le nombre de lignes créées. Les lignes existantes d'un
  // programme à valider (non encore validé) sont recalculées ; celles d'un nouvel étudiant ne changent plus.
  private async genererUne(tx: Tx, inscriptionId: string, regles: JeuRegles['redoublement'] | null): Promise<number> {
    const i = await tx.inscription.findUniqueOrThrow({
      where: { id: inscriptionId },
      include: { programme: true, formation: { include: { annee: true } } },
    });
    if (i.statut === 'REDOUBLANT' && !regles) throw erreurs.regleMetier('erreurs.autorisations.sansJeuRegles');
    const matieres = await tx.matiere.findMany({
      where: { ue: { formationId: i.formationId } },
      include: { ue: true },
    });
    const acquis = await tx.acquis.findMany({ where: { etudiantId: i.etudiantId, ...acquisUtilisables } });
    const notesTdPrecedentes: Record<string, Decimal | undefined> = {};
    if (i.statut === 'REDOUBLANT' && regles && regles.tdMatiereReprise !== 'REFAIT') {
      // RG-21 : note de TD du dernier résultat de la matière (même code) d'une année antérieure.
      const resultats = await tx.resultat.findMany({
        where: {
          niveau: 'MATIERE',
          noteTd: { not: null },
          inscription: { etudiantId: i.etudiantId, id: { not: i.id } },
        },
        orderBy: { session: { annee: { dateDebut: 'asc' } } },
      });
      const codes = new Map(
        (
          await tx.matiere.findMany({
            where: { id: { in: resultats.map((r) => r.referenceId) } },
            select: { id: true, code: true },
          })
        ).map((m) => [m.id, m.code]),
      );
      for (const r of resultats) {
        const code = codes.get(r.referenceId);
        if (code) notesTdPrecedentes[code] = new Decimal(r.noteTd!.toString());
      }
    }
    const calculees = genererProgramme(
      {
        statut: i.statut,
        matieres: matieres.map((m) => ({ id: m.id, code: m.code, ueCode: m.ue.code })),
        acquis: acquis.map((a) => ({ niveau: a.niveau, code: a.code })),
        notesTdPrecedentes,
      },
      { redoublement: regles ?? ({ conserveAcquis: 'AUCUN', tdMatiereReprise: 'REFAIT' } as never) },
    );
    const parMatiere = new Map(matieres.map((m) => [m.id, m]));
    const source = (matiereId: string, dispensee: boolean) => {
      if (!dispensee) return null;
      const m = parMatiere.get(matiereId)!;
      return (
        acquis.find((a) => a.niveau === 'MATIERE' && a.code === m.code && regles?.conserveAcquis === 'UE_ET_MATIERE') ??
        acquis.find((a) => a.niveau === 'UE' && a.code === m.ue.code) ??
        null
      );
    };
    const existantes = new Map(i.programme.map((l) => [l.matiereId, l]));
    const auteur = this.auteur();
    let creees = 0;
    const modifiees: string[] = [];
    for (const c of calculees) {
      const a = source(c.matiereId, c.dispensee);
      const donnees = {
        type: c.type,
        dispensee: c.dispensee,
        acquisId: a?.id ?? null,
        noteTdReportee: c.noteTdReportee?.toString() ?? null,
      };
      const l = existantes.get(c.matiereId);
      if (!l) {
        await tx.ligneProgramme.create({
          data: { inscriptionId, matiereId: c.matiereId, ...donnees, creeParId: auteur },
        });
        creees += 1;
        continue;
      }
      // Recalcul d'une ligne générée d'un programme encore à valider (jamais une dette ni une ligne retirée à la main).
      const aRecalculer =
        validationRequise(i.statut) && !i.programmeValideParId && l.type !== 'DETTE' && !l.annulee && !l.motif;
      const change =
        l.type !== donnees.type ||
        l.dispensee !== donnees.dispensee ||
        l.acquisId !== donnees.acquisId ||
        (l.noteTdReportee?.toString() ?? null) !== donnees.noteTdReportee;
      if (aRecalculer && change) {
        await tx.ligneProgramme.update({ where: { id: l.id }, data: donnees });
        modifiees.push(parMatiere.get(c.matiereId)!.code);
      }
    }
    if (creees || modifiees.length)
      await this.audit.ecrire(tx, {
        action: 'PROGRAMME_GENERE',
        objet: 'Inscription',
        objetId: inscriptionId,
        nouvelleValeur: {
          lignesCreees: creees,
          lignesRecalculees: modifiees,
          dispensees: calculees.filter((c) => c.dispensee).length,
          conserveAcquis: regles?.conserveAcquis ?? null,
        },
      });
    return creees;
  }

  // Validation par le responsable des examens (F-58 V) : exigée pour REDOUBLANT et PASSAGE_CONDITIONNEL (RG-19).
  async valider(inscriptionId: string): Promise<Programme> {
    await this.prisma.client.$transaction(async (tx) => {
      const i = await tx.inscription.findUnique({ where: { id: inscriptionId }, include: { programme: true } });
      if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
      if (!i.programme.length) throw erreurs.regleMetier('erreurs.programme.vide');
      // Dettes importées avant la génération : validé ainsi, l'étudiant n'aurait aucune matière de son année.
      if (i.programme.every((l) => l.type === 'DETTE')) throw erreurs.regleMetier('erreurs.programme.dettesSeules');
      // Quatre yeux (F-58) : pas par l'auteur d'une ligne (génération, dette) ni d'un retrait ou d'une dispense.
      if (!i.programmeValideParId) {
        const lignes = i.programme.map((l) => l.id);
        this.habilitations.exigerAutreAuteur('F-58', [
          ...i.programme.map((l) => l.creeParId),
          ...(await this.audit.auteurs(tx, 'LigneProgramme', lignes, [
            'PROGRAMME_LIGNE_RETIREE',
            'PROGRAMME_LIGNE_DISPENSEE',
          ])),
        ]);
      }
      const n = await tx.inscription.updateMany({
        where: { id: inscriptionId, programmeValideParId: null },
        data: { programmeValideParId: this.auteur(), programmeValideLe: new Date() },
      });
      if (n.count === 0) throw dejaValide();
      await this.audit.ecrire(tx, {
        action: 'PROGRAMME_VALIDE',
        objet: 'Inscription',
        objetId: inscriptionId,
        nouvelleValeur: { statut: i.statut, lignes: i.programme.length },
      });
    });
    return this.lire(inscriptionId);
  }

  // Réouverture par le responsable des examens (F-58 V, motif) : seulement si aucune copie n'a encore été créée
  // pour les matières du programme (É-22).
  async rouvrir(inscriptionId: string, motif: string): Promise<Programme> {
    await this.prisma.client.$transaction(async (tx) => {
      const i = await tx.inscription.findUnique({ where: { id: inscriptionId } });
      if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
      if (!i.programmeValideParId) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.programme.nonValide' });
      if (await tx.copie.findFirst({ where: { inscriptionId, annulee: false }, select: { id: true } }))
        throw erreurs.regleMetier('erreurs.programme.copiesExistantes');
      await tx.inscription.update({
        where: { id: inscriptionId },
        data: { programmeValideParId: null, programmeValideLe: null },
      });
      await this.audit.ecrire(tx, {
        action: 'PROGRAMME_ROUVERT',
        objet: 'Inscription',
        objetId: inscriptionId,
        ancienneValeur: { valideParId: i.programmeValideParId, valideLe: i.programmeValideLe },
        motif,
      });
    });
    return this.lire(inscriptionId);
  }

  // Dette d'un niveau inférieur (RG-22) : PASSAGE_CONDITIONNEL, programme non validé, matière de l'année d'un
  // niveau inférieur du même cycle, non acquise ; limites `dettes.maxUe` et `dettes.maxCredits` si renseignées.
  async ajouterDette(inscriptionId: string, d: AjoutDette): Promise<Programme> {
    await this.prisma.client.$transaction((tx) => this.ecrireDette(tx, inscriptionId, d));
    return this.lire(inscriptionId);
  }

  // Contrôles et écriture d'une dette dans la transaction de l'appelant : écran É-22 et import É-05 (`lotImportId`).
  async ecrireDette(tx: Tx, inscriptionId: string, d: AjoutDette, lotImportId?: string): Promise<void> {
    const i = await tx.inscription.findUnique({
      where: { id: inscriptionId },
      include: {
        formation: { include: { niveau: true } },
        programme: { where: { type: 'DETTE', annulee: false }, include: { matiere: { include: { ue: true } } } },
      },
    });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    if (i.statut !== 'PASSAGE_CONDITIONNEL')
      throw erreurs.regleMetier('erreurs.programme.detteStatut', undefined, 'matiereId');
    if (i.programmeValideParId) throw dejaValide();
    const m = await tx.matiere.findUnique({
      where: { id: d.matiereId },
      include: { ue: { include: { formation: { include: { niveau: true } } } } },
    });
    if (!m) throw erreurs.introuvable({ objet: 'Matiere' });
    const niveauMatiere = m.ue.formation.niveau;
    if (
      m.ue.formation.anneeId !== i.formation.anneeId ||
      niveauMatiere.cycleId !== i.formation.niveau.cycleId ||
      niveauMatiere.ordre >= i.formation.niveau.ordre
    )
      throw erreurs.regleMetier('erreurs.programme.detteNiveau', { code: m.code }, 'matiereId');
    const acquise = await tx.acquis.findFirst({
      where: {
        etudiantId: i.etudiantId,
        AND: [
          acquisUtilisables,
          {
            OR: [
              { niveau: 'MATIERE', code: m.code },
              { niveau: 'UE', code: m.ue.code },
            ],
          },
        ],
      },
    });
    if (acquise) throw new ErreurApi(422, 'MATIERE_ACQUISE', { champ: 'matiereId', params: { code: m.code } });
    if (await tx.ligneProgramme.findUnique({ where: { inscriptionId_matiereId: { inscriptionId, matiereId: m.id } } }))
      throw erreurs.doublon('matiereId', 'erreurs.programme.ligneExistante', { code: m.code });
    const limites = (await this.annees.jeuReglesEnVigueur(i.formation.anneeId))?.parametres.dettes;
    const dettes = [...i.programme.map((l) => l.matiere), m];
    const ues = new Set(dettes.map((x) => x.ueId)).size;
    const credits = dettes.reduce((s, x) => s.plus(x.credits.toString()), new Decimal(0));
    if (limites?.maxUe != null && ues > limites.maxUe)
      throw erreurs.regleMetier('erreurs.programme.detteLimiteUe', { max: limites.maxUe }, 'matiereId');
    if (limites?.maxCredits != null && credits.greaterThan(limites.maxCredits))
      throw erreurs.regleMetier('erreurs.programme.detteLimiteCredits', { max: limites.maxCredits }, 'matiereId');
    const l = await tx.ligneProgramme.create({
      data: {
        inscriptionId,
        matiereId: m.id,
        type: 'DETTE',
        motif: d.motif,
        referencePv: d.referencePv,
        creeParId: this.auteur(),
      },
    });
    await this.audit.ecrire(tx, {
      action: 'PROGRAMME_DETTE_AJOUTEE',
      objet: 'LigneProgramme',
      objetId: l.id,
      nouvelleValeur: {
        inscriptionId,
        matiere: m.code,
        niveau: niveauMatiere.code,
        referencePv: d.referencePv,
        ...(lotImportId ? { lotImportId } : {}),
      },
      motif: d.motif,
    });
  }

  // Retrait (ligne annulée) ou dispense motivés d'une ligne d'un programme non validé (É-22).
  async retirerLigne(ligneId: string, d: RetraitLigne): Promise<Programme> {
    const inscriptionId = await this.prisma.client.$transaction(async (tx) => {
      const l = await tx.ligneProgramme.findUnique({ where: { id: ligneId }, include: { inscription: true } });
      if (!l) throw erreurs.introuvable({ objet: 'LigneProgramme' });
      if (l.inscription.programmeValideParId) throw dejaValide();
      if (l.annulee || (d.mode === 'DISPENSER' && l.dispensee))
        throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.programme.ligneDejaRetiree' });
      const data = d.mode === 'ANNULER' ? { annulee: true, motif: d.motif } : { dispensee: true, motif: d.motif };
      await tx.ligneProgramme.update({ where: { id: ligneId }, data });
      await this.audit.ecrire(tx, {
        action: d.mode === 'ANNULER' ? 'PROGRAMME_LIGNE_RETIREE' : 'PROGRAMME_LIGNE_DISPENSEE',
        objet: 'LigneProgramme',
        objetId: ligneId,
        ancienneValeur: { annulee: l.annulee, dispensee: l.dispensee },
        nouvelleValeur: data,
        motif: d.motif,
      });
      return l.inscriptionId;
    });
    return this.lire(inscriptionId);
  }
}
