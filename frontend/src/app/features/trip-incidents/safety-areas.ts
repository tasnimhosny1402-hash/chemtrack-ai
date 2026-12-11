import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { originKeys, origins, type Origin } from '../customs-review/customs-api';
import { AdminPage } from '../workspace/admin/admin-page';
import { incidentApi, type AreaKind } from './incident-api';

@Component({templateUrl: './safety-areas.html'})
export class SafetyAreasPage extends AdminPage implements OnInit {
  readonly kind: AreaKind = inject(ActivatedRoute).snapshot.data['areaKind'] ?? 'safety';
  readonly origins = origins;
  readonly keys = originKeys;
  readonly origin = signal<Origin>('sohar_port');
  readonly areas = signal<Awaited<ReturnType<typeof incidentApi.areas>> | null>(null);
  readonly organizations = this.directory().organizations.filter(org => org.kind === this.kind);
  current() { return this.areas()?.find(a => a.origin === this.origin())?.organization_id ?? ''; }
  async ngOnInit() {
    try { this.areas.set(await incidentApi.areas(this.kind)); }
    catch (error) { this.session.failure(error); }
  }
  async assign(value: string) {
    this.saving.set(true);
    try {
      await incidentApi.assign(this.kind, this.origin(), this.current() || null, value || null);
      await this.ngOnInit();
      this.session.notify('Response area saved.', 'تم حفظ نطاق الاستجابة.');
    } catch (error) { this.session.failure(error); await this.ngOnInit(); }
    finally { this.saving.set(false); }
  }
}
