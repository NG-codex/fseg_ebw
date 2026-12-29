// Jury de synthèse et ses listes (RG-44, W-09, DA-75 ; É-17). Un jury (F-41 E) déclare les admis d'un niveau
// (passage) ou les diplômés d'un cycle (diplomation), à sa propre date. Ses listes (F-43 E) sont des instantanés des
// résultats du moteur (donnees-jury.ts, invariant 6) : liste initiale (n° 1), puis listes additives après requêtes
// (seulement les nouveaux admis, absents de toutes les listes précédentes) et listes rectificatives (retraits et
// corrections d'une liste signée, motivées, validées par le responsable de la faculté, F-43 V, quatre yeux). Une
// liste ne compte qu'un brouillon à la fois ; le dépôt du PDF signé (F-43 E) la fige : aucune modification, aucune
// suppression (invariant 1 : droits retirés au rôle applicatif, déclencheur liste_jury_figee), journal d'audit dans
// la même transaction (invariant 2).
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { listerAdmis, rectifierListe } from '@fseg/calcul';
import type {
  JuryCreation,
  JuryVue,
  LigneListeJury,
  ListeJuryCreation,
  ListeJuryVue,
  ValidationListeJury,
} from '@fseg/contrats';
import type { Jury, ListeJury, Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { donneesJury, type CandidatIdentifie } from './donnees-jury.js';

type Tx = Prisma.TransactionClient;

// Instantané enregistré dans ListeJury.contenu.
interface ContenuListe {
  lignes: LigneListeJury[];
  retraits: LigneListeJury[];
  resultatsRetenus: number;
  acquisEnAttente: string[]; // matricules : acquis repris non validés par RE, non comptés (RG-26)
}

const TAILLE_MAX_PDF = 20 * 1024 * 1024;
const OPTIONS_TX = { maxWait: 10_000, timeout: 60_000 };

const ligne = (c: CandidatIdentifie, rang: number): LigneListeJury => ({
  rang,
  etudiantId: c.etudiantId,
  matricule: c.matricule,
  nomsPrenoms: c.nom,
  pourcentage: c.synthese.pourcentage.toFixed(2),
  moyenne: c.synthese.moyenne?.toFixed(2) ?? null,
  mention: c.synthese.mentionFr,
  mentionEn: c.synthese.mentionEn,
});

const contenuDe = (l: ListeJury): ContenuListe => {
  const c = (l.contenu ?? {}) as Partial<ContenuListe>;
  return {
    lignes: c.lignes ?? [],
    retraits: c.retraits ?? [],
    resultatsRetenus: c.resultatsRetenus ?? 0,
    acquisEnAttente: c.acquisEnAttente ?? [],
  };
};

const etatInvalide = (cle: string) => new ErreurApi(409, 'ETAT_INVALIDE', { cle });

export function estPdf(contenu: Buffer): boolean {
  return contenu.subarray(0, 5).toString('latin1') === '%PDF-';
}

@Injectable()
export class JurysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private moi(): string {
    return contexteCourant()!.utilisateurId!;
  }

  // ── GET /jurys?annee= (F-43 L)
  async lister(anneeId?: string): Promise<JuryVue[]> {
    const jurys = await this.prisma.client.jury.findMany({
      where: anneeId ? { anneeId } : {},
      include: { listes: { orderBy: { numero: 'asc' } } },
      orderBy: { creeLe: 'desc' },
    });
    return Promise.all(jurys.map((j) => this.vue(j)));
  }

  async lire(id: string): Promise<JuryVue> {
    return this.vue(await this.jury(id));
  }

  // ── POST /jurys (F-41 E) : formations d'un même niveau de l'année de la session ; diplomation : dernier niveau du
  // cycle.
  async creer(d: JuryCreation): Promise<JuryVue> {
    const db = this.prisma.client;
    const session = await db.session.findUnique({ where: { id: d.sessionId } });
    if (!session) throw erreurs.introuvable({ objet: 'Session' });
    const formations = await db.formation.findMany({
      where: { id: { in: d.formationIds } },
      include: { niveau: { include: { cycle: { include: { niveaux: true } } } } },
    });
    if (formations.length !== new Set(d.formationIds).size || formations.some((f) => f.anneeId !== session.anneeId))
      throw erreurs.regleMetier('erreurs.jurys.formationsAnnee', undefined, 'formationIds');
    const niveaux = new Set(formations.map((f) => f.niveauId));
    if (niveaux.size !== 1) throw erreurs.regleMetier('erreurs.jurys.formationsNiveau', undefined, 'formationIds');
    const niveau = formations[0]!.niveau;
    const dernier = Math.max(...niveau.cycle.niveaux.map((n) => n.ordre));
    if (d.portee === 'CYCLE' && niveau.ordre !== dernier)
      throw erreurs.regleMetier('erreurs.jurys.dernierNiveau', { niveau: niveau.code }, 'portee');
    const id = await db.$transaction(async (tx) => {
      const j = await tx.jury.create({
        data: {
          anneeId: session.anneeId,
          portee: d.portee,
          cycleId: niveau.cycleId,
          niveauId: niveau.id,
          formationIds: [...new Set(d.formationIds)],
          intitule: d.intitule,
          dateJury: new Date(d.dateJury),
          dateSessionExamen: new Date(d.dateSessionExamen),
          sessionId: session.id,
          presidentNom: d.presidentNom || null,
          creeParId: this.moi(),
        },
      });
      await this.audit.ecrire(tx, {
        action: 'JURY_CREE',
        objet: 'Jury',
        objetId: j.id,
        nouvelleValeur: { ...d, cycleId: niveau.cycleId, niveauId: niveau.id },
      });
      return j.id;
    });
    return this.lire(id);
  }

  // ── POST /jurys/{id}/listes (F-43 E)
  async creerListe(juryId: string, d: ListeJuryCreation): Promise<ListeJuryVue> {
    const id = await this.prisma.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${juryId}))`;
      const jury = await tx.jury.findUnique({ where: { id: juryId }, include: { listes: true } });
      if (!jury) throw erreurs.introuvable({ objet: 'Jury' });
      if (jury.listes.some((l) => l.statut === 'BROUILLON')) throw etatInvalide('erreurs.jurys.brouillonEnCours');
      const precedente = d.nature === 'RECTIFICATIVE' ? jury.listes.find((l) => l.id === d.listeRectifieeId) : null;
      const contenu = await this.calculer(tx, jury, d.nature, jury.listes, precedente);
      const numero = Math.max(0, ...jury.listes.map((l) => l.numero)) + 1;
      const liste = await tx.listeJury.create({
        data: {
          juryId,
          nature: d.nature,
          numero,
          dateListe: new Date(),
          listePrecedenteId: precedente?.id ?? null,
          contenu: contenu as unknown as Prisma.InputJsonValue,
          motif: d.motif ?? null,
          creeParId: this.moi(),
        },
      });
      await this.audit.ecrire(tx, {
        action: 'LISTE_JURY_ETABLIE',
        objet: 'ListeJury',
        objetId: liste.id,
        nouvelleValeur: {
          juryId,
          nature: d.nature,
          numero,
          motif: d.motif ?? null,
          listePrecedenteId: precedente?.id ?? null,
          admis: contenu.lignes.map((l) => l.matricule),
          retraits: contenu.retraits.map((l) => l.matricule),
        },
      });
      return liste.id;
    }, OPTIONS_TX);
    return this.lireListe(id);
  }

  // ── POST /jurys/listes/{id}/actualiser (F-43 E) : un brouillon suit les résultats jusqu'au dépôt du signé ; une
  // liste rectificative actualisée doit être validée de nouveau.
  async actualiser(listeId: string): Promise<ListeJuryVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const l = await this.listeModifiable(tx, listeId);
      const jury = await tx.jury.findUniqueOrThrow({ where: { id: l.juryId }, include: { listes: true } });
      const autres = jury.listes.filter((x) => x.id !== l.id && x.numero < l.numero);
      const precedente = l.listePrecedenteId ? jury.listes.find((x) => x.id === l.listePrecedenteId) : null;
      const contenu = await this.calculer(tx, jury, l.nature, autres, precedente);
      await tx.listeJury.update({
        where: { id: l.id },
        data: {
          contenu: contenu as unknown as Prisma.InputJsonValue,
          dateListe: new Date(),
          valideParId: null,
          valideLe: null,
          motifValidation: null,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'LISTE_JURY_ACTUALISEE',
        objet: 'ListeJury',
        objetId: l.id,
        ancienneValeur: { admis: contenuDe(l).lignes.map((x) => x.matricule) },
        nouvelleValeur: {
          admis: contenu.lignes.map((x) => x.matricule),
          retraits: contenu.retraits.map((x) => x.matricule),
        },
      });
    }, OPTIONS_TX);
    return this.lireListe(listeId);
  }

  // ── POST /jurys/listes/{id}/valider (F-43 V) : liste rectificative seulement, jamais par celui qui l'a établie.
  async valider(listeId: string, d: ValidationListeJury): Promise<ListeJuryVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const l = await this.listeModifiable(tx, listeId);
      if (l.nature !== 'RECTIFICATIVE') throw erreurs.regleMetier('erreurs.jurys.validationRectificative');
      if (l.valideParId) throw etatInvalide('erreurs.jurys.dejaValidee');
      this.habilitations.exigerAutreAuteur('F-43', [l.creeParId]);
      await tx.listeJury.update({
        where: { id: l.id },
        data: { valideParId: this.moi(), valideLe: new Date(), motifValidation: d.motif },
      });
      await this.audit.ecrire(tx, {
        action: 'LISTE_JURY_VALIDEE',
        objet: 'ListeJury',
        objetId: l.id,
        motif: d.motif,
        nouvelleValeur: { numero: l.numero, nature: l.nature },
      });
    });
    return this.lireListe(listeId);
  }

  // ── POST /jurys/listes/{id}/signee (F-43 E, multipart « fichier ») : PDF signé archivé comme un document édité
  // (DocumentEdite LISTE_JURY, définitif, empreinte SHA-256) ; la liste passe SIGNEE et ne change plus.
  async deposerSignee(listeId: string, fichier: { buffer: Buffer } | undefined): Promise<ListeJuryVue> {
    await this.prisma.client.$transaction(async (tx) => {
      const l = await this.listeModifiable(tx, listeId);
      if (l.nature === 'RECTIFICATIVE' && !l.valideParId) throw etatInvalide('erreurs.jurys.rectificativeNonValidee');
      if (!fichier?.buffer.length) throw erreurs.regleMetier('erreurs.jurys.pdfAbsent', undefined, 'fichier');
      if (!estPdf(fichier.buffer) || fichier.buffer.length > TAILLE_MAX_PDF)
        throw erreurs.regleMetier('erreurs.jurys.pdfInvalide', undefined, 'fichier');
      const etablissement = await tx.etablissement.findFirst({
        where: { enVigueur: true, dateEffet: { lte: new Date() } },
        orderBy: { version: 'desc' },
      });
      if (!etablissement) throw erreurs.regleMetier('erreurs.editions.sansEtablissement');
      const empreinte = createHash('sha256').update(fichier.buffer).digest('hex');
      const dossier = join(this.config.CHEMIN_STOCKAGE, 'jurys', 'signes');
      await mkdir(dossier, { recursive: true });
      const chemin = join(dossier, `${l.id}-${randomUUID()}.pdf`); // jamais un nom d'étudiant
      await writeFile(chemin, fichier.buffer, { mode: 0o600 });
      const doc = await tx.documentEdite.create({
        data: {
          type: 'LISTE_JURY',
          parametres: { liste: l.id, signee: true },
          definitif: true,
          format: 'PDF',
          etablissementId: etablissement.id,
          fichierChemin: chemin,
          empreinte,
          editeParId: this.moi(),
        },
      });
      const n = await tx.listeJury.updateMany({
        where: { id: l.id, statut: 'BROUILLON' },
        data: { statut: 'SIGNEE', documentId: doc.id, signeeParId: this.moi(), signeeLe: new Date() },
      });
      if (n.count === 0) throw etatInvalide('erreurs.jurys.listeFigee');
      await this.audit.ecrire(tx, {
        action: 'LISTE_JURY_SIGNEE',
        objet: 'ListeJury',
        objetId: l.id,
        nouvelleValeur: { numero: l.numero, nature: l.nature, documentId: doc.id, empreinte },
      });
    }, OPTIONS_TX);
    return this.lireListe(listeId);
  }

  // ── GET /jurys/listes/{id}/signee (F-43 L)
  async fichierSigne(listeId: string): Promise<{ contenu: Buffer; nom: string }> {
    const l = await this.prisma.client.listeJury.findUnique({ where: { id: listeId } });
    if (!l) throw erreurs.introuvable({ objet: 'ListeJury' });
    const doc = l.documentId
      ? await this.prisma.client.documentEdite.findUnique({ where: { id: l.documentId } })
      : null;
    if (!doc?.fichierChemin) throw erreurs.introuvable({ objet: 'DocumentEdite' });
    try {
      return { contenu: await readFile(doc.fichierChemin), nom: `liste-jury-${l.numero}-signee.pdf` };
    } catch (e) {
      throw new ErreurApi(500, 'ERREUR_INTERNE', { cle: 'erreurs.editions.fichierAbsent', details: String(e) });
    }
  }

  async lireListe(id: string): Promise<ListeJuryVue> {
    const l = await this.prisma.client.listeJury.findUnique({ where: { id }, select: { juryId: true } });
    if (!l) throw erreurs.introuvable({ objet: 'ListeJury' });
    return (await this.lire(l.juryId)).listes.find((x) => x.id === id)!;
  }

  // ── interne

  // Contenu d'une liste selon sa nature, à partir des résultats actuels du moteur.
  private async calculer(
    tx: Tx,
    jury: Jury,
    nature: ListeJury['nature'],
    precedentes: ListeJury[],
    rectifiee: ListeJury | null | undefined,
  ): Promise<ContenuListe> {
    if (nature === 'ADDITIVE_APRES_REGULARISATION') throw erreurs.regleMetier('erreurs.jurys.natureIndisponible'); // A CONFIRMER (Q74)
    if (nature === 'INITIALE' && precedentes.length) throw etatInvalide('erreurs.jurys.initialeExistante');
    if (nature !== 'INITIALE' && !precedentes.some((l) => l.nature === 'INITIALE' && l.statut === 'SIGNEE'))
      throw etatInvalide('erreurs.jurys.initialeNonSignee');
    if (nature === 'RECTIFICATIVE' && rectifiee?.statut !== 'SIGNEE')
      throw erreurs.regleMetier('erreurs.jurys.listeRectifieeSignee', undefined, 'listeRectifieeId');
    const formationIds = (jury.formationIds as string[]) ?? [];
    const { candidats, retenus, acquisEnAttente } = await donneesJury(tx, { ...jury, formationIds });
    const parId = new Map(candidats.map((c) => [c.etudiantId, c]));
    if (nature === 'RECTIFICATIVE') {
      const signees = contenuDe(rectifiee!).lignes;
      const ecarts = rectifierListe(
        signees.map((x) => ({
          etudiantId: x.etudiantId,
          pourcentage: x.pourcentage,
          moyenne: x.moyenne,
          mentionFr: x.mention,
        })),
        candidats,
      );
      if (!ecarts.retraits.length && !ecarts.corrections.length)
        throw erreurs.regleMetier('erreurs.jurys.aucuneRectification');
      const corrigees = signees
        .filter((x) => ecarts.corrections.includes(x.etudiantId))
        .map((x) => ligne(parId.get(x.etudiantId)!, x.rang));
      return {
        lignes: corrigees,
        retraits: signees.filter((x) => ecarts.retraits.includes(x.etudiantId)),
        resultatsRetenus: retenus,
        acquisEnAttente,
      };
    }
    const exclus = new Set(precedentes.flatMap((l) => contenuDe(l).lignes.map((x) => x.etudiantId)));
    const admis = listerAdmis(candidats, exclus);
    if (nature !== 'INITIALE' && !admis.length) throw erreurs.regleMetier('erreurs.jurys.aucunNouvelAdmis');
    return {
      lignes: admis.map((a) => ligne(parId.get(a.etudiantId)!, a.rang)),
      retraits: [],
      resultatsRetenus: retenus,
      acquisEnAttente,
    };
  }

  // Liste en brouillon, verrouillée pour la transaction ; une liste signée est figée (409).
  private async listeModifiable(tx: Tx, listeId: string): Promise<ListeJury> {
    const l = await tx.listeJury.findUnique({ where: { id: listeId } });
    if (!l) throw erreurs.introuvable({ objet: 'ListeJury' });
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${l.juryId}))`;
    const relue = await tx.listeJury.findUniqueOrThrow({ where: { id: listeId } });
    if (relue.statut === 'SIGNEE') throw etatInvalide('erreurs.jurys.listeFigee');
    return relue;
  }

  private async jury(id: string) {
    const j = await this.prisma.client.jury.findUnique({
      where: { id },
      include: { listes: { orderBy: { numero: 'asc' } } },
    });
    if (!j) throw erreurs.introuvable({ objet: 'Jury' });
    return j;
  }

  private async noms(ids: (string | null)[]): Promise<Map<string, string>> {
    const presents = [...new Set(ids.filter((x): x is string => !!x))];
    const u = await this.prisma.client.utilisateur.findMany({ where: { id: { in: presents } } });
    return new Map(u.map((x) => [x.id, `${x.prenoms} ${x.nom}`.trim()]));
  }

  private vueListe(l: ListeJury, noms: Map<string, string>): ListeJuryVue {
    const c = contenuDe(l);
    const nom = (id: string | null) => (id ? (noms.get(id) ?? id) : '');
    return {
      id: l.id,
      juryId: l.juryId,
      numero: l.numero,
      nature: l.nature,
      statut: l.statut,
      dateListe: l.dateListe.toISOString(),
      motif: l.motif,
      listePrecedenteId: l.listePrecedenteId,
      lignes: c.lignes,
      retraits: c.retraits,
      resultatsRetenus: c.resultatsRetenus,
      acquisEnAttente: c.acquisEnAttente,
      aValider: l.nature === 'RECTIFICATIVE' && !l.valideParId,
      validee: l.valideParId
        ? { par: nom(l.valideParId), le: l.valideLe!.toISOString(), motif: l.motifValidation ?? '' }
        : null,
      signee: l.signeeParId ? { par: nom(l.signeeParId), le: l.signeeLe!.toISOString(), empreinte: '' } : null,
      creePar: nom(l.creeParId),
      creeLe: l.creeLe.toISOString(),
    };
  }

  private async vue(j: Jury & { listes: ListeJury[] }): Promise<JuryVue> {
    const formationIds = (j.formationIds as string[]) ?? [];
    const [formations, noms, documents] = await Promise.all([
      this.prisma.client.formation.findMany({
        where: { id: { in: formationIds } },
        include: { niveau: true, filiere: true, specialite: true },
      }),
      this.noms([j.creeParId, ...j.listes.flatMap((l) => [l.creeParId, l.valideParId, l.signeeParId])]),
      this.prisma.client.documentEdite.findMany({
        where: { id: { in: j.listes.map((l) => l.documentId).filter((x): x is string => !!x) } },
        select: { id: true, empreinte: true },
      }),
    ]);
    const empreintes = new Map(documents.map((d) => [d.id, d.empreinte ?? '']));
    return {
      id: j.id,
      anneeId: j.anneeId,
      portee: j.portee,
      intitule: j.intitule,
      sessionId: j.sessionId,
      formations: formations.map((f) => ({
        id: f.id,
        libelle: [f.niveau.code, f.filiere.code, f.specialite?.code].filter(Boolean).join(' '),
      })),
      dateJury: j.dateJury.toISOString(),
      dateSessionExamen: j.dateSessionExamen.toISOString(),
      presidentNom: j.presidentNom,
      creePar: noms.get(j.creeParId) ?? j.creeParId,
      creeLe: j.creeLe.toISOString(),
      listes: j.listes.map((l) => {
        const v = this.vueListe(l, noms);
        return v.signee ? { ...v, signee: { ...v.signee, empreinte: empreintes.get(l.documentId!) ?? '' } } : v;
      }),
    };
  }
}
