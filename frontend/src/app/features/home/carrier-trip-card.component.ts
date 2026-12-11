import { Component, input, resource } from '@angular/core';
import { omanTime } from '../../shared/oman-time';
import { IconComponent, LocalizedPage } from '../../shared/presentation';
import { states, transportApi } from '../transport/transport-api';
import type { Identity } from '../workspace/workspace-api';

@Component({
  selector: 'ct-carrier-trip-card',
  imports: [IconComponent],
  template: `
    <section class="card" aria-labelledby="carrier-trip-title">
      <div class="row">
        <ct-icon [icon]="{ name: 'truck', size: 22 }" />
        <h2 id="carrier-trip-title">{{ t('Current fleet trip') }}</h2>
      </div>
      @if (trip.isLoading()) {
        <p role="status">{{ t('Loading trip…') }}</p>
      } @else if (trip.error()) {
        <p role="alert">{{ t('Could not load the trip.') }}</p>
        <button type="button" class="btn" (click)="trip.reload()">{{ t('Try again') }}</button>
      } @else if (trip.value(); as current) {
        <dl>
          <dt>{{ t('Shipment number') }}</dt>
          <dd class="shipment-number"><bdi>{{ current.registration_number }}</bdi></dd>
          <dt>{{ t('Trip status') }}</dt>
          <dd><span class="status">{{ states[current.status][language() === 'ar' ? 1 : 0] }}</span></dd>
          <dt>{{ t('Last location reading') }}</dt>
          <dd>@if (current.last_location_at; as timestamp) {
            <time [attr.datetime]="timestamp">{{ omanTime(timestamp, language() === 'ar') }}</time>
          } @else { {{ t('No location reading yet') }} }</dd>
        </dl>
        <a class="btn btn-primary" [href]="'/workspace/fleet/' + current.id">{{ t('Open trip') }}</a>
      } @else {
        <p>{{ t('Your fleet has no trips in progress.') }}</p>
      }
    </section>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .card { padding: clamp(1.2rem, 3vw, 2rem); border-block-start: 3px solid var(--teal); }
    .row { color: var(--teal-ink); }
    h2 { color: var(--ink); font-size: 1.2rem; }
    dl { display: grid; grid-template-columns: auto 1fr; align-items: baseline; gap: .9rem 1.3rem; margin: 1.4rem 0; }
    dt, p { color: var(--ink-2); }
    dd { margin: 0; font-weight: 600; }
    p { margin-block: 1rem 0; }
    .shipment-number { font-size: 1.2rem; }
    .status { color: var(--teal-ink); background: var(--teal-soft); border-radius: .4rem; padding: .1rem .55rem; }
    a { text-decoration: none; }
    button { margin-block-start: .8rem; }
  `],
})
export class CarrierTripCardComponent extends LocalizedPage {
  readonly identity = input.required<Identity>();
  protected readonly trip = resource({ params: () => this.identity(), loader: () => transportApi.activeTrip() });
  protected readonly states = states;
  protected readonly omanTime = omanTime;
}
