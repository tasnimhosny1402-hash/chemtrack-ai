import { ActivatedRoute } from '@angular/router';
import { pages } from '../workspace-navigation';
import { request } from '../workspace-api';
import { Component, computed, inject, signal } from '@angular/core';
import { AdminPage } from './admin-page';
import { customsApi, origins, originKeys } from '../../customs-review/customs-api';
@Component({ templateUrl: './jurisdictions.component.html' })
export class JurisdictionsPage extends AdminPage {
  readonly traffic = inject(ActivatedRoute).snapshot.routeConfig?.path === pages.trafficAreas.path;
  readonly origins = origins;
  readonly originKeys = originKeys;
  readonly officerId = signal('');
  readonly officers = computed(() =>
    this.directory().accounts.filter((a) => a.active && a.roles.includes(this.traffic ? 'traffic' : 'customs')),
  );
  async saveJurisdiction(e: SubmitEvent) {
    const saved = await this.save(e, (d) => {
      const officer = String(d.get('officer'));
      const origins = d.getAll('origin').map(String);
      return this.traffic
        ? request<void>('admin/accounts/' + encodeURIComponent(officer) + '/traffic-jurisdiction', 'PUT', { origins })
        : customsApi.assign(officer, origins);
    });
    if (saved) this.officerId.set('');
  }
}
