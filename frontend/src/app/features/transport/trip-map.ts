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
          <span class="distance">{{ ar() ? 'اقتراح Google Maps' : 'Google Maps suggestion' }}
            @if (road.distanceMeters !== undefined) {
              · <bdi>{{ km(road.distanceMeters) }}</bdi> {{ ar() ? 'كم' : 'km' }}
            }
          </span>
        }
      </div>
      @if (routeFailed()) {
        <p role="status">{{ ar() ? 'تعذّر تحميل اقتراح Google Maps.' : 'Google Maps suggestion unavailable.' }}</p>
      }
      @if (failed()) { <p role="alert">{{ ar() ? 'تعذّر تحميل خرائط Google.' : 'Google Maps could not load.' }}</p> }
      <div #canvas class="canvas" [hidden]="failed()"></div>
      @if (map(); as openMap) {
        <ul class="map-key" [attr.aria-label]="ar() ? 'مفتاح الخريطة' : 'Map legend'">
          <li><img src="/images/truck-location.svg" alt="">{{ ar() ? 'الشاحنة' : 'Truck' }}</li>
          <li><img src="/images/map-checkpoint.svg" alt="">{{ ar() ? 'نقطة مرور' : 'Checkpoint' }}</li>
          <li><img src="/images/map-origin.svg" alt="">{{ ar() ? 'البداية' : 'Start' }}</li>
          <li><img src="/images/map-destination.svg" alt="">{{ ar() ? 'الوجهة' : 'Destination' }}</li>
          @if (route()) {
            <li><i class="proposed" aria-hidden="true"></i>{{ ar() ? 'مقترح فقط' : 'Suggested only' }}</li>
          }
          <li><i class="recorded" aria-hidden="true"></i>{{ ar() ? 'المسار الفعلي' : 'GPS track' }}</li>
        </ul>
        @if (trip().status === 'started' || trip().status === 'completed') {
          <ct-truck-position [map]="openMap" [tripId]="trip().id" [view]="view()" [ar]="ar()"
            [supplied]="suppliedGps()" (initialExtent)="truckExtent.set($event)" />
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
    .distance { padding-inline-start: .85rem; border-inline-start: 1px solid var(--line-2); color: var(--ink-2); font-variant-numeric: tabular-nums; }
    p { margin-block-start: .6rem; color: var(--ink-2); }
    .map-key { display: flex; flex-wrap: wrap; gap: .4rem 1rem; align-items: center; margin: .6rem 0 0;
      padding: 0; list-style: none; color: var(--ink-2); font-size: .8125rem; }
    .map-key li { display: inline-flex; align-items: center; gap: .35rem; white-space: nowrap; }
    .map-key img { width: 1.15rem; height: 1.3rem; object-fit: contain; }
    .map-key i { width: 1.6rem; border-top: 3px solid; }
    .map-key .proposed { border-color: var(--blue-ink); border-top-style: dashed; }
    .map-key .recorded { border-color: var(--teal-ink); }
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
  readonly truckExtent = signal<google.maps.LatLngBoundsLiteral | null>(null);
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
      const addMarker = (position: google.maps.LatLngLiteral, symbol: 'origin' | 'destination' | 'checkpoint', title: string) => {
        const marker = new google.maps.marker.AdvancedMarkerElement({
          map, position, title, zIndex: symbol === 'checkpoint' ? 2 : 1,
          anchorLeft: '-50%', anchorTop: symbol === 'checkpoint' ? '-50%' : '-92%',
        });
        const size = symbol === 'checkpoint' ? 22 : 28;
        const image = new Image(size, size);
        image.src = '/images/map-' + symbol + '.svg';
        image.alt = '';
        image.style.filter = 'drop-shadow(0 1px 2px #13223d80)';
        marker.append(image);
        markers.push(marker);
        bounds.extend(position);
      };
      for (const event of this.trip().events) {
        if (event.kind !== 'checkpoint' || event.latitude === null || event.longitude === null) continue;
        const title = this.ar() ? 'نقطة مرور' : 'Checkpoint';
        addMarker({lat: event.latitude, lng: event.longitude}, 'checkpoint', [title, event.checkpoint].filter(Boolean).join(' · '));
      }
      const path = this.route()?.path;
      let suggested: google.maps.Polyline | undefined;
      if (path?.length) {
        suggested = new google.maps.Polyline({
          map, path, clickable: false, strokeOpacity: 0, zIndex: 4,
          icons: [{ icon: {path: 'M 0,-1 0,1', scale: 3, strokeOpacity: 1, strokeWeight: 3, strokeColor: '#1862bc'},
            offset: '0', repeat: '14px' }],
        });
        for (const point of path) bounds.extend(point);
        addMarker(path[0], 'origin', (this.ar() ? 'البداية · ' : 'Start · ') + this.origins[this.trip().origin][this.ar() ? 1 : 0]);
        addMarker(path[path.length - 1], 'destination', (this.ar() ? 'الوجهة · ' : 'Destination · ') +
          (this.ar() ? this.trip().destination_ar : this.trip().destination_en));
      }
      const truck = this.truckExtent();
      if (truck) bounds.union(new google.maps.LatLngBounds(truck));
      if (!bounds.isEmpty()) {
        if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
          map.setCenter(bounds.getCenter());
          map.setZoom(truck ? 14 : 13);
        } else {
          map.fitBounds(bounds, this.embedded() ? 28 : 45);
        }
      }
      onCleanup(() => {
        for (const marker of markers) marker.map = null;
        suggested?.setMap(null);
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
