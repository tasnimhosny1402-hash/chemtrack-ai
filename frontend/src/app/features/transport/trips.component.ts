import { TripMap } from './trip-map';
import { RefreshButton } from '../../shared/refresh-button';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/presentation';
import { omanTime } from '../../shared/oman-time';
import { WarehouseReceiptComponent } from '../receiving/receipt.component';
import { WorkspacePage } from '../workspace/workspace-page';
import { origins } from '../customs-review/customs-api';
import { incidentStates } from '../trip-incidents/incident-api';
import { states, transportApi, type Detail, type ProgressKind, type Trip, type TransportView } from './transport-api';

abstract class TransportPage extends WorkspacePage {
  readonly route = inject(ActivatedRoute);
  readonly view: TransportView = this.route.snapshot.data['permission'] === 'fleet.dispatch' ? 'fleet' : 'trips';
  readonly states = states;
  readonly origins = origins;
  readonly busy = signal(false);
  title() { return this.view === 'fleet' ? this.t('Fleet shipments', 'شحنات الأسطول') : this.t('My trips', 'رحلاتي'); }
}
@Component({ templateUrl: './trip-list.html', imports: [RefreshButton, RouterLink], styleUrl: './transport.css' })
export class TransportListPage extends TransportPage implements OnInit {
  readonly rows = signal<Trip[]>([]);
  readonly loaded = signal(false);
  ngOnInit() { void this.refresh(); }
  async refresh() {
    this.busy.set(true);
    this.loaded.set(false);
    this.session.clearFeedback();
    try { this.rows.set(await transportApi.list(this.view)); this.loaded.set(true); }
    catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}
@Component({ templateUrl: './trip-detail.html', imports: [RefreshButton, RouterLink, IconComponent, WarehouseReceiptComponent, TripMap], styleUrl: './transport.css' })
export class TripDetailPage extends TransportPage implements OnInit {
  readonly row = signal<Detail | null>(null);
  readonly incidentStates = incidentStates;
  readonly point = signal('');
  readonly latitude = signal('');
  readonly longitude = signal('');
  readonly latestEvents = computed(() => [...(this.row()?.events ?? [])].reverse());
  readonly events = {
    assigned: ['Trip assigned', 'إسناد الرحلة'],
    started: ['Trip started', 'بدء الرحلة'],
    checkpoint: ['Checkpoint recorded', 'تسجيل نقطة مرور'],
    completed: ['Trip completed', 'اكتمال الرحلة'],
  } as const;
  private readonly id = this.route.snapshot.paramMap.get('id')!;
  ngOnInit() { void this.refresh(); }

  async refresh() {
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.row.set(await transportApi.detail(this.view, this.id)); }
    catch (error) { this.row.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
  async act(kind: 'assign' | ProgressKind) {
    const row = this.row();
    if (!row || this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      if (kind === 'assign') await transportApi.assign(row.id);
      else if (row.version !== null) {
        const location = kind === 'checkpoint' && this.latitude() && this.longitude()
          ? {latitude: Number(this.latitude()), longitude: Number(this.longitude())} : undefined;
        await transportApi.advance(row.id, row.version, kind, kind === 'checkpoint' ? this.point().trim() : undefined, location);
      }
      this.point.set('');
      this.latitude.set('');
      this.longitude.set('');
      this.row.set(await transportApi.detail(this.view, row.id));
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
  time(value: string) {
    return omanTime(value, this.ar());
  }
}
