import { Component, input, resource } from '@angular/core';
import { omanTime } from '../../shared/oman-time';
import { IconComponent, LocalizedPage } from '../../shared/presentation';
import { origins } from '../customs-review/customs-api';
import { states, transportApi } from '../transport/transport-api';
import type { Identity } from '../workspace/workspace-api';

@Component({
  selector: 'ct-carrier-trip-card',
  imports: [IconComponent],
  templateUrl: './carrier-trip-card.component.html',
  styleUrls: ['./home-shipment-card.css', './carrier-trip-card.component.css'],
})
export class CarrierTripCardComponent extends LocalizedPage {
  readonly identity = input.required<Identity>();
  protected readonly trip = resource({ params: () => this.identity(), loader: () => transportApi.activeTrip() });
  protected readonly origins = origins;
  protected readonly states = states;
  protected readonly omanTime = omanTime;
}
