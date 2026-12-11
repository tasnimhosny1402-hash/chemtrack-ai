import { AfterViewInit, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { importLibrary } from '@googlemaps/js-api-loader';
import { loadTripMap } from './maps-loader';
import type { CheckpointLocation } from './transport-api';

export interface PickedPoint extends CheckpointLocation { label?: string }

@Component({
  selector: 'ct-checkpoint-picker',
  template: `
    <section>
      <h3>{{ ar() ? 'اختيار موقع نقطة المرور' : 'Choose checkpoint location' }}</h3>
      <p>{{ ar() ? 'ابحث عن مكان في عُمان أو اضغط على الخريطة لوضع العلامة.' : 'Search for a place in Oman or click the map to drop a pin.' }}</p>
      <div #search></div>
      <div #canvas class="picker-map" [hidden]="mapFailed()"></div>
      @if (error()) { <p role="alert">{{ ar() ? error()!.ar : error()!.en }}</p> }
      <div class="actions">
        <button class="btn btn-primary" type="button" [disabled]="!point() || resolving()" (click)="confirm()">{{ ar() ? 'استخدام الموقع' : 'Use location' }}</button>
        <button class="btn btn-outline" type="button" (click)="cancelled.emit()">{{ ar() ? 'إلغاء' : 'Cancel' }}</button>
      </div>
    </section>`,
  styles: [`
    :host { display: block; min-inline-size: 0; }
    section { display: grid; grid-template-columns: minmax(0, 1fr); gap: .65rem; text-align: start; }
    section > div { min-inline-size: 0; }
    h3 { font-size: 1rem; }
    p { color: var(--ink-2); }
    .picker-map { height: clamp(16rem, 38vh, 24rem); border-radius: var(--r-sm); }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
  `],
})
export class CheckpointPicker implements AfterViewInit {
  readonly key = input.required<string>();
  readonly ar = input.required<boolean>();
  readonly initial = input<PickedPoint>();
  readonly center = input<CheckpointLocation>();
  readonly picked = output<PickedPoint>();
  readonly cancelled = output<void>();
  readonly point = signal<PickedPoint | undefined>(undefined);
  readonly resolving = signal(false);
  readonly mapFailed = signal(false);
  readonly error = signal<{en: string; ar: string} | null>(null);
  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly search = viewChild.required<ElementRef<HTMLElement>>('search');
  private readonly destroy = inject(DestroyRef);
  private selection = 0;

  async ngAfterViewInit() {
    const start = this.initial() ?? this.center();
    try {
      const {Map, Marker} = await loadTripMap(this.key(), this.ar());
      if (this.destroy.destroyed) return;
      const map = new Map(this.canvas().nativeElement, {
        center: start ? {lat: start.latitude, lng: start.longitude} : {lat: 21.5, lng: 56.5},
        zoom: start ? 13 : 6, mapId: 'DEMO_MAP_ID', streetViewControl: false, mapTypeControl: false,
        clickableIcons: false,
      });
      const marker = new Marker({map, gmpDraggable: true, title: this.ar() ? 'موقع نقطة المرور' : 'Checkpoint location'});
      const move = (position: google.maps.LatLngLiteral, label?: string) => {
        this.selection++;
        marker.position = position;
        this.resolving.set(false);
        this.point.set({latitude: position.lat, longitude: position.lng, label});
      };
      if (this.initial() && start) move({lat: start.latitude, lng: start.longitude}, this.initial()?.label);
      const click = map.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (event.latLng) move(event.latLng.toJSON());
      });
      const drag = () => {
        const position = marker.position;
        if (position) move({lat: position.lat, lng: position.lng});
      };
      marker.addEventListener('gmp-dragend', drag);
      this.destroy.onDestroy(() => {
        click.remove();
        marker.removeEventListener('gmp-dragend', drag);
        marker.map = null;
      });
      await this.addSearch(map, move);
    } catch {
      this.mapFailed.set(true);
      this.error.set({en: 'Could not load the map.', ar: 'تعذّر تحميل الخريطة.'});
    }
  }

  private async addSearch(map: google.maps.Map, move: (p: google.maps.LatLngLiteral, label?: string) => void) {
    const searchError = {en: 'Search unavailable. Select a point on the map.', ar: 'تعذّر البحث. اختر نقطة على الخريطة.'};
    try {
      const {PlaceAutocompleteElement} = await importLibrary('places');
      if (this.destroy.destroyed) return;
      const search = new PlaceAutocompleteElement({includedRegionCodes: ['om']});
      search.style.inlineSize = '100%';
      search.style.minInlineSize = '0';
      search.placeholder = this.ar() ? 'ابحث عن مكان في عُمان' : 'Search for a place in Oman';
      search.addEventListener('gmp-error', () => this.error.set(searchError));
      search.addEventListener('gmp-select', async ({placePrediction}) => {
        const version = ++this.selection;
        this.point.set(undefined);
        this.resolving.set(true);
        this.error.set(null);
        const place = placePrediction.toPlace();
        try {
          await place.fetchFields({fields: ['location']});
          if (this.destroy.destroyed || this.selection !== version) return;
          if (!place.location) throw new Error('Missing location');
          move(place.location.toJSON(), placePrediction.mainText?.toString() ?? placePrediction.text.toString());
          map.setCenter(place.location);
          map.setZoom(15);
        } catch {
          if (this.selection === version) this.error.set(searchError);
        } finally {
          if (this.selection === version) this.resolving.set(false);
        }
      });
      this.search().nativeElement.replaceChildren(search);
    } catch { this.error.set(searchError); }
  }

  confirm() {
    const point = this.point();
    if (point && !this.resolving()) this.picked.emit(point);
  }
}
