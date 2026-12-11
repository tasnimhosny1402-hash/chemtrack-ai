import { Component, signal } from '@angular/core';
import { WorkspacePage } from '../workspace/workspace-page';
import { submitted } from '../workspace/workspace-api';
import { registrationApi } from './registration-api';

@Component({
  templateUrl: './new-shipment-page.component.html',
  styleUrl: './shipment-registration.component.css',
})
export class NewShipmentPage extends WorkspacePage {
  readonly busy = signal(false);
  async create(event: SubmitEvent) {
    const data = submitted(event);
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const shipment = await registrationApi.create(String(data.get('reference')));
      await this.session.router.navigate(['/workspace/shipments', shipment.id]);
    } catch (error) {
      this.session.failure(error);
    } finally {
      this.busy.set(false);
    }
  }
}
