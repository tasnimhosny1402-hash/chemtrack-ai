/// <reference types="google.maps" />
import { Component, DestroyRef, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { loadTripMap } from './maps-loader';
import { importLibrary } from '@googlemaps/js-api-loader';
import { origins } from '../customs-review/customs-api';
import { TruckPosition } from './truck-position';
import type { Detail, TransportView } from './transport-api';

@Component({
  selector: 'ct-trip-map',
  imports: [TruckPosition],
  template: `
    <section class="card">
      <header>
        <h2>{{ ar() ? 'مسار الرحلة ونقاط المرور' : 'Trip route and checkpoints' }}</h2>
        @if (!map() && !failed()) {
          <button class="btn btn-outline" [disabled]="loading()" (click)="open()">
            {{ ar() ? 'عرض الخريطة' : 'Show map' }}
          </button>
        }
      </header>
      <p>{{ ar() ? 'من' : 'From' }} <strong>{{ origins[trip().origin][ar() ? 1 : 0] }}</strong>
        {{ ar() ? 'إلى' : 'to' }} <strong>{{ ar() ? trip().destination_ar : trip().destination_en }}</strong></p>
      @if (route(); as road) {
        <p>{{ ar() ? 'مسار قيادة استرشادي إلى منطقة المستودع' : 'Suggested driving route to the warehouse area' }}
          @if (road.distanceMeters !== undefined) { · <bdi>{{ km(road.distanceMeters) }}</bdi> {{ ar() ? 'كم' : 'km' }} }</p>
      } @else if (routeFailed()) {
        <p role="status">{{ ar() ? 'تعذّر تحديد مسار القيادة بين الموقعين.' : 'Driving route unavailable for these locations.' }}</p>
      }
      @if (!trip().events.some(hasPosition)) {
        <p>{{ ar() ? 'لم يسجّل السائق نقاط مرور بإحداثيات بعد.' : 'No checkpoints with coordinates yet.' }}</p>
      }
      @if (failed()) { <p role="alert">{{ ar() ? 'تعذّر تحميل خرائط Google.' : 'Google Maps could not load.' }}</p> }
      @if (map(); as openMap) {
        @if (trip().status === 'started' || trip().status === 'completed') {
          <ct-truck-position [map]="openMap" [tripId]="trip().id" [view]="view()" [ar]="ar()" />
        }
      }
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
  readonly view = input.required<TransportView>();
  readonly origins = origins;
  readonly route = signal<google.maps.routes.Route | null>(null);
  readonly routeFailed = signal(false);
  readonly km = (meters: number) => Math.round(meters / 1000);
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
      if (markers.length && bounds.getNorthEast().equals(bounds.getSouthWest())) {
        map.setCenter(bounds.getCenter());
        map.setZoom(13);
      } else if (markers.length) {
        map.fitBounds(bounds, 48);
      }
      onCleanup(() => {
        for (const marker of markers) marker.map = null;
        for (const line of lines) line.setMap(null);
      });
    });
  }

  async open() {
    if (this.loading() || this.map()) return;
    this.loading.set(true);
    try {
      const {Map} = await loadTripMap(this.trip().maps_browser_key, this.ar());
      if (this.destroy.destroyed) return;
      this.map.set(new Map(this.canvas().nativeElement, {
        center: {lat: 21.5, lng: 56.5}, zoom: 6, mapId: 'DEMO_MAP_ID',
        streetViewControl: false, mapTypeControl: false,
      }));
      await this.loadRoute();
    } catch { this.failed.set(true); }
    finally { this.loading.set(false); }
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
