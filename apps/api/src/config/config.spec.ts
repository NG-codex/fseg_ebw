import { chargerConfig } from './config.js';

const base = { DATABASE_URL_APP: 'postgresql://fseg_app:x@localhost:5432/fseg' };

describe('configuration de l’API (dossier § 3.10)', () => {
  it('refuse de démarrer sans adresse de base', () => {
    expect(() => chargerConfig({})).toThrow(/DATABASE_URL_APP/);
  });

  it('valeurs par défaut : port 3000, 30 minutes d’inactivité, français, corps complet hors production', () => {
    const c = chargerConfig({ ...base });
    expect(c).toMatchObject({
      PORT: 3000,
      DUREE_INACTIVITE_MINUTES: 30,
      LANGUE_PAR_DEFAUT: 'FR',
      LOG_PAYLOAD: 'complet',
    });
  });

  it('mandataires de confiance : boucle locale et réseaux privés par défaut, réglables', () => {
    expect(chargerConfig({ DATABASE_URL_APP: 'postgresql://x' }).PROXY_DE_CONFIANCE).toBe('loopback, uniquelocal');
    expect(
      chargerConfig({ DATABASE_URL_APP: 'postgresql://x', PROXY_DE_CONFIANCE: 'loopback, 172.17.0.0/16' })
        .PROXY_DE_CONFIANCE,
    ).toBe('loopback, 172.17.0.0/16');
  });

  it('en production, les journaux masquent les données par défaut', () => {
    expect(chargerConfig({ ...base, NODE_ENV: 'production' }).LOG_PAYLOAD).toBe('masque');
  });

  it('en production, LOG_PAYLOAD=complet empêche le démarrage', () => {
    expect(() => chargerConfig({ ...base, NODE_ENV: 'production', LOG_PAYLOAD: 'complet' })).toThrow(
      /interdit en production/,
    );
  });

  it('travailleur des tâches : actif hors tests, désactivé par défaut sous NODE_ENV=test, forçable', () => {
    expect(chargerConfig({ ...base }).TACHES_ACTIVES).toBe(true);
    expect(chargerConfig({ ...base, NODE_ENV: 'test' }).TACHES_ACTIVES).toBe(false);
    expect(chargerConfig({ ...base, NODE_ENV: 'test', TACHES_ACTIVES: 'true' })).toMatchObject({
      TACHES_ACTIVES: true,
      TACHES_PARALLELES: 2,
    });
  });
});
