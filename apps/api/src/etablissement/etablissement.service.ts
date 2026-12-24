// Identité de l'établissement (É-21, I1-05, F-57 ; invariant 9) : versions successives de l'en-tête, des logos,
// du pied de page et des signataires de tous les documents. Circuit : brouillon (GS, modifiable) → soumise (GS)
// → validée (RF) ; une demande de correction de l'établissement (RG-57, F-77) renvoie la version soumise en brouillon. Une version validée entre en vigueur à sa date d'effet ; une seule est en vigueur (C8), les
// autres restent dans l'historique : un document archivé garde la version utilisée (DocumentEdite.etablissementId).
// Chaque écriture est journalisée dans sa transaction (invariant 2) et vérifie la version lue (invariant 10).
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import {
  ElementsPiedSchema,
  FichierLogoSchema,
  type Apercu,
  type ApercuRequete,
  type EntetePublic,
  type EtablissementSaisie,
  type EtablissementVersion,
  type LogoDepose,
} from '@fseg/contrats';
import { type Etablissement, Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { CONFIG, type Config } from '../config/config.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lireDimensions } from './image.js';

type Tx = Prisma.TransactionClient;

export const URL_LOGOS = '/api/v1/etablissement/logos/';
// É-21 : 300 × 300 pixels au moins pour une impression nette.
const COTE_MIN_LOGO = 300;

const ELEMENTS = ['pagination', 'dateEdition', 'referenceCalcul', 'versionEntete', 'empreinte'] as const;

const aucuneVersion = () => new ErreurApi(404, 'INTROUVABLE', { cle: 'erreurs.etablissement.aucuneVersion' });
const urlLogo = (fichier: string | null) => (fichier ? `${URL_LOGOS}${fichier}` : null);

@Injectable()
export class EtablissementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(CONFIG) private readonly config: Config,
    private readonly habilitations: HabilitationsService,
  ) {}

  private get dossierLogos(): string {
    return join(this.config.CHEMIN_STOCKAGE, 'etablissement');
  }

  // ── Lecture

  async enVigueur(): Promise<EtablissementVersion> {
    const v = await this.versionEnVigueur();
    if (!v) throw aucuneVersion();
    return (await this.vues([v]))[0]!;
  }

  async versions(): Promise<EtablissementVersion[]> {
    await this.basculer();
    return this.vues(await this.prisma.client.etablissement.findMany({ orderBy: { numero: 'desc' } }));
  }

  // Page de connexion (É-01) : l'identité seulement, sans auteur, validation ni pied de page.
  async entetePublic(): Promise<EntetePublic> {
    const v = await this.versionEnVigueur();
    if (!v) throw aucuneVersion();
    return {
      nomUniversiteFr: v.nomUniversiteFr,
      nomUniversiteEn: v.nomUniversiteEn,
      nomFaculteFr: v.nomFaculteFr,
      nomFaculteEn: v.nomFaculteEn,
      sigleUniversite: v.sigleUniversite,
      sigleFaculte: v.sigleFaculte,
      lignesEnteteFr: v.lignesEnteteFr as string[],
      lignesEnteteEn: v.lignesEnteteEn as string[],
      disposition: v.disposition,
      logos: this.logos(v.logoCentreChemin, v.logoCentreSecondChemin, v.logoGaucheChemin, v.logoDroitChemin),
    };
  }

  // Données de l'aperçu d'un document (É-21 critères 9 et 10) : en-tête, signataires, pied commun, mention et
  // éléments automatiques du type choisi, tels qu'un gabarit les recevra (invariant 9). Aucune écriture.
  apercu(r: ApercuRequete): Apercu {
    const c = r.contenu;
    return {
      typeDocument: r.typeDocument,
      entete: {
        disposition: c.disposition,
        lignesFr: c.lignesEnteteFr,
        lignesEn: c.lignesEnteteEn,
        coordonnees: c.coordonneesEntete,
        logos: this.logos(c.logoCentre, c.logoCentreSecond, c.logoGauche, c.logoDroit),
      },
      signataires: c.signataires[r.typeDocument] ?? [],
      pied: {
        disposition: c.dispositionPied,
        lignesFr: c.lignesPiedFr,
        lignesEn: c.lignesPiedEn,
        mention: c.mentionsPiedParType[r.typeDocument] ?? null,
        elements: ELEMENTS.filter((e) => c.elementsPied[e].actif).map((e) => ({
          element: e,
          position: c.elementsPied[e].position,
        })),
      },
    };
  }

  // ── Circuit des versions

  async creer(d: EtablissementSaisie): Promise<EtablissementVersion> {
    this.controler(d);
    const cree = await this.prisma.client.$transaction(async (tx) => {
      const { _max } = await tx.etablissement.aggregate({ _max: { numero: true } });
      const v = await tx.etablissement.create({
        data: {
          ...this.donnees(d),
          numero: (_max.numero ?? 0) + 1,
          origineTraductions: {},
          creeParId: contexteCourant()!.utilisateurId!,
        },
      });
      await this.audit.ecrire(tx, {
        action: 'ETABLISSEMENT_BROUILLON_CREE',
        objet: 'Etablissement',
        objetId: v.id,
        nouvelleValeur: { numero: v.numero, dateEffet: v.dateEffet.toISOString() },
      });
      return v;
    });
    return (await this.vues([cree]))[0]!;
  }

  // Le contenu complet du formulaire remplace celui du brouillon ; seuls les brouillons se modifient.
  async modifier(id: string, d: EtablissementSaisie & { version: number }): Promise<EtablissementVersion> {
    this.controler(d);
    const v = await this.changer(id, d.version, 'ETABLISSEMENT_BROUILLON_MODIFIE', 'BROUILLON', (avant) => {
      const donnees = this.donnees(d);
      const modifies = Object.keys(donnees).filter(
        (k) => JSON.stringify(avant[k as keyof Etablissement]) !== JSON.stringify(donnees[k as keyof typeof donnees]),
      );
      return { donnees, journal: { champs: modifies } };
    });
    return (await this.vues([v]))[0]!;
  }

  async soumettre(id: string, version?: number): Promise<EtablissementVersion> {
    const v = await this.changer(id, version, 'ETABLISSEMENT_SOUMIS', 'BROUILLON', (avant) => {
      this.controlerDateEffet(avant.dateEffet);
      return { donnees: { statut: 'SOUMISE', soumiseLe: new Date() }, journal: { statut: 'SOUMISE' } };
    });
    return (await this.vues([v]))[0]!;
  }

  // Validation par le responsable de la faculté : en vigueur aussitôt si la date d'effet est arrivée, sinon à la
  // première lecture qui suit la date d'effet (bascule journalisée).
  async valider(id: string, version?: number): Promise<EtablissementVersion> {
    const v = await this.changer(
      id,
      version,
      'ETABLISSEMENT_VALIDE',
      'SOUMISE',
      () => ({
        donnees: { statut: 'VALIDEE', valideParId: contexteCourant()!.utilisateurId!, valideLe: new Date() },
        journal: { statut: 'VALIDEE' },
      }),
      async (tx, apres) => {
        // Quatre yeux (F-57) : pas par celui qui a créé, modifié ou soumis la version (la transaction est annulée).
        this.habilitations.exigerAutreAuteur('F-57', [
          apres.creeParId,
          ...(await this.audit.auteurs(tx, 'Etablissement', id, [
            'ETABLISSEMENT_BROUILLON_MODIFIE',
            'ETABLISSEMENT_SOUMIS',
          ])),
        ]);
        if (apres.dateEffet <= new Date()) await this.mettreEnVigueur(tx, apres, 'VALIDATION');
      },
    );
    return (await this.vues([v]))[0]!;
  }

  // Dépôt d'une demande de correction de l'établissement (RG-57, F-77 E), dans sa transaction : la version soumise
  // redevient un brouillon que la scolarité corrige et soumet de nouveau ; elle garde la demande, montrée sur É-21.
  // Aucun document ne change. Sans version soumise, la demande vise la version en vigueur : rien ne bouge ici.
  async renvoyerSoumise(tx: Tx, demande: { id: string; numero: string; motif: string }): Promise<number[]> {
    const soumises = await tx.etablissement.findMany({ where: { statut: 'SOUMISE' } });
    for (const v of soumises) {
      const n = await tx.etablissement.updateMany({
        where: { id: v.id, version: v.version, statut: 'SOUMISE' },
        data: { statut: 'BROUILLON', soumiseLe: null, renvoiDemandeId: demande.id, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, {
        action: 'ETABLISSEMENT_RENVOYE',
        objet: 'Etablissement',
        objetId: v.id,
        ancienneValeur: { numero: v.numero, statut: 'SOUMISE' },
        nouvelleValeur: { numero: v.numero, statut: 'BROUILLON', demande: demande.numero },
        motif: demande.motif,
      });
    }
    return soumises.map((v) => v.numero);
  }

  // ── Logos

  // PNG ou JPEG (reconnu par son contenu), 2 Mo au plus (limite du dépôt), 300 × 300 pixels au moins (É-21
  // critère 3). Rangé sous CHEMIN_STOCKAGE/etablissement/, nommé par un identifiant aléatoire.
  async deposerLogo(fichier: { originalname: string; buffer: Buffer } | undefined): Promise<LogoDepose> {
    if (!fichier) throw erreurs.regleMetier('erreurs.etablissement.logoAbsent', undefined, 'fichier');
    const image = lireDimensions(fichier.buffer);
    if (!image) throw erreurs.regleMetier('erreurs.etablissement.logoFormat', undefined, 'fichier');
    const { largeur, hauteur } = image;
    if (largeur < COTE_MIN_LOGO || hauteur < COTE_MIN_LOGO)
      throw erreurs.regleMetier('erreurs.etablissement.logoTropPetit', { largeur, hauteur }, 'fichier');
    const nom = `${randomUUID()}.${image.format}`;
    await mkdir(this.dossierLogos, { recursive: true });
    await writeFile(join(this.dossierLogos, nom), fichier.buffer);
    await this.audit.ecrireSeul({
      action: 'LOGO_DEPOSE',
      objet: 'Etablissement',
      objetId: nom,
      nouvelleValeur: {
        fichier: nom,
        nomOrigine: fichier.originalname,
        largeur,
        hauteur,
        taille: fichier.buffer.length,
        empreinte: createHash('sha256').update(fichier.buffer).digest('hex'),
      },
    });
    return { fichier: nom, url: urlLogo(nom)!, largeur, hauteur };
  }

  // Lecture d'un logo par son nom : seul un nom produit par deposerLogo est accepté (aucun chemin).
  async lireLogo(fichier: string): Promise<{ contenu: Buffer; type: string }> {
    if (!FichierLogoSchema.safeParse(fichier).success) throw erreurs.introuvable({ objet: 'Logo' });
    try {
      const contenu = await readFile(join(this.dossierLogos, fichier));
      return { contenu, type: fichier.endsWith('.png') ? 'image/png' : 'image/jpeg' };
    } catch {
      throw erreurs.introuvable({ objet: 'Logo' });
    }
  }

  // ── Outils

  // Date d'effet au plus tôt aujourd'hui ; logos cités déjà déposés.
  private controler(d: EtablissementSaisie): void {
    this.controlerDateEffet(d.dateEffet);
    for (const [champ, logo] of Object.entries({
      logoCentre: d.logoCentre,
      logoCentreSecond: d.logoCentreSecond,
      logoGauche: d.logoGauche,
      logoDroit: d.logoDroit,
    })) {
      if (logo && !existsSync(join(this.dossierLogos, logo)))
        throw erreurs.regleMetier('erreurs.etablissement.logoInconnu', undefined, champ);
    }
  }

  private controlerDateEffet(date: Date): void {
    const debutDuJour = new Date();
    debutDuJour.setHours(0, 0, 0, 0);
    if (date < debutDuJour) throw erreurs.regleMetier('erreurs.etablissement.dateEffetPassee', undefined, 'dateEffet');
  }

  private donnees(d: EtablissementSaisie) {
    return {
      langueSaisie: d.langueSaisie === 'en' ? ('EN' as const) : ('FR' as const),
      nomUniversiteFr: d.nomUniversiteFr,
      nomUniversiteEn: d.nomUniversiteEn,
      nomFaculteFr: d.nomFaculteFr,
      nomFaculteEn: d.nomFaculteEn,
      sigleUniversite: d.sigleUniversite,
      sigleFaculte: d.sigleFaculte,
      lignesEnteteFr: d.lignesEnteteFr,
      lignesEnteteEn: d.lignesEnteteEn,
      disposition: d.disposition,
      logoCentreChemin: d.logoCentre,
      logoCentreSecondChemin: d.logoCentreSecond,
      logoGaucheChemin: d.logoGauche,
      logoDroitChemin: d.logoDroit,
      coordonneesEntete: d.coordonneesEntete,
      lignesPiedFr: d.lignesPiedFr,
      lignesPiedEn: d.lignesPiedEn,
      dispositionPied: d.dispositionPied,
      mentionsPiedParType: d.mentionsPiedParType,
      elementsPied: d.elementsPied,
      signataires: d.signataires as Prisma.InputJsonValue,
      dateEffet: d.dateEffet,
    };
  }

  // Transition d'une version dans l'état attendu, conditionnée par la version lue (invariant 10).
  private async changer(
    id: string,
    version: number | undefined,
    action: string,
    etatAttendu: 'BROUILLON' | 'SOUMISE',
    calculer: (avant: Etablissement) => { donnees: Prisma.EtablissementUpdateManyMutationInput; journal: object },
    ensuite?: (tx: Tx, apres: Etablissement) => Promise<void>,
  ): Promise<Etablissement> {
    return this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.etablissement.findUnique({ where: { id } });
      if (!avant) throw erreurs.introuvable({ objet: 'Etablissement' });
      if (version !== undefined && version !== avant.version) throw erreurs.versionPerimee();
      if (avant.statut !== etatAttendu) throw erreurs.etatInvalide({ statut: avant.statut });
      const { donnees, journal } = calculer(avant);
      const n = await tx.etablissement.updateMany({
        where: { id, version: avant.version },
        data: { ...donnees, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      const apres = await tx.etablissement.findUniqueOrThrow({ where: { id } });
      await this.audit.ecrire(tx, {
        action,
        objet: 'Etablissement',
        objetId: id,
        ancienneValeur: { numero: avant.numero, statut: avant.statut },
        nouvelleValeur: { numero: apres.numero, ...journal },
      });
      if (ensuite) await ensuite(tx, apres);
      return tx.etablissement.findUniqueOrThrow({ where: { id } });
    });
  }

  private async versionEnVigueur(): Promise<Etablissement | null> {
    await this.basculer();
    return this.prisma.client.etablissement.findFirst({ where: { enVigueur: true } });
  }

  // La version validée dont la date d'effet est arrivée (la plus récente par date d'effet, puis par numéro)
  // remplace la version en vigueur. Deux lectures simultanées : l'index C8 n'en laisse passer qu'une.
  private async basculer(): Promise<void> {
    const candidate = await this.prisma.client.etablissement.findFirst({
      where: { statut: 'VALIDEE', dateEffet: { lte: new Date() } },
      orderBy: [{ dateEffet: 'desc' }, { numero: 'desc' }],
    });
    if (!candidate || candidate.enVigueur) return;
    try {
      await this.prisma.client.$transaction((tx) => this.mettreEnVigueur(tx, candidate, 'DATE_EFFET_ATTEINTE'));
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
  }

  private async mettreEnVigueur(tx: Tx, v: Etablissement, motif: string): Promise<void> {
    const precedente = await tx.etablissement.findFirst({ where: { enVigueur: true } });
    await tx.etablissement.updateMany({ where: { enVigueur: true }, data: { enVigueur: false } });
    await tx.etablissement.update({ where: { id: v.id }, data: { enVigueur: true } });
    await this.audit.ecrire(tx, {
      action: 'ETABLISSEMENT_EN_VIGUEUR',
      objet: 'Etablissement',
      objetId: v.id,
      ancienneValeur: { numero: precedente?.numero ?? null },
      nouvelleValeur: { numero: v.numero, dateEffet: v.dateEffet.toISOString() },
      motif,
      // Bascule à la date d'effet : opération du système, pas de la personne dont la lecture l'a déclenchée.
      ...(motif === 'DATE_EFFET_ATTEINTE' ? { utilisateurId: null } : {}),
    });
  }

  private logos(centre: string | null, centreSecond: string | null, gauche: string | null, droit: string | null) {
    return {
      centre: urlLogo(centre),
      centreSecond: urlLogo(centreSecond),
      gauche: urlLogo(gauche),
      droit: urlLogo(droit),
    };
  }

  // Forme de l'API, avec le nom de l'auteur et du valideur, et la demande de correction qui a renvoyé la version.
  private async vues(lignes: Etablissement[]): Promise<EtablissementVersion[]> {
    const demandeIds = lignes.map((l) => l.renvoiDemandeId).filter((x): x is string => !!x);
    const demandes = new Map(
      (demandeIds.length
        ? await this.prisma.client.demandeCorrection.findMany({ where: { id: { in: demandeIds } } })
        : []
      ).map((d) => [d.id, d]),
    );
    const ids = [
      ...new Set(
        [
          ...lignes.flatMap((l) => [l.creeParId, l.valideParId]),
          ...[...demandes.values()].map((d) => d.demandeParId),
        ].filter((x): x is string => !!x),
      ),
    ];
    const noms = new Map(
      (await this.prisma.client.utilisateur.findMany({ where: { id: { in: ids } } })).map((u) => [
        u.id,
        `${u.prenoms} ${u.nom}`.trim(),
      ]),
    );
    const nom = (id: string) => noms.get(id) ?? id;
    const renvoi = (
      d: { id: string; numero: string; motif: string; demandeParId: string; demandeLe: Date } | undefined,
    ) =>
      d
        ? { demandeId: d.id, numero: d.numero, motif: d.motif, par: nom(d.demandeParId), le: d.demandeLe.toISOString() }
        : null;
    return lignes.map((v) => {
      const elements = ElementsPiedSchema.safeParse(v.elementsPied);
      return {
        id: v.id,
        numero: v.numero,
        version: v.version,
        statut: v.statut,
        enVigueur: v.enVigueur,
        langueSaisie: v.langueSaisie === 'EN' ? 'en' : 'fr',
        nomUniversiteFr: v.nomUniversiteFr,
        nomUniversiteEn: v.nomUniversiteEn,
        nomFaculteFr: v.nomFaculteFr,
        nomFaculteEn: v.nomFaculteEn,
        sigleUniversite: v.sigleUniversite,
        sigleFaculte: v.sigleFaculte,
        lignesEnteteFr: v.lignesEnteteFr as string[],
        lignesEnteteEn: v.lignesEnteteEn as string[],
        disposition: v.disposition,
        logoCentre: v.logoCentreChemin,
        logoCentreSecond: v.logoCentreSecondChemin,
        logoGauche: v.logoGaucheChemin,
        logoDroit: v.logoDroitChemin,
        coordonneesEntete: v.coordonneesEntete,
        lignesPiedFr: v.lignesPiedFr as string[],
        lignesPiedEn: v.lignesPiedEn as string[],
        dispositionPied: v.dispositionPied,
        mentionsPiedParType: v.mentionsPiedParType as EtablissementVersion['mentionsPiedParType'],
        // Format antérieur illisible : valeurs par défaut de la maquette (la migration a converti les versions existantes).
        elementsPied: elements.success ? elements.data : ElementsPiedSchema.parse({}),
        signataires: v.signataires as EtablissementVersion['signataires'],
        dateEffet: v.dateEffet.toISOString(),
        creePar: nom(v.creeParId),
        creeLe: v.creeLe.toISOString(),
        soumiseLe: v.soumiseLe?.toISOString() ?? null,
        validePar: v.valideParId ? nom(v.valideParId) : null,
        valideLe: v.valideLe?.toISOString() ?? null,
        renvoi: renvoi(v.renvoiDemandeId ? demandes.get(v.renvoiDemandeId) : undefined),
      };
    });
  }
}
