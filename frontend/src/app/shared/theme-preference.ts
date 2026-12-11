import { signal } from '@angular/core';

const storageKey = 'ct_theme';
type Theme = 'system' | 'light' | 'dark';
const selection = signal<Theme>('system');
export const themePreference = selection.asReadonly();

function apply(value: string | null) {
  const mode = value === 'light' || value === 'dark' ? value : 'system';
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.dataset.theme = mode;
  selection.set(mode);
}

export function initializeTheme() {
  try {
    apply(localStorage.getItem(storageKey));
  } catch {
    apply(null);
  }
  window.addEventListener('storage', (event) => {
    if (event.storageArea === window.localStorage && (event.key === storageKey || event.key === null)) {
      apply(event.newValue);
    }
  });
}

export function selectTheme(value: string) {
  apply(value);
  try {
    if (selection() === 'system') localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, selection());
  } catch {
    // The selected theme still applies to the open page when storage is unavailable.
  }
}
