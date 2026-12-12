// I1-03, C9, C17 : écriture concurrente du journal par le rôle applicatif, chaîne valide, écriture liée à la
// transaction de l'opération.
import { AuditService } from '../../src/audit/audit.service.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { creerClientPrisma } from '../../src/prisma/prisma.service.js';
import { urlsBaseTest } from './connexions.js';

const client = creerClientPrisma(urlsBaseTest().app); // rôle fseg_app, comme l'API
const audit = new AuditService({ client } as unknown as PrismaService);

afterAll(() => client.$disconnect());

describe('journal d’audit (I1-03)', () => {
  it('20 écritures simultanées restent chaînées sans doublon (verrou consultatif)', async () => {
    const objetId = `concurrence-${Date.now()}`;
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        audit.ecrireSeul({ action: 'TEST_CONCURRENCE', objet: 'Test', objetId, nouvelleValeur: { i } }),
      ),
    );
    expect(await client.journalAudit.count({ where: { objetId } })).toBe(20);
    const verification = await audit.verifierChaine();
    expect(verification.rupture).toBeNull();
    expect(verification.valide).toBe(true);
  }, 60_000);

  it('si l’opération échoue, la ligne du journal n’est pas écrite (même transaction, invariant 2)', async () => {
    const objetId = `annule-${Date.now()}`;
    await expect(
      client.$transaction(async (tx) => {
        await audit.ecrire(tx, { action: 'TEST_ANNULE', objet: 'Test', objetId });
        throw new Error('échec de l’opération');
      }),
    ).rejects.toThrow('échec');
    expect(await client.journalAudit.count({ where: { objetId } })).toBe(0);
  });
});
