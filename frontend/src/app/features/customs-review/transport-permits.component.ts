import { RefreshButton } from '../../shared/refresh-button';
import { Component, OnInit, signal } from '@angular/core';
import { WorkspacePage } from '../workspace/workspace-page';
import { customsApi, origins, type PermitCase } from './customs-api';

@Component({ imports: [RefreshButton], templateUrl: './transport-permits.component.html' })
export class TransportPermitsPage extends WorkspacePage implements OnInit {
  readonly rows = signal<PermitCase[] | null>(null);
  readonly busy = signal(false);
  readonly origins = origins;

  ngOnInit() {
    void this.refresh();
  }

  async refresh() {
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      this.rows.set(await customsApi.permits());
    } catch (error) {
      this.rows.set(null);
      this.session.failure(error);
    } finally {
      this.busy.set(false);
    }
  }

  async issue(row: PermitCase) {
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      const permit = await customsApi.issuePermit(row);
      this.rows.set(await customsApi.permits());
      this.session.notify('Issued permit ' + permit.permit_number, 'صدر التصريح ' + permit.permit_number);
    } catch (error) {
      this.rows.set(null);
      this.session.failure(error);
    } finally {
      this.busy.set(false);
    }
  }
}
