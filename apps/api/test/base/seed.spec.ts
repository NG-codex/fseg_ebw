// Jeu de données de développement (I0-03, critère « pnpm db:seed idempotent »), exécuté sur la base de test.
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { JeuReglesSchema } from '@fseg/contrats';
import YAML from 'yaml';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { etudiantsFictifs } from '../../src/seed/etudiants.js';
import { ANNEE, semer } from '../../src/seed/semer.js';
import { RACINE, urlsBaseTest } from './connexions.js';

const options = { racine: RACINE, motDePasse: 'Test-Semis-2026' };
const { admin } = urlsBaseTest();
const adresse = new URL(admin);
adresse.searchParams.delete('schema');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: adresse.toString() }) });

// Nombre de lignes de chaque table : une seconde exécution ne doit rien ajouter ni modifier.
async function comptages(): Promise<Record<string, number>> {
  const tables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'`;
  const resultat: Record<string, number> = {};
  for (const { table_name } of tables) {
    const [ligne] = await prisma.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "${table_name}"`);
    resultat[table_name] = Number(ligne?.n);
  }
  return resultat;
}

let premier: Record<string, number>;

beforeAll(async () => {
  await semer(prisma, options);
  premier = await comptages();
}, 120_000);
afterAll(() => prisma.$disconnect());

describe('jeu de données de développement (I0-03)', () => {
  it('est idempotent : une seconde exécution ne change aucune table', async () => {
    await semer(prisma, options);
    expect(await comptages()).toEqual(premier);
  }, 120_000);

  it('refuse de s’exécuter en production', async () => {
    const avant = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(semer(prisma, options)).rejects.toThrow(/production/);
    } finally {
      process.env.NODE_ENV = avant;
    }
  });

  it('crée un compte par profil de habilitations.yaml, sans code de profil écrit dans le code (invariant 11)', async () => {
    const { profils } = YAML.parse(readFileSync(`${RACINE}docs/habilitations.yaml`, 'utf8')) as { profils: string[] };
    const affectations = await prisma.affectationRole.findMany({
      where: { utilisateur: { identifiant: { endsWith: '.dev' } } },
    });
    expect(affectations.map((a) => a.profil).sort()).toEqual([...profils].sort());
    const comptes = await prisma.utilisateur.findMany({ where: { identifiant: { endsWith: '.dev' } } });
    for (const c of comptes) expect(c.motDePasseHash).toMatch(/^\$argon2id\$/);
  });

  it('enregistre un jeu de règles valide (JeuReglesSchema) avec la grille de notation complète (RG-27)', async () => {
    const jeu = await prisma.jeuRegles.findFirstOrThrow({ where: { annee: { libelle: ANNEE }, version: 1 } });
    const parametres = JeuReglesSchema.parse(jeu.parametres);
    expect(parametres.grilleNotation).toHaveLength(13);
    expect(jeu.valideParId).not.toBeNull();
    expect(jeu.fige).toBe(false);
  });

  it('charge les 10 maquettes 2025-2026 : 60 crédits par formation, pondérations à 100 (RG-02, RG-05)', async () => {
    const formations = await prisma.formation.findMany({
      where: { annee: { libelle: ANNEE } },
      include: { ues: { include: { matieres: true } } },
    });
    expect(formations).toHaveLength(10);
    for (const f of formations) {
      expect(f.ues.reduce((s, u) => s + Number(u.credits), 0)).toBe(60);
      for (const m of f.ues.flatMap((u) => u.matieres)) expect(m.poidsEe + m.poidsTd + m.poidsTpe).toBe(100);
    }
    const matieres = await prisma.matiere.count({ where: { ue: { formation: { annee: { libelle: ANNEE } } } } });
    expect(matieres).toBe(142);
  });

  it('cycle du Doctorat présent mais inactif (Q28)', async () => {
    expect((await prisma.cycle.findUniqueOrThrow({ where: { code: 'DOC' } })).actif).toBe(false);
  });

  it('60 étudiants inscrits pour l’année, compteur des matricules aligné (RG-34)', async () => {
    expect(
      await prisma.inscription.count({
        where: { anneeLibelle: ANNEE, etudiant: { matricule: { in: etudiantsFictifs().map((e) => e.matricule) } } },
      }),
    ).toBe(60);
    expect(
      (await prisma.compteurMatricule.findUniqueOrThrow({ where: { cle: '26EM' } })).dernier,
    ).toBeGreaterThanOrEqual(40);
  });

  it('couvre les cas de paiement des règles RG-08, RG-29 : reçu annulé, moratoire validé et non validé', async () => {
    expect(await prisma.paiement.count({ where: { statut: 'ANNULE', numeroRecu: { startsWith: 'DEV-' } } })).toBe(2);
    const moratoires = await prisma.moratoire.findMany({ where: { referenceDecision: { startsWith: 'DEV/' } } });
    expect(moratoires.filter((m) => m.valideParId !== null)).toHaveLength(2);
    expect(moratoires.filter((m) => m.valideParId === null)).toHaveLength(1);
  });
});
