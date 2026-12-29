import type { TFunction } from 'i18next';
import { ApiError, errorMessage } from '../../api/client';
import { formatTime } from '../../i18n/formats';

/**
 * Sign-in error message (É-01, messages): never says whether the name or the password is wrong; gives the end of
 * a temporary block (`params.jusqua`, ISO date).
 */
export function messageConnexion(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    if (error.code === 'TROP_DE_TENTATIVES') {
      const fin = error.params?.jusqua;
      const date = typeof fin === 'string' ? new Date(fin) : null;
      return date && !Number.isNaN(date.getTime())
        ? t('e01.erreurs.bloqueJusqua', { heure: formatTime(date) })
        : t('e01.erreurs.bloque');
    }
    if (error.code === 'COMPTE_INACTIF')
      return t(error.params?.raison === 'AUCUN_PROFIL' ? 'e01.erreurs.sansProfil' : 'e01.erreurs.inactif');
    if (error.status === 401) return t('e01.erreurs.identifiants');
  }
  return errorMessage(error);
}
