import { RefreshButton } from '../../shared/refresh-button';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { omanTime } from '../../shared/oman-time';
import { WorkspacePage } from '../workspace/workspace-page';
import { inventoryApi, type MaterialInventory, type WarehouseInventory } from './inventory-api';

@Component({ templateUrl: './inventory-list.html', styleUrl: './inventory.css', imports: [RefreshButton, RouterLink] })
export class InventoryListPage extends WorkspacePage implements OnInit {
  readonly stock = signal<WarehouseInventory | null>(null);
  readonly busy = signal(false);
  ngOnInit() { void this.refresh(); }

  async refresh() {
    if (this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.stock.set(await inventoryApi.list()); }
    catch (error) { this.stock.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}

@Component({ templateUrl: './inventory-material.html', styleUrl: './inventory.css', imports: [RouterLink] })
export class InventoryMaterialPage extends WorkspacePage implements OnInit {
  readonly item = signal<MaterialInventory | null>(null);
  readonly loading = signal(true);
  readonly time = omanTime;
  private readonly materialId = inject(ActivatedRoute).snapshot.paramMap.get('id')!;

  async ngOnInit() {
    try { this.item.set(await inventoryApi.material(this.materialId)); }
    catch (error) { this.session.failure(error); }
    finally { this.loading.set(false); }
  }
}
