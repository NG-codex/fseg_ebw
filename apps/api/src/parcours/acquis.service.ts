// Acquis d'un étudiant (I1-12 ; RG-20, RG-26, É-22, F-59, F-60) : consultation, saisie d'un acquis historique
// (repris d'un PV antérieur à l'application, référence du PV obligatoire), validation par le responsable des
// examens avant tout usage, annulation motivée. Un acquis n'est jamais supprimé.
import { Injectable } from '@nestjs/common';
import type { Acquis, AcquisCreation, PvAcquis, PvAValider } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { affectationEnCours, inscriptionDesMatieres } from '../enseignants/perimetre.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Acquis utilisables (RG-26) : non annulés, calculés par l'application ou historiques validés par RE.
export const acquisUtilisables: Prisma.AcquisWhereInput = {
  annule: false,
  OR: [{ origine: 'CALCUL' }, { valideParId: { not: null } }],
};

const AVEC_MAQUETTE = { matiere: { include: { ue: true } }, ue: true } satisfies Prisma.AcquisInclude;
type AcquisLu = Prisma.AcquisGetPayload<{ include: typeof AVEC_MAQUETTE }>;
type Maquette = Map<string, { intitule: string; codeUe: string | null }>;

@Injectable()
export class AcquisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
  ) {}

  private async vue(a: AcquisLu, maquette?: Maquette): Promise<Acquis> {
    const validePar = a.valideParId
      ? await this.prisma.client.utilisateur.findUnique({ where: { id: a.valideParId } })
      : null;
    const connu = maquette?.get(`${a.niveau}|${a.code}`);
    return {
      id: a.id,
      niveau: a.niveau,
      code: a.code,
      intitule: a.matiere?.intitule ?? a.ue?.intitule ?? connu?.intitule ?? null,
      codeUe: a.matiere?.ue.code ?? connu?.codeUe ?? null,
      anneeLibelle: a.anneeLibelle,
      noteFinale: a.noteFinale?.toFixed(2) ?? null,
      noteTd: a.noteTd?.toFixed(2) ?? null,
      creditsAcquis: a.creditsAcquis?.toString() ?? null,
      origine: a.origine,
      referencePv: a.referencePv,
      valide: a.origine === 'CALCUL' || a.valideParId !== null,
      validePar: validePar ? `${validePar.prenoms} ${validePar.nom}`.trim() : null,
      annule: a.annule,
      motifAnnulation: a.motifAnnulation,
      creeLe: a.creeLe.toISOString(),
    };
  }

  private async un(id: string): Promise<Acquis> {
    return this.vue(await this.prisma.client.acquis.findUniqueOrThrow({ where: { id }, include: AVEC_MAQUETTE }));
  }

  // GET /etudiants/{id}/acquis (F-60 L) : toutes années ; périmètre ENS : un étudiant dont le programme porte une de
  // ses matières (sinon 404, comme la fiche), et seulement les acquis de même code que ses matières (RG-40).
  async lister(etudiantId: string): Promise<Acquis[]> {
    if (!(await this.prisma.client.etudiant.findUnique({ where: { id: etudiantId }, select: { id: true } })))
      throw erreurs.introuvable({ objet: 'Etudiant' });
    const perimetres = this.habilitations.perimetres(contexteCourant()?.profils ?? [], 'F-60', 'L');
    let codes: string[] | undefined;
    if (perimetres !== null) {
      const utilisateurId = contexteCourant()!.utilisateurId!;
      const visible =
        perimetres.has('matieres') &&
        (await this.prisma.client.inscription.count({
          where: { etudiantId, ...inscriptionDesMatieres(utilisateurId) },
        })) > 0;
      if (!visible) throw erreurs.introuvable({ objet: 'Etudiant' });
      const matieres = await this.prisma.client.matiere.findMany({
        where: { affectations: { some: affectationEnCours(utilisateurId) } },
        select: { code: true },
      });
      codes = matieres.map((m) => m.code);
    }
    const acquis = await this.prisma.client.acquis.findMany({
      where: { etudiantId, ...(codes ? { niveau: 'MATIERE', code: { in: codes } } : {}) },
      include: AVEC_MAQUETTE,
      orderBy: [{ anneeLibelle: 'asc' }, { niveau: 'asc' }, { code: 'asc' }],
    });
    const maquette = await this.maquette(acquis);
    return Promise.all(acquis.map((a) => this.vue(a, maquette)));
  }

  // Un acquis historique ne porte que le code (stable d'une année à l'autre, RG-20) : son intitulé et son UE sont ceux
  // de la maquette la plus récente qui a ce code.
  private async maquette(acquis: AcquisLu[]): Promise<Maquette> {
    const codes = (niveau: 'UE' | 'MATIERE') => ({
      code: { in: acquis.filter((a) => a.niveau === niveau && !a.matiere && !a.ue).map((a) => a.code) },
    });
    const { ue, matiere } = this.prisma.client;
    const ues = await ue.findMany({
      where: codes('UE'),
      select: { code: true, intitule: true },
      orderBy: { formation: { annee: { dateDebut: 'asc' } } },
    });
    const matieres = await matiere.findMany({
      where: codes('MATIERE'),
      select: { code: true, intitule: true, ue: { select: { code: true } } },
      orderBy: { ue: { formation: { annee: { dateDebut: 'asc' } } } },
    });
    return new Map<string, { intitule: string; codeUe: string | null }>([
      ...ues.map((u) => [`UE|${u.code}`, { intitule: u.intitule, codeUe: null }] as const),
      ...matieres.map((m) => [`MATIERE|${m.code}`, { intitule: m.intitule, codeUe: m.ue.code }] as const),
    ]);
  }

  // POST /etudiants/{id}/acquis (F-59 E) : acquis HISTORIQUE, sans effet avant la validation de RE.
  async creer(etudiantId: string, d: AcquisCreation): Promise<Acquis> {
    if (!(await this.prisma.client.etudiant.findUnique({ where: { id: etudiantId }, select: { id: true } })))
      throw erreurs.introuvable({ objet: 'Etudiant' });
    const id = await this.prisma.client.$transaction(async (tx) => {
      const existant = await tx.acquis.findFirst({
        where: { etudiantId, niveau: d.niveau, code: d.code, annule: false },
      });
      if (existant)
        throw erreurs.doublon('code', 'erreurs.acquis.existant', { code: d.code, annee: existant.anneeLibelle });
      const a = await tx.acquis.create({
        data: {
          etudiantId,
          niveau: d.niveau,
          code: d.code,
          anneeLibelle: d.anneeLibelle,
          noteFinale: d.noteFinale ?? null,
          noteTd: d.noteTd ?? null,
          creditsAcquis: d.creditsAcquis ?? null,
          origine: 'HISTORIQUE',
          referencePv: d.referencePv,
          creeParId: contexteCourant()!.utilisateurId!,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'ACQUIS_HISTORIQUE_SAISI',
        objet: 'Acquis',
        objetId: a.id,
        nouvelleValeur: { etudiantId, ...d },
      });
      return a.id;
    });
    return this.un(id);
  }

  // POST /acquis/{id}/valider (F-59 V) : acquis historique, non annulé, non encore validé.
  async valider(id: string): Promise<Acquis> {
    await this.prisma.client.$transaction(async (tx) => {
      const a = await tx.acquis.findUnique({ where: { id } });
      if (!a) throw erreurs.introuvable({ objet: 'Acquis' });
      const n = await tx.acquis.updateMany({
        where: { id, origine: 'HISTORIQUE', annule: false, valideParId: null },
        data: { valideParId: contexteCourant()!.utilisateurId! },
      });
      if (n.count === 0) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.acquis.nonValidable' });
      // Quatre yeux (F-59) : pas par celui qui a saisi l'acquis (la transaction annule la mise à jour).
      this.habilitations.exigerAutreAuteur('F-59', [a.creeParId]);
      await this.audit.ecrire(tx, {
        action: 'ACQUIS_VALIDE',
        objet: 'Acquis',
        objetId: id,
        nouvelleValeur: { code: a.code },
      });
    });
    return this.un(id);
  }

  // GET /acquis/a-valider (F-59 L) : acquis historiques en attente, regroupés par PV.
  async aValider(): Promise<PvAValider[]> {
    const lignes = await this.prisma.client.acquis.groupBy({
      by: ['anneeLibelle', 'referencePv', 'etudiantId'],
      where: { origine: 'HISTORIQUE', annule: false, valideParId: null, referencePv: { not: null } },
      _count: { _all: true },
      orderBy: [{ anneeLibelle: 'asc' }, { referencePv: 'asc' }],
    });
    const pvs = new Map<string, PvAValider>();
    for (const l of lignes) {
      const cle = `${l.anneeLibelle}|${l.referencePv}`;
      const pv = pvs.get(cle) ?? {
        anneeLibelle: l.anneeLibelle,
        referencePv: l.referencePv!,
        acquis: 0,
        etudiants: 0,
      };
      pvs.set(cle, { ...pv, acquis: pv.acquis + l._count._all, etudiants: pv.etudiants + 1 });
    }
    return [...pvs.values()];
  }

  // POST /acquis/valider (F-59 V) : tous les acquis en attente d'un PV, en une transaction ; chacun est journalisé.
  async validerPv(d: PvAcquis): Promise<PvAValider> {
    return this.prisma.client.$transaction(
      async (tx) => {
        const enAttente = { origine: 'HISTORIQUE', annule: false, valideParId: null } as const;
        const acquis = await tx.acquis.findMany({
          where: { ...enAttente, anneeLibelle: d.anneeLibelle, referencePv: d.referencePv },
          orderBy: { id: 'asc' },
        });
        if (!acquis.length) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.acquis.nonValidable' });
        // Quatre yeux (F-59) : un seul acquis saisi par ce compte suffit à refuser le PV.
        this.habilitations.exigerAutreAuteur('F-59', [...new Set(acquis.map((a) => a.creeParId))]);
        const n = await tx.acquis.updateMany({
          where: { ...enAttente, id: { in: acquis.map((a) => a.id) } },
          data: { valideParId: contexteCourant()!.utilisateurId! },
        });
        if (n.count !== acquis.length)
          throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.acquis.nonValidable' });
        for (const a of acquis)
          await this.audit.ecrire(tx, {
            action: 'ACQUIS_VALIDE',
            objet: 'Acquis',
            objetId: a.id,
            nouvelleValeur: { code: a.code, referencePv: d.referencePv },
          });
        return { ...d, acquis: acquis.length, etudiants: new Set(acquis.map((a) => a.etudiantId)).size };
      },
      { timeout: 120_000, maxWait: 10_000 },
    );
  }

  // POST /acquis/{id}/annuler (F-59 V, motif) : jamais de suppression (RG-26).
  async annuler(id: string, motif: string): Promise<Acquis> {
    await this.prisma.client.$transaction(async (tx) => {
      const a = await tx.acquis.findUnique({ where: { id } });
      if (!a) throw erreurs.introuvable({ objet: 'Acquis' });
      const n = await tx.acquis.updateMany({
        where: { id, annule: false },
        data: { annule: true, motifAnnulation: motif },
      });
      if (n.count === 0) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.acquis.dejaAnnule' });
      // Un acquis calculé n'a pas d'auteur au sens des quatre yeux (produit par le calcul, non saisi).
      if (a.origine === 'HISTORIQUE') this.habilitations.exigerAutreAuteur('F-59', [a.creeParId]);
      await this.audit.ecrire(tx, {
        action: 'ACQUIS_ANNULE',
        objet: 'Acquis',
        objetId: id,
        ancienneValeur: { annule: false },
        nouvelleValeur: { annule: true },
        motif,
      });
    });
    return this.un(id);
  }
}
