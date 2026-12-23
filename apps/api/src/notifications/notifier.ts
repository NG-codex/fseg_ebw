// Création des notifications du circuit OSE / OSN / RE (DA-64), appelée DANS la transaction de l'événement : si
// l'écriture échoue, l'événement échoue (comme le journal d'audit, invariant 2). Destinataires choisis par compte
// ou par droit F-xx (invariant 11 : aucun code de profil). Les paramètres ne portent que le code de la matière, la
// cible et le motif saisi par le responsable : jamais l'identité d'un étudiant (invariant 3).
import type { TypeNotification } from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

export type Destinataire = { compte: string } | { fonction: `F-${string}`; niveau: 'E' | 'V' | 'L' };

export interface Notifiable {
  type: TypeNotification;
  cle: string;
  params: Record<string, string | number>;
  lien: string | null;
}

// Droits du circuit : saisie des en-têtes (F-20 E), saisie des notes (F-23 E), contrôle (F-25 V).
export const DROIT_EN_TETES: Destinataire = { fonction: 'F-20', niveau: 'E' };
export const DROIT_NOTES: Destinataire = { fonction: 'F-23', niveau: 'E' };
export const DROIT_CONTROLE: Destinataire = { fonction: 'F-25', niveau: 'V' };

export async function notifier(
  tx: Tx,
  auteurId: string | undefined,
  destinataires: Destinataire[],
  n: Notifiable,
): Promise<void> {
  const vus = new Set<string>();
  const data: Prisma.NotificationCreateManyInput[] = [];
  for (const d of destinataires) {
    const cle = 'compte' in d ? `c:${d.compte}` : `d:${d.fonction}:${d.niveau}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    data.push({
      ...('compte' in d ? { destinataireId: d.compte } : { fonction: d.fonction, niveau: d.niveau }),
      type: n.type,
      cle: n.cle,
      params: n.params,
      lien: n.lien,
      creeParId: auteurId ?? null,
    });
  }
  if (data.length) await tx.notification.createMany({ data });
}

// Le compte qui a validé une saisie, sinon le droit de cette saisie.
export function compteOuDroit(compte: string | null | undefined, droit: Destinataire): Destinataire {
  return compte ? { compte } : droit;
}

export interface Levable {
  id: string;
  sessionId: string;
  codeMatiere: string;
  enTetesTerminesParId: string | null;
  notesTermineesParId: string | null;
}

// Levée de l'anonymat d'une épreuve (RG-60, DA-64) : les deux opérateurs qui ont validé (à défaut, les droits de
// saisie) apprennent que la saisie de l'épreuve est close.
export async function notifierLevee(tx: Tx, auteurId: string | undefined, e: Levable): Promise<void> {
  await notifier(
    tx,
    auteurId,
    [compteOuDroit(e.enTetesTerminesParId, DROIT_EN_TETES), compteOuDroit(e.notesTermineesParId, DROIT_NOTES)],
    { type: 'ANONYMAT_LEVE', cle: 'notifications.anonymatLeve', params: { matiere: e.codeMatiere }, lien: null },
  );
}
