import { Component } from '@angular/core';
import { WorkspacePage } from './workspace-page';
import { roleName } from './labels';

@Component({
  templateUrl: './profile.component.html',
  styles: [
    `
      :host {
        display: grid;
        gap: 1rem;
      }
      form {
        max-width: 28rem;
      }
      dl {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 0.6rem 1.4rem;
        margin: 0;
      }
      dt {
        color: var(--ink-2);
      }
      dd {
        margin: 0;
        overflow-wrap: anywhere;
      }
    `,
  ],
})
export class ProfilePage extends WorkspacePage {
  readonly roleName = roleName;
}
