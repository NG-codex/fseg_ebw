import { notifications } from '@mantine/notifications';
import { errorMessage } from '../api/client';
import i18n from '../i18n';

/** Success in green, 3 seconds (common frame, rule 3). */
export function notifySuccess(message: string) {
  notifications.show({ color: 'forest', message, autoClose: 3000, withBorder: true });
}

/** Error in red, kept until closed (common frame, rule 3). */
export function notifyError(error: unknown) {
  notifications.show({
    color: 'brick',
    title: i18n.t('commun.notifications.erreur'),
    message: errorMessage(error),
    autoClose: false,
    withBorder: true,
  });
}
