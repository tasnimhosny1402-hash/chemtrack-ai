import { inject } from '@angular/core';
import { WorkspaceSession } from './workspace-session';

export abstract class WorkspacePage {
  readonly session = inject(WorkspaceSession);
  readonly ar = this.session.ar;
  t(en: string, ar: string) {
    return this.session.t(en, ar);
  }
}
