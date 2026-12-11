import { Component, signal } from '@angular/core';
import { AdminPage } from './admin-page';
import { RouterLink } from '@angular/router';
import { type Account, workspaceApi } from '../workspace-api';
@Component({
  imports: [RouterLink],
  styles: [
    '.account-row {display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap}',
  ],
  templateUrl: './accounts.component.html',
})
export class AccountsPage extends AdminPage {
  readonly editing = signal('');
  async update(e: SubmitEvent, account: Account) {
    if (
      await this.save(e, (d) =>
        workspaceApi.access(account.id, d.getAll('role').map(String), d.has('active')),
      )
    )
      this.editing.set('');
  }
}
