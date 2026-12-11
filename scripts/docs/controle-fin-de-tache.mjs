// Contrôle de fin de tâche, appelé par l'environnement de développement.
// Avant de clore une tâche, on vérifie la documentation de conception.
// Code de sortie 2 = la tâche ne peut pas être close : le message indique ce qu'il reste à mettre à jour.
import { verifier } from './verifier.mjs';

let entree = '';
process.stdin.on('data', (d) => (entree += d));
process.stdin.on('end', () => {
  let donnees = {};
  try { donnees = JSON.parse(entree || '{}'); } catch {}
  if (donnees.stop_hook_active) process.exit(0); // évite une boucle : un seul rappel par tour
  const { erreurs } = verifier(process.env.DOCS_BASE);
  if (!erreurs.length) process.exit(0);
  process.stderr.write(
    'Avant de terminer, mets à jour la documentation de conception (GUIDE-DEVELOPPEMENT.md, « Documentation vivante ») :\n' +
    erreurs.map((e) => `- ${e}`).join('\n') +
    '\nPuis relance `pnpm docs:generer && pnpm docs:verifier`. Si le changement est sans effet sur la conception, ' +
    'ajoute quand même une entrée au journal avec « Sections du dossier mises à jour : aucune ».\n');
  process.exit(2);
});
