import { Component, input, signal } from '@angular/core';
import { ApiError } from '../workspace/workspace-api';
import { WorkspacePage } from '../workspace/workspace-page';
import { incidentApi, type IncidentBrief } from './incident-api';

@Component({
  selector: 'ct-incident-brief',
  templateUrl: './incident-brief.html',
  styleUrl: './incident-brief.css',
})
export class IncidentBriefPanel extends WorkspacePage {
  readonly incidentId = input.required<string>();
  readonly preview = input.required<string>();
  readonly expanded = signal(false);
  readonly busy = signal(false);
  readonly result = signal<IncidentBrief | null>(null);
  readonly error = signal<'excerpt' | 'unavailable' | null>(null);

  async generate(excerpt: string) {
    if (this.busy() || !excerpt.trim()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.result.set(await incidentApi.brief(this.incidentId(), this.ar() ? 'ar' : 'en', excerpt.trim()));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) this.session.failure(e);
      else this.error.set(e instanceof ApiError && e.status === 422 ? 'excerpt' : 'unavailable');
    } finally {
      this.busy.set(false);
    }
  }
}
