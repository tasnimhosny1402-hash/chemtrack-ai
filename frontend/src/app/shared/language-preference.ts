// A new browsing session starts in English, regardless of browser locale.
// Keep a deliberate language switch across reloads and routes in this tab.
const key = 'ct_lang';
export type Language = 'en' | 'ar';

export function readLanguage(): Language {
  try {
    return sessionStorage.getItem(key) === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export function applyLanguage(language: Language) {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  try {
    sessionStorage.setItem(key, language);
  } catch {
    // Switching still works on the current page when browser storage is blocked.
  }
}
