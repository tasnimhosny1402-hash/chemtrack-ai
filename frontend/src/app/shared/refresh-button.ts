import { Component, input } from '@angular/core';
import { IconComponent } from './presentation';

@Component({
  selector: 'button[ctRefresh]',
  imports: [IconComponent],
  host: {
    type: 'button', class: 'btn btn-outline', '[disabled]': 'busy()', '[attr.aria-busy]': 'busy()',
  },
  template: `<span class="refresh-icon" aria-hidden="true"><ct-icon [icon]="{name: 'refresh', size: 16}" /></span>
             <span>{{ label() || (ar() ? 'تحديث' : 'Refresh') }}</span>`,
  styles: [`
    :host { min-block-size: 2.5rem; padding-inline: .85rem; gap: .45rem; }
    .refresh-icon { display: inline-flex; }
    @media (prefers-reduced-motion: no-preference) {
      :host([aria-busy="true"]) .refresh-icon { animation: spin 1s linear infinite; }
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `],
})
export class RefreshButton {
  readonly ar = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly label = input('');
}
