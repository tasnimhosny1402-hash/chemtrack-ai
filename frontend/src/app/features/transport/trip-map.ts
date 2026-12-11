/// <reference types="google.maps" />
import { Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { loadTripMap } from './maps-loader';
import { importLibrary } from '@googlemaps/js-api-loader';
import { origins } from '../customs-review/customs-api';
import { TruckPosition } from './truck-position';
import type { Detail, GPSState, TransportView } from './transport-api';

export type MapTrip = Pick<Detail, 'id' | 'origin' | 'destination_ar' | 'destination_en' | 'status' | 'maps_browser_key' | 'events'>;

@Component({
  selector: 'ct-trip-map',
  imports: [TruckPosition],
  template: `
    <section class="card">
      <h2>{{ ar() ? 'خريطة الرحلة' : 'Trip map' }}</h2>
      <div class="route-summary">
        <span class="endpoints">
          <span>{{ origins[trip().origin][ar() ? 1 : 0] }}</span>
          <span class="direction">{{ ar() ? 'إلى' : 'to' }}</span>
          <span>{{ ar() ? trip().destination_ar : trip().destination_en }}</span>
        </span>
        @if (route(); as road) {
          @if (road.distanceMeters !== undefined) {
            <span class="distance">{{ ar() ? 'نحو' : 'About' }} <bdi>{{ km(road.distanceMeters) }}</bdi> {{ ar() ? 'كم' : 'km' }}</span>
          }
        }
      </div>
      @if (routeFailed()) {
        <p role="status">{{ ar() ? 'تعذّر عرض مسار القيادة.' : 'Driving route unavailable.' }}</p>
      }
      @if (failed()) { <p role="alert">{{ ar() ? 'تعذّر تحميل خرائط Google.' : 'Google Maps could not load.' }}</p> }
      <div #canvas class="canvas" [hidden]="failed()"></div>
      @if (map(); as openMap) {
        @if (trip().status === 'started' || trip().status === 'completed') {
          <ct-truck-position [map]="openMap" [tripId]="trip().id" [view]="view()" [ar]="ar()"
            [supplied]="suppliedGps()" (hasPosition)="truckVisible.set($event)" />
        }
      }
    </section>`,
  styles: [`
    :host { display: block; margin-block-start: 1rem; }
    :host(.embedded) { margin: 0; }
    :host(.embedded) .canvas { height: clamp(12rem, 64vw, 18rem); }
    :host(.embedded) h2 { color: var(--blue-ink); font-weight: 700; }
    :host(.embedded) .distance { border: none; border-radius: var(--r-sm); padding: .1rem .55rem;
      background: var(--blue-soft); color: var(--blue-ink); font-size: .8125rem; font-weight: 600; }
    section { padding: clamp(1rem, 2vw, 1.5rem); }
    h2 { font-size: 1.15rem; }
    .route-summary, .endpoints { display: flex; align-items: baseline; flex-wrap: wrap; gap: .25rem .55rem; }
    .route-summary { margin-block-start: .35rem; gap: .35rem .85rem; }
    .endpoints { min-width: 0; }
    .direction { color: var(--ink-2); }
    .distance { padding-inline-start: .85rem; border-inline-start: 1px solid var(--line-2); color: var(--ink-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
    p { margin-block-start: .6rem; color: var(--ink-2); }
    .canvas { margin-block-start: .75rem; height: clamp(17rem, 45vh, 30rem); border-radius: var(--r-sm); }
  `],
})
export class TripMap {
  readonly trip = input.required<MapTrip>();
  readonly ar = input.required<boolean>();
  readonly view = input.required<TransportView>();
  readonly embedded = input(false);
  readonly suppliedGps = input<GPSState>();
  readonly origins = origins;
  readonly route = signal<google.maps.routes.Route | null>(null);
  readonly routeFailed = signal(false);
  readonly km = (meters: number) => Math.round(meters / 1000);
  readonly map = signal<google.maps.Map | null>(null);
  readonly truckVisible = signal(false);
  readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private readonly destroy = inject(DestroyRef);

  constructor() {
    afterNextRender(() => { void this.open(); });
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
      const route = this.route();
      const path = route?.path;
      const lines = route?.createPolylines({polylineOptions: {strokeColor: '#1862bc', strokeWeight: 5}}) ?? [];
      for (const line of lines) line.setMap(map);
      if (path?.length) {
        for (const point of path) bounds.extend({lat: point.lat, lng: point.lng});
        for (const [index, glyph, title] of [
          [0, 'A', this.origins[this.trip().origin][this.ar() ? 1 : 0]],
          [path.length - 1, 'B', this.ar() ? this.trip().destination_ar : this.trip().destination_en],
        ] as const) {
          const position = {lat: path[index].lat, lng: path[index].lng};
          const marker = new google.maps.marker.AdvancedMarkerElement({map, position, title, zIndex: 1});
          const pin = new google.maps.marker.PinElement({glyphText: glyph, background: '#2368ae', glyphColor: 'white'});
          marker.append(pin);
          markers.push(marker);
        }
      }
      if (!this.truckVisible() && markers.length) {
        if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
          map.setCenter(bounds.getCenter());
          map.setZoom(13);
        } else {
          map.fitBounds(bounds, 48);
        }
      }
      onCleanup(() => {
        for (const marker of markers) marker.map = null;
        for (const line of lines) line.setMap(null);
      });
    });
  }

  private async open() {
    try {
      const {Map} = await loadTripMap(this.trip().maps_browser_key, this.ar());
      if (this.destroy.destroyed) return;
      this.map.set(new Map(this.canvas().nativeElement, {
        center: {lat: 21.5, lng: 56.5}, zoom: 6, mapId: 'DEMO_MAP_ID',
        gestureHandling: this.embedded() ? 'cooperative' : 'auto',
        streetViewControl: false, mapTypeControl: false,
      }));
      await this.loadRoute();
    } catch { this.failed.set(true); }
  }

  private async loadRoute() {
    try {
      const {Route} = await importLibrary('routes');
      if (this.destroy.destroyed) return;
      const trip = this.trip();
      const {routes} = await Route.computeRoutes({
        origin: this.origins[trip.origin][0] + ', Oman',
        destination: trip.destination_en + ', Oman',
        travelMode: 'DRIVING', fields: ['path', 'distanceMeters'],
      });
      if (!routes?.[0]?.path?.length) throw new Error('Route unavailable');
      if (!this.destroy.destroyed) this.route.set(routes[0]);
    } catch { this.routeFailed.set(true); }
  }
}
