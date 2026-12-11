import { RefreshButton } from '../../shared/refresh-button';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { omanTime } from '../../shared/oman-time';
import { IconComponent } from '../../shared/presentation';
import { WorkspacePage } from '../workspace/workspace-page';
import { ApiError } from '../workspace/workspace-api';
import { origins } from '../customs-review/customs-api';
import { AssessmentSummary } from './assessment-summary';
import { environmentApi, outcomes, type Outcome, type EnvironmentCase } from './environment-api';

@Component({templateUrl: './environment-queue.html', imports: [RefreshButton, RouterLink]})
export class EnvironmentalQueuePage extends WorkspacePage implements OnInit {
  readonly rows = signal<Awaited<ReturnType<typeof environmentApi.list>> | null>(null);
  readonly busy = signal(false);
  readonly origins = origins;
  readonly time = omanTime;
  ngOnInit() { void this.refresh(); }
  async refresh() {
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.rows.set(await environmentApi.list()); }
    catch (error) { this.rows.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}

@Component({
  templateUrl: './environment-case.html', styleUrl: '../trip-incidents/review.css',
  imports: [RouterLink, IconComponent, AssessmentSummary]
})
export class EnvironmentalCasePage extends WorkspacePage implements OnInit {
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly row = signal<EnvironmentCase | null>(null);
  readonly outcome = signal<Outcome | ''>('');
  readonly findings = signal('');
  readonly busy = signal(false);
  readonly origins = origins;
  readonly outcomes = outcomes;
  readonly choices = Object.keys(outcomes) as Outcome[];
  readonly time = omanTime;
  ngOnInit() { void this.refresh(); }
  async refresh() {
    try { this.row.set(await environmentApi.detail(this.id)); }
    catch (error) { this.row.set(null); this.session.failure(error); }
  }
  async record() {
    const outcome = this.outcome();
    const findings = this.findings().trim();
    if (!outcome || !findings || this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await environmentApi.assess(this.id, outcome, findings);
      this.row.set(await environmentApi.detail(this.id));
      this.session.notify('Assessment recorded.', 'تم تسجيل التقييم البيئي.');
    } catch (error) {
      if (error instanceof ApiError && [404, 409].includes(error.status)) await this.refresh();
      this.session.failure(error);
    } finally { this.busy.set(false); }
  }
}
