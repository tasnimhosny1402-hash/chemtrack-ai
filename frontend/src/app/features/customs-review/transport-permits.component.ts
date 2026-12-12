import { RefreshButton } from '../../shared/refresh-button';
import { PermitRoute } from '../../shared/permit-route';
import { ApiError } from '../workspace/workspace-api';
import { Component, computed, OnInit, signal } from '@angular/core';
import { WorkspacePage } from '../workspace/workspace-page';
import { customsApi, origins, type PermitCase } from './customs-api';

@Component({ imports: [RefreshButton, PermitRoute], styleUrl: './transport-permits.component.css', templateUrl: './transport-permits.component.html' })
export class TransportPermitsPage extends WorkspacePage implements OnInit {
  readonly rows = signal<PermitCase[] | null>(null);
  readonly busy = signal(false);
  readonly origins = origins;

  readonly selected = signal<PermitCase | null>(null);
  readonly description = signal('');
  readonly lines = signal('');
  readonly checkpoints = computed(() => this.lines().split(/\r?\n/).map(s => s.trim()).filter(Boolean));
  readonly invalid = computed(() => {
    const points = this.checkpoints();
    return points.length > 20 || points.some(point => point.length > 100)
      || (points.length > 0 && !this.description().trim());
  });

  open(row: PermitCase | null) {
    this.session.clearFeedback();
    this.description.set('');
    this.lines.set('');
    this.selected.set(row);
  }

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
    if (this.busy() || this.invalid() || row.permit_number) return;
    const description = this.description().trim();
    const route = description ? {description, checkpoints: this.checkpoints()} : null;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      const permit = await customsApi.issuePermit(row, route);
      this.selected.set(null);
      this.rows.set(await customsApi.permits());
      this.session.notify('Issued permit ' + permit.permit_number, 'صدر التصريح ' + permit.permit_number);
    } catch (error) {
      if (error instanceof ApiError && [404, 409].includes(error.status)) {
        this.open(null);
        this.rows.set(null);
      }
      this.session.failure(error);
    } finally {
      this.busy.set(false);
    }
  }
}
