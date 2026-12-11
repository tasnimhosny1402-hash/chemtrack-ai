import { RouterLink } from '@angular/router';
import { Component, computed, signal } from '@angular/core';
import { AdminPage } from './admin-page';
import { workspaceApi } from '../workspace-api';
@Component({ imports: [RouterLink], templateUrl: './new-account.component.html' })
export class NewAccountPage extends AdminPage {
  readonly carrierSelected = signal(false);
  readonly orgId = signal('');
  readonly organization = computed(() => this.directory().organizations.find((o) => o.id === this.orgId()));
  async createUser(e: SubmitEvent) {
    if (
      await this.save(e, (d) =>
        workspaceApi.account(
          String(d.get('username')),
          String(d.get('password')),
          String(d.get('organization')),
          d.getAll('role').map(String),
          d.has('team_manager'),
        ),
      )
    )
      await this.session.router.navigateByUrl('/workspace/accounts');
  }
}
