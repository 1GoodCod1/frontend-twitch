import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { ru } from './locales/ru';

export const LANG_STORAGE_KEY = 'strogo-tv-ui-lang';
const LEGACY_LANG_STORAGE_KEY = 'vibeloot-ui-lang';

function readInitialLang(): 'en' | 'ru' {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY) ?? localStorage.getItem(LEGACY_LANG_STORAGE_KEY);
    if (raw === 'ru' || raw === 'en') return raw;
  } catch {
    /* ignore */
  }
  return 'ru';
}

const initial = readInitialLang();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en as Record<string, unknown> },
    ru: { translation: ru as Record<string, unknown> },
  },
  lng: initial,
  fallbackLng: 'ru',
  interpolation: { escapeValue: false },
});

function syncDocumentLang(lng: string) {
  document.documentElement.lang = lng === 'ru' ? 'ru' : 'en';
}

syncDocumentLang(initial);

i18n.on('languageChanged', (lng) => {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lng === 'ru' ? 'ru' : 'en');
  } catch {
    /* ignore */
  }
  syncDocumentLang(lng);
});

export default i18n;
