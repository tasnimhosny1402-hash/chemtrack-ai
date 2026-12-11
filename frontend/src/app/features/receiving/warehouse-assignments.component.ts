import { Component, computed, signal } from '@angular/core';
import { AdminPage } from '../workspace/admin/admin-page';
import { receivingApi } from './receiving-api';

@Component({ templateUrl: './warehouse-assignments.html' })
export class WarehouseAssignmentsPage extends AdminPage {
  readonly staff = computed(() => this.directory().accounts.filter(a => a.active && a.roles.includes('warehouse')));
  readonly accountId = signal('');
  readonly employee = computed(() => this.staff().find(a => a.id === this.accountId()));

  async assign(event: SubmitEvent) {
    const account = this.employee();
    if (account && await this.save(event, data => receivingApi.assign(account.id, account.warehouse_id,
      String(data.get('warehouse')) || null))) this.accountId.set('');
  }
}
