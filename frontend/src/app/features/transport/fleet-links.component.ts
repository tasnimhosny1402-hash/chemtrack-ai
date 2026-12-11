import { RefreshButton } from '../../shared/refresh-button';
import { Component, computed, OnInit, signal } from '@angular/core';
import { WorkspacePage } from '../workspace/workspace-page';
import { transportApi, type FleetDirectory } from './transport-api';

@Component({ imports: [RefreshButton], templateUrl: './fleet-links.component.html' })
export class FleetLinksPage extends WorkspacePage implements OnInit {
  readonly registry = signal<FleetDirectory | null>(null);
  readonly carrierId = signal('');
  readonly orgId = signal('');
  readonly accounts = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly carrier = computed(() => this.registry()?.carriers.find(c => c.id === this.carrierId()));
  readonly drivers = computed(() => this.registry()?.drivers.filter(d => d.carrier_id === this.carrierId()) ?? []);
  readonly organizations = computed(() => this.session.directory()?.organizations.filter(o => o.kind === 'carrier') ?? []);
  readonly eligible = computed(() => this.session.directory()?.accounts.filter(a =>
    a.active && a.organization_id === this.orgId() && a.roles.includes('driver')) ?? []);

  ngOnInit() { void this.refresh(); }
  async refresh() {
    this.busy.set(true);
    try {
      await this.loadLinks();
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
  private async loadLinks() {
    this.registry.set(await transportApi.links());
    this.selectCarrier(this.carrierId());
  }
  selectCarrier(id: string) {
    this.carrierId.set(id);
    this.orgId.set(this.carrier()?.organization_id ?? '');
    const eligible = new Set(this.eligible().map(account => account.id));
    this.accounts.set(Object.fromEntries(this.drivers()
      .filter(driver => driver.account_id && eligible.has(driver.account_id))
      .map(driver => [driver.id, driver.account_id!])));
  }
  selectOrg(id: string) {
    this.orgId.set(id);
    this.accounts.set({});
  }
  setAccount(id: string, account: string) {
    this.accounts.update(current => ({ ...current, [id]: account }));
  }
  async save(event: Event) {
    event.preventDefault();
    const carrier = this.carrier();
    if (!carrier || this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      const drivers = Object.fromEntries(Object.entries(this.accounts()).filter(([, account]) => account));
      await transportApi.configure(carrier.id, carrier.version, this.orgId() || null, drivers);
      await this.loadLinks();
      this.session.notify('Fleet links saved.', 'تم حفظ ربط الأسطول.');
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}
