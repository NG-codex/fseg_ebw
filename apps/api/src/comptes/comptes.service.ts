// Comptes et profils (É-20, I1-04 ; F-52, F-53 ; RG-46, RG-50, partie 86). Chaque écriture est journalisée dans
// sa transaction (invariant 2) ; jamais de mot de passe au journal ni dans la base (seulement son hachage).
// Aucun code de profil n'est écrit ici (invariant 11) : incompatibilités, conditions, profils composés, profils à
// valider et mode de séparation viennent de habilitations.yaml ; « administrateur » = compte actif qui détient
// F-52 E par un profil en vigueur.
import { Injectable } from '@nestjs/common';
import type {
  AffectationDemande,
  AffectationSignalee,
  AffectationVue,
  Compte,
  CompteCree,
  CompteCreation,
  CompteModification,
  ComptesRequete,
  HabilitationsVue,
  SuppressionCompte,
} from '@fseg/contrats';
import { type AffectationRole, Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { type RoleAffecte, SessionsService } from '../auth/sessions.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { type ErreurApi, erreurs } from '../commun/erreurs.js';
import { existeCle } from '../commun/i18n.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { HabilitationsService } from './habilitations.service.js';
import { genererMotDePasseProvisoire, hacherMotDePasse } from './mot-de-passe.js';

type Tx = Prisma.TransactionClient;

const AVEC_ROLES = { roles: { orderBy: { creeLe: 'asc' } } } satisfies Prisma.UtilisateurInclude;
type UtilisateurAvecRoles = Prisma.UtilisateurGetPayload<{ include: typeof AVEC_ROLES }>;

// Lignes du journal qui ne prouvent pas qu'un compte a servi : tentatives de connexion échouées ou refusées.
const ACTIONS_SANS_USAGE = ['CONNEXION_ECHOUEE', 'CONNEXION_REFUSEE', 'COMPTE_BLOQUE'];

type CumulVue = Compte['cumuls'][number];

const iso = (d: Date | null) => d?.toISOString() ?? null;

@Injectable()
export class ComptesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
    private readonly sessions: SessionsService,
  ) {}

  private get auteurId(): string {
    return contexteCourant()!.utilisateurId!;
  }

  // ── Lecture

  async lister(f: ComptesRequete): Promise<Compte[]> {
    const maintenant = new Date();
    const conditions: Prisma.UtilisateurWhereInput[] = [
      // Les comptes supprimés n'apparaissent qu'avec leur filtre (RG-46).
      { statut: f.statut === 'SUPPRIME' ? 'SUPPRIME' : { not: 'SUPPRIME' } },
    ];
    if (f.statut === 'ACTIF' || f.statut === 'DESACTIVE') conditions.push({ statut: f.statut });
    if (f.statut === 'BLOQUE') conditions.push({ bloqueJusqua: { gt: maintenant } });
    if (f.q) {
      const contient = { contains: f.q, mode: 'insensitive' as const };
      conditions.push({ OR: [{ identifiant: contient }, { nom: contient }, { prenoms: contient }] });
    }
    if (f.profil) conditions.push({ roles: { some: { profil: f.profil, actif: true } } });
    if (f.sansConnexionDepuis) {
      const limite = new Date(maintenant.getTime() - f.sansConnexionDepuis * 86_400_000);
      conditions.push({ OR: [{ derniereConnexion: null }, { derniereConnexion: { lt: limite } }] });
    }
    const lignes = await this.prisma.client.utilisateur.findMany({
      where: { AND: conditions },
      include: AVEC_ROLES,
      orderBy: { identifiant: 'asc' },
    });
    const admins = await this.administrateursActifs();
    return lignes.map((u) => this.vue(u, admins));
  }

  async consulter(id: string): Promise<Compte> {
    const u = await this.charger(this.prisma.client, id);
    const [admins, operations] = await Promise.all([
      this.administrateursActifs(),
      this.operations(this.prisma.client, id),
    ]);
    return { ...this.vue(u, admins), operationsJournal: operations, jamaisUtilise: this.jamaisUtilise(u, operations) };
  }

  // Affectations qui attendent le responsable de la faculté (RE, SJ à valider) ou qui lui sont signalées
  // (dérogation d'un cumul sous condition, cumul incompatible permis en équipe réduite).
  async listerSignalees(): Promise<AffectationSignalee[]> {
    const lignes = await this.prisma.client.affectationRole.findMany({
      where: { actif: true, utilisateur: { statut: { not: 'SUPPRIME' } } },
      include: { utilisateur: { include: { roles: { where: { actif: true } } } } },
      orderBy: { creeLe: 'asc' },
    });
    return lignes
      .map((r) => {
        const cumuls = this.cumuls(this.ordonner(r.utilisateur.roles).map((x) => x.profil)).filter((c) =>
          c.profils.includes(r.profil),
        );
        const { utilisateur: u } = r;
        return {
          ...this.vueAffectation(r),
          utilisateur: { id: u.id, identifiant: u.identifiant, nom: u.nom, prenoms: u.prenoms },
          cumuls,
        };
      })
      .filter((a) => a.enAttenteValidation || a.derogation !== null || a.cumuls.length > 0);
  }

  // Profils, libellés, droits et règles de cumul, tels que les définit habilitations.yaml (É-20 critère 5).
  habilitationsVue(): HabilitationsVue {
    const h = this.habilitations;
    return {
      modeSeparation: h.modeSeparation,
      profils: h.profils.map((code) => ({
        code,
        libelle: h.libelle(code, 'FR'),
        libelleEn: h.libelle(code, 'EN'),
        aValider: h.aValider(code),
        droits: h.droitsDuProfil(code).map((d) => ({ ...d, libelle: h.libelleFonction(d.fonction) })),
      })),
      profilsComposes: Object.entries(h.profilsComposes()).map(([code, profils]) => ({
        code,
        libelle: h.libelle(code, 'FR'),
        libelleEn: h.libelle(code, 'EN'),
        profils,
      })),
      incompatibilites: h.incompatibilites(),
      cumulsAValider: h.incompatibilites().filter(([a, b]) => h.approbationRequise(a, b)),
      sousCondition: h.sousCondition(),
    };
  }

  // ── Création et modification (F-52 E)

  // Le mot de passe provisoire n'est renvoyé qu'ici, une seule fois ; seul son hachage est enregistré.
  async creer(d: CompteCreation): Promise<CompteCree> {
    const motDePasseProvisoire = genererMotDePasseProvisoire();
    const motDePasseHash = await hacherMotDePasse(motDePasseProvisoire);
    let id: string;
    try {
      id = await this.prisma.client.$transaction(async (tx) => {
        // Un identifiant existant, même d'un compte supprimé, n'est jamais réattribué (RG-46).
        if (await tx.utilisateur.findUnique({ where: { identifiant: d.identifiant } }))
          throw erreurs.identifiantDejaUtilise();
        // Au moins un profil à la création (UC-09, point 10.1-a) : sans profil, le compte ne peut pas se connecter.
        if (d.profils.length === 0) throw erreurs.regleMetier('erreurs.compte.profilRequis', undefined, 'profils');
        const u = await tx.utilisateur.create({
          data: {
            identifiant: d.identifiant,
            nom: d.nom,
            prenoms: d.prenoms,
            courriel: d.courriel ?? null,
            telephone: d.telephone ?? null,
            langue: d.langue === 'en' ? 'EN' : 'FR',
            motDePasseHash,
            doitChangerMotDePasse: true,
          },
        });
        await this.audit.ecrire(tx, {
          action: 'COMPTE_CREE',
          objet: 'Utilisateur',
          objetId: u.id,
          nouvelleValeur: { identifiant: u.identifiant, nom: u.nom, prenoms: u.prenoms, langue: u.langue },
        });
        for (const a of d.profils) await this.affecterDans(tx, u.id, a);
        return u.id;
      });
    } catch (e) {
      // Deux créations simultanées du même identifiant : la contrainte d'unicité tranche.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw erreurs.identifiantDejaUtilise();
      throw e;
    }
    return { compte: await this.consulter(id), motDePasseProvisoire };
  }

  async modifier(id: string, d: CompteModification): Promise<Compte> {
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await this.charger(tx, id);
      if (avant.statut === 'SUPPRIME') throw erreurs.etatInvalide({ statut: avant.statut });
      const donnees: Prisma.UtilisateurUpdateManyMutationInput = {
        ...(d.nom !== undefined ? { nom: d.nom } : {}),
        ...(d.prenoms !== undefined ? { prenoms: d.prenoms } : {}),
        ...(d.courriel !== undefined ? { courriel: d.courriel } : {}),
        ...(d.telephone !== undefined ? { telephone: d.telephone } : {}),
        ...(d.langue !== undefined ? { langue: d.langue === 'en' ? 'EN' : 'FR' } : {}),
      };
      await this.mettreAJour(tx, avant, d.version, donnees);
      const anciens = Object.fromEntries(Object.keys(donnees).map((k) => [k, avant[k as keyof typeof avant]]));
      await this.audit.ecrire(tx, {
        action: 'COMPTE_MODIFIE',
        objet: 'Utilisateur',
        objetId: id,
        ancienneValeur: anciens,
        nouvelleValeur: donnees,
      });
    });
    return this.consulter(id);
  }

  // ── Cycle de vie (RG-46)

  desactiver(id: string, motif: string, version?: number): Promise<Compte> {
    return this.changerStatut(id, version, motif, { de: 'ACTIF', vers: 'DESACTIVE', action: 'COMPTE_DESACTIVE' });
  }

  activer(id: string, motif: string, version?: number): Promise<Compte> {
    return this.changerStatut(id, version, motif, { de: 'DESACTIVE', vers: 'ACTIF', action: 'COMPTE_ACTIVE' });
  }

  // Nouveau mot de passe provisoire, renvoyé une seule fois ; les sessions ouvertes du compte sont fermées.
  async reinitialiserMotDePasse(id: string): Promise<{ motDePasseProvisoire: string }> {
    const motDePasseProvisoire = genererMotDePasseProvisoire();
    const motDePasseHash = await hacherMotDePasse(motDePasseProvisoire);
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await this.charger(tx, id);
      if (avant.statut === 'SUPPRIME') throw erreurs.etatInvalide({ statut: avant.statut });
      await this.mettreAJour(tx, avant, undefined, { motDePasseHash, doitChangerMotDePasse: true, echecsConnexion: 0 });
      await this.sessions.fermerToutes(tx, id, 'MOT_DE_PASSE_REINITIALISE');
      await this.audit.ecrire(tx, { action: 'MOT_DE_PASSE_REINITIALISE', objet: 'Utilisateur', objetId: id }); // jamais la valeur
    });
    return { motDePasseProvisoire };
  }

  // Lève le blocage posé après des échecs de connexion (É-01), sans attendre sa fin.
  async debloquer(id: string): Promise<Compte> {
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await this.charger(tx, id);
      if (!avant.bloqueJusqua || avant.bloqueJusqua <= new Date()) throw erreurs.etatInvalide({ statut: avant.statut });
      await this.mettreAJour(tx, avant, undefined, { bloqueJusqua: null, echecsConnexion: 0 });
      await this.audit.ecrire(tx, {
        action: 'COMPTE_DEBLOQUE',
        objet: 'Utilisateur',
        objetId: id,
        ancienneValeur: { bloqueJusqua: avant.bloqueJusqua.toISOString() },
      });
    });
    return this.consulter(id);
  }

  // RG-46 (2) : un compte qui n'a jamais servi est effacé avec ses profils ; sinon suppression logique et
  // irréversible (statut SUPPRIME, courriel et téléphone effacés, profils clos, identifiant jamais réattribué).
  async supprimer(id: string, d: SuppressionCompte): Promise<{ effacement: 'PHYSIQUE' | 'LOGIQUE' }> {
    return this.prisma.client.$transaction(async (tx) => {
      const avant = await this.charger(tx, id);
      if (d.version !== undefined && d.version !== avant.version) throw erreurs.versionPerimee();
      await this.gardeFous(tx, avant);
      if (avant.statut === 'SUPPRIME') throw erreurs.etatInvalide({ statut: avant.statut });
      if (d.confirmationIdentifiant !== avant.identifiant)
        throw erreurs.regleMetier('erreurs.compte.confirmationIdentifiant', undefined, 'confirmationIdentifiant');
      // A CONFIRMER (RG-46 (3)) : refuser la suppression d'un compte qui détient RE ou SJ sur une session d'examen
      // non verrouillée (la désactivation suffit). Les sessions d'examen arrivent avec l'incrément 2 (I2-01) ;
      // le contrôle s'ajoutera ici, sur le droit F-xx concerné et non sur le code du profil.
      const profils = avant.roles.filter((r) => r.actif).map((r) => r.profil);
      if (this.jamaisUtilise(avant, await this.operations(tx, id))) {
        await tx.affectationRole.deleteMany({ where: { utilisateurId: id } });
        await tx.sessionConnexion.deleteMany({ where: { utilisateurId: id } });
        await tx.utilisateur.delete({ where: { id } });
        await this.audit.ecrire(tx, {
          action: 'COMPTE_EFFACE',
          objet: 'Utilisateur',
          objetId: id,
          ancienneValeur: { identifiant: avant.identifiant, nom: avant.nom, prenoms: avant.prenoms, profils },
          motif: d.motif,
        });
        return { effacement: 'PHYSIQUE' as const };
      }
      const maintenant = new Date();
      await this.mettreAJour(tx, avant, undefined, {
        statut: 'SUPPRIME',
        courriel: null,
        telephone: null,
        statutMotif: d.motif,
        statutLe: maintenant,
        statutParId: this.auteurId,
      });
      await tx.affectationRole.updateMany({
        where: { utilisateurId: id, actif: true },
        data: { actif: false, valideAu: maintenant },
      });
      await this.sessions.fermerToutes(tx, id, 'COMPTE_SUPPRIME');
      await this.audit.ecrire(tx, {
        action: 'COMPTE_SUPPRIME',
        objet: 'Utilisateur',
        objetId: id,
        ancienneValeur: { statut: avant.statut, profils },
        nouvelleValeur: { statut: 'SUPPRIME' },
        motif: d.motif,
      });
      return { effacement: 'LOGIQUE' as const };
    });
  }

  // ── Profils (F-53)

  async affecter(id: string, a: AffectationDemande): Promise<Compte> {
    await this.prisma.client.$transaction(async (tx) => {
      const u = await this.charger(tx, id);
      if (u.statut === 'SUPPRIME') throw erreurs.etatInvalide({ statut: u.statut });
      await this.affecterDans(tx, id, a);
    });
    return this.consulter(id);
  }

  // Retirer un profil le désactive (actif = false) : l'affectation reste dans l'historique.
  async retirerAffectation(affectationId: string, motif: string): Promise<Compte> {
    const utilisateurId = await this.prisma.client.$transaction(async (tx) => {
      const r = await this.chargerAffectation(tx, affectationId);
      if (!r.actif) throw erreurs.etatInvalide({ actif: false });
      const u = await this.charger(tx, r.utilisateurId);
      const admins = await this.administrateursActifs(tx);
      const restants = u.roles.filter((x) => x.id !== r.id);
      if (admins.has(u.id) && admins.size === 1 && !this.administre(restants)) throw erreurs.dernierAdministrateur();
      await tx.affectationRole.update({ where: { id: r.id }, data: { actif: false } });
      await this.audit.ecrire(tx, {
        action: 'PROFIL_RETIRE',
        objet: 'AffectationRole',
        objetId: r.id,
        ancienneValeur: { utilisateurId: r.utilisateurId, profil: r.profil, actif: true },
        nouvelleValeur: { actif: false },
        motif,
      });
      return r.utilisateurId;
    });
    return this.consulter(utilisateurId);
  }

  // Validation par le responsable de la faculté d'un profil en attente : profil de validation_affectation (RE, SJ),
  // motif facultatif ; cumul incompatible (validation_requise, dérogation du Doyen, DA-64), motif obligatoire,
  // conservé sur l'affectation. Le profil prend effet.
  async validerAffectation(affectationId: string, motif?: string): Promise<Compte> {
    const utilisateurId = await this.prisma.client.$transaction(async (tx) => {
      const r = await this.decisionPossible(tx, affectationId, 'erreurs.compte.validationPropre');
      if (r.validationRequise && !motif)
        throw erreurs.validation({
          champ: 'motif',
          cle: 'erreurs.compte.motifDoyenRequis',
          params: { profil: this.libelle(r.profil) },
        });
      await tx.affectationRole.update({
        where: { id: r.id },
        data: { valideParId: this.auteurId, valideLe: new Date(), motifValidation: motif ?? null },
      });
      await this.audit.ecrire(tx, {
        action: 'PROFIL_VALIDE',
        objet: 'AffectationRole',
        objetId: r.id,
        nouvelleValeur: { utilisateurId: r.utilisateurId, profil: r.profil, derogationDoyen: r.validationRequise },
        motif: motif ?? null,
      });
      return r.utilisateurId;
    });
    return this.consulter(utilisateurId);
  }

  // Refus par le responsable de la faculté d'un profil en attente, motif obligatoire : l'affectation est désactivée
  // (actif = false), jamais effacée ; elle reste dans l'historique du compte.
  async refuserAffectation(affectationId: string, motif: string): Promise<Compte> {
    const utilisateurId = await this.prisma.client.$transaction(async (tx) => {
      const r = await this.decisionPossible(tx, affectationId, 'erreurs.compte.refusPropre');
      await tx.affectationRole.update({ where: { id: r.id }, data: { actif: false } });
      await this.audit.ecrire(tx, {
        action: 'PROFIL_REFUSE',
        objet: 'AffectationRole',
        objetId: r.id,
        ancienneValeur: { utilisateurId: r.utilisateurId, profil: r.profil, actif: true },
        nouvelleValeur: { actif: false, derogationDoyen: r.validationRequise },
        motif,
      });
      return r.utilisateurId;
    });
    return this.consulter(utilisateurId);
  }

  // Affectation sur laquelle le responsable de la faculté peut décider : active et en attente de validation (sinon
  // 409) ; ni son propre profil (422), ni un profil qu'il a lui-même attribué (quatre yeux, F-53, 422).
  private async decisionPossible(tx: Tx, affectationId: string, clePropre: string): Promise<AffectationRole> {
    const r = await this.chargerAffectation(tx, affectationId);
    if (!r.actif || !this.sessions.aValider(r) || r.valideParId !== null)
      throw erreurs.etatInvalide({ actif: r.actif, valide: r.valideParId !== null });
    if (r.utilisateurId === this.auteurId) throw erreurs.regleMetier(clePropre);
    // Quatre yeux (F-53) : pas par celui qui a attribué le profil (l'affectation ne garde pas son auteur : journal).
    this.habilitations.exigerAutreAuteur(
      'F-53',
      await this.audit.auteurs(tx, 'AffectationRole', r.id, ['PROFIL_ATTRIBUE']),
    );
    return r;
  }

  // Contrôle de compatibilité (partie 86, RG-50) puis enregistrement des profils demandés :
  //  - profil inconnu de habilitations.yaml → 422 ; profil composé (AGENT_CISI) → les profils choisis parmi les
  //    siens (`profils`, au moins un ; 400 hors du profil composé ou pour un profil simple), à défaut tous ;
  //  - cumul incompatible : refusé en mode STRICTE (409 PROFILS_INCOMPATIBLES), permis, journalisé et signalé à RF
  //    en mode EQUIPE_REDUITE ; s'il est soumis à la validation de RF (separation.approbation_rf, DA-64), les
  //    profils de la paire attribués par cette demande restent sans effet (validation_requise) jusqu'à la
  //    validation expresse de RF, motif de l'administrateur facultatif ; un profil déjà détenu garde son effet ;
  //  - cumul sous condition : motif de dérogation obligatoire, journalisé et signalé à RF ; les cumuls internes à un
  //    profil composé en sont dispensés (le profil composé est la dérogation, RG-50) ;
  //  - profil de validation_affectation (RE, SJ) : en attente de validation par RF, sans effet jusque-là.
  // Attribution d'un profil dans une transaction ouverte : réutilisée par le paramétrage par fichier (É-27).
  async affecterDans(tx: Tx, utilisateurId: string, a: AffectationDemande): Promise<void> {
    // Nul ne s'attribue un profil, ni par la route ni par le classeur de paramétrage (separation.bloquant_toujours :
    // attribution_a_soi_meme), quel que soit le mode : 409 PROPRE_COMPTE.
    if (utilisateurId === this.auteurId) throw erreurs.propreCompte();
    // Périmètre propre à une affectation (niveaux, filières, matières, sessions) : aucun service ne l'applique encore ;
    // l'enregistrer donnerait l'illusion d'une restriction. Refusé tant que la FSEG n'en a pas fixé les dimensions
    // (seuls s'appliquent les périmètres de habilitations.yaml, ex. ENS : ses matières).
    if (a.perimetre && Object.keys(a.perimetre).length)
      throw erreurs.regleMetier('erreurs.compte.perimetreNonPrisEnCharge', undefined, 'perimetre');
    const h = this.habilitations;
    const compose = Object.hasOwn(h.profilsComposes(), a.profil);
    const codes = this.profilsDemandes(a);
    const existants = (await tx.affectationRole.findMany({ where: { utilisateurId, actif: true } }))
      .map((r) => r.profil)
      .filter((p) => !codes.includes(p));
    const signales: CumulVue[] = [];
    const derogations = new Set<string>(); // profils attribués sur dérogation d'un cumul sous condition
    const enAttente = new Set<string>(); // profils attribués sans effet jusqu'à la validation expresse de RF
    for (const [i, profil] of codes.entries()) {
      for (const autre of [...existants, ...codes.slice(i + 1)]) {
        const cumul = h.cumul(profil, autre);
        if (!cumul) continue;
        const attribueAussi = codes.includes(autre);
        if (cumul.nature === 'INCOMPATIBLE') {
          if (h.modeSeparation === 'STRICTE') throw this.incompatibles(profil, autre);
          if (h.approbationRequise(profil, autre)) {
            enAttente.add(profil);
            if (attribueAussi) enAttente.add(autre);
          }
          signales.push({ profils: [profil, autre], nature: 'INCOMPATIBLE', condition: null });
        } else if (!(compose && attribueAussi)) {
          if (!a.motif)
            throw erreurs.regleMetier(
              'erreurs.compte.derogationRequise',
              { profil: this.libelle(profil), autre: this.libelle(autre), condition: cumul.condition },
              'motif',
            );
          derogations.add(profil);
          signales.push({ profils: [profil, autre], nature: 'SOUS_CONDITION', condition: cumul.condition });
        }
      }
    }
    for (const profil of codes) {
      const derogationDoyen = enAttente.has(profil);
      const donnees = {
        actif: true,
        perimetre: Prisma.DbNull,
        valideDu: a.valideDu ?? null,
        valideAu: a.valideAu ?? null,
        derogation: derogations.has(profil) || derogationDoyen ? (a.motif ?? null) : null,
        validationRequise: derogationDoyen,
        // Une nouvelle attribution (dates, périmètre) d'un profil à valider attend une nouvelle validation.
        valideParId: null,
        valideLe: null,
        motifValidation: null,
      };
      const r = await tx.affectationRole.upsert({
        where: { utilisateurId_profil: { utilisateurId, profil } },
        update: donnees,
        create: { utilisateurId, profil, ...donnees },
      });
      await this.audit.ecrire(tx, {
        action: 'PROFIL_ATTRIBUE',
        objet: 'AffectationRole',
        objetId: r.id,
        nouvelleValeur: {
          utilisateurId,
          profil,
          compose: compose ? a.profil : null,
          // Profils choisis parmi ceux du profil composé (tous, sans choix) : la trace de l'attribution expresse.
          profilsChoisis: compose ? codes : null,
          valideDu: iso(a.valideDu ?? null),
          valideAu: iso(a.valideAu ?? null),
          enAttenteValidation: h.aValider(profil) || derogationDoyen,
          derogationDoyen,
        },
        motif: a.motif ?? null,
      });
    }
    for (const s of signales)
      await this.audit.ecrire(tx, {
        action: 'CUMUL_SIGNALE',
        objet: 'Utilisateur',
        objetId: utilisateurId,
        nouvelleValeur: { ...s, mode: h.modeSeparation, validationDoyen: h.approbationRequise(...s.profils) },
        motif: a.motif ?? null,
      });
  }

  // Profils qu'une demande attribue, dans l'ordre du fichier des habilitations : le profil lui-même, ou ceux du
  // profil composé (les profils choisis, à défaut tous). Profil inconnu : 422 ; choix pour un profil simple ou hors
  // du profil composé : 400.
  private profilsDemandes(a: AffectationDemande): string[] {
    const h = this.habilitations;
    const membres = Object.hasOwn(h.profilsComposes(), a.profil) ? [...new Set(h.profilsComposes()[a.profil])] : null;
    if (!membres && !h.existe(a.profil))
      throw erreurs.regleMetier('erreurs.compte.profilInconnu', { profil: a.profil }, 'profil');
    if (!a.profils) return membres ?? [a.profil];
    if (!membres)
      throw erreurs.validation({
        champ: 'profils',
        cle: 'erreurs.compte.choixSansCompose',
        params: { profil: this.libelle(a.profil) },
      });
    const intrus = a.profils.find((p) => !membres.includes(p));
    if (intrus !== undefined)
      throw erreurs.validation({
        champ: 'profils',
        cle: 'erreurs.compte.choixHorsCompose',
        params: {
          choisi: h.existe(intrus) ? this.libelle(intrus) : intrus,
          profil: this.libelle(a.profil),
          membres: membres.map((m) => this.libelle(m)).join(', '),
        },
      });
    return membres.filter((m) => a.profils!.includes(m));
  }

  // ── Outils

  private incompatibles(a: string, b: string): ErreurApi {
    const precise = [`erreurs.compte.incompatibles.${a}_${b}`, `erreurs.compte.incompatibles.${b}_${a}`].find(
      existeCle,
    );
    return erreurs.profilsIncompatibles(precise ?? 'erreurs.compte.incompatibles.generique', {
      profil: this.libelle(a),
      autre: this.libelle(b),
      codes: [a, b],
    });
  }

  private libelle(profil: string): string {
    return this.habilitations.libelle(profil, contexteCourant()?.langue ?? 'FR');
  }

  private async charger(tx: Tx, id: string): Promise<UtilisateurAvecRoles> {
    const u = await tx.utilisateur.findUnique({ where: { id }, include: AVEC_ROLES });
    if (!u) throw erreurs.introuvable({ objet: 'Utilisateur' });
    return u;
  }

  private async chargerAffectation(tx: Tx, id: string): Promise<AffectationRole> {
    const r = await tx.affectationRole.findUnique({ where: { id } });
    if (!r) throw erreurs.introuvable({ objet: 'AffectationRole' });
    return r;
  }

  // Mise à jour conditionnée par la version lue (invariant 10) : une écriture concurrente échoue.
  private async mettreAJour(
    tx: Tx,
    avant: UtilisateurAvecRoles,
    versionLue: number | undefined,
    donnees: Prisma.UtilisateurUpdateManyMutationInput,
  ): Promise<void> {
    if (versionLue !== undefined && versionLue !== avant.version) throw erreurs.versionPerimee();
    const n = await tx.utilisateur.updateMany({
      where: { id: avant.id, version: avant.version },
      data: { ...donnees, version: { increment: 1 } },
    });
    if (n.count === 0) throw erreurs.versionPerimee();
  }

  private async changerStatut(
    id: string,
    version: number | undefined,
    motif: string,
    t: { de: 'ACTIF' | 'DESACTIVE'; vers: 'ACTIF' | 'DESACTIVE'; action: string },
  ): Promise<Compte> {
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await this.charger(tx, id);
      if (t.vers === 'DESACTIVE') await this.gardeFous(tx, avant);
      if (avant.statut !== t.de) throw erreurs.etatInvalide({ statut: avant.statut });
      await this.mettreAJour(tx, avant, version, {
        statut: t.vers,
        statutMotif: motif,
        statutLe: new Date(),
        statutParId: this.auteurId,
      });
      // Désactivation : connexion impossible et sessions ouvertes fermées dans la même transaction (É-20 critère 6).
      if (t.vers === 'DESACTIVE') await this.sessions.fermerToutes(tx, id, 'COMPTE_DESACTIVE');
      await this.audit.ecrire(tx, {
        action: t.action,
        objet: 'Utilisateur',
        objetId: id,
        ancienneValeur: { statut: t.de },
        nouvelleValeur: { statut: t.vers },
        motif,
      });
    });
    return this.consulter(id);
  }

  // RG-46 (3) : ni son propre compte, ni le dernier administrateur actif (É-20 critère 8).
  private async gardeFous(tx: Tx, u: UtilisateurAvecRoles): Promise<void> {
    if (u.id === this.auteurId) throw erreurs.propreCompte();
    const admins = await this.administrateursActifs(tx);
    if (admins.has(u.id) && admins.size === 1) throw erreurs.dernierAdministrateur();
  }

  // Comptes actifs qui détiennent, par un profil en vigueur, le droit d'administrer les comptes (F-52 E).
  private async administrateursActifs(tx: Tx = this.prisma.client): Promise<Set<string>> {
    const actifs = await tx.utilisateur.findMany({ where: { statut: 'ACTIF' }, include: { roles: true } });
    return new Set(actifs.filter((u) => this.administre(u.roles)).map((u) => u.id));
  }

  private administre(roles: RoleAffecte[]): boolean {
    const codes = this.sessions.profilsActifs(roles).map((p) => p.code);
    return this.habilitations.autorise(codes, 'F-52', 'E');
  }

  private operations(tx: Tx, utilisateurId: string): Promise<number> {
    return tx.journalAudit.count({ where: { utilisateurId, action: { notIn: ACTIONS_SANS_USAGE } } });
  }

  // RG-46 : aucune connexion réussie et aucune ligne du journal dont il est l'auteur (toute saisie ou validation
  // en écrit une, invariant 2).
  private jamaisUtilise(u: { derniereConnexion: Date | null }, operations: number): boolean {
    return u.derniereConnexion === null && operations === 0;
  }

  private cumuls(profils: string[]): CumulVue[] {
    const resultat: CumulVue[] = [];
    profils.forEach((a, i) => {
      for (const b of profils.slice(i + 1)) {
        const c = this.habilitations.cumul(a, b);
        if (c)
          resultat.push({
            profils: [a, b],
            nature: c.nature,
            condition: c.nature === 'SOUS_CONDITION' ? c.condition : null,
          });
      }
    });
    return resultat;
  }

  // Profils dans l'ordre du fichier des habilitations (ordre d'affichage des cartes de profil, É-20).
  private ordonner<T extends { profil: string }>(roles: T[]): T[] {
    const rang = (p: string) => {
      const i = this.habilitations.profils.indexOf(p);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    return [...roles].sort((a, b) => rang(a.profil) - rang(b.profil));
  }

  private vue(u: UtilisateurAvecRoles, admins: Set<string>): Compte {
    const maintenant = new Date();
    const roles = this.ordonner(u.roles);
    return {
      id: u.id,
      identifiant: u.identifiant,
      nom: u.nom,
      prenoms: u.prenoms,
      courriel: u.courriel,
      telephone: u.telephone,
      langue: u.langue === 'EN' ? 'en' : 'fr',
      statut: u.statut,
      bloqueJusqua: u.bloqueJusqua && u.bloqueJusqua > maintenant ? u.bloqueJusqua.toISOString() : null,
      derniereConnexion: iso(u.derniereConnexion),
      doitChangerMotDePasse: u.doitChangerMotDePasse,
      statutMotif: u.statutMotif,
      statutLe: iso(u.statutLe),
      creeLe: u.creeLe.toISOString(),
      version: u.version,
      affectations: roles.map((r) => this.vueAffectation(r)),
      cumuls: this.cumuls(roles.filter((r) => r.actif).map((r) => r.profil)),
      proprecompte: u.id === contexteCourant()?.utilisateurId,
      dernierAdministrateur: admins.has(u.id) && admins.size === 1,
    };
  }

  private vueAffectation(r: AffectationRole): AffectationVue {
    return {
      id: r.id,
      profil: r.profil,
      libelle: this.habilitations.libelle(r.profil, 'FR'),
      libelleEn: this.habilitations.libelle(r.profil, 'EN'),
      perimetre: (r.perimetre as Record<string, unknown> | null) ?? null,
      valideDu: iso(r.valideDu),
      valideAu: iso(r.valideAu),
      derogation: r.derogation,
      actif: r.actif,
      enAttenteValidation: r.actif && this.sessions.aValider(r) && r.valideParId === null,
      derogationDoyen: r.validationRequise,
      motifValidation: r.motifValidation,
      valideLe: iso(r.valideLe),
      enVigueur: this.sessions.enVigueur(r),
    };
  }
}
