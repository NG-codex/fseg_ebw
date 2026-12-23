// Contraintes posées en base par la première migration (dossier de conception, partie 60-integrite) :
// elles protègent les données même si un défaut de code les contournait.
import pg from 'pg';
import { sansParametrePrisma, urlsBaseTest } from './connexions.js';

const DROIT_REFUSE = '42501';
const CHECK_VIOLE = '23514';
const CLE_ETRANGERE_VIOLEE = '23503';

const { app } = urlsBaseTest();
const clientApp = new pg.Client({ connectionString: sansParametrePrisma(app) });

async function codeErreur(sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await clientApp.query(sql, params);
    return null;
  } catch (erreur) {
    return (erreur as { code?: string }).code ?? 'inconnu';
  }
}

beforeAll(() => clientApp.connect());
afterAll(() => clientApp.end());

describe('C9 : journal d’audit en ajout seul pour le rôle applicatif (fseg_app)', () => {
  it('peut ajouter une ligne et la relire', async () => {
    await clientApp.query('BEGIN');
    try {
      const { rows } = await clientApp.query<{ action: string }>(
        `INSERT INTO journal_audit (action, objet, objet_id, empreinte_precedente, empreinte)
         VALUES ('TEST', 'Test', '1', repeat('0', 64), repeat('a', 64)) RETURNING action`,
      );
      expect(rows[0]?.action).toBe('TEST');
    } finally {
      await clientApp.query('ROLLBACK');
    }
  });

  it('un UPDATE sur journal_audit échoue', async () => {
    expect(await codeErreur('UPDATE journal_audit SET motif = motif')).toBe(DROIT_REFUSE);
  });

  it('un DELETE sur journal_audit échoue', async () => {
    expect(await codeErreur('DELETE FROM journal_audit')).toBe(DROIT_REFUSE);
  });
});

describe('C10 : aucune suppression physique par le rôle applicatif', () => {
  it.each([
    'note_td',
    'copie',
    'note_examen',
    'paiement',
    'decision_jury',
    'acquis',
    'ligne_programme',
    'dossier_preinscription',
    'historique_etat_session',
    'demande_correction',
    'requete',
    'notification',
    'notification_lecture',
    'piece_jointe_moratoire',
    'jury',
    'liste_jury',
  ])('un DELETE sur %s échoue', async (table) => {
    expect(await codeErreur(`DELETE FROM ${table}`)).toBe(DROIT_REFUSE);
  });

  // Une note d'examen n'est jamais modifiée (nouvelle version) ; l'historique des états est en ajout seul.
  it.each(['note_examen', 'historique_etat_session'])('un UPDATE sur %s échoue', async (table) => {
    expect(await codeErreur(`UPDATE ${table} SET id = id`)).toBe(DROIT_REFUSE);
  });
});

describe('C1 : le montant d’un paiement est strictement positif', () => {
  const inserer = (montant: number) =>
    codeErreur(
      `INSERT INTO paiement (id, inscription_id, tranche, montant, date_paiement, numero_recu, banque, saisi_par_id)
       VALUES (gen_random_uuid(), 'inscription-inexistante', 1, $1, now(), 'R-TEST', 'BANQUE-TEST', 'test')`,
      [montant],
    );

  it('refuse un montant nul', async () => {
    expect(await inserer(0)).toBe(CHECK_VIOLE);
  });

  it('refuse un montant négatif', async () => {
    expect(await inserer(-25000)).toBe(CHECK_VIOLE);
  });

  it('accepte un montant positif (seule la référence à l’inscription, inexistante ici, est alors refusée)', async () => {
    expect(await inserer(25000)).toBe(CLE_ETRANGERE_VIOLEE);
  });
});
