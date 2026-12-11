import { Component, OnInit, signal } from '@angular/core';
import { originKeys, origins, type Origin } from '../customs-review/customs-api';
import { AdminPage } from '../workspace/admin/admin-page';
import { incidentApi } from './incident-api';

@Component({templateUrl: './safety-areas.html'})
export class SafetyAreasPage extends AdminPage implements OnInit {
  readonly origins = origins;
  readonly keys = originKeys;
  readonly origin = signal<Origin>('sohar_port');
  readonly areas = signal<Awaited<ReturnType<typeof incidentApi.areas>> | null>(null);
  readonly organizations = this.directory().organizations.filter(org => org.kind === 'safety');
  current() { return this.areas()?.find(a => a.origin === this.origin())?.organization_id ?? ''; }
  async ngOnInit() {
    try { this.areas.set(await incidentApi.areas()); }
    catch (error) { this.session.failure(error); }
  }
  async assign(value: string) {
    this.saving.set(true);
    try {
      await incidentApi.assign(this.origin(), this.current() || null, value || null);
      await this.ngOnInit();
      this.session.notify('Response area saved.', 'تم حفظ نطاق الاستجابة.');
    } catch (error) { this.session.failure(error); await this.ngOnInit(); }
    finally { this.saving.set(false); }
  }
}
