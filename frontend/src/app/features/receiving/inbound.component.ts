import { RefreshButton } from '../../shared/refresh-button';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { receivingApi, type InboundShipment } from './receiving-api';
import { WarehouseReceiptComponent } from './receipt.component';

@Component({ templateUrl: './inbound-list.html', imports: [RefreshButton, RouterLink] })
export class InboundListPage extends WorkspacePage implements OnInit {
  readonly rows = signal<InboundShipment[]>([]);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  ngOnInit() { void this.refresh(); }

  async refresh() {
    this.loading.set(true);
    this.loaded.set(false);
    this.session.clearFeedback();
    try {
      this.rows.set(await receivingApi.list());
      this.loaded.set(true);
    } catch (e) { this.session.failure(e); }
    finally { this.loading.set(false); }
  }
}

@Component({ templateUrl: './inbound-detail.html', imports: [RouterLink, WarehouseReceiptComponent] })
export class InboundDetailPage extends WorkspacePage implements OnInit {
  readonly row = signal<InboundShipment | null>(null);
  readonly busy = signal(false);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  ngOnInit() { void this.refresh(); }

  async refresh() {
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.row.set(await receivingApi.detail(this.id)); }
    catch (e) { this.row.set(null); this.session.failure(e); }
    finally { this.busy.set(false); }
  }

  async receive() {
    if (!this.row() || this.row()?.received_at || this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.row.set(await receivingApi.receive(this.id)); }
    catch (e) { this.session.failure(e); }
    finally { this.busy.set(false); }
  }
}
