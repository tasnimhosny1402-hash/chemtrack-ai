import { Component, effect, input, output, signal, computed } from '@angular/core';
import { TruckTrack, hasRecordedMovement } from './truck-track';
import { omanTime, omanTimestamp } from '../../shared/oman-time';
import { transportApi, type GPSState, type TransportView } from './transport-api';

@Component({
  selector: 'ct-truck-position',
  template: `
    <section>
      <header>
        <h3>{{ ar() ? 'تفاصيل الموقع' : 'Location details' }}</h3>
        @if (state()?.position?.source === 'phone') {
          <span class="phone-source">{{ ar() ? 'هاتف السائق' : 'Driver phone' }}</span>
        } @else if (state()?.position?.simulated) {
          <span class="source">{{ ar() ? 'قراءة تجريبية' : 'Simulated GPS' }}</span>
        }
      </header>
      @if (failed()) {
        <p role="status">{{ ar() ? 'تعذّر تحديث الموقع' : 'Location update failed' }}</p>
      } @else if (state(); as gps) {
        @if (gps.position; as p) {
          <dl>
            <div>
              <dt>{{ ar() ? 'الحالة' : 'Status' }}</dt>
              <dd>{{ p.stale || !gps.latest?.fix ? (ar() ? 'آخر موقع معروف' : 'Last known location') : (ar() ? 'موقع محدّث' : 'Up to date') }}</dd>
            </div>
            <div>
              <dt>{{ ar() ? 'وقت الرصد' : 'Recorded at' }}</dt>
              <dd><time [attr.datetime]="p.captured_at">{{ time(p.captured_at, ar()) }}</time></dd>
            </div>
            <div>
              <dt>{{ ar() ? 'الإحداثيات' : 'Coordinates' }}</dt>
              <dd><bdi dir="ltr">{{ p.lat.toFixed(5) }}, {{ p.lng.toFixed(5) }}</bdi></dd>
            </div>
          </dl>
          @if (hasMovement()) {
            <p class="legend">{{ ar() ? 'مسار الشاحنة المسجّل' : 'Recorded track' }}</p>
          }
          @if (view() === 'fleet' && p.source === 'phone' && gps.track.length) {
            <details>
              <summary>{{ ar() ? 'سجل نقاط الموقع' : 'Location history' }}</summary>
              <div class="history"><table>
                <thead><tr>
                  <th scope="col">{{ ar() ? 'وقت الرصد' : 'Captured' }}</th>
                  <th scope="col">{{ ar() ? 'وقت الوصول' : 'Received' }}</th>
                  <th scope="col">{{ ar() ? 'الإحداثيات' : 'Coordinates' }}</th>
                </tr></thead>
                <tbody>
                  @for (point of history(); track $index) {
                    <tr>
                      <td><time dir="ltr" [attr.datetime]="point.captured_at">{{ timestamp(point.captured_at) }}</time></td>
                      <td>@if (point.received_at) { <time dir="ltr" [attr.datetime]="point.received_at">{{ timestamp(point.received_at) }}</time> }</td>
                      <td><bdi dir="ltr">{{ point.lat?.toFixed(5) }}, {{ point.lng?.toFixed(5) }}</bdi></td>
                    </tr>
                  }
                </tbody>
              </table></div>
            </details>
          }
        } @else if (!gps.latest) {
          <p>{{ ar() ? 'بانتظار أول موقع' : 'Awaiting first location' }}</p>
        }
        @if (gps.latest && !gps.latest.fix) {
          <p>{{ ar() ? 'آخر قراءة بدون إشارة GPS.' : 'Latest reading has no GPS fix.' }}</p>
        }
      } @else {
        <p>{{ ar() ? 'جارٍ تحميل الموقع…' : 'Loading location…' }}</p>
      }
    </section>`,
  styles: [`
    :host { display: block; margin-block-start: 1rem; }
    header { display: flex; align-items: center; gap: .65rem; flex-wrap: wrap; }
    h3 { margin: 0; font-size: 1rem; }
    .phone-source { color: var(--teal-ink); font-size: .8125rem; }
    .source { background: var(--surface-2); color: var(--ink-2); border-radius: var(--r-sm); padding: .1rem .5rem; font-size: .75rem; }
    dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: .75rem 1.25rem; margin: .75rem 0 0; }
    :host-context(.embedded) section { background: var(--surface-2); border-radius: var(--r-sm); padding: .65rem .8rem; }
    :host-context(.embedded) h3 { color: var(--teal-ink); font-weight: 700; }
    :host-context(.embedded) .source { background: var(--amber-soft); color: var(--amber-ink); font-weight: 600; }
    :host-context(.embedded) dl { grid-template-columns: 1fr; gap: .4rem; }
    :host-context(.embedded) dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .7rem; }
    :host-context(.embedded) dd { margin: 0; }
    dt, p { color: var(--ink-2); font-size: .8125rem; }
    dd { margin: .15rem 0 0; font-size: .9375rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    p { margin: .65rem 0 0; }
    details { margin-block-start: .75rem; }
    summary { cursor: pointer; color: var(--blue-ink); font-weight: 600; }
    .history { overflow: auto; max-height: 22rem; }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
    th, td { padding: .45rem .6rem; text-align: start; border-bottom: 1px solid var(--line); }
    th { position: sticky; top: 0; background: var(--surface-2); }
    .legend { display: flex; align-items: center; gap: .5rem; }
    .legend::before { content: ''; width: 1.25rem; flex-shrink: 0; border-block-start: 3px solid #00786b; }
  `],
})
export class TruckPosition {
  readonly map = input.required<google.maps.Map>();
  readonly tripId = input.required<string>();
  readonly view = input.required<TransportView>();
  readonly ar = input.required<boolean>();
  readonly state = signal<GPSState | null>(null);
  readonly failed = signal(false);
  readonly supplied = input<GPSState>();
  readonly hasPosition = output<boolean>();
  private readonly located = computed(() => !!this.state()?.position);
  private readonly overlay = signal<TruckTrack | null>(null);
  readonly hasMovement = computed(() => hasRecordedMovement(this.state()?.track ?? []));
  readonly time = omanTime;
  readonly timestamp = omanTimestamp;
  readonly history = computed(() => [...(this.state()?.track ?? [])].reverse());

  constructor() {
    effect(onCleanup => {
      const id = this.tripId(), view = this.view();
      const supplied = this.supplied();
      if (supplied) { this.state.set(supplied); this.failed.set(false); return; }
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      this.state.set(null);
      this.failed.set(false);
      const poll = async () => {
        try {
          const result = await transportApi.gps(view, id);
          if (active) { this.state.set(result); this.failed.set(false); }
        } catch {
          if (active) { this.state.set(null); this.failed.set(true); }
        } finally {
          if (active) timer = setTimeout(poll, 5000);
        }
      };
      void poll();
      onCleanup(() => { active = false; clearTimeout(timer); });
    });

    effect(onCleanup => {
      const track = new TruckTrack(this.map());
      this.overlay.set(track);
      onCleanup(() => track.destroy());
    });
    effect(() => this.hasPosition.emit(this.located()));
    effect(() => this.overlay()?.update(this.state(), this.ar() ? 'موقع الشاحنة' : 'Truck location'));
  }
}
