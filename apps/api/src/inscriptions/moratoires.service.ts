// Moratoires (RG-29, RG-61, É-25, F-61) : l'étudiant dépose un dossier physique à la scolarité, qui crée la demande
// (E) : référence attribuée automatiquement (SIGLE-MOR-AAAA-NNNN), pièces cochées dans la liste paramétrée (F-80),
// montant à atteindre, session couverte, échéance. La demande est sans effet avant la décision du responsable de la
// faculté (le Doyen, V), qui la valide ou la refuse, toujours avec un motif ; il peut aussi annuler un moratoire
// validé. Jamais supprimés ; chaque changement de statut est journalisé dans sa transaction (invariant 2) et
// vérifie la version lue (invariant 10). Pièces jointes (É-25) : PDF ou images du dossier papier, déposés par la
// scolarité, consultés par le Doyen à la décision ; jamais supprimés.
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import type {
  Moratoire,
  MoratoireCreation,
  PieceMoratoire,
  PieceMoratoireModification,
  PieceMoratoireSaisie,
} from '@fseg/contrats';
import { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const AVEC_DETAILS = {
  inscription: {
    include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
  },
  session: true,
  piecesJointes: { orderBy: { deposeLe: 'asc' } },
} satisfies Prisma.MoratoireInclude;
type MoratoireDetaille = Prisma.MoratoireGetPayload<{ include: typeof AVEC_DETAILS }>;

type StatutAffiche = Moratoire['statut'];
type PieceCochee = Moratoire['pieces'][number];

// Verrou consultatif de la numérotation des références de moratoire (deux demandes simultanées, deux numéros).
const VERROU_REFERENCES_MORATOIRE = 72_026_061;
// Une demande ne couvre pas une session dont les résultats sont déjà publiés (RG-61).
const ETATS_FERMES = new Set(['PUBLIEE', 'VERROUILLEE']);

// Pièces jointes acceptées, reconnues au contenu du fichier (et non à son nom ni au type annoncé par le navigateur).
const FORMATS_PIECE_JOINTE: { type: string; extension: string; signature: number[] }[] = [
  { type: 'application/pdf', extension: 'pdf', signature: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { type: 'image/png', extension: 'png', signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: 'image/jpeg', extension: 'jpg', signature: [0xff, 0xd8, 0xff] },
];
export function formatPieceJointe(contenu: Buffer): (typeof FORMATS_PIECE_JOINTE)[number] | null {
  return FORMATS_PIECE_JOINTE.find((f) => f.signature.every((o, i) => contenu[i] === o)) ?? null;
}

@Injectable()
export class MoratoiresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // POST /moratoires/{id}/pieces-jointes (F-61 E) : demande en attente ou moratoire actif ; PDF, PNG ou JPEG.
  async deposerPieceJointe(
    id: string,
    fichier: { originalname: string; buffer: Buffer } | undefined,
  ): Promise<Moratoire> {
    if (!fichier) throw erreurs.validation({ champ: 'fichier' });
    const m = await this.prisma.client.moratoire.findUnique({ where: { id } });
    if (!m) throw erreurs.introuvable({ objet: 'Moratoire' });
    if (m.statut !== 'ACTIF' || this.echu(m, new Date()))
      throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.moratoire.pieceJointeFermee' });
    const format = formatPieceJointe(fichier.buffer);
    if (!format) throw erreurs.regleMetier('erreurs.moratoire.pieceJointeFormat', undefined, 'fichier');
    const dossier = join(this.config.CHEMIN_STOCKAGE, 'moratoires');
    await mkdir(dossier, { recursive: true });
    const chemin = join(dossier, `${randomUUID()}.${format.extension}`); // jamais le nom d'origine
    await writeFile(chemin, fichier.buffer, { mode: 0o600 });
    const empreinte = createHash('sha256').update(fichier.buffer).digest('hex');
    // Nom d'origine, affiché seulement : sans séparateur de chemin ni caractère de contrôle.
    const nomFichier = [...fichier.originalname]
      .map((c) => (c < ' ' || c === '/' || c === '\\' ? '_' : c))
      .join('')
      .slice(0, 200);
    await this.prisma.client.$transaction(async (tx) => {
      const p = await tx.pieceJointeMoratoire.create({
        data: {
          moratoireId: id,
          nomFichier,
          typeMime: format.type,
          taille: fichier.buffer.length,
          fichierChemin: chemin,
          empreinte,
          deposeParId: contexteCourant()!.utilisateurId!,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'MORATOIRE_PIECE_JOINTE_DEPOSEE',
        objet: 'Moratoire',
        objetId: id,
        nouvelleValeur: { pieceJointeId: p.id, nomFichier, typeMime: format.type, taille: p.taille, empreinte },
      });
    });
    const apres = await this.prisma.client.moratoire.findUniqueOrThrow({ where: { id }, include: AVEC_DETAILS });
    return (await this.avecNoms([apres]))[0]!;
  }

  // GET /moratoires/{id}/pieces-jointes/{pieceId} (F-61 L) : contenu du fichier, pour la consultation avant décision.
  async lirePieceJointe(
    id: string,
    pieceId: string,
  ): Promise<{ contenu: Buffer; typeMime: string; nomFichier: string }> {
    const p = await this.prisma.client.pieceJointeMoratoire.findFirst({ where: { id: pieceId, moratoireId: id } });
    if (!p) throw erreurs.introuvable({ objet: 'PieceJointeMoratoire' });
    return { contenu: await readFile(p.fichierChemin), typeMime: p.typeMime, nomFichier: p.nomFichier };
  }

  // Moratoires d'une année, ou d'un étudiant toutes années (fiche étudiant, DA-55).
  async lister(
    anneeId: string | undefined,
    statut: StatutAffiche | undefined,
    etudiantId?: string,
  ): Promise<Moratoire[]> {
    const inscription: Prisma.InscriptionWhereInput = etudiantId
      ? { etudiantId }
      : { formation: { anneeId: (await this.annees.anneeOuOuverte(anneeId)).id } };
    // Expiration (DA-65) : un moratoire validé dont l'échéance est passée est EXPIRE, calculé à la lecture.
    const maintenant = new Date();
    const echu: Prisma.MoratoireWhereInput = {
      statut: 'ACTIF',
      valideParId: { not: null },
      echeance: { lt: maintenant },
    };
    const where: Prisma.MoratoireWhereInput = {
      inscription,
      ...(statut === 'EN_ATTENTE' ? { statut: 'ACTIF', valideParId: null } : {}),
      ...(statut === 'ACTIF' ? { statut: 'ACTIF', valideParId: { not: null }, echeance: { gte: maintenant } } : {}),
      ...(statut === 'EXPIRE' ? { OR: [{ statut: 'EXPIRE' }, echu] } : {}),
      ...(statut && statut !== 'EN_ATTENTE' && statut !== 'ACTIF' && statut !== 'EXPIRE' ? { statut } : {}),
    };
    const lignes = await this.prisma.client.moratoire.findMany({
      where,
      include: AVEC_DETAILS,
      orderBy: { creeLe: 'desc' },
    });
    return this.avecNoms(lignes);
  }

  // Demande créée par la scolarité (RG-61) : session de l'année de l'inscription, non publiée ; pièces actives du
  // référentiel ; une seule demande en cours ou active par inscription et par session.
  async creer(inscriptionId: string, d: MoratoireCreation): Promise<Moratoire> {
    const inscription = await this.prisma.client.inscription.findUnique({
      where: { id: inscriptionId },
      include: { formation: true },
    });
    if (!inscription) throw erreurs.introuvable({ objet: 'Inscription' });
    const session = await this.prisma.client.session.findUnique({ where: { id: d.sessionId } });
    if (!session || session.anneeId !== inscription.formation.anneeId)
      throw erreurs.regleMetier('erreurs.moratoire.sessionAutreAnnee', undefined, 'sessionId');
    if (ETATS_FERMES.has(session.etat))
      throw erreurs.regleMetier('erreurs.moratoire.sessionPubliee', undefined, 'sessionId');
    // Le montant à atteindre ne dépasse pas les droits universitaires de l'année (RG-29, RG-61, point 6.4-b).
    const jeu = await this.annees.jeuReglesEnVigueur(inscription.formation.anneeId);
    const droits = jeu?.parametres.droitsUniversitaires.total;
    if (droits !== undefined && d.montantAAtteindre > droits)
      throw erreurs.regleMetier('erreurs.moratoire.montantSuperieurDroits', { total: droits }, 'montantAAtteindre');
    const ids = [...new Set(d.pieces)];
    const pieces = await this.prisma.client.pieceMoratoire.findMany({
      where: { id: { in: ids }, active: true },
      orderBy: [{ ordre: 'asc' }, { libelle: 'asc' }],
    });
    if (pieces.length !== ids.length) throw erreurs.regleMetier('erreurs.moratoire.pieceInconnue', undefined, 'pieces');
    const cochees: PieceCochee[] = pieces.map((p) => ({ id: p.id, libelle: p.libelle, libelleEn: p.libelleEn }));
    const auteur = contexteCourant()!.utilisateurId!;
    let cree: MoratoireDetaille;
    try {
      cree = await this.prisma.client.$transaction(async (tx) => {
        const enCours = await tx.moratoire.findFirst({
          where: { inscriptionId, sessionId: session.id, statut: 'ACTIF' },
        });
        if (enCours) throw erreurs.regleMetier('erreurs.moratoire.demandeExistante', undefined, 'sessionId');
        const reference = await this.prochaineReference(tx);
        const m = await tx.moratoire.create({
          data: {
            inscriptionId,
            reference,
            sessionId: session.id,
            semestres: [session.semestre],
            pieces: cochees,
            montantAAtteindre: d.montantAAtteindre,
            echeance: d.echeance,
            motif: d.motif,
            saisiParId: auteur,
          },
          include: AVEC_DETAILS,
        });
        await this.audit.ecrire(tx, {
          action: 'MORATOIRE_DEMANDE',
          objet: 'Moratoire',
          objetId: m.id,
          nouvelleValeur: {
            inscriptionId,
            reference,
            sessionId: session.id,
            pieces: cochees.map((p) => p.id),
            montantAAtteindre: d.montantAAtteindre,
            echeance: d.echeance,
          },
          motif: d.motif,
        });
        return m;
      });
    } catch (e) {
      // Index partiel : une autre demande active pour la même session, enregistrée en même temps.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw erreurs.regleMetier('erreurs.moratoire.demandeExistante', undefined, 'sessionId');
      throw e;
    }
    return (await this.avecNoms([cree]))[0]!;
  }

  // SIGLE-MOR-AAAA-NNNN : sigle de la faculté de la version en vigueur, année de la demande, compteur de l'année.
  private async prochaineReference(tx: Prisma.TransactionClient): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_REFERENCES_MORATOIRE})`;
    const etablissement = await tx.etablissement.findFirst({ where: { enVigueur: true } });
    const sigle = etablissement?.sigleFaculte.trim() || 'FSEG';
    const prefixe = `${sigle}-MOR-${new Date().getFullYear()}-`;
    // Highest numeric rank of the year; a reference of another form (data taken over) is ignored.
    const existantes = await tx.moratoire.findMany({
      where: { reference: { startsWith: prefixe } },
      select: { reference: true },
    });
    const rangs = existantes.map((m) => m.reference!.slice(prefixe.length)).filter((r) => /^\d+$/.test(r));
    const numero = Math.max(0, ...rangs.map(Number)) + 1;
    return `${prefixe}${String(numero).padStart(4, '0')}`;
  }

  // Validation par le responsable de la faculté, motif obligatoire : le moratoire prend effet (RG-29, RG-61).
  valider(id: string, motif: string, version: number): Promise<Moratoire> {
    return this.changer(
      id,
      version,
      'MORATOIRE_VALIDE',
      (m) => this.enAttente(m),
      () => ({ valideParId: contexteCourant()!.utilisateurId!, valideLe: new Date(), motifValidation: motif }),
      motif,
      (m) => {
        if (m.echeance < new Date()) throw erreurs.regleMetier('erreurs.moratoire.echeancePassee');
        if (m.session && ETATS_FERMES.has(m.session.etat))
          throw erreurs.regleMetier('erreurs.moratoire.sessionPubliee');
      },
    );
  }

  refuser(id: string, motif: string, version: number): Promise<Moratoire> {
    return this.changer(
      id,
      version,
      'MORATOIRE_REFUSE',
      (m) => this.enAttente(m),
      () => this.statut('REFUSE', motif),
      motif,
    );
  }

  annuler(id: string, motif: string, version: number): Promise<Moratoire> {
    return this.changer(
      id,
      version,
      'MORATOIRE_ANNULE',
      (m) => m.statut === 'ACTIF' && m.valideParId !== null,
      () => this.statut('ANNULE', motif),
      motif,
    );
  }

  // ── Pièces du dossier (F-80) : liste fixe paramétrée par la scolarité, jamais supprimée.

  async pieces(): Promise<PieceMoratoire[]> {
    const lignes = await this.prisma.client.pieceMoratoire.findMany({
      orderBy: [{ ordre: 'asc' }, { libelle: 'asc' }],
    });
    return lignes.map((p) => this.vuePiece(p));
  }

  async creerPiece(d: PieceMoratoireSaisie): Promise<PieceMoratoire> {
    const p = await this.prisma.client.$transaction(async (tx) => {
      const cree = await tx.pieceMoratoire.create({
        data: { ...d, libelleEn: d.libelleEn ?? null, creeParId: contexteCourant()!.utilisateurId! },
      });
      await this.audit.ecrire(tx, {
        action: 'PIECE_MORATOIRE_CREEE',
        objet: 'PieceMoratoire',
        objetId: cree.id,
        nouvelleValeur: d,
      });
      return cree;
    });
    return this.vuePiece(p);
  }

  async modifierPiece(id: string, d: PieceMoratoireModification): Promise<PieceMoratoire> {
    const { version, ...valeurs } = d;
    const p = await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.pieceMoratoire.findUnique({ where: { id } });
      if (!avant) throw erreurs.introuvable({ objet: 'PieceMoratoire' });
      const n = await tx.pieceMoratoire.updateMany({
        where: { id, version },
        data: { ...valeurs, libelleEn: valeurs.libelleEn ?? null, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, {
        action: 'PIECE_MORATOIRE_MODIFIEE',
        objet: 'PieceMoratoire',
        objetId: id,
        ancienneValeur: {
          libelle: avant.libelle,
          libelleEn: avant.libelleEn,
          ordre: avant.ordre,
          active: avant.active,
        },
        nouvelleValeur: valeurs,
      });
      return tx.pieceMoratoire.findUniqueOrThrow({ where: { id } });
    });
    return this.vuePiece(p);
  }

  private vuePiece(p: Prisma.PieceMoratoireGetPayload<object>): PieceMoratoire {
    return {
      id: p.id,
      libelle: p.libelle,
      libelleEn: p.libelleEn,
      ordre: p.ordre,
      active: p.active,
      version: p.version,
    };
  }

  // ── Outils

  private enAttente(m: { statut: string; valideParId: string | null }): boolean {
    return m.statut === 'ACTIF' && m.valideParId === null;
  }

  // Échéance dépassée sans régularisation (DA-65) : le moratoire validé est affiché EXPIRE ; ses retenues restent
  // (RG-30) jusqu'au paiement (levée automatique, DA-37) ou à une levée manuelle motivée (F-62 V).
  private echu(m: { statut: string; valideParId: string | null; echeance: Date }, maintenant: Date): boolean {
    return m.statut === 'ACTIF' && m.valideParId !== null && m.echeance < maintenant;
  }

  private statut(statut: 'REFUSE' | 'ANNULE', motif: string): Prisma.MoratoireUpdateInput {
    return { statut, motifStatut: motif, statutParId: contexteCourant()!.utilisateurId!, statutLe: new Date() };
  }

  private async changer(
    id: string,
    version: number,
    action: string,
    permis: (m: MoratoireDetaille) => boolean,
    donnees: () => Prisma.MoratoireUpdateInput,
    motif?: string,
    controle?: (m: MoratoireDetaille) => void,
  ): Promise<Moratoire> {
    const m = await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.moratoire.findUnique({ where: { id }, include: AVEC_DETAILS });
      if (!avant) throw erreurs.introuvable({ objet: 'Moratoire' });
      if (version !== avant.version) throw erreurs.versionPerimee();
      if (!permis(avant)) throw erreurs.etatInvalide({ statut: avant.statut });
      // Quatre yeux (F-61) : validation, refus et annulation sont refusés à celui qui a saisi la demande.
      this.habilitations.exigerAutreAuteur('F-61', [avant.saisiParId]);
      controle?.(avant);
      // La version lue est la condition de la mise à jour : une écriture concurrente échoue (aucune ligne modifiée).
      const n = await tx.moratoire.updateMany({
        where: { id, version: avant.version },
        data: { ...(donnees() as Prisma.MoratoireUpdateManyMutationInput), version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      const apres = await tx.moratoire.findUniqueOrThrow({ where: { id }, include: AVEC_DETAILS });
      await this.audit.ecrire(tx, {
        action,
        objet: 'Moratoire',
        objetId: id,
        ancienneValeur: { statut: avant.statut, valideParId: avant.valideParId },
        nouvelleValeur: { statut: apres.statut, valideParId: apres.valideParId },
        motif: motif ?? null,
      });
      return apres;
    });
    return (await this.avecNoms([m]))[0]!;
  }

  // Forme de l'API, avec le nom de la personne qui a validé.
  private async avecNoms(lignes: MoratoireDetaille[]): Promise<Moratoire[]> {
    const ids = [
      ...new Set(
        lignes
          .flatMap((l) => [l.valideParId, ...l.piecesJointes.map((p) => p.deposeParId)])
          .filter((x): x is string => x !== null),
      ),
    ];
    const valideurs = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.prenoms} ${u.nom}`.trim(),
      ]),
    );
    const maintenant = new Date();
    return lignes.map((m) => {
      const f = m.inscription.formation;
      return {
        id: m.id,
        inscriptionId: m.inscriptionId,
        annee: m.inscription.anneeLibelle,
        matricule: m.inscription.etudiant.matricule,
        noms: m.inscription.etudiant.noms,
        prenoms: m.inscription.etudiant.prenoms,
        formation: `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`,
        reference: m.reference,
        session: m.session ? { id: m.session.id, semestre: m.session.semestre, type: m.session.type } : null,
        pieces: Array.isArray(m.pieces) ? (m.pieces as PieceCochee[]) : [],
        montantAAtteindre: m.montantAAtteindre,
        referenceDecision: m.referenceDecision,
        dateDecision: m.dateDecision?.toISOString() ?? null,
        echeance: m.echeance.toISOString(),
        semestres: m.semestres,
        montantDiffere: m.montantDiffere,
        motif: m.motif,
        statut: this.enAttente(m) ? 'EN_ATTENTE' : this.echu(m, maintenant) ? 'EXPIRE' : m.statut,
        saisiLe: m.creeLe.toISOString(),
        validePar: m.valideParId ? (valideurs.get(m.valideParId) ?? null) : null,
        valideLe: m.valideLe?.toISOString() ?? null,
        motifValidation: m.motifValidation,
        motifStatut: m.motifStatut,
        piecesJointes: m.piecesJointes.map((p) => ({
          id: p.id,
          nomFichier: p.nomFichier,
          typeMime: p.typeMime,
          taille: p.taille,
          deposePar: valideurs.get(p.deposeParId) ?? null,
          deposeLe: p.deposeLe.toISOString(),
        })),
        version: m.version,
      };
    });
  }
}
