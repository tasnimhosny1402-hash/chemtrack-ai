import { Component, effect, input, output, signal, computed } from '@angular/core';
import { TruckTrack, hasRecordedMovement } from './truck-track';
import { omanTime } from '../../shared/oman-time';
import { transportApi, type GPSState, type TransportView } from './transport-api';

@Component({
  selector: 'ct-truck-position',
  template: `
    @if (failed()) {
      <p role="status">{{ ar() ? 'تعذّر تحديث موقع الشاحنة.' : 'Truck location update unavailable.' }}</p>
    } @else if (state(); as gps) {
      @if (gps.position; as p) {
        <details>
          <summary>
            <span class="status">
              <strong>{{ p.stale || !gps.latest?.fix ? (ar() ? 'آخر موقع معروف' : 'Last known location') : (ar() ? 'موقع الشاحنة' : 'Truck location') }}</strong>
              @if (p.simulated) { <span class="source">{{ ar() ? 'تجريبي' : 'Simulated' }}</span> }
              <time [attr.datetime]="p.captured_at">{{ time(p.captured_at, ar()) }}</time>
            </span>
            <span class="disclosure">{{ ar() ? 'تفاصيل الموقع' : 'Location details' }}<i aria-hidden="true"></i></span>
          </summary>
          <dl>
            <div><dt>{{ ar() ? 'الإحداثيات' : 'Coordinates' }}</dt><dd><bdi dir="ltr">{{ p.lat.toFixed(5) }}, {{ p.lng.toFixed(5) }}</bdi></dd></div>
            @if (hasMovement()) {
              <div><dt>{{ ar() ? 'الخط الأخضر' : 'Green line' }}</dt><dd>{{ ar() ? 'أثر الشاحنة بين قراءات GPS' : 'Truck track between GPS readings' }}</dd></div>
            }
          </dl>
        </details>
      } @else if (!gps.latest) {
        <p>{{ ar() ? 'بانتظار أول قراءة لموقع الشاحنة.' : 'Waiting for the first truck location.' }}</p>
      }
      @if (gps.latest && !gps.latest.fix) {
        <p>{{ ar() ? 'آخر قراءة بدون إشارة GPS.' : 'Latest reading has no GPS fix.' }}</p>
      }
    }`,
  styles: [`
    :host { display: block; }
    details, p { margin-block-start: .85rem; }
    p, time, dt { color: var(--ink-2); }
    summary, .status, .disclosure { display: flex; align-items: center; }
    summary { justify-content: space-between; flex-wrap: wrap; gap: .4rem 1rem; cursor: pointer; list-style: none; }
    summary::-webkit-details-marker { display: none; }
    .status { flex-wrap: wrap; gap: .25rem .7rem; }
    .status strong { font-size: .9rem; }
    .source { color: var(--ink-2); background: var(--surface-2); padding: .1rem .5rem; border-radius: var(--r-sm); }
    .source, time, .disclosure, dl { font-size: .8125rem; }
    time, bdi { font-variant-numeric: tabular-nums; }
    .disclosure { gap: .5rem; color: var(--ink-2); }
    i { width: .45rem; height: .45rem; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); }
    details[open] i { transform: rotate(225deg); }
    dl { display: flex; flex-wrap: wrap; gap: .75rem 2rem; padding-block-start: .65rem; margin-block: .65rem 0; border-block-start: 1px solid var(--line); }
    dd { margin: .15rem 0 0; }
  `],
})
export class TruckPosition {
  readonly map = input.required<google.maps.Map>();
  readonly tripId = input.required<string>();
  readonly view = input.required<TransportView>();
  readonly ar = input.required<boolean>();
  readonly state = signal<GPSState | null>(null);
  readonly failed = signal(false);
  readonly hasPosition = output<boolean>();
  private readonly located = computed(() => !!this.state()?.position);
  private readonly overlay = signal<TruckTrack | null>(null);
  readonly hasMovement = computed(() => hasRecordedMovement(this.state()?.track ?? []));
  readonly time = omanTime;

  constructor() {
    effect(onCleanup => {
      const id = this.tripId(), view = this.view();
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
