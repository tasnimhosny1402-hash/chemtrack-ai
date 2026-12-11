import { Component, input, resource } from '@angular/core';
import { IconComponent, LocalizedPage } from '../../shared/presentation';
import { customsApi } from '../customs-review/customs-api';
import type { Identity } from '../workspace/workspace-api';

@Component({
  selector: 'ct-customs-queue-card',
  imports: [IconComponent],
  styleUrl: './home-shipment-card.css',
  template: `
    <section class="hp" aria-labelledby="customs-queue-title">
      <header class="hp-h">
        <ct-icon aria-hidden="true" [icon]="{ name: 'shield', size: 20 }" />
        <h2 id="customs-queue-title">{{ t('Customs review queue') }}</h2>
      </header>
      <div class="hp-b">
        @if (summary.isLoading()) {
          <p role="status">{{ t('Loading queue…') }}</p>
        } @else if (summary.error()) {
          <p role="alert">{{ t('Could not load the pending shipment count.') }}</p>
          <button type="button" class="btn" (click)="summary.reload()">{{ t('Try again') }}</button>
        } @else if (summary.value(); as queue) {
          <div class="hp-ship">
            <span class="shipment-icon"><ct-icon aria-hidden="true" [icon]="{ name: 'pkg', size: 24 }" /></span>
            <div>
              <small>{{ t('Shipments awaiting review in your jurisdiction') }}</small>
              <bdi class="mono">{{ queue.pending_count }}</bdi>
            </div>
          </div>
        }
        <a class="btn btn-primary" href="/workspace/customs">{{ t('Open review queue') }}</a>
      </div>
    </section>
  `,
})
export class CustomsQueueCardComponent extends LocalizedPage {
  readonly identity = input.required<Identity>();
  protected readonly summary = resource({ params: () => this.identity(), loader: () => customsApi.queueSummary() });
}
