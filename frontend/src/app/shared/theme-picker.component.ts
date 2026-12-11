import { Component, input } from '@angular/core';
import { selectTheme, themePreference } from './theme-preference';

@Component({
  selector: 'ct-theme-picker',
  template: `
    <label>
      <span class="theme-icon" aria-hidden="true"></span>
      <select #picker [attr.aria-label]="ar() ? 'المظهر' : 'Appearance'" [value]="preference()"
              (change)="choose(picker.value)">
        <option value="system">{{ ar() ? 'حسب النظام' : 'System theme' }}</option>
        <option value="light">{{ ar() ? 'فاتح' : 'Light' }}</option>
        <option value="dark">{{ ar() ? 'داكن' : 'Dark' }}</option>
      </select>
    </label>
  `,
  styles: [`
    :host { display: inline-flex; }
    label { display: inline-flex; position: relative; align-items: center; }
    .theme-icon {
      pointer-events: none; position: absolute; inset-inline-start: .72rem;
      width: .95rem; height: .95rem; border: 1.5px solid currentColor; border-radius: 50%;
      background: linear-gradient(90deg, currentColor 50%, transparent 50%); color: var(--blue-ink);
    }
    select {
      min-height: 2.65rem; padding-block: .3rem; padding-inline: 1.95rem .4rem;
      border: 1px solid var(--line-2); border-radius: .75rem; background: var(--surface);
      color: var(--ink); font: inherit; font-size: .92rem; cursor: pointer;
    }
    select:hover { border-color: var(--blue); }
  `],
})
export class ThemePickerComponent {
  readonly ar = input.required<boolean>();
  protected readonly preference = themePreference;
  protected readonly choose = selectTheme;
}
