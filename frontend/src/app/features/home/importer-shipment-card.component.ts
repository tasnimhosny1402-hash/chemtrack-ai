import { Component, input, resource } from '@angular/core';
import { IconComponent, LocalizedPage } from '../../shared/presentation';
import { registrationApi } from '../shipment-registration/registration-api';
import { ShipmentStatusComponent } from '../shipment-registration/shipment-status.component';
import type { Identity } from '../workspace/workspace-api';

@Component({
  selector: 'ct-importer-shipment-card',
  imports: [IconComponent, ShipmentStatusComponent],
  templateUrl: './importer-shipment-card.component.html',
  styleUrl: './home-shipment-card.css',
  styles: [`
    .return-reason { padding: .65rem .85rem; border-radius: 10px; background: var(--amber-soft); color: var(--amber-ink); }
    .return-reason p { white-space: pre-line; overflow-wrap: anywhere; }
  `],
})
export class ImporterShipmentCardComponent extends LocalizedPage {
  readonly identity = input.required<Identity>();
  protected readonly shipment = resource({ params: () => this.identity(), loader: () => registrationApi.highlight() });
}
