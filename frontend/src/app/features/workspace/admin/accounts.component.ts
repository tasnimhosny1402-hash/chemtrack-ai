import { Component, signal } from '@angular/core';
import { AdminPage } from './admin-page';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/presentation';
import { type Account, workspaceApi } from '../workspace-api';
@Component({
  imports: [RouterLink, IconComponent],
  styleUrl: './accounts.component.css',
  templateUrl: './accounts.component.html',
})
export class AccountsPage extends AdminPage {
  readonly editing = signal('');
  readonly carrierSelected = signal(false);
  edit(account: Account) {
    this.carrierSelected.set(account.roles.includes('transport'));
    this.editing.set(this.editing() === account.id ? '' : account.id);
  }
  async update(e: SubmitEvent, account: Account) {
    if (
      await this.save(e, (d) => workspaceApi.access(
        account.id, d.getAll('role').map(String), d.has('active'), d.has('active') && d.has('team_manager'),
      ))
    )
      this.editing.set('');
  }
}
