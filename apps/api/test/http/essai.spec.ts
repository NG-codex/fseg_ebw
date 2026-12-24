// Jeu d'essai (`pnpm db:seed:essai`) : au moins 300 étudiants sur tous les niveaux et toutes les spécialités,
// comptes par profil de habilitations.yaml, enseignants responsables de toutes les matières, idempotence.
// Chargé dans une transaction annulée à la fin : la base de test des autres suites reste inchangée.
import { hacherMotDePasse } from '../../src/comptes/mot-de-passe.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { lireHabilitations } from '../../src/seed/habilitations.js';
import { ENSEIGNANTS } from '../../src/seed/essai-donnees.js';
import { semerEssaiDans, type BilanEssai } from '../../src/seed/essai.js';
import { ANNEE, semer } from '../../src/seed/semer.js';
import { RACINE } from '../base/connexions.js';
import { clientAdmin } from './comptes-test.js';

class Annulation extends Error {}

let db: PrismaClient;
const h = lireHabilitations(RACINE);

beforeAll(async () => {
  db = clientAdmin();
  await semer(db, { racine: RACINE, motDePasse: 'Test-Semis-2026' });
}, 120_000);
afterAll(() => db.$disconnect());

// Charge le jeu d'essai deux fois, lance les vérifications dans la même transaction, puis l'annule.
async function dansEssai(
  verifier: (tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0], b: BilanEssai[]) => Promise<void>,
): Promise<void> {
  const hachage = await hacherMotDePasse('Test-Essai-2026');
  await db
    .$transaction(
      async (tx) => {
        const options = { racine: RACINE, hacher: () => Promise.resolve(hachage) };
        const premier = await semerEssaiDans(tx, options);
        const second = await semerEssaiDans(tx, options);
        await verifier(tx, [premier, second]);
        throw new Annulation();
      },
      { timeout: 300_000 },
    )
    .catch((e: unknown) => {
      if (!(e instanceof Annulation)) throw e;
    });
}

describe("Jeu d'essai", () => {
  it('au moins 300 étudiants, chaque niveau et chaque spécialité, comptes, enseignants et idempotence', async () => {
    await dansEssai(async (tx, [premier, second]) => {
      const total = Object.values(premier!.etudiants).reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThanOrEqual(300);
      for (const n of ['L1', 'L2', 'L3', 'M1', 'M2'] as const) expect(premier!.etudiants[n]).toBeGreaterThan(0);

      // Chaque formation de l'année (L3 de chaque spécialité, M1 et M2 de Master compris) a des inscrits.
      const formations = await tx.formation.findMany({
        where: { annee: { libelle: ANNEE } },
        include: { niveau: true, specialite: true, _count: { select: { inscriptions: true } } },
      });
      expect(formations.filter((f) => f.niveau.code === 'M2')).toHaveLength(3);
      // Maquettes de M2 fictives : 30 crédits par semestre, chaque matière avec un enseignant responsable.
      const ues = await tx.ue.findMany({
        where: { formation: { annee: { libelle: ANNEE }, niveau: { code: 'M2' } } },
        include: { matieres: { include: { affectations: { where: { role: 'RESPONSABLE' } } } } },
      });
      for (const semestre of [1, 2])
        expect(ues.filter((u) => u.semestre === semestre).reduce((t, u) => t + Number(u.credits), 0)).toBe(90);
      expect(ues.flatMap((u) => u.matieres).filter((m) => m.affectations.length === 0)).toEqual([]);
      const sansInscrits = formations.filter((f) => f._count.inscriptions === 0);
      expect(sansInscrits.map((f) => `${f.niveau.code} ${f.specialite?.code ?? ''}`)).toEqual([]);

      // Redoublants et passages conditionnels avec leurs acquis historiques validés ; aucun programme généré.
      const statuts = await tx.inscription.groupBy({
        by: ['statut'],
        where: { anneeLibelle: ANNEE },
        _count: true,
      });
      expect(statuts.map((s) => s.statut).sort()).toEqual(['NOUVEAU', 'PASSAGE_CONDITIONNEL', 'REDOUBLANT']);
      expect(premier!.acquis).toBeGreaterThan(0);
      // Seulement les étudiants du jeu d'essai : d'autres fichiers de tests laissent des acquis à valider dans la base.
      const duJeu = { inscriptions: { some: { anneeLibelle: ANNEE } } };
      expect(await tx.acquis.count({ where: { origine: 'HISTORIQUE', valideParId: null, etudiant: duJeu } })).toBe(0);
      expect(await tx.ligneProgramme.count({ where: { inscription: { anneeLibelle: ANNEE } } })).toBe(0);

      // Comptes : deux par profil (hors enseignants), un par profil composé, un par enseignant, tous rattachés.
      const enseignants = h.profilsAPerimetre('matieres');
      for (const p of h.profils.filter((x) => !enseignants.includes(x)))
        expect(premier!.comptes.filter((c) => c.profils.length === 1 && c.profils[0] === p)).toHaveLength(2);
      for (const [code, membres] of Object.entries(h.profilsComposes)) {
        const c = premier!.comptes.find((x) => x.identifiant.startsWith(code.toLowerCase().replace(/_/g, '.')))!;
        expect(c.profils.sort()).toEqual([...new Set(membres)].sort());
      }
      for (const c of premier!.comptes) expect(c.identifiant).toMatch(/^[a-z0-9.]{3,30}$/);
      expect(
        await tx.enseignant.count({ where: { code: { startsWith: 'ENS-R' }, utilisateurId: { not: null } } }),
      ).toBe(ENSEIGNANTS.length);
      // Profils à valider (validation_affectation) : validés.
      const aValider = await tx.affectationRole.count({
        where: {
          profil: { in: [...h.aValider] },
          utilisateur: { identifiant: { in: premier!.comptes.map((c) => c.identifiant) } },
          valideParId: null,
        },
      });
      expect(aValider).toBe(0);

      // Chaque matière de l'année a un responsable validé (RG-40) ; deux co-interventions restent à valider.
      const sansResponsable = await tx.matiere.count({
        where: {
          ue: { formation: { annee: { libelle: ANNEE } } },
          affectations: { none: { role: 'RESPONSABLE', statut: 'VALIDEE', dateFin: null } },
        },
      });
      expect(sansResponsable).toBe(0);
      expect(await tx.affectationEnseignement.count({ where: { statut: 'PROPOSEE' } })).toBeGreaterThanOrEqual(2);

      // Compteur des matricules au-dessus du dernier numéro attribué (RG-34).
      expect((await tx.compteurMatricule.findUniqueOrThrow({ where: { cle: '26EM' } })).dernier).toBeGreaterThanOrEqual(
        132,
      );

      // Seconde exécution : rien de nouveau.
      expect(second).toMatchObject({ affectations: 0, acquis: 0 });
      expect(second!.etudiants).toEqual(premier!.etudiants);
    });
  }, 300_000);
});
