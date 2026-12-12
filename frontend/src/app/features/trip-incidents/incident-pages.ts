import { RefreshButton } from '../../shared/refresh-button';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { outcomes } from '../environmental-assessments/environment-api';
import { IconComponent } from '../../shared/presentation';
import { omanTime } from '../../shared/oman-time';
import { origins } from '../customs-review/customs-api';
import { WorkspacePage } from '../workspace/workspace-page';
import { transportApi, type Detail } from '../transport/transport-api';
import { IncidentBriefPanel } from './incident-brief';
import { incidentApi, incidentStates, type Decision } from './incident-api';

@Component({templateUrl: './report.html', imports: [RouterLink]})
export class DriverReportPage extends WorkspacePage implements OnInit {
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly trip = signal<Detail | null>(null);
  readonly description = signal('');
  readonly busy = signal(false);
  private readonly requestId = crypto.randomUUID();

  async ngOnInit() {
    try { this.trip.set(await transportApi.detail('trips', this.id)); }
    catch (error) { this.session.failure(error); }
  }
  async report() {
    if (this.busy() || !this.description().trim()) return;
    this.busy.set(true);
    try {
      await incidentApi.report(this.id, this.requestId, this.description().trim());
      await this.session.router.navigate(['/workspace/trips', this.id]);
      this.session.notify('Incident reported.', 'تم إرسال البلاغ.');
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}

@Component({templateUrl: './queue.html', imports: [RefreshButton, RouterLink]})
export class SafetyQueuePage extends WorkspacePage implements OnInit {
  readonly states = incidentStates;
  readonly origins = origins;
  readonly time = omanTime;
  readonly rows = signal<Awaited<ReturnType<typeof incidentApi.list>> | null>(null);
  readonly busy = signal(false);
  ngOnInit() { void this.refresh(); }
  async refresh() {
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.rows.set(await incidentApi.list()); }
    catch (error) { this.rows.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}

@Component({templateUrl: './review.html', styleUrl: './incident-detail.css', imports: [RouterLink, IconComponent, IncidentBriefPanel]})
export class IncidentDetailPage extends WorkspacePage implements OnInit {
  readonly outcomes = outcomes;
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly states = incidentStates;
  readonly time = omanTime;
  readonly origins = origins;
  readonly row = signal<Awaited<ReturnType<typeof incidentApi.detail>> | null>(null);
  readonly note = signal('');
  readonly busy = signal(false);
  async ngOnInit() {
    try { this.row.set(await incidentApi.detail(this.id)); }
    catch (error) { this.session.failure(error); }
  }
  async decide(status: Decision) {
    if (this.busy() || !this.note().trim()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await incidentApi.review(this.id, status, this.note().trim());
      this.row.set(await incidentApi.detail(this.id));
      this.session.notify('Decision recorded.', 'تم تسجيل القرار.');
    } catch (error) {
      this.row.set(null);
      this.session.failure(error);
      await this.ngOnInit();
    } finally { this.busy.set(false); }
  }
}
