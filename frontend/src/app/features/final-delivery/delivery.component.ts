import { RefreshButton } from '../../shared/refresh-button';
import { VerificationQrComponent } from '../verification/verification-qr.component';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { omanTime } from '../../shared/oman-time';
import { deliveryApi, states, type Delivery, type DeliveryView } from './delivery-api';

abstract class DeliveryPage extends WorkspacePage {
  readonly route = inject(ActivatedRoute);
  readonly view: DeliveryView = this.route.snapshot.data['permission'] === 'delivery.request' ? 'owner'
    : this.route.snapshot.data['permission'] === 'delivery.release' ? 'warehouse' : 'recipient';
  readonly states = states;
  readonly busy = signal(false);
  readonly listPath = this.view === 'warehouse' ? '/workspace/releases' : '/workspace/deliveries';
  listTitle() {
    return this.view === 'warehouse' ? this.t('Stock releases', 'صرف المخزون') : this.t('My deliveries', 'شحنات الاستلام');
  }
}

@Component({ templateUrl: './delivery-list.html', imports: [RefreshButton, RouterLink] })
export class DeliveryListPage extends DeliveryPage implements OnInit {
  readonly rows = signal<Delivery[] | null>(null);
  ngOnInit() { void this.refresh(); }

  async refresh() {
    if (this.busy() || this.view === 'owner') return;
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.rows.set(await deliveryApi.list(this.view)); }
    catch (error) { this.rows.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}

@Component({ templateUrl: './delivery-detail.html', styleUrl: './delivery.css', imports: [RouterLink, VerificationQrComponent] })
export class DeliveryDetailPage extends DeliveryPage implements OnInit {
  readonly id = this.route.snapshot.paramMap.get('id')!;
  readonly row = signal<Delivery | null>(null);
  readonly recipients = signal<{id: string; name: string}[]>([]);
  readonly selected = signal('');
  readonly time = omanTime;

  async ngOnInit() {
    this.busy.set(true);
    try {
      const item = await deliveryApi.detail(this.view, this.id);
      if (this.view === 'owner' && item.status === 'available') this.recipients.set(await deliveryApi.recipients());
      this.row.set(item);
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }

  async act() {
    if (this.busy() || !this.row()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      let result: Delivery;
      switch (this.view) {
        case 'owner': result = await deliveryApi.order(this.id, this.selected()); break;
        case 'warehouse': result = await deliveryApi.release(this.id); break;
        case 'recipient': result = await deliveryApi.confirm(this.id); break;
      }
      this.row.set(result);
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}
