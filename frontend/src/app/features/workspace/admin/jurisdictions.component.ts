import { Component, computed, signal } from '@angular/core';
import { AdminPage } from './admin-page';
import { customsApi, origins, originKeys } from '../../customs-review/customs-api';
@Component({ templateUrl: './jurisdictions.component.html' })
export class JurisdictionsPage extends AdminPage {
  readonly origins = origins;
  readonly originKeys = originKeys;
  readonly officerId = signal('');
  readonly officers = computed(() =>
    this.directory().accounts.filter((a) => a.active && a.roles.includes('customs')),
  );
  async saveJurisdiction(e: SubmitEvent) {
    if (
      await this.save(e, (d) => customsApi.assign(String(d.get('officer')), d.getAll('origin').map(String)))
    )
      this.officerId.set('');
  }
}
