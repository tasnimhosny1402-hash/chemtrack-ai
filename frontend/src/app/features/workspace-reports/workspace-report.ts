import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { omanTime } from '../../shared/oman-time';
import { RefreshButton } from '../../shared/refresh-button';
import { origins, type Origin } from '../customs-review/customs-api';
import { request } from '../workspace/workspace-api';
import { WorkspacePage } from '../workspace/workspace-page';
import { type Kind, reportPages } from './report-pages';
import { dateLabels, exportable, statusLabels } from './report-config';

interface Row {
  id: string; shipment: string; origin: Origin | null; event_at: string; status: string;
  description?: string; decision_reason?: string | null; findings?: string | null;
  escalation_reason?: string; quantity_kg?: number | null; permit_number?: string | null;
}
interface Report { counts: Record<string, number>; rows: Row[]; page_size: number }

@Component({templateUrl:'./workspace-report.html', styleUrl:'./workspace-report.css', imports:[RouterLink, RefreshButton]})
export class WorkspaceReportPage extends WorkspacePage implements OnInit {
  readonly kind: Kind = inject(ActivatedRoute).snapshot.data['reportKind'];
  readonly config = reportPages[this.kind];
  readonly canExport = exportable.has(this.kind);
  readonly cases = this.kind === 'safety' || this.kind === 'environment';
  readonly dateLabel = dateLabels[this.kind];
  readonly origins = origins;
  readonly time = omanTime;
  readonly busy = signal(false);
  readonly result = signal<Report | null>(null);
  readonly page = signal(1);
  readonly filters = signal('');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly entries = computed(() => Object.entries(this.result()?.counts ?? {}));
  readonly total = computed(() => this.entries().reduce((sum, [,count]) => sum + count, 0));
  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / (this.result()?.page_size ?? 1))));
  ngOnInit() { void this.load(); }
  status(key: string) { return statusLabels[key]?.[this.ar() ? 1 : 0] ?? key; }
  async load(page = this.page(), filters = this.filters()) {
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      const query = new URLSearchParams(filters);
      query.set('page', String(page));
      const report = await request<Report>(`reports/${this.kind}?${query}`);
      this.result.set(report);
      this.filters.set(filters);
      this.page.set(page);
    } catch (error) { this.result.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
  apply(shipment: string, start: string, end: string) {
    const query = new URLSearchParams();
    if (shipment.trim()) query.set('shipment', shipment.trim());
    if (start) query.set('start', start);
    if (end) query.set('end', end);
    void this.load(1, query.toString());
  }
}
