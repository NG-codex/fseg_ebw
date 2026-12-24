// Dépendances entre modules (dossier de conception § 12.1, partie 92) : jouées par l'étape Qualité (pnpm depcruise).
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'calcul-pur',
      comment: 'Le moteur de calcul ne dépend que de decimal.js, de lui-même et de crypto (empreintes) : ni Prisma, ni NestJS, ni réseau (invariant 6).',
      severity: 'error',
      from: { path: '^packages/calcul/src', pathNot: '\\.test\\.ts$' },
      to: { pathNot: ['^packages/calcul/src', 'node_modules/decimal\\.js', '^(node:)?crypto$', '@types/node'] },
    },
    {
      name: 'contrats-partages',
      comment: 'Les contrats sont partagés par le serveur et l’interface : ils n’importent aucun des deux.',
      severity: 'error',
      from: { path: '^packages/contrats/src' },
      to: { path: ['^apps/', 'node_modules/(@nestjs|@prisma|react|express)/'] },
    },
    {
      name: 'web-sans-serveur',
      comment: 'L’interface passe par l’API : ni code du serveur, ni Prisma, ni NestJS, ni moteur de calcul (invariant 6).',
      severity: 'error',
      from: { path: '^apps/web/src' },
      to: { path: ['^apps/api/', '^packages/calcul/', 'node_modules/(@nestjs|@prisma|pg)/'] },
    },
    {
      name: 'api-sans-interface',
      comment: 'Le serveur n’importe pas le code de l’interface.',
      severity: 'error',
      from: { path: '^(apps/api|packages)/' },
      to: { path: '^apps/web/' },
    },
    {
      name: 'socle-independant',
      comment: 'Le socle du serveur (commun, config, prisma) ne dépend d’aucun module métier.',
      severity: 'error',
      from: { path: '^apps/api/src/(commun|config|prisma)/', pathNot: '\\.spec\\.ts$' },
      to: { path: '^apps/api/src/', pathNot: '^apps/api/src/(commun|config|prisma|generated)/' },
    },
    {
      name: 'introuvable',
      comment: 'Un import qui ne mène à aucun fichier ni paquet installé.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true, pathNot: '\\?raw$' },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules', '/dist/', 'src/generated'] },
    exclude: { path: ['/dist/assets', '\\.css$'] },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'node', 'default', 'types'] },
  },
};
