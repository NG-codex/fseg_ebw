// Enseignants (É-19, F-49) : fiche, recherche sans accents, contrôle de doublon (non bloquant, par la recherche
// nom + prénoms), compte du profil ENS lié. Un enseignant n'est jamais supprimé : il est désactivé, après la
// clôture de ses affectations en cours. Écritures journalisées dans leur transaction, version vérifiée.
import { Injectable } from '@nestjs/common';
import type {
  Enseignant as EnseignantVue,
  EnseignantCreation,
  EnseignantDetail,
  EnseignantModification,
  EnseignantsRequete,
} from '@fseg/contrats';
import { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { erreurs } from '../commun/erreurs.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AffectationsService } from './affectations.service.js';

const AVEC_COMPTE = { include: { affectations: true } } as const;
type EnseignantAvecAffectations = Prisma.EnseignantGetPayload<typeof AVEC_COMPTE>;

// Affectation qui occupe l'enseignant : proposée, ou validée sans date de fin.
const enCours = (a: { statut: string; dateFin: Date | null }) =>
  a.statut === 'PROPOSEE' || (a.statut === 'VALIDEE' && a.dateFin === null);

@Injectable()
export class EnseignantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly affectations: AffectationsService,
  ) {}

  // Matières de l'année et volume horaire : affectations en cours dans les matières de l'année.
  private async vues(enseignants: EnseignantAvecAffectations[], anneeId: string | null): Promise<EnseignantVue[]> {
    const matieresAnnee = anneeId
      ? new Set(
          (
            await this.prisma.client.matiere.findMany({
              where: {
                ue: { formation: { anneeId } },
                affectations: { some: { enseignantId: { in: enseignants.map((e) => e.id) } } },
              },
              select: { id: true },
            })
          ).map((m) => m.id),
        )
      : new Set<string>();
    const comptes = new Map(
      (
        await this.prisma.client.utilisateur.findMany({
          where: { id: { in: enseignants.map((e) => e.utilisateurId).filter((x): x is string => !!x) } },
          select: { id: true, identifiant: true },
        })
      ).map((u) => [u.id, u]),
    );
    return enseignants.map((e) => {
      const annee = e.affectations.filter((a) => matieresAnnee.has(a.matiereId) && enCours(a));
      return {
        id: e.id,
        code: e.code,
        nom: e.nom,
        prenoms: e.prenoms,
        grade: e.grade,
        departement: e.departement,
        telephone: e.telephone,
        courriel: e.courriel,
        actif: e.actif,
        compte: e.utilisateurId ? (comptes.get(e.utilisateurId) ?? null) : null,
        matieres: new Set(annee.map((a) => a.matiereId)).size,
        volumeHoraire: annee.reduce((s, a) => s.plus(a.volumeHoraire ?? 0), new Prisma.Decimal(0)).toString(),
        version: e.version,
      };
    });
  }

  private async anneeParDefaut(anneeId?: string): Promise<string | null> {
    if (anneeId) return (await this.annees.anneeOuOuverte(anneeId)).id;
    const ouverte = await this.prisma.client.anneeAcademique.findFirst({
      where: { statut: 'OUVERTE' },
      orderBy: { dateDebut: 'desc' },
    });
    return ouverte?.id ?? null;
  }

  // GET /enseignants (F-49 L) : `q` sans accents ni casse ; `nom` + `prenoms` : doublon exact sans accents.
  async lister(r: EnseignantsRequete): Promise<EnseignantVue[]> {
    let ids: string[] | undefined;
    if (r.q || r.nom || r.prenoms) {
      const motif = r.q ? `%${r.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%` : '%';
      const lignes = await this.prisma.client.$queryRaw<{ id: string }[]>`
        SELECT id FROM enseignant
        WHERE unaccent(lower(code || ' ' || nom || ' ' || prenoms || ' ' || coalesce(grade, '') || ' ' || coalesce(departement, '')))
              LIKE unaccent(lower(${motif}))
          AND (${r.nom ?? null}::text IS NULL OR unaccent(lower(nom)) = unaccent(lower(${r.nom ?? ''})))
          AND (${r.prenoms ?? null}::text IS NULL OR unaccent(lower(prenoms)) = unaccent(lower(${r.prenoms ?? ''})))`;
      ids = lignes.map((l) => l.id);
    }
    const enseignants = await this.prisma.client.enseignant.findMany({
      where: {
        ...(ids ? { id: { in: ids } } : {}),
        ...(r.actif ? { actif: r.actif === 'true' } : {}),
      },
      ...AVEC_COMPTE,
      orderBy: [{ nom: 'asc' }, { prenoms: 'asc' }],
    });
    return this.vues(enseignants, await this.anneeParDefaut(r.annee));
  }

  // GET /enseignants/{id} (F-49 L) : fiche et affectations de l'année.
  async detail(id: string, anneeId?: string): Promise<EnseignantDetail> {
    const e = await this.prisma.client.enseignant.findUnique({ where: { id }, ...AVEC_COMPTE });
    if (!e) throw erreurs.introuvable({ objet: 'Enseignant' });
    const annee = await this.anneeParDefaut(anneeId);
    const [vue] = await this.vues([e], annee);
    const affectations = annee ? await this.affectations.lister({ annee, enseignant: id }) : [];
    return { ...vue!, affectations };
  }

  private async verifierCompte(utilisateurId: string | null | undefined, enseignantId?: string): Promise<void> {
    if (!utilisateurId) return;
    if (!(await this.prisma.client.utilisateur.findUnique({ where: { id: utilisateurId } })))
      throw erreurs.regleMetier('erreurs.enseignant.compteInconnu', undefined, 'utilisateurId');
    const lie = await this.prisma.client.enseignant.findUnique({ where: { utilisateurId } });
    if (lie && lie.id !== enseignantId) throw erreurs.doublon('utilisateurId', 'erreurs.enseignant.compteDejaLie');
  }

  // POST /enseignants (F-49 E)
  async creer(d: EnseignantCreation): Promise<EnseignantDetail> {
    if (await this.prisma.client.enseignant.findUnique({ where: { code: d.code } }))
      throw erreurs.doublon('code', 'erreurs.enseignant.codeExistant', { code: d.code });
    await this.verifierCompte(d.utilisateurId);
    const id = await this.prisma.client.$transaction(async (tx) => {
      const e = await tx.enseignant.create({ data: d });
      await this.audit.ecrire(tx, { action: 'ENSEIGNANT_CREE', objet: 'Enseignant', objetId: e.id, nouvelleValeur: d });
      return e.id;
    });
    return this.detail(id);
  }

  // PATCH /enseignants/{id} (F-49 E) : désactivation refusée tant que des affectations sont en cours.
  async modifier(id: string, d: EnseignantModification): Promise<EnseignantDetail> {
    const avant = await this.prisma.client.enseignant.findUnique({ where: { id }, ...AVEC_COMPTE });
    if (!avant) throw erreurs.introuvable({ objet: 'Enseignant' });
    const { version, ...champs } = d;
    const changes = Object.fromEntries(
      Object.entries(champs).filter(([c, v]) => v !== undefined && v !== avant[c as keyof typeof champs]),
    ) as Partial<EnseignantCreation>;
    if (changes.actif === false && avant.affectations.some(enCours))
      throw erreurs.regleMetier('erreurs.enseignant.affectationsEnCours', undefined, 'actif');
    if (changes.code && (await this.prisma.client.enseignant.findUnique({ where: { code: changes.code } })))
      throw erreurs.doublon('code', 'erreurs.enseignant.codeExistant', { code: changes.code });
    await this.verifierCompte(changes.utilisateurId, id);
    await this.prisma.client.$transaction(async (tx) => {
      const n = await tx.enseignant.updateMany({
        where: { id, version },
        data: { ...changes, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, {
        action: 'ENSEIGNANT_MODIFIE',
        objet: 'Enseignant',
        objetId: id,
        ancienneValeur: Object.fromEntries(Object.keys(changes).map((c) => [c, avant[c as keyof typeof changes]])),
        nouvelleValeur: changes,
      });
    });
    return this.detail(id);
  }
}
