import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { champDeContrainte, CONTRAINTES_UNIQUES } from './contraintes-uniques.js';

const MIGRATIONS = fileURLToPath(new URL('../../../../prisma/migrations/', import.meta.url));

// Index uniques de la base après toutes les migrations : créations, suppressions et renommages rejoués dans l'ordre.
function indexUniquesDesMigrations(): Set<string> {
  const noms = new Set<string>();
  for (const dossier of readdirSync(MIGRATIONS, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const sql = readFileSync(`${MIGRATIONS}${dossier.name}/migration.sql`, 'utf8');
    const motif =
      /CREATE UNIQUE INDEX (?:IF NOT EXISTS )?"(\w+)"|DROP INDEX (?:IF EXISTS )?"(\w+)"|ALTER INDEX "(\w+)" RENAME TO "(\w+)"/g;
    for (const [, cree, supprime, ancien, nouveau] of sql.matchAll(motif)) {
      if (cree) noms.add(cree);
      if (supprime) noms.delete(supprime);
      if (ancien && nouveau && noms.delete(ancien)) noms.add(nouveau);
    }
  }
  return noms;
}

describe('contraintes d’unicité → champ public (P2002)', () => {
  it('chaque index unique des migrations figure dans la table, et rien d’autre', () => {
    expect(Object.keys(CONTRAINTES_UNIQUES).sort()).toEqual([...indexUniquesDesMigrations()].sort());
  });

  it('le champ est un nom de l’API (camelCase), jamais une colonne', () => {
    for (const { champ } of Object.values(CONTRAINTES_UNIQUES)) if (champ) expect(champ).toMatch(/^[a-z][a-zA-Z]*$/);
  });

  it('résout par nom de contrainte (adaptateur pg)', () => {
    expect(champDeContrainte({ contrainte: 'salle_nom_key' })).toBe('nom');
    expect(champDeContrainte({ contrainte: 'affectation_role_utilisateur_id_profil_key' })).toBe('profil');
    expect(champDeContrainte({ contrainte: 'paiement_banque_numero_recu_key' })).toBe('numeroRecu');
  });

  it('contrainte technique ou inconnue : pas de champ', () => {
    expect(champDeContrainte({ contrainte: 'journal_audit_empreinte_key' })).toBeUndefined();
    expect(champDeContrainte({ contrainte: 'inconnue_key' })).toBeUndefined();
    expect(champDeContrainte({})).toBeUndefined();
  });

  it('résout par table et colonnes (ou modèle et champs Prisma)', () => {
    expect(champDeContrainte({ table: 'affectation_role', colonnes: ['profil', 'utilisateur_id'] })).toBe('profil');
    expect(champDeContrainte({ table: 'AffectationRole', colonnes: ['utilisateurId', 'profil'] })).toBe('profil');
    expect(champDeContrainte({ colonnes: ['code'] })).toBe('code'); // même champ partout
    expect(champDeContrainte({ colonnes: ['matiere_id'] })).toBeUndefined(); // ambigu sans table
    expect(champDeContrainte({ table: 'salle', colonnes: ['capacite'] })).toBeUndefined();
  });
});
