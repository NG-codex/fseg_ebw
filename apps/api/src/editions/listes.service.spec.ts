// Invariant 14 (RG-30) : le filtre des résultats retenus, appliqué par le service des éditions à tout document publié.
import type { AutorisationsService } from '../inscriptions/autorisations.service.js';
import type { AnneesService } from '../parametrage/annees.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ListesService } from './listes.service.js';

function service(retenues: string[]) {
  const appels: unknown[] = [];
  const findMany = (args: unknown) => {
    appels.push(args);
    return Promise.resolve(retenues.map((inscriptionId) => ({ inscriptionId })));
  };
  const prisma = { client: { retenueResultats: { findMany } } } as unknown as PrismaService;
  return { s: new ListesService(prisma, {} as AnneesService, {} as AutorisationsService), appels };
}

describe('filtre des résultats retenus (invariant 14)', () => {
  it('document publié : les inscriptions sous retenue active sont exclues et comptées', async () => {
    const { s, appels } = service(['i2']);
    const r = await s.exclureRetenues(['i1', 'i2', 'i3'], true);
    expect([...r.gardees]).toEqual(['i1', 'i3']);
    expect(r.exclues).toBe(1);
    expect(appels).toEqual([
      expect.objectContaining({ where: { inscriptionId: { in: ['i1', 'i2', 'i3'] }, leveeLe: null } }),
    ]);
  });

  it('document non publié (listes de travail) : rien n’est exclu, la base n’est pas interrogée', async () => {
    const { s, appels } = service(['i2']);
    const r = await s.exclureRetenues(['i1', 'i2'], false);
    expect(r).toEqual({ gardees: new Set(['i1', 'i2']), exclues: 0 });
    expect(appels).toEqual([]);
  });
});
