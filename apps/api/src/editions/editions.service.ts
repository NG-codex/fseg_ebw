// Centre des éditions (É-17, I1-10 ; dossier § 3.8 et § 10, partie 50). Une demande crée le document édité et la
// tâche différée qui le produit, dans la même transaction, et répond aussitôt 202 { editionId, tacheId }. La tâche
// lit les données (lecture seule), remplit le gabarit avec l'en-tête et le pied de la version de l'établissement
// enregistrée avec le document (invariant 9), imprime le PDF par Chromium (ou écrit le classeur Excel), enregistre
// le fichier et son empreinte SHA-256. Tout document reçoit d'abord sa référence unique et porte son statut en
// toutes lettres, PDF comme Excel (DA-82) : SIGLE-CODE-AAAA-NNNN et « DOCUMENT DÉFINITIF », ou SIGLE-PROV-AAAA-NNNN et
// « DOCUMENT PROVISOIRE ». Un document définitif est rangé sous editions/AAAA/MM/ et journalisé (EDITION_DEFINITIVE) ; un document provisoire porte en
// filigrane le sigle de la faculté (« FSEG », version de l'établissement du document) et est rangé sous
// editions/provisoires/.
// Droits (habilitations.yaml) : éditer = droit E sur la fonction du type (listes : F-43 ; paiements : F-47 ; notes
// de TD : F-19 ; anonymats : F-22 et F-20 V ; notes par anonymat : F-24, ou F-25 V ; feuille de présence : F-43)
// ET production F-44 E, pour un type d'une phase livrée (PHASE_LIVREE) ; consulter, télécharger, lister = F-44 L et
// être l'auteur ou avoir la fonction de lecture du type (paiements : F-14) en lecture, dans le périmètre du profil
// (ENS : ses matières, RG-40 ; un document d'une épreuve : toutes ses matières) ; la liste des anonymats ne se télécharge qu'au droit F-20 V, même par son auteur (DA-42) ; vérifier =
// F-44 L.
// Listes de contrôle de la session (I2-09, RG-53) : toujours définitives (référence, empreinte, archive) ; la fin de
// saisie d'une épreuve commande sa liste dans la même transaction (commanderListeControle).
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
import type { DocumentEdite, Etablissement, Prisma, TypeDocument } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { ValidationZod } from '../commun/validation.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { matieresAffectees } from '../enseignants/perimetre.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TachesService, type Avancer } from '../taches/taches.service.js';
import { classeurListe } from './excel.js';
import {
  formatDate,
  htmlDocument,
  htmlEntete,
  htmlPied,
  type DonneesEntete,
  type DonneesPied,
  type Signature,
} from './gabarits.js';
import { DocumentsEtudiantService, estTypeDocumentEtudiant } from './documents-etudiant.service.js';
import { estTypeControle, ListesControleService } from './listes-controle.service.js';
import { ListeJuryService, type ParametresListeJury } from './liste-jury.service.js';
import { ListesService, type ParametresPresence } from './listes.service.js';
import { NavigateurPdf } from './navigateur.js';
import { PvFormationService, type ParametresPvFormation } from './pv-formation.service.js';
import { PvSyntheseService, type ParametresPvSynthese, type TypePvSynthese } from './pv-synthese.service.js';
import { PvService, type ParametresPv, type ParametresPvTd } from './pv.service.js';
import { CODE_PROVISOIRE, estTypeDisponible, fonctionLecture, TYPES, type DefinitionType } from './types.js';

type Tx = Prisma.TransactionClient;

// Droit manquant pour lire un document édité (403 DROIT_INSUFFISANT), avec le périmètre qui l'écarte.
type RefusLecture = { fonction: string; niveau: 'L'; perimetre?: string };
// Lectures du périmètre partagées par les documents d'une même requête (liste des éditions).
interface LecturePerimetre {
  matieres?: Promise<Set<string>>;
  formations?: Promise<Set<string>>;
  verdicts: Map<string, Promise<boolean>>;
}
// Liste des éditions filtrée par le périmètre : lots lus du plus récent au plus ancien, au plus LECTURE_MAX.
const LOT = 50;
const LECTURE_MAX = 500;

export const TYPE_TACHE_EDITION = 'EDITION';
const VERROU_REFERENCES = 7_202_612_002n; // verrou consultatif de l'attribution des références (cf. audit : …001)
// Version de l'établissement en vigueur : celle que reçoit un document demandé maintenant (invariant 9).
const EN_VIGUEUR = () =>
  ({ where: { enVigueur: true, dateEffet: { lte: new Date() } }, orderBy: { version: 'desc' } }) as const;

const MIME = { PDF: 'application/pdf', XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

type DocumentAvecEtablissement = DocumentEdite & { etablissement: Etablissement };

// Logo d'Etablissement → adresse data:, lu dans CHEMIN_STOCKAGE/etablissement (nom de fichier seul : un chemin
// enregistré ne fait jamais sortir du dossier) ; absent si le fichier n'existe pas.
// PV de synthèse (I3-05) : PV semestriel, PV annuel, PV récapitulatif du cycle.
const TYPES_PV_SYNTHESE = new Set<string>([
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
]);
const estTypePvSynthese = (type: string): type is TypePvSynthese => TYPES_PV_SYNTHESE.has(type);

export async function logoEnDataUri(stockage: string, chemin: string | null): Promise<string | undefined> {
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
    statut?: string;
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
    statut: o.statut,
    referenceCalcul: o.referenceCalcul ?? null,
    versionEntete: e.numero,
    disposition: e.dispositionPied,
  };
}

// Signataires du type de document dans la version de l'établissement (É-21), dans la langue du document.
export function signatairesDepuisEtablissement(e: Etablissement, type: string, langue: Langue): Signature[] {
  const tous = (e.signataires ?? {}) as Record<string, unknown>;
  const liste = Array.isArray(tous[type])
    ? (tous[type] as { qualite?: unknown; qualiteEn?: unknown; nom?: unknown }[])
    : [];
  return liste
    .filter((s) => typeof s?.qualite === 'string')
    .map((s) => ({
      qualite: String(langue === 'EN' && typeof s.qualiteEn === 'string' && s.qualiteEn ? s.qualiteEn : s.qualite),
      nom: typeof s.nom === 'string' && s.nom ? s.nom : null,
    }));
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
    private readonly pvFormation: PvFormationService,
    private readonly pvSynthese: PvSyntheseService,
    private readonly controle: ListesControleService,
    private readonly documents: DocumentsEtudiantService,
    private readonly jury: ListeJuryService,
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

  private peut(fonction: string, niveau: 'E' | 'L' | 'V'): boolean {
    return this.habilitations.autorise(this.profils(), fonction, niveau);
  }

  // Droit d'éditer un type : sa fonction en E (ou le droit alternatif), le droit exigé en plus, la production F-44 E.
  // Renvoie le premier droit manquant, ou null.
  private droitManquant(def: DefinitionType): { fonction: string; niveau: 'E' | 'V' } | null {
    if (!this.peut(def.fonction, 'E') && !(def.ouDroit && this.peut(def.ouDroit.fonction, def.ouDroit.niveau)))
      return { fonction: def.fonction, niveau: 'E' };
    if (def.etDroit && !this.peut(def.etDroit.fonction, def.etDroit.niveau)) return def.etDroit;
    if (!this.peut('F-44', 'E')) return { fonction: 'F-44', niveau: 'E' };
    return null;
  }

  // Type livré : sa phase est atteinte (PHASE_LIVREE, comme les écrans servis par l'interface).
  private livre(def: DefinitionType): boolean {
    return def.phase <= this.config.PHASE_LIVREE;
  }

  // GET /editions/catalogue : les types livrés que le compte peut éditer (É-17 critère 3), sauf ceux qui se demandent
  // depuis la situation de l'étudiant (reçu, certificat : É-07).
  catalogue(): EntreeCatalogue[] {
    const langue = this.langue();
    return (Object.keys(TYPES) as TypeEditionDisponible[])
      .filter(
        (type) => !TYPES[type].horsCatalogue && this.livre(TYPES[type]) && this.droitManquant(TYPES[type]) === null,
      )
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
          definitiveImposee: d.definitiveImposee,
          confidentiel: d.confidentiel,
          phase: d.phase,
          parametres: d.parametres.map((p) => ({ ...p, libelle: traduire(`editions.parametres.${p.nom}`, langue) })),
        };
      });
  }

  // POST /editions : contrôles, puis document et tâche dans une même transaction.
  async demander(d: DemandeEdition): Promise<EditionCreee> {
    // Type inconnu ou d'une phase pas encore livrée (liste des paiements : phase 3) : même refus.
    if (!estTypeDisponible(d.type) || !this.livre(TYPES[d.type]))
      throw erreurs.regleMetier('erreurs.editions.typeIndisponible', { type: d.type }, 'type');
    const def = TYPES[d.type];
    const manquant = this.droitManquant(def);
    if (manquant) throw erreurs.droitInsuffisant(manquant);
    const parametres = // Validés sous la clé « parametres » : le champ en erreur se lit « parametres.semestre ».
      (
        new ValidationZod(z.object({ parametres: def.schema })).transform({ parametres: d.parametres }) as {
          parametres: Record<string, unknown>;
        }
      ).parametres;
    if (!def.formats.includes(d.format)) throw erreurs.regleMetier('erreurs.editions.formatIndisponible', {}, 'format');
    if (!def.langues.includes(d.langue)) throw erreurs.validation({ champ: 'langue' });
    const definitive = d.definitive || def.definitiveImposee;
    if (definitive && !def.definitivePermise)
      throw erreurs.regleMetier('erreurs.editions.definitiveIndisponible', {}, 'definitive');
    if (definitive && d.format !== 'pdf') throw erreurs.regleMetier('erreurs.editions.definitivePdf', {}, 'definitive');
    if (d.type === 'PV_NOTES_TD')
      await this.pv.verifierDemandeTd(parametres as unknown as ParametresPvTd, d.langue === 'en' ? 'EN' : 'FR');
    else if (d.type === 'PV_RECAPITULATIF')
      await this.pvFormation.verifierDemande(
        parametres as unknown as ParametresPvFormation,
        definitive,
        d.langue === 'en' ? 'EN' : 'FR',
      );
    else if (estTypePvSynthese(d.type))
      await this.pvSynthese.verifierDemande(
        d.type,
        parametres as unknown as ParametresPvSynthese,
        d.langue === 'en' ? 'EN' : 'FR',
      );
    else if (def.groupe === 'PV')
      await this.pv.verifierDemande(parametres as unknown as ParametresPv, definitive, d.langue === 'en' ? 'EN' : 'FR');
    if (estTypeDocumentEtudiant(d.type)) await this.documents.verifierDemande(d.type, parametres, definitive);
    if (d.type === 'FEUILLE_PRESENCE') await this.listes.verifierPresence(parametres as unknown as ParametresPresence);
    if (d.type === 'LISTE_JURY') await this.jury.verifierDemande(parametres as unknown as ParametresListeJury);
    const etablissement = await this.prisma.client.etablissement.findFirst(EN_VIGUEUR());
    if (!etablissement) throw erreurs.regleMetier('erreurs.editions.sansEtablissement');
    const type = d.type;

    return this.prisma.client.$transaction(async (tx) => {
      const enregistres = estTypeControle(type)
        ? await this.controle.preparer(tx, type, parametres, { automatique: false })
        : parametres;
      return this.creerDocument(tx, {
        type,
        parametres: enregistres,
        definitif: definitive,
        langue: d.langue === 'en' ? 'EN' : 'FR',
        format: d.format === 'xlsx' ? 'XLSX' : 'PDF',
        etablissementId: etablissement.id,
      });
    });
  }

  // Liste de contrôle commandée par « Terminer la saisie » (RG-53), dans la transaction de la fin de saisie : la
  // clôture et l'ordre d'impression sont enregistrés ensemble ; le PDF suit par la file des tâches. La liste des
  // anonymats commandée par l'opérateur des en-têtes reste téléchargeable au seul droit F-20 V (DA-42).
  async commanderListeControle(
    tx: Tx,
    type: 'LISTE_ANONYMATS' | 'LISTE_NOTES_ANONYMAT',
    epreuveId: string,
    depuis: Date,
  ): Promise<EditionCreee> {
    const etablissement = await tx.etablissement.findFirst(EN_VIGUEUR());
    if (!etablissement) throw erreurs.regleMetier('erreurs.editions.sansEtablissement');
    const parametres = await this.controle.preparer(tx, type, { epreuve: epreuveId }, { automatique: true, depuis });
    return this.creerDocument(tx, {
      type,
      parametres,
      definitif: true,
      langue: this.langue(),
      format: 'PDF',
      etablissementId: etablissement.id,
    });
  }

  private async creerDocument(
    tx: Tx,
    d: {
      type: TypeEditionDisponible;
      parametres: Record<string, unknown>;
      definitif: boolean;
      langue: Langue;
      format: 'PDF' | 'XLSX';
      etablissementId: string;
    },
  ): Promise<EditionCreee> {
    const doc = await tx.documentEdite.create({
      data: {
        type: d.type as TypeDocument,
        parametres: d.parametres as Prisma.InputJsonValue,
        definitif: d.definitif,
        langue: d.langue,
        format: d.format,
        etablissementId: d.etablissementId, // version de l'en-tête en vigueur à la demande (É-21 critère 2)
        editeParId: contexteCourant()!.utilisateurId!,
      },
    });
    const tacheId = await this.taches.creer(tx, {
      type: TYPE_TACHE_EDITION,
      donnees: { editionId: doc.id },
      fonction: TYPES[d.type].fonction,
      priorite: d.definitif ? 4 : 5,
    });
    await tx.documentEdite.update({ where: { id: doc.id }, data: { tacheId } });
    return { editionId: doc.id, tacheId };
  }

  // Dernière liste de contrôle d'un type pour une épreuve (vue de l'épreuve, É-10 et É-12).
  async derniereListeControle(
    type: 'LISTE_ANONYMATS' | 'LISTE_NOTES_ANONYMAT',
    epreuveId: string,
  ): Promise<{
    editionId: string;
    tacheId: string | null;
    reference: string | null;
    fichierDisponible: boolean;
    editeeLe: string;
  } | null> {
    const doc = await this.prisma.client.documentEdite.findFirst({
      where: { type, parametres: { path: ['epreuve'], equals: epreuveId } },
      orderBy: { editeLe: 'desc' },
    });
    return doc
      ? {
          editionId: doc.id,
          tacheId: doc.tacheId,
          reference: doc.reference,
          fichierDisponible: doc.fichierChemin !== null,
          editeeLe: doc.editeLe.toISOString(),
        }
      : null;
  }

  async consulter(id: string): Promise<Edition> {
    return this.vue(await this.documentPermis(id));
  }

  // GET /editions?auteur=moi&limite=10 : les éditions de l'auteur, ou celles que le compte peut consulter (fonction
  // de lecture du type, dans son périmètre) : les plus récentes d'abord, lues par lots bornés et filtrées comme
  // GET /editions/{id}.
  // Avec ?etudiant= : les documents de cet étudiant (reçus de ses paiements, certificats et relevés de ses
  // inscriptions ; onglet Documents de la fiche, É-06, DA-55), dans les mêmes limites de lecture.
  async lister(r: { auteur?: 'moi'; etudiant?: string; limite: number }): Promise<Edition[]> {
    const types = (Object.keys(TYPES) as TypeEditionDisponible[]).filter((t) =>
      this.peut(fonctionLecture(TYPES[t]), 'L'),
    );
    const where: Prisma.DocumentEditeWhereInput = {
      ...(r.auteur === 'moi' ? { editeParId: contexteCourant()!.utilisateurId! } : { type: { in: types } }),
      ...(r.etudiant ? await this.documentsEtudiant(r.etudiant) : {}),
    };
    const lecture: LecturePerimetre = { verdicts: new Map() };
    const retenus: DocumentAvecEtablissement[] = [];
    for (let saut = 0; retenus.length < r.limite && saut < LECTURE_MAX; saut += LOT) {
      const lot = await this.prisma.client.documentEdite.findMany({
        where,
        include: { etablissement: true },
        orderBy: [{ editeLe: 'desc' }, { id: 'desc' }],
        skip: saut,
        take: LOT,
      });
      for (const d of lot)
        if (retenus.length < r.limite && (await this.refusLecture(d, lecture)) === null) retenus.push(d);
      if (lot.length < LOT) break;
    }
    return Promise.all(retenus.map((d) => this.vue(d)));
  }

  // Filtre des documents d'un étudiant : paramètre `paiement` (reçu) ou `inscription` (certificat, relevé).
  private async documentsEtudiant(etudiantId: string): Promise<Prisma.DocumentEditeWhereInput> {
    const inscriptions = await this.prisma.client.inscription.findMany({
      where: { etudiantId },
      select: { id: true, paiements: { select: { id: true } } },
    });
    const parInscription = inscriptions.map((i) => ({ parametres: { path: ['inscription'], equals: i.id } }));
    const parPaiement = inscriptions.flatMap((i) =>
      i.paiements.map((p) => ({ type: 'RECU_PAIEMENT' as const, parametres: { path: ['paiement'], equals: p.id } })),
    );
    const ou = [...parInscription, ...parPaiement];
    return ou.length ? { OR: ou } : { id: { in: [] } };
  }

  // GET /editions/{id}/fichier : le fichier produit ; 409 tant que la tâche ne l'a pas écrit.
  async fichier(id: string): Promise<{ contenu: Buffer; nom: string; type: string }> {
    const doc = await this.documentPermis(id);
    if (estTypeDisponible(doc.type)) {
      const def = TYPES[doc.type];
      // Document confidentiel : le droit exigé en plus vaut aussi pour son auteur (DA-42).
      if (def.etDroit && !this.peut(def.etDroit.fonction, def.etDroit.niveau))
        throw erreurs.droitInsuffisant({ ...def.etDroit });
    }
    if (estTypeControle(doc.type))
      await this.controle.verifierTelechargement(doc.type, doc.parametres as Record<string, unknown>);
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
      statut: doc.definitif ? 'DEFINITIVE' : 'PROVISOIRE',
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

    const parametres = doc.parametres as Record<string, unknown>;
    // Documents de l'étudiant : la référence est imprimée en tête de chaque page, elle est donc attribuée d'abord.
    if (estTypeDocumentEtudiant(type) && !doc.reference) doc = await this.attribuerReference(doc, def.codeReference);
    const contenu =
      type === 'RESULTATS_MATIERE'
        ? await this.pv.construire(doc.parametres as unknown as ParametresPv, langue, {
            maintenant,
            definitif: doc.definitif,
          })
        : estTypePvSynthese(type)
          ? await this.pvSynthese.construire(type, parametres as unknown as ParametresPvSynthese, langue, {
              maintenant,
              definitif: doc.definitif,
            })
          : type === 'PV_RECAPITULATIF'
            ? await this.pvFormation.construire(parametres as unknown as ParametresPvFormation, langue, {
                maintenant,
                definitif: doc.definitif,
              })
            : type === 'LISTE_JURY'
              ? await this.jury.construire(parametres as unknown as ParametresListeJury, langue, { maintenant })
              : type === 'PV_NOTES_TD'
                ? await this.pv.construireTd(parametres as unknown as ParametresPvTd, langue, { maintenant })
                : estTypeControle(type)
                  ? await this.controle.construire(type, parametres, langue, maintenant)
                  : estTypeDocumentEtudiant(type)
                    ? await this.documents.construire(type, parametres, langue, {
                        maintenant,
                        reference: doc.reference,
                        etablissement: doc.etablissement,
                      })
                    : await this.listes.construire(type, parametres, langue, { maintenant, publie: def.publie });
    // Zones de signature : celles de l'établissement pour ce type, à défaut celles proposées par le document.
    const signataires = signatairesDepuisEtablissement(doc.etablissement, type, langue);
    if (signataires.length) contenu.signatures = signataires;
    await avancer(40);

    // La référence est attribuée avant l'impression : elle figure dans le pied de page, ou en tête du classeur.
    if (!doc.reference) doc = await this.attribuerReference(doc, def.codeReference);

    const statut = traduire(`editions.statuts.${doc.definitif ? 'DEFINITIF' : 'PROVISOIRE'}`, langue);
    let fichier: Buffer;
    if (doc.format === 'XLSX') {
      const e = doc.etablissement;
      fichier = await classeurListe(contenu, [langue === 'EN' ? e.nomFaculteEn : e.nomFaculteFr], {
        statut,
        reference: traduire('editions.pied.reference', langue, { reference: doc.reference! }),
      });
    } else {
      const entete = htmlEntete(
        await enteteDepuisEtablissement(doc.etablissement, this.config.CHEMIN_STOCKAGE),
        langue,
      );
      // Filigrane d'un document provisoire : sigle de la faculté (décision du 14/12/2026), à défaut le libellé du catalogue.
      const filigrane = doc.etablissement.sigleFaculte.trim() || undefined;
      const html = htmlDocument(def.gabarit, contenu, {
        entete,
        provisoire: !doc.definitif,
        langue,
        filigrane,
        statut,
      });
      const pied = htmlPied(
        piedDepuisEtablissement(doc.etablissement, {
          type,
          libelleType: contenu.libelleType,
          langue,
          dateEdition: formatDate(maintenant),
          reference: doc.reference,
          statut,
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

  // Référence unique SIGLE-CODE-AAAA-NNNN (code PROV pour un document provisoire, quel que soit son type), attribuée sous verrou consultatif (deux éditions simultanées n'ont jamais
  // le même numéro) ; le sigle vient de l'établissement, jamais du code.
  private async attribuerReference(
    doc: DocumentAvecEtablissement,
    codeDefinitif: string,
  ): Promise<DocumentAvecEtablissement> {
    const code = doc.definitif ? codeDefinitif : CODE_PROVISOIRE;
    const prefixe = `${doc.etablissement.sigleFaculte}-${code}-${doc.editeLe.getUTCFullYear()}-`;
    return this.prisma.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_REFERENCES})`;
      // Plus grand rang en nombre, pas en texte : après 9999 vient 10000 (les provisoires sont nombreux).
      const [dernier] = await tx.$queryRaw<{ rang: number }[]>`
        SELECT COALESCE(MAX(CASE WHEN suite ~ '^[0-9]{1,9}$' THEN suite::int END), 0) AS rang
        FROM (
          SELECT substr(reference, length(${prefixe}::text) + 1) AS suite
          FROM document_edite WHERE starts_with(reference, ${prefixe}::text)
        ) s`;
      const numero = Number(dernier?.rang ?? 0) + 1;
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
    const refus = await this.refusLecture(doc, { verdicts: new Map() });
    if (refus) throw erreurs.droitInsuffisant(refus);
    return doc;
  }

  // Lecture d'un document édité (consulter, télécharger, lister) : son auteur, ou la fonction de lecture du type au
  // droit L, dans le périmètre que habilitations.yaml attache au profil. Périmètre « matieres » (ENS, RG-40) : le
  // document n'est lisible que si ses paramètres le placent dans les matières de l'enseignant ; ce qui ne peut pas
  // être prouvé ne se lit pas. Renvoie le droit manquant, ou null. Le droit exigé en plus d'un document confidentiel
  // (DA-42) est contrôlé au téléchargement, auteur compris.
  private async refusLecture(doc: DocumentEdite, lecture: LecturePerimetre): Promise<RefusLecture | null> {
    if (doc.editeParId === contexteCourant()?.utilisateurId) return null;
    if (!estTypeDisponible(doc.type)) return this.peut('F-44', 'L') ? null : { fonction: 'F-44', niveau: 'L' };
    const fonction = fonctionLecture(TYPES[doc.type]);
    if (!this.peut(fonction, 'L')) return { fonction, niveau: 'L' };
    const perimetres = this.habilitations.perimetres(this.profils(), fonction, 'L');
    if (perimetres === null) return null;
    if (perimetres.has('matieres') && (await this.dansMatieres(doc.type, doc.parametres, lecture))) return null;
    return { fonction, niveau: 'L', perimetre: [...perimetres][0] ?? 'matieres' };
  }

  // Les paramètres du document le placent-ils dans les matières de l'enseignant ? PV des notes : la matière, ou
  // toutes les matières de l'UE ; notes de TD : la matière ; document d'une épreuve (feuille de présence, listes de
  // contrôle) : toutes les matières de même code au semestre de l'année de sa session ; listes d'étudiants : chaque
  // formation retenue par les filtres (année, formation, niveau, spécialité ; sans année, celles de toutes les
  // années) contient une de ses matières. Tout autre document : non.
  private dansMatieres(type: TypeEditionDisponible, valeur: unknown, lecture: LecturePerimetre): Promise<boolean> {
    const p = (valeur ?? {}) as Record<string, unknown>;
    const cle = JSON.stringify([type, p]);
    let verdict = lecture.verdicts.get(cle);
    if (!verdict) {
      verdict = this.evaluerPerimetre(type, p, lecture);
      lecture.verdicts.set(cle, verdict);
    }
    return verdict;
  }

  private async evaluerPerimetre(
    type: TypeEditionDisponible,
    p: Record<string, unknown>,
    lecture: LecturePerimetre,
  ): Promise<boolean> {
    const db = this.prisma.client;
    const texte = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
    lecture.matieres ??= matieresAffectees(db, contexteCourant()!.utilisateurId!);
    const matieres = await lecture.matieres;
    if (!matieres.size) return false;
    if (type === 'RESULTATS_MATIERE' || type === 'NOTES_TD' || type === 'PV_NOTES_TD') {
      const matiere = texte(p.matiere);
      if (matiere) return matieres.has(matiere);
      const ue = type === 'NOTES_TD' ? undefined : texte(p.ue);
      if (!ue) return false;
      const deLue = await db.matiere.findMany({ where: { ueId: ue }, select: { id: true } });
      return deLue.length > 0 && deLue.every((m) => matieres.has(m.id));
    }
    const epreuve = texte(p.epreuve);
    if (epreuve) {
      const e = await db.epreuve.findUnique({
        where: { id: epreuve },
        select: { codeMatiere: true, session: { select: { anneeId: true, semestre: true } } },
      });
      if (!e) return false;
      const memeCode = await db.matiere.findMany({
        where: { code: e.codeMatiere, ue: { semestre: e.session.semestre, formation: { anneeId: e.session.anneeId } } },
        select: { id: true },
      });
      return memeCode.length > 0 && memeCode.every((m) => matieres.has(m.id));
    }
    if (type === 'LISTE_ETUDIANTS' || type === 'LISTE_AUTORISES' || type === 'LISTE_PAIEMENTS') {
      lecture.formations ??= db.matiere
        .findMany({ where: { id: { in: [...matieres] } }, select: { ue: { select: { formationId: true } } } })
        .then((l) => new Set(l.map((m) => m.ue.formationId)));
      const permises = await lecture.formations;
      const [annee, formation, niveau, specialite] = [p.annee, p.formation, p.niveau, p.specialite].map(texte);
      const retenues = await db.formation.findMany({
        where: {
          ...(annee ? { anneeId: annee } : {}),
          ...(formation ? { id: formation } : {}),
          ...(niveau ? { niveau: { code: niveau } } : {}),
          ...(specialite ? (specialite === '-' ? { specialiteId: null } : { specialite: { code: specialite } }) : {}),
        },
        select: { id: true },
      });
      return retenues.length > 0 && retenues.every((f) => permises.has(f.id));
    }
    return false;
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
