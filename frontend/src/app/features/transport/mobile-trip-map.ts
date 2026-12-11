import { afterNextRender, Component, DestroyRef, ElementRef, HostListener, inject, signal } from '@angular/core';
import { CheckpointPicker, type PickedPoint } from './checkpoint-picker';
import { TripMap, type MapTrip } from './trip-map';
import type { GPSState } from './transport-api';

interface MapInput {
  trip: MapTrip;
  gps: GPSState;
  ar: boolean;
  dark: boolean;
  picker: boolean;
  initial?: PickedPoint;
}

@Component({
  selector: 'chemtrack-root', imports: [TripMap, CheckpointPicker],
  styles: [':host { display: flow-root; }'],
  template: `
    @if (data(); as d) {
      @if (d.picker) {
        <ct-checkpoint-picker [key]="d.trip.maps_browser_key" [ar]="d.ar" [initial]="d.initial"
          [center]="d.gps.position ? {latitude: d.gps.position.lat, longitude: d.gps.position.lng} : undefined"
          (picked)="finish($event)" (cancelled)="finish()" />
      } @else {
        <ct-trip-map [class.embedded]="fit" [embedded]="fit" [trip]="d.trip" view="trips" [ar]="d.ar" [suppliedGps]="d.gps" />
      }
    }`,
})
export class MobileTripMap {
  readonly data = signal<MapInput | null>(null);
  readonly fit = new URLSearchParams(location.search).has('fit');
  constructor() {
    this.read();
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroy = inject(DestroyRef);
    if (this.fit) afterNextRender(() => {
      // Native layout uses logical pixels, as does this viewport. Measure content, not the viewport.
      let lastHeight = 0;
      const observer = new ResizeObserver(() => {
        const height = Math.ceil(host.getBoundingClientRect().height);
        if (height <= 0 || height === lastHeight) return;
        lastHeight = height;
        location.href = 'chemtrack-layout://height/' + height;
      });
      observer.observe(host);
      destroy.onDestroy(() => observer.disconnect());
    });
  }

  // The native app supplies map-only data in the URL fragment. No session enters the web view.
  @HostListener('window:hashchange')
  read() {
    try {
      const next = JSON.parse(decodeURIComponent(location.hash.slice(1))) as MapInput;
      if (!next.trip?.maps_browser_key || !next.gps || !['sohar_port','sohar_free_zone'].includes(next.trip.origin)) return;
      document.documentElement.dir = next.ar ? 'rtl' : 'ltr';
      document.documentElement.lang = next.ar ? 'ar' : 'en';
      document.documentElement.dataset['theme'] = next.dark ? 'dark' : 'light';
      const old = this.data();
      this.data.set(old && JSON.stringify(old.trip) === JSON.stringify(next.trip) ? {...next, trip: old.trip} : next);
    } catch { this.data.set(null); }
  }

  finish(point?: PickedPoint) {
    const url = new URL('chemtrack-choice://checkpoint');
    if (point) {
      url.searchParams.set('lat', String(point.latitude));
      url.searchParams.set('lng', String(point.longitude));
      if (point.label) url.searchParams.set('label', point.label);
    }
    location.href = url.href;
  }
}
