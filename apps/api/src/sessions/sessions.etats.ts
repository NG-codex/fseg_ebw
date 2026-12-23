// Machine à états de la session d'examen (regles-de-gestion § 5, dossier § 7, invariant 5), écrite UNE fois :
// pour chaque action, les états où elle est permise, le droit qui l'exécute et l'état d'arrivée. Toute écriture
// du circuit de l'examen passe par `verifierEtat` (sinon 409 ETAT_SESSION_INVALIDE). Les actions non encore
// routées (PV provisoire, jury, requêtes, verrouillage) sont déclarées ici pour que la table reste
// complète.
import type { EtatSession } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import type { NiveauDroit } from '../comptes/droits.js';

export const ORDRE_ETATS: readonly EtatSession[] = [
  'OUVERTE',
  'SAISIE',
  'CONTROLEE',
  'ANONYMAT_LEVE',
  'CALCULEE',
  'PV_PROVISOIRE',
  'DELIBEREE',
  'PUBLIEE',
  'VERROUILLEE',
];

export interface RegleAction {
  etats: readonly EtatSession[]; // états de la session où l'action est permise
  droit: { fonction: `F-${string}`; niveau: NiveauDroit }; // droit exigé par la route (habilitations.yaml)
  vers: EtatSession | null; // état d'arrivée ; null = l'état ne change pas
  routee: boolean; // false : action déclarée, route à venir (incréments suivants)
}

export const ACTIONS_SESSION = {
  // Construction des épreuves depuis les programmes (RG-19), à la création puis à la demande.
  GENERER_EPREUVES: {
    etats: ['OUVERTE', 'SAISIE'],
    droit: { fonction: 'F-76', niveau: 'E' },
    vers: null,
    routee: true,
  },
  // En-têtes de copies (É-10, RG-39) : le premier en-tête fait passer la session en SAISIE.
  FIXER_INTERVALLE: {
    etats: ['OUVERTE', 'SAISIE'],
    droit: { fonction: 'F-20', niveau: 'E' },
    vers: null,
    routee: true,
  },
  SAISIR_EN_TETE: {
    etats: ['OUVERTE', 'SAISIE'],
    droit: { fonction: 'F-20', niveau: 'E' },
    vers: 'SAISIE',
    routee: true,
  },
  // Nombre de présents (RG-56) : mêmes états que la saisie des en-têtes, sans changer l'état de la session.
  SAISIR_PRESENTS: {
    etats: ['OUVERTE', 'SAISIE'],
    droit: { fonction: 'F-20', niveau: 'E' },
    vers: null,
    routee: true,
  },
  TERMINER_EN_TETES: {
    etats: ['OUVERTE', 'SAISIE'],
    droit: { fonction: 'F-20', niveau: 'E' },
    vers: null,
    routee: true,
  },
  ANNULER_EN_TETE: { etats: ['OUVERTE', 'SAISIE'], droit: { fonction: 'F-20', niveau: 'V' }, vers: null, routee: true },
  RATTACHER_EN_TETE: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE'],
    droit: { fonction: 'F-20', niveau: 'V' },
    vers: null,
    routee: true,
  },
  // Notes par anonymat (É-11).
  SAISIR_NOTE: { etats: ['SAISIE'], droit: { fonction: 'F-23', niveau: 'E' }, vers: null, routee: true },
  TERMINER_NOTES: { etats: ['SAISIE'], droit: { fonction: 'F-23', niveau: 'E' }, vers: null, routee: true },
  // Notes de TD (É-09, I2-03) : saisies et importées tant que la session normale du semestre n'est pas au moins
  // ANONYMAT_LEVE (regles-de-gestion § 5) ; au-delà, plus aucune écriture. Sans session créée, rien n'est vérifié.
  SAISIR_NOTE_TD: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-16', niveau: 'E' },
    vers: null,
    routee: true,
  },
  TERMINER_NOTES_TD: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-16', niveau: 'E' },
    vers: null,
    routee: true,
  },
  IMPORTER_NOTES_TD: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-17', niveau: 'E' },
    vers: null,
    routee: false, // route générique de l'assistant d'import (droit vérifié par le service, É-05)
  },
  CORRIGER_NOTE_TD_VALIDEE: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-18', niveau: 'V' },
    vers: null,
    routee: true,
  },
  // Validation : possible jusqu'au calcul (aucune note finale sans TD validés, W-05).
  VALIDER_NOTES_TD: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE'],
    droit: { fonction: 'F-18', niveau: 'V' },
    vers: null,
    routee: true,
  },
  // Double contrôle (RG-31) et contrôle des épreuves (É-12).
  POINTER_ASSOCIATIONS: {
    etats: ['SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-25', niveau: 'E' },
    vers: null,
    routee: true,
  },
  POINTER_NOTES: { etats: ['SAISIE', 'CONTROLEE'], droit: { fonction: 'F-25', niveau: 'V' }, vers: null, routee: true },
  CONTROLER: { etats: ['SAISIE'], droit: { fonction: 'F-25', niveau: 'V' }, vers: 'CONTROLEE', routee: true },
  RENVOYER_SAISIE: {
    etats: ['SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-25', niveau: 'V' },
    vers: 'SAISIE',
    routee: true,
  },
  // Renvoi en saisie d'un opérateur (RG-60) : en-têtes ou notes d'une épreuve, avec motif ; la session CONTROLEE
  // revient en SAISIE (décision de l'utilisateur du 23/12/2026).
  RENVOYER_OPERATEUR: {
    etats: ['SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-25', niveau: 'V' },
    vers: 'SAISIE',
    routee: true,
  },
  // Levée d'anonymat d'une seule épreuve (matière), dès qu'elle est contrôlée et doublement pointée (décision du chef
  // de produit du 18/12/2026) ; la session passe en ANONYMAT_LEVE avec la dernière épreuve levée.
  LEVER_ANONYMAT_EPREUVE: {
    etats: ['SAISIE', 'CONTROLEE'],
    droit: { fonction: 'F-26', niveau: 'E' },
    vers: null,
    routee: true,
  },
  LEVER_ANONYMAT: {
    etats: ['CONTROLEE'],
    droit: { fonction: 'F-26', niveau: 'E' },
    vers: 'ANONYMAT_LEVE',
    routee: true,
  },
  // Calcul (I2-07, É-13) : premier calcul ANONYMAT_LEVE → CALCULEE ; recalcul en CALCULEE (nouvelle exécution,
  // l'ancienne est conservée).
  CALCULER: {
    etats: ['ANONYMAT_LEVE', 'CALCULEE'],
    droit: { fonction: 'F-27', niveau: 'E' },
    vers: 'CALCULEE',
    routee: true,
  },
  // Mode de calcul de la note finale (RG-65) : changé avec un motif jusqu'à la publication ; une session déjà calculée
  // est recalculée dans la même transaction (nouvelle exécution), sans changer d'état.
  CHANGER_MODE_CALCUL: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE'],
    droit: { fonction: 'F-76', niveau: 'E' },
    vers: null,
    routee: true,
  },
  // Création de la session de rattrapage depuis la session normale publiée (§ 7.2, É-13) : l'état de la session
  // normale ne change pas. Droit V de F-32 : celui du responsable des examens (E est la saisie des opérateurs).
  CREER_RATTRAPAGE: {
    etats: ['PUBLIEE'],
    droit: { fonction: 'F-32', niveau: 'V' },
    vers: null,
    routee: true,
  },
  // Demandes de correction (RG-57, É-30) : déposées et appliquées jusqu'à la délibération ; à la publication et au
  // verrouillage (ou dès qu'un PV définitif de la session existe), les requêtes des étudiants (F-37, F-38) prennent
  // le relais. Le droit dépend de l'objet de la demande (section demandes_correction de habilitations.yaml) : il est
  // vérifié par le service, la route étant ouverte à tout compte connecté ; la table porte le droit de traitement
  // des notes d'examen, à titre indicatif.
  DEMANDER_CORRECTION: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE'],
    droit: { fonction: 'F-25', niveau: 'E' },
    vers: null,
    routee: false,
  },
  APPLIQUER_CORRECTION: {
    etats: ['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE', 'PV_PROVISOIRE', 'DELIBEREE'],
    droit: { fonction: 'F-25', niveau: 'V' },
    vers: null,
    routee: false,
  },
  // Délibération (RG-10, RG-13) : seulement les sessions de `deliberation.sessions` (le rattrapage) ; décisions
  // collectives du jury enregistrées puis recalculées par le moteur (deliberation.service.ts).
  EDITER_PV_PROVISOIRE: {
    etats: ['CALCULEE'],
    droit: { fonction: 'F-33', niveau: 'E' },
    vers: 'PV_PROVISOIRE',
    routee: true,
  },
  SAISIR_DECISIONS: {
    etats: ['PV_PROVISOIRE', 'DELIBEREE'],
    droit: { fonction: 'F-34', niveau: 'E' },
    vers: null,
    routee: true,
  },
  DELIBERER: { etats: ['PV_PROVISOIRE'], droit: { fonction: 'F-34', niveau: 'E' }, vers: 'DELIBEREE', routee: true },
  // W-07 étape 4 : dépôt des éléments de délibération signés (référence + PDF), une seule fois, sur une session
  // délibérée (puis publiée ou verrouillée si le dépôt a tardé) ; le document déposé est figé.
  DEPOSER_ELEMENTS_SIGNES: {
    etats: ['DELIBEREE', 'PUBLIEE', 'VERROUILLEE'],
    droit: { fonction: 'F-34', niveau: 'E' },
    vers: null,
    routee: true,
  },
  // CALCULEE pour une session sans délibération (normale, RG-10), DELIBEREE pour le rattrapage. Une seule étape, au
  // droit qui valide (F-40 V, responsable de la faculté) ; retenues de RG-30 créées dans la même transaction.
  PUBLIER: {
    etats: ['CALCULEE', 'DELIBEREE'],
    droit: { fonction: 'F-40', niveau: 'V' },
    vers: 'PUBLIEE',
    routee: true,
  },
  // Requête fondée (RG-15) : nouvelle version de la note et recalcul, la session reste PUBLIEE ; une session
  // verrouillée se rouvre d'abord (motif).
  TRAITER_REQUETE: { etats: ['PUBLIEE'], droit: { fonction: 'F-38', niveau: 'V' }, vers: 'PUBLIEE', routee: true },
  // Acquis créés au verrouillage, annulés (jamais supprimés) à la réouverture (RG-26, DA-67) ; verrouillage refusé
  // avant la date limite des requêtes ou tant qu'une requête reste à traiter (verrouillage.service.ts).
  VERROUILLER: { etats: ['PUBLIEE'], droit: { fonction: 'F-36', niveau: 'V' }, vers: 'VERROUILLEE', routee: true },
  ROUVRIR: { etats: ['VERROUILLEE'], droit: { fonction: 'F-36', niveau: 'V' }, vers: 'DELIBEREE', routee: true },
} as const satisfies Record<string, RegleAction>;

export type ActionSession = keyof typeof ACTIONS_SESSION;

export function estPermise(action: ActionSession, etat: EtatSession): boolean {
  return (ACTIONS_SESSION[action].etats as readonly EtatSession[]).includes(etat);
}

// Refuse l'action hors des états permis : 409 ETAT_SESSION_INVALIDE, avec l'état courant et les états permis.
export function verifierEtat(action: ActionSession, etat: EtatSession): void {
  if (!estPermise(action, etat))
    throw erreurs.etatSessionInvalide({ action, etat, etatsPermis: [...ACTIONS_SESSION[action].etats] });
}

// Actions permises dans un état (affichées par l'interface ; le serveur revérifie toujours).
export function actionsPermises(etat: EtatSession): ActionSession[] {
  return (Object.keys(ACTIONS_SESSION) as ActionSession[]).filter((a) => estPermise(a, etat));
}
