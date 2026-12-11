import { Component, computed, input } from '@angular/core';
import { selectTheme, themePreference } from './theme-preference';

@Component({
  selector: 'ct-theme-picker',
  template: `
    <label [attr.title]="description()">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20"
           fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        @switch (preference()) {
          @case ('light') {
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          }
          @case ('dark') {
            <path d="M20.5 14.4A8.8 8.8 0 0 1 9.6 3.5a9 9 0 1 0 10.9 10.9Z" />
          }
          @default {
            <rect x="2.5" y="4" width="19" height="13" rx="2" />
            <path d="M12 17v3m-4 0h8" />
          }
        }
      </svg>
      <select #picker [attr.aria-label]="ar() ? 'المظهر' : 'Appearance'" [attr.title]="description()"
              [value]="preference()" (change)="choose(picker.value)">
        <option value="system">{{ ar() ? 'حسب النظام' : 'System theme' }}</option>
        <option value="light">{{ ar() ? 'فاتح' : 'Light' }}</option>
        <option value="dark">{{ ar() ? 'داكن' : 'Dark' }}</option>
      </select>
    </label>
  `,
  styles: [`
    :host { display: inline-flex; }
    label {
      display: grid; place-items: center; position: relative; box-sizing: border-box;
      inline-size: 2.75rem; block-size: 2.75rem; border: 1px solid var(--teal);
      border-radius: .75rem; background: var(--teal-soft); color: var(--teal-ink);
    }
    select {
      position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer;
      font: inherit;
    }
    label:hover { background: color-mix(in srgb, var(--teal) 12%, var(--teal-soft)); }
    label:has(select:focus-visible) { outline: 2px solid var(--blue); outline-offset: 2px; }
    @media (forced-colors: active) { label:has(select:focus-visible) { outline-color: Highlight; } }
  `],
})
export class ThemePickerComponent {
  readonly ar = input.required<boolean>();
  protected readonly preference = themePreference;
  protected readonly choose = selectTheme;
  protected readonly description = computed(() => {
    const modes = { light: ['Light', 'فاتح'], dark: ['Dark', 'داكن'], system: ['System theme', 'حسب النظام'] };
    const mode = modes[this.preference()];
    return this.ar() ? 'المظهر · ' + mode[1] : 'Appearance · ' + mode[0];
  });
}
