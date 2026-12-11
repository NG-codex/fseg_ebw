// Centre des éditions (É-17, I1-10 ; dossier § 3.8 et § 10, partie 50). Une demande crée le document édité et la
// tâche différée qui le produit, dans la même transaction, et répond aussitôt 202 { editionId, tacheId }. La tâche
// lit les données (lecture seule), remplit le gabarit avec l'en-tête et le pied de la version de l'établissement
// enregistrée avec le document (invariant 9), imprime le PDF par Chromium (ou écrit le classeur Excel), enregistre
// le fichier et son empreinte SHA-256. Un document définitif reçoit d'abord sa référence unique (imprimée en pied de
// page), est rangé sous editions/AAAA/MM/ et journalisé (EDITION_DEFINITIVE) ; un document provisoire porte le
// filigrane « PROVISOIRE » et est rangé sous editions/provisoires/.
// Droits (habilitations.yaml) : éditer = droit E sur la fonction du type (listes : F-43) ET production F-44 E ;
// consulter, télécharger = F-44 L et être l'auteur ou avoir la fonction du type en lecture ; vérifier = F-44 L.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  ElementsPiedSchema,
  z,
  type DemandeEdition,
  type Edition,
  type EditionCreee,
  type EntreeCatalogue,
  type TypeEditionDisponible,
  type VerificationEdition,
} from '@fseg/contrats';
import type { DocumentEdite, Etablissement, Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { ValidationZod } from '../commun/validation.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TachesService, type Avancer } from '../taches/taches.service.js';
import { classeurListe } from './excel.js';
import { formatDate, htmlDocument, htmlEntete, htmlPied, type DonneesEntete, type DonneesPied } from './gabarits.js';
import { ListesService } from './listes.service.js';
import { NavigateurPdf } from './navigateur.js';
import { PvService, type ParametresPv } from './pv.service.js';
import { estTypeDisponible, TYPES } from './types.js';

export const TYPE_TACHE_EDITION = 'EDITION';
const VERROU_REFERENCES = 7_202_612_002n; // verrou consultatif de l'attribution des références (cf. audit : …001)
const MIME = { PDF: 'application/pdf', XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

type DocumentAvecEtablissement = DocumentEdite & { etablissement: Etablissement };

// Logo d'Etablissement → adresse data:, lu dans CHEMIN_STOCKAGE/etablissement (nom de fichier seul : un chemin
// enregistré ne fait jamais sortir du dossier) ; absent si le fichier n'existe pas.
async function logoEnDataUri(stockage: string, chemin: string | null): Promise<string | undefined> {
  if (!chemin) return undefined;
  const ext = extname(chemin).toLowerCase();
  const type =
    ext === '.png'
      ? 'image/png'
      : ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.svg'
          ? 'image/svg+xml'
          : null;
  if (!type) return undefined;
  try {
    const contenu = await readFile(join(stockage, 'etablissement', basename(chemin)));
    return `data:${type};base64,${contenu.toString('base64')}`;
  } catch {
    return undefined;
  }
}

const tableau = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export async function enteteDepuisEtablissement(e: Etablissement, stockage: string): Promise<DonneesEntete> {
  const [centre, centreSecond, gauche, droit] = await Promise.all(
    [e.logoCentreChemin, e.logoCentreSecondChemin, e.logoGaucheChemin, e.logoDroitChemin].map((c) =>
      logoEnDataUri(stockage, c),
    ),
  );
  return {
    disposition: e.disposition,
    lignesFr: tableau(e.lignesEnteteFr),
    lignesEn: tableau(e.lignesEnteteEn),
    coordonnees: e.coordonneesEntete,
    logos: { centre, centreSecond, gauche, droit },
  };
}

export function piedDepuisEtablissement(
  e: Etablissement,
  o: {
    type: string;
    libelleType: string;
    langue: Langue;
    dateEdition: string;
    reference: string | null;
    referenceCalcul?: string | null;
  },
): DonneesPied {
  const mentions = (e.mentionsPiedParType ?? {}) as Record<string, { fr?: string; en?: string } | undefined>;
  const mention = mentions[o.type]?.[o.langue === 'EN' ? 'en' : 'fr'] ?? null;
  // Forme validée par le contrat (É-21) ; une valeur illisible retombe sur les éléments par défaut de la maquette.
  const lu = ElementsPiedSchema.safeParse(e.elementsPied ?? {});
  return {
    lignesFr: tableau(e.lignesPiedFr),
    lignesEn: tableau(e.lignesPiedEn),
    mention: mention || null,
    libelleType: o.libelleType,
    elements: lu.success ? lu.data : ElementsPiedSchema.parse({}),
    dateEdition: o.dateEdition,
    reference: o.reference,
    referenceCalcul: o.referenceCalcul ?? null,
    versionEntete: e.numero,
  };
}

@Injectable()
export class EditionsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
    private readonly taches: TachesService,
    private readonly listes: ListesService,
    private readonly pv: PvService,
    private readonly navigateur: NavigateurPdf,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  onModuleInit(): void {
    this.taches.enregistrer(TYPE_TACHE_EDITION, (t, avancer) => this.produire(String(t.donnees.editionId), avancer));
  }

  private profils(): string[] {
    return contexteCourant()?.profils ?? [];
  }

  private langue(): Langue {
    return contexteCourant()?.langue ?? 'FR';
  }

  private peut(fonction: string, niveau: 'E' | 'L'): boolean {
    return this.habilitations.autorise(this.profils(), fonction, niveau);
  }

  // GET /editions/catalogue : les types que le compte peut éditer (É-17 critère 3).
  catalogue(): EntreeCatalogue[] {
    const langue = this.langue();
    if (!this.peut('F-44', 'E')) return [];
    return (Object.keys(TYPES) as TypeEditionDisponible[])
      .filter((type) => this.peut(TYPES[type].fonction, 'E'))
      .map((type) => {
        const d = TYPES[type];
        return {
          type,
          groupe: d.groupe,
          libelle: traduire(`editions.libelles.${type}`, langue),
          fonction: d.fonction,
          formats: d.formats,
          languesPermises: d.langues,
          definitivePermise: d.definitivePermise,
          phase: d.phase,
          parametres: d.parametres.map((p) => ({ ...p, libelle: traduire(`editions.parametres.${p.nom}`, langue) })),
        };
      });
  }

  // POST /editions : contrôles, puis document et tâche dans une même transaction.
  async demander(d: DemandeEdition): Promise<EditionCreee> {
    if (!estTypeDisponible(d.type))
      throw erreurs.regleMetier('erreurs.editions.typeIndisponible', { type: d.type }, 'type');
    const def = TYPES[d.type];
    for (const fonction of [def.fonction, 'F-44'])
      if (!this.peut(fonction, 'E')) throw erreurs.droitInsuffisant({ fonction, niveau: 'E' });
    const parametres = // Validés sous la clé « parametres » : le champ en erreur se lit « parametres.semestre ».
      (
        new ValidationZod(z.object({ parametres: def.schema })).transform({ parametres: d.parametres }) as {
          parametres: Record<string, unknown>;
        }
      ).parametres;
    if (!def.formats.includes(d.format)) throw erreurs.regleMetier('erreurs.editions.formatIndisponible', {}, 'format');
    if (!def.langues.includes(d.langue)) throw erreurs.validation({ champ: 'langue' });
    if (d.definitive && !def.definitivePermise)
      throw erreurs.regleMetier('erreurs.editions.definitiveIndisponible', {}, 'definitive');
    if (d.definitive && d.format !== 'pdf')
      throw erreurs.regleMetier('erreurs.editions.definitivePdf', {}, 'definitive');
    if (def.groupe === 'PV') await this.pv.verifierDemande(parametres as unknown as ParametresPv, d.definitive);
    const etablissement = await this.prisma.client.etablissement.findFirst({
      where: { enVigueur: true, dateEffet: { lte: new Date() } },
      orderBy: { version: 'desc' },
    });
    if (!etablissement) throw erreurs.regleMetier('erreurs.editions.sansEtablissement');
    const auteurId = contexteCourant()!.utilisateurId!;

    return this.prisma.client.$transaction(async (tx) => {
      const doc = await tx.documentEdite.create({
        data: {
          type: d.type as TypeEditionDisponible,
          parametres: parametres as Prisma.InputJsonValue,
          definitif: d.definitive,
          langue: d.langue === 'en' ? 'EN' : 'FR',
          format: d.format === 'xlsx' ? 'XLSX' : 'PDF',
          etablissementId: etablissement.id, // version de l'en-tête en vigueur à la demande (É-21 critère 2)
          editeParId: auteurId,
        },
      });
      const tacheId = await this.taches.creer(tx, {
        type: TYPE_TACHE_EDITION,
        donnees: { editionId: doc.id },
        fonction: def.fonction,
        priorite: d.definitive ? 4 : 5,
      });
      await tx.documentEdite.update({ where: { id: doc.id }, data: { tacheId } });
      return { editionId: doc.id, tacheId };
    });
  }

  async consulter(id: string): Promise<Edition> {
    return this.vue(await this.documentPermis(id));
  }

  // GET /editions?auteur=moi&limite=10 : les éditions de l'auteur, ou celles des types que le compte peut consulter.
  async lister(r: { auteur?: 'moi'; limite: number }): Promise<Edition[]> {
    const types = (Object.keys(TYPES) as TypeEditionDisponible[]).filter((t) => this.peut(TYPES[t].fonction, 'L'));
    const docs = await this.prisma.client.documentEdite.findMany({
      where: r.auteur === 'moi' ? { editeParId: contexteCourant()!.utilisateurId! } : { type: { in: types } },
      include: { etablissement: true },
      orderBy: { editeLe: 'desc' },
      take: r.limite,
    });
    return Promise.all(docs.map((d) => this.vue(d)));
  }

  // GET /editions/{id}/fichier : le fichier produit ; 409 tant que la tâche ne l'a pas écrit.
  async fichier(id: string): Promise<{ contenu: Buffer; nom: string; type: string }> {
    const doc = await this.documentPermis(id);
    if (!doc.fichierChemin) throw new ErreurApi(409, 'ETAT_INVALIDE', { cle: 'erreurs.editions.nonPret' });
    let contenu: Buffer;
    try {
      contenu = await readFile(doc.fichierChemin);
    } catch (e) {
      throw new ErreurApi(500, 'ERREUR_INTERNE', { cle: 'erreurs.editions.fichierAbsent', details: String(e) });
    }
    const ext = doc.format === 'XLSX' ? 'xlsx' : 'pdf';
    return {
      contenu,
      nom: `${doc.reference ?? `${doc.type.toLowerCase().replace(/_/g, '-')}-${doc.id.slice(0, 8)}`}.${ext}`,
      type: MIME[doc.format],
    };
  }

  // GET /editions/verification?reference= (É-17 critère 11, menace M-06) : chaque vérification est journalisée.
  async verifier(reference: string): Promise<VerificationEdition> {
    const doc = await this.prisma.client.documentEdite.findUnique({
      where: { reference },
      include: { etablissement: true },
    });
    await this.audit.ecrireSeul({
      action: 'EDITION_VERIFIEE',
      objet: 'DocumentEdite',
      objetId: doc?.id ?? reference,
      nouvelleValeur: { reference, trouve: Boolean(doc?.empreinte) },
    });
    if (!doc?.empreinte) throw new ErreurApi(404, 'INTROUVABLE', { cle: 'erreurs.editions.referenceInconnue' });
    return {
      editionId: doc.id,
      reference,
      type: doc.type as TypeEditionDisponible,
      libelle: traduire(`editions.libelles.${doc.type}`, this.langue()),
      parametres: doc.parametres as Record<string, unknown>,
      editeLe: doc.editeLe.toISOString(),
      auteur: await this.nomAuteur(doc.editeParId),
      empreinte: doc.empreinte,
      versionEntete: doc.etablissement.numero,
    };
  }

  // ─── production (tâche différée EDITION) ───

  async produire(editionId: string, avancer: Avancer): Promise<{ editionId: string; reference: string | null }> {
    let doc = await this.prisma.client.documentEdite.findUnique({
      where: { id: editionId },
      include: { etablissement: true },
    });
    if (!doc) throw erreurs.introuvable({ objet: 'DocumentEdite' });
    if (doc.fichierChemin) return { editionId, reference: doc.reference }; // déjà produit (tâche rejouée)
    if (!estTypeDisponible(doc.type))
      throw erreurs.regleMetier('erreurs.editions.typeIndisponible', { type: doc.type });
    const type = doc.type;
    const def = TYPES[type];
    const langue: Langue = doc.langue === 'EN' ? 'EN' : 'FR';
    const maintenant = new Date();

    const contenu =
      type === 'RESULTATS_MATIERE'
        ? await this.pv.construire(doc.parametres as unknown as ParametresPv, langue, {
            maintenant,
            definitif: doc.definitif,
          })
        : await this.listes.construire(type, doc.parametres as Record<string, unknown>, langue, {
            maintenant,
            publie: def.publie,
          });
    await avancer(40);

    // La référence d'un document définitif est attribuée avant l'impression : elle figure dans le pied de page.
    if (doc.definitif && !doc.reference) doc = await this.attribuerReference(doc, def.codeReference);

    let fichier: Buffer;
    if (doc.format === 'XLSX') {
      const e = doc.etablissement;
      fichier = await classeurListe(contenu, [langue === 'EN' ? e.nomFaculteEn : e.nomFaculteFr]);
    } else {
      const entete = htmlEntete(
        await enteteDepuisEtablissement(doc.etablissement, this.config.CHEMIN_STOCKAGE),
        langue,
      );
      const html = htmlDocument(def.gabarit, contenu, { entete, provisoire: !doc.definitif, langue });
      const pied = htmlPied(
        piedDepuisEtablissement(doc.etablissement, {
          type,
          libelleType: contenu.libelleType,
          langue,
          dateEdition: formatDate(maintenant),
          reference: doc.reference,
          referenceCalcul: contenu.execution?.reference ?? null,
        }),
        langue,
      );
      await avancer(60);
      fichier = await this.navigateur.imprimer(html, { pied, paysage: def.paysage });
    }
    await avancer(85);

    const empreinte = createHash('sha256').update(fichier).digest('hex');
    const ext = doc.format === 'XLSX' ? 'xlsx' : 'pdf';
    const dossier = doc.definitif
      ? join(
          this.config.CHEMIN_STOCKAGE,
          'editions',
          String(doc.editeLe.getUTCFullYear()),
          String(doc.editeLe.getUTCMonth() + 1).padStart(2, '0'),
        )
      : join(this.config.CHEMIN_STOCKAGE, 'editions', 'provisoires');
    await mkdir(dossier, { recursive: true });
    const chemin = join(dossier, `${doc.id}.${ext}`); // nommé par l'identifiant, jamais par un nom d'étudiant
    await writeFile(chemin, fichier, { mode: 0o600 });

    const final = doc;
    await this.prisma.client.$transaction(async (tx) => {
      await tx.documentEdite.update({
        where: { id: final.id },
        data: { fichierChemin: chemin, empreinte, executionId: contenu.execution?.id ?? null },
      });
      if (final.definitif)
        await this.audit.ecrire(tx, {
          action: 'EDITION_DEFINITIVE',
          objet: 'DocumentEdite',
          objetId: final.id,
          nouvelleValeur: {
            type,
            reference: final.reference,
            empreinte,
            parametres: final.parametres,
            versionEntete: final.etablissement.numero,
            referenceCalcul: contenu.execution?.reference ?? null,
          },
        });
    });
    return { editionId, reference: doc.reference };
  }

  // ─── interne ───

  // Référence unique SIGLE-CODE-AAAA-NNNN, attribuée sous verrou consultatif (deux éditions simultanées n'ont jamais
  // le même numéro) ; le sigle vient de l'établissement, jamais du code.
  private async attribuerReference(doc: DocumentAvecEtablissement, code: string): Promise<DocumentAvecEtablissement> {
    const prefixe = `${doc.etablissement.sigleFaculte}-${code}-${doc.editeLe.getUTCFullYear()}-`;
    return this.prisma.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_REFERENCES})`;
      const dernier = await tx.documentEdite.findFirst({
        where: { reference: { startsWith: prefixe } },
        orderBy: { reference: 'desc' },
        select: { reference: true },
      });
      const numero = Number(dernier?.reference?.slice(prefixe.length) ?? '0') + 1;
      return tx.documentEdite.update({
        where: { id: doc.id },
        data: { reference: `${prefixe}${String(numero).padStart(4, '0')}` },
        include: { etablissement: true },
      });
    });
  }

  private async documentPermis(id: string): Promise<DocumentAvecEtablissement> {
    const doc = await this.prisma.client.documentEdite.findUnique({ where: { id }, include: { etablissement: true } });
    if (!doc) throw erreurs.introuvable({ objet: 'DocumentEdite' });
    const fonction = estTypeDisponible(doc.type) ? TYPES[doc.type].fonction : 'F-44';
    if (doc.editeParId !== contexteCourant()?.utilisateurId && !this.peut(fonction, 'L'))
      throw erreurs.droitInsuffisant({ fonction, niveau: 'L' });
    return doc;
  }

  private async nomAuteur(id: string): Promise<string> {
    const u = await this.prisma.client.utilisateur.findUnique({ where: { id } });
    return u ? `${u.prenoms} ${u.nom}`.trim() : id;
  }

  private async vue(doc: DocumentAvecEtablissement): Promise<Edition> {
    return {
      id: doc.id,
      type: doc.type as TypeEditionDisponible,
      libelle: traduire(`editions.libelles.${doc.type}`, this.langue()),
      parametres: doc.parametres as Record<string, unknown>,
      langue: doc.langue === null ? 'bilingue' : doc.langue === 'EN' ? 'en' : 'fr',
      format: doc.format === 'XLSX' ? 'xlsx' : 'pdf',
      definitive: doc.definitif,
      statut: doc.definitif ? 'DEFINITIVE' : 'PROVISOIRE',
      reference: doc.reference,
      empreinte: doc.empreinte,
      versionEntete: doc.etablissement.numero,
      auteur: await this.nomAuteur(doc.editeParId),
      creeLe: doc.editeLe.toISOString(),
      tacheId: doc.tacheId,
      fichierDisponible: doc.fichierChemin !== null,
    };
  }
}
