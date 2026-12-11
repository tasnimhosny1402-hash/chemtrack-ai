import { Component, effect, input, signal, computed } from '@angular/core';
import { TruckTrack, hasRecordedMovement } from './truck-track';
import { omanTime } from '../../shared/oman-time';
import { transportApi, type GPSState, type TransportView } from './transport-api';

@Component({
  selector: 'ct-truck-position',
  template: `
    <div class="tracking">
      <strong>{{ ar() ? 'موقع الشاحنة' : 'Truck location' }}</strong>
      @if (failed()) { <span>{{ ar() ? 'تعذّر تحديث الموقع' : 'Location update unavailable' }}</span> }
      @else if (state(); as gps) {
        @if (gps.position; as p) {
          <span>{{ p.simulated ? (ar() ? 'قراءة تجريبية' : 'Simulated GPS') : (ar() ? 'جهاز المركبة' : 'Vehicle GPS') }}</span>
          <bdi dir="ltr">{{ p.lat.toFixed(5) }}, {{ p.lng.toFixed(5) }}</bdi>
          <time [attr.datetime]="p.captured_at">{{ time(p.captured_at, ar()) }}</time>
          @if (p.stale) { <span>{{ ar() ? 'آخر موقع معروف' : 'Last known position' }}</span> }
          <button type="button" class="btn btn-outline" (click)="center(p)">{{ ar() ? 'عرض الشاحنة' : 'Locate truck' }}</button>
          @if (hasMovement()) {
            <span class="track-key">{{ ar() ? 'أثر GPS' : 'GPS track' }}</span>
            @if (p.simulated) {
              <button type="button" class="btn btn-outline" (click)="overlay()?.replay(gps.track)">{{ ar() ? 'إعادة عرض الحركة' : 'Replay movement' }}</button>
            }
          }
        } @else if (!gps.latest) { <span>{{ ar() ? 'بانتظار أول قراءة' : 'Waiting for the first reading' }}</span> }
        @if (gps.latest && !gps.latest.fix) { <span>{{ ar() ? 'آخر قراءة بدون إشارة GPS' : 'Latest reading has no GPS fix' }}</span> }
      }
    </div>`,
  styles: ['.tracking {display:flex;align-items:center;gap:.5rem 1rem;flex-wrap:wrap;margin-block:.75rem;color:var(--ink-2)}.track-key::before{content:"";display:inline-block;width:1.5em;border-top:4px solid #00786b;vertical-align:middle;margin-inline-end:.4em}'],
})
export class TruckPosition {
  readonly map = input.required<google.maps.Map>();
  readonly tripId = input.required<string>();
  readonly view = input.required<TransportView>();
  readonly ar = input.required<boolean>();
  readonly state = signal<GPSState | null>(null);
  readonly failed = signal(false);
  readonly overlay = signal<TruckTrack | null>(null);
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
    effect(() => this.overlay()?.update(this.state(), this.ar() ? 'موقع الشاحنة' : 'Truck location'));
  }

  center(p: {lat: number; lng: number}) {
    this.map().setCenter({lat: p.lat, lng: p.lng});
    this.map().setZoom(13);
  }
}
