import { RefreshButton } from '../../shared/refresh-button';
import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { registrationApi, type Shipment } from './registration-api';
import { ShipmentStatusComponent } from './shipment-status.component';

@Component({
  imports: [RefreshButton, RouterLink, ShipmentStatusComponent],
  templateUrl: './shipment-list.component.html',
  styleUrl: './shipment-registration.component.css',
})
export class ShipmentListPage extends WorkspacePage implements OnInit {
  readonly rows = signal<Shipment[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  ngOnInit() {
    void this.refresh();
  }
  async refresh() {
    this.busy.set(true);
    try {
      this.rows.set(await registrationApi.list());
      this.loaded.set(true);
    } catch (error) {
      this.session.failure(error);
    } finally {
      this.busy.set(false);
    }
  }
}
