// File des tâches différées (dossier § 3.9) : table `tache_differee`, sans serveur de files. Un travailleur intégré à
// l'API interroge la table, prend la tâche EN_ATTENTE la plus prioritaire par `SELECT … FOR UPDATE SKIP LOCKED`
// (deux API, ou deux tours du travailleur, ne prennent jamais la même), deux tâches au plus en parallèle
// (TACHES_PARALLELES). Trois tentatives pour une panne imprévue, puis ECHOUEE avec le code d'erreur ; une erreur
// métier (4xx : élément introuvable, règle non respectée) échoue tout de suite, la relancer donnerait le même
// résultat. Au démarrage, les tâches restées EN_COURS (API arrêtée en plein travail) repassent EN_ATTENTE. Les tâches
// terminées sont purgées après 30 jours ; les documents produits restent archivés.
// Sous NODE_ENV=test, le travailleur ne démarre pas (TACHES_ACTIVES=false) : un test le lance explicitement.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import type { Tache } from '@fseg/contrats';
import type { Prisma, TacheDifferee } from '../generated/prisma/client.js';
import { contexteCourant, executerDansContexte } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { CONFIG, type Config } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const TENTATIVES_MAX = 3;
export const CONSERVATION_JOURS = 30;
const PURGE_TOUTES_LES_MS = 3_600_000;

type Tx = Prisma.TransactionClient;

// Ce que la tâche garde de la demande : le compte, sa langue et ses profils (le traitement agit en son nom).
interface ContexteTache {
  langue: Langue;
  profils: string[];
  correlation: string;
}

interface ParametresTache {
  donnees: Record<string, unknown>;
  contexte: ContexteTache;
}

export interface TachePrise {
  id: string;
  type: string;
  donnees: Record<string, unknown>;
  tentatives: number;
  demandeParId: string;
}

export type Avancer = (pourcentage: number) => Promise<void>;
export type GestionnaireTache = (tache: TachePrise, avancer: Avancer) => Promise<unknown>;

interface ErreurTache {
  code: string;
  cle: string;
  params?: Record<string, unknown>;
}

@Injectable()
export class TachesService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly journal = new Logger('Taches');
  private readonly gestionnaires = new Map<string, GestionnaireTache>();
  private readonly enCours = new Set<Promise<void>>();
  private minuterie: NodeJS.Timeout | undefined;
  private occupe = false;
  private dernierePurge = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly habilitations: HabilitationsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // Chaque module déclare le traitement de ses types de tâches (ex. EDITION par le module des éditions).
  enregistrer(type: string, gestionnaire: GestionnaireTache): void {
    this.gestionnaires.set(type, gestionnaire);
  }

  // Crée la tâche dans la transaction de la demande : sans transaction validée, aucune tâche n'existe.
  async creer(
    tx: Tx,
    t: { type: string; donnees: Record<string, unknown>; fonction: string; priorite?: number },
  ): Promise<string> {
    const contexte = contexteCourant();
    const parametres: ParametresTache = {
      donnees: t.donnees,
      contexte: {
        langue: contexte?.langue ?? 'FR',
        profils: contexte?.profils ?? [],
        correlation: contexte?.correlation ?? randomUUID(),
      },
    };
    const cree = await tx.tacheDifferee.create({
      data: {
        type: t.type,
        parametres: parametres as unknown as Prisma.InputJsonValue,
        fonction: t.fonction,
        priorite: t.priorite ?? 5,
        demandeParId: contexte!.utilisateurId!,
      },
    });
    return cree.id;
  }

  // GET /taches/{id} : le demandeur, ou un compte qui détient la fonction de la tâche (lecture).
  async consulter(id: string): Promise<Tache> {
    const t = await this.prisma.client.tacheDifferee.findUnique({ where: { id } });
    if (!t) throw erreurs.introuvable({ objet: 'TacheDifferee' });
    const contexte = contexteCourant();
    const permis =
      t.demandeParId === contexte?.utilisateurId ||
      (t.fonction !== null && this.habilitations.autorise(contexte?.profils ?? [], t.fonction, 'L'));
    if (!permis) throw erreurs.droitInsuffisant({ fonction: t.fonction, niveau: 'L' });
    return this.vue(t, contexte?.langue ?? 'FR');
  }

  vue(t: TacheDifferee, langue: Langue): Tache {
    const etat =
      t.statut === 'ECHOUEE' || t.statut === 'ANNULEE' ? 'ECHEC' : (t.statut as 'EN_ATTENTE' | 'EN_COURS' | 'TERMINEE');
    const vue: Tache = { id: t.id, etat, pourcentage: etat === 'TERMINEE' ? 100 : t.avancement };
    if (etat === 'TERMINEE' && t.resultat !== null) vue.resultat = t.resultat;
    if (etat === 'ECHEC') {
      const e = this.lireErreur(t.erreur);
      vue.erreur = { code: e.code, message: traduire(e.cle, langue, e.params) };
    }
    return vue;
  }

  // ─── travailleur ───

  async onApplicationBootstrap(): Promise<void> {
    if (!this.config.TACHES_ACTIVES) return;
    await this.reprendreInterrompues();
    this.demarrer();
  }

  // Arrêt de l'API : plus de nouvelle prise ; les tâches en cours finissent (avant la fermeture de la base).
  async onModuleDestroy(): Promise<void> {
    this.arreter();
    await Promise.allSettled([...this.enCours]);
  }

  demarrer(): void {
    if (this.minuterie) return;
    this.minuterie = setInterval(() => void this.tic(), this.config.TACHES_INTERVALLE_MS);
  }

  arreter(): void {
    clearInterval(this.minuterie);
    this.minuterie = undefined;
  }

  // Redémarrage : une tâche EN_COURS l'était dans une API arrêtée ; elle repasse EN_ATTENTE (sa tentative compte).
  async reprendreInterrompues(): Promise<number> {
    const r = await this.prisma.client.tacheDifferee.updateMany({
      where: { statut: 'EN_COURS' },
      data: { statut: 'EN_ATTENTE' },
    });
    if (r.count) this.journal.warn(`${r.count} tâche(s) interrompue(s) remise(s) en attente`);
    return r.count;
  }

  // Prend la tâche en attente la plus prioritaire (la plus ancienne à priorité égale), en une seule instruction :
  // le verrou SKIP LOCKED écarte une tâche qu'une autre prise est en train de réserver.
  async prendre(): Promise<TachePrise | null> {
    const [t] = await this.prisma.client.$queryRaw<
      { id: string; type: string; parametres: ParametresTache; tentatives: number; demande_par_id: string }[]
    >`
      UPDATE tache_differee
      SET statut = 'EN_COURS', tentatives = tentatives + 1, avancement = 0, debute_le = (now() AT TIME ZONE 'UTC')
      WHERE id = (
        SELECT id FROM tache_differee
        WHERE statut = 'EN_ATTENTE'
        ORDER BY priorite, cree_le
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, type, parametres, tentatives, demande_par_id`;
    if (!t) return null;
    return {
      id: t.id,
      type: t.type,
      donnees: t.parametres.donnees ?? {},
      tentatives: t.tentatives,
      demandeParId: t.demande_par_id,
    };
  }

  // Exécute une tâche prise, au nom de son demandeur ; ne lève jamais (le résultat ou l'erreur est en base).
  async executer(t: TachePrise): Promise<void> {
    const gestionnaire = this.gestionnaires.get(t.type);
    const brute = await this.prisma.client.tacheDifferee.findUniqueOrThrow({ where: { id: t.id } });
    const ctx = (brute.parametres as unknown as ParametresTache).contexte;
    try {
      if (!gestionnaire) throw new ErreurApi(422, 'REGLE_METIER', { cle: 'erreurs.taches.typeInconnu' });
      const avancer: Avancer = async (pourcentage) => {
        await this.prisma.client.tacheDifferee.update({
          where: { id: t.id },
          data: { avancement: Math.max(0, Math.min(99, Math.round(pourcentage))) },
        });
      };
      const resultat = await executerDansContexte(
        {
          correlation: ctx.correlation,
          langue: ctx.langue,
          ip: undefined,
          utilisateurId: t.demandeParId,
          profils: ctx.profils,
        },
        () => gestionnaire(t, avancer),
      );
      await this.prisma.client.tacheDifferee.update({
        where: { id: t.id },
        data: {
          statut: 'TERMINEE',
          avancement: 100,
          resultat: (resultat ?? undefined) as Prisma.InputJsonValue | undefined,
          erreur: null,
          termineLe: new Date(),
        },
      });
    } catch (e) {
      await this.echouer(t, e, ctx.correlation);
    }
  }

  // Un tour du travailleur : remplit les places libres, puis purge une fois par heure.
  async tic(): Promise<void> {
    if (this.occupe) return;
    this.occupe = true;
    try {
      while (this.enCours.size < this.config.TACHES_PARALLELES) {
        const t = await this.prendre();
        if (!t) break;
        const p: Promise<void> = this.executer(t).finally(() => this.enCours.delete(p));
        this.enCours.add(p);
      }
      if (Date.now() - this.dernierePurge > PURGE_TOUTES_LES_MS) {
        this.dernierePurge = Date.now();
        await this.purger();
      }
    } catch (e) {
      this.journal.error(`Tour du travailleur des tâches en échec : ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      this.occupe = false;
    }
  }

  // Traite tout ce qui est en attente, places parallèles comprises, et attend la fin (tests, outils).
  async traiterTout(): Promise<number> {
    let traitees = 0;
    for (;;) {
      const lot: TachePrise[] = [];
      while (lot.length < this.config.TACHES_PARALLELES) {
        const t = await this.prendre();
        if (!t) break;
        lot.push(t);
      }
      if (!lot.length) return traitees;
      await Promise.all(lot.map((t) => this.executer(t)));
      traitees += lot.length;
    }
  }

  // Conservation (§ 3.9) : tâches finies depuis plus de 30 jours supprimées.
  async purger(maintenant = new Date()): Promise<number> {
    const limite = new Date(maintenant.getTime() - CONSERVATION_JOURS * 86_400_000);
    const r = await this.prisma.client.tacheDifferee.deleteMany({
      where: { statut: { in: ['TERMINEE', 'ECHOUEE', 'ANNULEE'] }, termineLe: { lt: limite } },
    });
    return r.count;
  }

  // ─── interne ───

  private async echouer(t: TachePrise, e: unknown, correlation: string): Promise<void> {
    const metier = e instanceof ErreurApi && e.statut < 500;
    const erreur: ErreurTache =
      e instanceof ErreurApi
        ? { code: e.code, cle: e.cle, ...(e.options.params ? { params: e.options.params } : {}) }
        : { code: 'ERREUR_INTERNE', cle: 'erreurs.taches.echec', params: { correlation } };
    const definitif = metier || t.tentatives >= TENTATIVES_MAX;
    this.journal.error(
      `Tâche ${t.id} (${t.type}) en échec, tentative ${t.tentatives}/${TENTATIVES_MAX} : ` +
        (e instanceof Error ? (e.stack ?? e.message) : String(e)),
    );
    await this.prisma.client.tacheDifferee.update({
      where: { id: t.id },
      data: {
        statut: definitif ? 'ECHOUEE' : 'EN_ATTENTE',
        erreur: JSON.stringify(erreur),
        ...(definitif ? { termineLe: new Date() } : {}),
      },
    });
  }

  private lireErreur(brute: string | null): ErreurTache {
    try {
      const e = JSON.parse(brute ?? '') as ErreurTache;
      if (typeof e.code === 'string' && typeof e.cle === 'string') return e;
    } catch {
      // ancienne forme (texte libre) : message générique
    }
    return { code: 'ERREUR_INTERNE', cle: 'erreurs.taches.echec', params: { correlation: '' } };
  }
}
