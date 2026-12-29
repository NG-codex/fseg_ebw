// Notifications dans l'application (circuit OSE / OSN / RE, DA-66) : « mes notifications » de l'en-tête. Le
// message se compose dans la langue de l'utilisateur à partir de la clé et des paramètres (invariant 15).
import { z } from 'zod';

export const TypeNotificationSchema = z.enum([
  'EN_TETES_VALIDES',
  'NOTES_VALIDEES',
  'SAISIE_RENVOYEE',
  'ANONYMAT_LEVE',
  // Publication en deux étapes (W-07, points 6.36-a et 6.36-b de la recette du 28/12/2026)
  'PUBLICATION_DEMANDEE',
  'PUBLICATION_REFUSEE',
  // Réouverture d'une session verrouillée (RG-14) : demande au responsable de la faculté, décision au demandeur.
  'REOUVERTURE_DEMANDEE',
  'REOUVERTURE_VALIDEE',
  'REOUVERTURE_REFUSEE',
]);
export type TypeNotification = z.infer<typeof TypeNotificationSchema>;

export const NotificationVueSchema = z.object({
  id: z.string(),
  type: TypeNotificationSchema,
  cle: z.string(), // clé du message dans fr.json / en.json (notifications.*)
  params: z.record(z.string(), z.union([z.string(), z.number()])),
  lien: z.string().nullable(),
  creeLe: z.string(),
  lu: z.boolean(),
});
export type NotificationVue = z.infer<typeof NotificationVueSchema>;

export const MesNotificationsSchema = z.object({
  notifications: z.array(NotificationVueSchema),
  nonLues: z.number().int().min(0),
});
export type MesNotifications = z.infer<typeof MesNotificationsSchema>;
