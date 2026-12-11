import type { GPSState, TrackReading } from './transport-api';

type Point = TrackReading & google.maps.LatLngLiteral;
const maxGapMs = 120_000;

function segments(readings: TrackReading[]): Point[][] {
  const result: Point[][] = [];
  let segment: Point[] = [];
  for (const reading of readings) {
    const {lat, lng} = reading;
    if (lat === null || lng === null) { segment = []; continue; }
    const previous = segment.at(-1);
    if (previous && Date.parse(reading.captured_at) - Date.parse(previous.captured_at) > maxGapMs) segment = [];
    if (!segment.length) result.push(segment);
    segment.push({...reading, lat, lng});
  }
  return result;
}

function bearing(a: Point, b: Point): number {
  if (b.course_deg !== null) return b.course_deg;
  const east = (b.lng - a.lng) * Math.cos((a.lat + b.lat) * Math.PI / 360);
  return Math.atan2(east, b.lat - a.lat) * 180 / Math.PI;
}

/** Owns the map overlays and animation for one visible vehicle. */
export class TruckTrack {
  private readonly image = new Image(32, 56);
  private readonly marker = new google.maps.marker.AdvancedMarkerElement({zIndex: 5, anchorTop: '-50%'});
  private readonly headingListener: google.maps.MapsEventListener;
  private readonly trails: google.maps.Polyline[] = [];
  private frame = 0;
  private heading = 0;
  private captured = '';
  private signature = '';

  constructor(private readonly map: google.maps.Map) {
    this.image.src = '/images/truck-top.svg';
    this.image.alt = '';
    this.image.style.cssText = 'max-width:none;filter:drop-shadow(0 1px 2px #142e3b88);';
    this.marker.append(this.image);
    this.headingListener = map.addListener('heading_changed', () => this.rotate());
  }

  update(state: GPSState | null, title: string) {
    const p = state?.position;
    if (!p) {
      this.clear();
      return;
    }
    this.marker.title = title + ' · ' + p.lat + ', ' + p.lng;
    const signature = JSON.stringify(state.track);
    const paths = segments(state.track);
    if (signature !== this.signature) {
      this.signature = signature;
      this.clearTrails();
      for (const path of paths.filter(s => s.length > 1)) {
        this.trails.push(new google.maps.Polyline({
          map: this.map, path, strokeColor: '#00786b', strokeOpacity: 1, strokeWeight: 5, zIndex: 3,
          clickable: false,
        }));
      }
    }
    if (this.captured === p.captured_at) return;
    const latest = paths.at(-1) ?? [];
    const previousIndex = latest.findIndex(point => Date.parse(point.captured_at) === Date.parse(this.captured));
    const movement = previousIndex >= 0 ? latest.slice(previousIndex) : [];
    if (!this.captured) this.frameLocation(latest, p);
    this.captured = p.captured_at;
    this.marker.map = this.map;
    if (movement.length > 1) {
      this.animate(movement);
    } else {
      cancelAnimationFrame(this.frame);
      const end = latest.at(-1);
      this.heading = end ? bearing(latest.at(-2) ?? end, end) : 0;
      this.rotate();
      this.marker.position = {lat: p.lat, lng: p.lng};
    }
  }

  private frameLocation(path: Point[], position: google.maps.LatLngLiteral) {
    const bounds = new google.maps.LatLngBounds(position);
    for (const point of path) bounds.extend(point);
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
      this.map.setCenter(position);
      this.map.setZoom(14);
    } else {
      this.map.fitBounds(bounds, 58);
    }
  }

  private animate(path: Point[]) {
    cancelAnimationFrame(this.frame);
    const first = path[0];
    const start = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2400;
    const draw = (now: number) => {
      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      const step = progress * (path.length - 1);
      const index = Math.min(Math.floor(step), path.length - 2);
      const a = path[index], b = path[index + 1], t = step - index;
      this.marker.position = {lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t};
      this.heading = bearing(a, b);
      this.rotate();
      if (progress < 1) this.frame = requestAnimationFrame(draw);
    };
    this.marker.position = first;
    this.frame = requestAnimationFrame(draw);
  }

  private rotate() {
    this.image.style.transform = 'rotate(' + (this.heading - (this.map.getHeading() ?? 0)) + 'deg)';
  }

  private clearTrails() {
    for (const line of this.trails.splice(0)) line.setMap(null);
  }

  private clear() {
    cancelAnimationFrame(this.frame);
    this.clearTrails();
    this.marker.map = null;
    this.captured = '';
    this.signature = '';
  }

  destroy() {
    this.clear();
    this.headingListener.remove();
  }
}

export function hasRecordedMovement(readings: TrackReading[]) {
  return (segments(readings).at(-1)?.length ?? 0) > 1;
}
