/// <reference types="google.maps" />
import { Component, DestroyRef, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import type { Detail } from './transport-api';

let configured = false;

@Component({
  selector: 'ct-trip-map',
  template: `
    <section class="card">
      <header>
        <h2>{{ ar() ? 'خريطة نقاط المرور' : 'Checkpoint map' }}</h2>
        @if (!map() && !failed()) {
          <button class="btn btn-outline" [disabled]="loading()" (click)="open()">
            {{ ar() ? 'عرض الخريطة' : 'Show map' }}
          </button>
        }
      </header>
      @if (!trip().events.some(hasPosition)) {
        <p>{{ ar() ? 'لم يسجّل السائق إحداثيات لهذه الرحلة بعد.' : 'No coordinates have been recorded for this trip yet.' }}</p>
      }
      @if (failed()) { <p role="alert">{{ ar() ? 'تعذّر تحميل خرائط Google.' : 'Google Maps could not load.' }}</p> }
      <div #canvas class="canvas" [hidden]="!loading() && !map()"></div>
    </section>`,
  styles: [`
    :host { display: block; margin-block-start: 1rem; }
    section { padding: clamp(1rem, 2vw, 1.5rem); }
    header { display: flex; gap: .75rem; align-items: center; justify-content: space-between; flex-wrap: wrap; }
    h2 { font-size: 1.15rem; }
    p { margin-block-start: .6rem; color: var(--ink-2); }
    .canvas { margin-block-start: .75rem; height: clamp(17rem, 45vh, 30rem); border-radius: var(--r-sm); }
  `],
})
export class TripMap {
  readonly trip = input.required<Detail>();
  readonly ar = input.required<boolean>();
  readonly map = signal<google.maps.Map | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly hasPosition = (e: Detail['events'][number]) => e.latitude !== null && e.longitude !== null;
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private readonly destroy = inject(DestroyRef);

  constructor() {
    effect((onCleanup) => {
      const map = this.map();
      if (!map) return;
      const bounds = new google.maps.LatLngBounds();
      const markers: google.maps.marker.AdvancedMarkerElement[] = [];
      for (const event of this.trip().events) {
        if (event.latitude === null || event.longitude === null) continue;
        const position = {lat: event.latitude, lng: event.longitude};
        markers.push(new google.maps.marker.AdvancedMarkerElement({map, position, title: event.checkpoint ?? ''}));
        bounds.extend(position);
      }
      if (markers.length && bounds.getNorthEast().equals(bounds.getSouthWest())) {
        map.setCenter(bounds.getCenter());
        map.setZoom(13);
      } else if (markers.length) {
        map.fitBounds(bounds, 48);
      }
      onCleanup(() => markers.forEach(marker => marker.map = null));
    });
  }

  async open() {
    if (this.loading() || this.map()) return;
    this.loading.set(true);
    try {
      if (!configured) {
        setOptions({key: this.trip().maps_browser_key, v: 'quarterly', region: 'OM', language: this.ar() ? 'ar' : 'en'});
        configured = true;
      }
      const [{Map}] = await Promise.all([importLibrary('maps'), importLibrary('marker')]);
      if (this.destroy.destroyed) return;
      this.map.set(new Map(this.canvas().nativeElement, {
        center: {lat: 21.5, lng: 56.5}, zoom: 6, mapId: 'DEMO_MAP_ID',
        streetViewControl: false, mapTypeControl: false,
      }));
    } catch { this.failed.set(true); }
    finally { this.loading.set(false); }
  }
}
