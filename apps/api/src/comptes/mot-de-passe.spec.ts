import { NouveauMotDePasseSchema } from '@fseg/contrats';
import { genererMotDePasseProvisoire, hacherMotDePasse, verifierMotDePasse } from './mot-de-passe.js';

describe('mots de passe (É-01 critère 5, dossier § 9)', () => {
  it('hache en argon2id avec les paramètres retenus (DA-26)', async () => {
    const hache = await hacherMotDePasse('Exemple-2026');
    expect(hache).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(hache).not.toContain('Exemple-2026');
  });

  it('deux hachages du même mot de passe diffèrent (sel aléatoire)', async () => {
    expect(await hacherMotDePasse('Exemple-2026')).not.toBe(await hacherMotDePasse('Exemple-2026'));
  });

  it('vérifie le bon mot de passe et refuse un mauvais', async () => {
    const hache = await hacherMotDePasse('Exemple-2026');
    expect(await verifierMotDePasse(hache, 'Exemple-2026')).toBe(true);
    expect(await verifierMotDePasse(hache, 'exemple-2026')).toBe(false);
  });

  it('un hachage illisible est refusé sans lever d’erreur', async () => {
    expect(await verifierMotDePasse('pas-un-hachage', 'Exemple-2026')).toBe(false);
  });

  it('mot de passe provisoire : conforme à la règle de É-01, différent à chaque tirage', () => {
    const tirages = new Set(Array.from({ length: 50 }, () => genererMotDePasseProvisoire()));
    expect(tirages.size).toBe(50);
    for (const m of tirages) {
      expect(m).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
      expect(NouveauMotDePasseSchema.safeParse(m).success).toBe(true);
    }
  });
});
