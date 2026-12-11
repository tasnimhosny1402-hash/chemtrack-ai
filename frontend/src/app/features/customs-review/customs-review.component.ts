import { RefreshButton } from '../../shared/refresh-button';
import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { customsApi, origins, type CustomsCase } from './customs-api';

@Component({ templateUrl: './customs-review.component.html', imports: [RefreshButton, RouterLink] })
export class CustomsReviewComponent extends WorkspacePage implements OnInit {
  readonly cases = signal<CustomsCase[] | null>(null);
  readonly busy = signal(false);
  readonly origins = origins;
  ngOnInit() {
    void this.refresh();
  }
  async refresh() {
    this.busy.set(true);
    try {
      this.cases.set(await customsApi.queue());
    } catch (error) {
      this.cases.set(null);
      this.session.failure(error);
    } finally {
      this.busy.set(false);
    }
  }
}
