import { PermitRoute } from '../../shared/permit-route';
import { StopRecord } from './stop-record';
import { ApiError } from '../workspace/workspace-api';
import { DepartureChecklistComponent } from './departure-checklist';
import { CheckpointPicker, type PickedPoint } from './checkpoint-picker';
import { TripMap } from './trip-map';
import { RefreshButton } from '../../shared/refresh-button';
import { Component, computed, effect, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/presentation';
import { omanTime } from '../../shared/oman-time';
import { WarehouseReceiptComponent } from '../receiving/receipt.component';
import { incidentStates } from '../trip-incidents/incident-api';
import { checks, transportApi, type Detail, type DepartureChecklist, type ProgressKind } from './transport-api';
import { TransportPage } from './transport-page';

@Component({ templateUrl: './trip-detail.html', imports: [PermitRoute, StopRecord, DepartureChecklistComponent, RefreshButton, RouterLink, IconComponent, WarehouseReceiptComponent, TripMap, CheckpointPicker], styleUrls: ['./trip-status.css', './transport.css'] })
export class TripDetailPage extends TransportPage implements OnInit {
  readonly row = signal<Detail | null>(null);
  readonly incidentStates = incidentStates;
  readonly issues = computed(() => {
    const result = this.row()?.checks;
    if (!result) return [];
    return (Object.keys(checks) as (keyof typeof checks)[])
      .filter(k => result[k] && result[k] !== 'current')
      .map(k => ({ label: checks[k][this.ar() ? 1 : 0], reason: result[k] === 'expired' ? this.t('Expired','منتهية')
        : result[k] === 'insufficient' ? this.t('Insufficient','غير كافية') : this.t('Missing','غير متوفرة') }));
  });
  readonly stopping = signal(false);
  readonly reason = signal('');
  readonly openStop = computed(() => {
    const last = this.row()?.events.at(-1);
    return last?.kind === 'stopped' && !last.resumed_at ? last : null;
  });
  readonly point = signal('');
  readonly picking = signal(false);
  readonly location = signal<PickedPoint | undefined>(undefined);
  readonly lastPosition = computed(() => {
    const last = this.latestEvents().find(e => e.latitude !== null && e.longitude !== null);
    return last ? {latitude: last.latitude!, longitude: last.longitude!} : undefined;
  });
  usePoint(point: PickedPoint) {
    if (point.label && (!this.point().trim() || this.point() === this.location()?.label)) this.point.set(point.label.slice(0, 120));
    this.location.set(point);
    this.picking.set(false);
  }
  readonly latestEvents = computed(() => {
    const events = [...(this.row()?.events ?? [])];
    // Drivers see the current stop next to Resume. Carriers see it in the timeline.
    if (this.view === 'trips' && this.openStop()) events.pop();
    return events.reverse();
  });
  readonly events = {
    assigned: ['Trip assigned', 'إسناد الرحلة'],
    started: ['Trip started', 'بدء الرحلة'],
    stopped: ['Stop', 'توقف'],
    checkpoint: ['Checkpoint recorded', 'تسجيل نقطة مرور'],
    completed: ['Trip completed', 'اكتمال الرحلة'],
  } as const;
  private readonly id = this.route.snapshot.paramMap.get('id')!;
  constructor() {
    super();
    // Update a carrier's open history without recreating its map for unchanged versions.
    effect(cleanup => {
      const current = this.row();
      if (this.view !== 'fleet' || current?.status !== 'started') return;
      let pending = false;
      let closed = false;
      const timer = setInterval(async () => {
        if (document.hidden || this.busy() || pending) return;
        pending = true;
        try {
          const next = await transportApi.detail(this.view, current.id);
          if (!closed && !this.busy() && this.row() === current && next.version !== current.version) this.row.set(next);
        } catch (error) {
          if (!closed && this.row() === current && error instanceof ApiError && [401,403,404].includes(error.status)) {
            this.row.set(null);
            this.session.failure(error);
          }
        } finally { pending = false; }
      }, 15000);
      cleanup(() => { closed = true; clearInterval(timer); });
    });
  }
  ngOnInit() { void this.refresh(); }

  async refresh() {
    this.busy.set(true);
    this.session.clearFeedback();
    try { this.row.set(await transportApi.detail(this.view, this.id)); }
    catch (error) { this.row.set(null); this.session.failure(error); }
    finally { this.busy.set(false); }
  }
  async act(kind: 'assign' | ProgressKind, checklist?: DepartureChecklist) {
    const row = this.row();
    if (!row || this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      if (kind === 'assign') await transportApi.assign(row.id);
      else if (row.version !== null) {
        const pin = this.location();
        const location = kind === 'checkpoint' && pin ? {latitude: pin.latitude, longitude: pin.longitude} : undefined;
        await transportApi.advance(row.id, row.version, kind, {
          checkpoint: kind === 'checkpoint' ? this.point().trim() : undefined, location, checklist,
          stop_reason: kind === 'stopped' ? this.reason().trim() : undefined,
        });
      }
      this.stopping.set(false);
      this.reason.set('');
      this.point.set('');
      this.location.set(undefined);
      this.picking.set(false);
      this.row.set(await transportApi.detail(this.view, row.id));
    } catch (error) {
      if (kind === 'assign' || kind === 'started' || (error instanceof ApiError && error.status === 409)) {
        this.stopping.set(false);
        await this.refresh();
      }
      this.session.failure(error);
    }
    finally { this.busy.set(false); }
  }
  time(value: string) {
    return omanTime(value, this.ar());
  }
}
