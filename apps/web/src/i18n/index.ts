import en from '@fseg/contrats/i18n/en.json';
import fr from '@fseg/contrats/i18n/fr.json';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { installerMessagesZod } from './messagesZod';

installerMessagesZod();

/** Language chosen before signing in (sign-in screen); once signed in, the account language prevails. */
export const LANGUAGE_STORAGE_KEY = 'fseg.langue';

export type Language = 'fr' | 'en';

function initialLanguage(): Language {
  const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return stored === 'en' ? 'en' : 'fr';
}

// Same catalogues as the server (packages/contrats/src/i18n): one text, one key, never duplicated.
void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
  returnNull: false,
  showSupportNotice: false,
});

/** Switches language without reloading the page or losing input (common frame, header). */
export function applyLanguage(language: Language) {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  document.documentElement.lang = language;
  return i18n.changeLanguage(language);
}

export default i18n;
