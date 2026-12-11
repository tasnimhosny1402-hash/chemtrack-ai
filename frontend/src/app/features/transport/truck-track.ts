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

// Ignore short displacements that can result from GPS jitter.
const minBearingDistanceM = 10;

function bearing(path: Point[], endIndex: number): number | null {
  const end = path[endIndex];
  if (!end) return null;
  if (end.course_deg != null) return end.course_deg;
  for (let i = endIndex - 1; i >= 0; i--) {
    const start = path[i];
    const elapsed = Date.parse(end.captured_at) - Date.parse(start.captured_at);
    if (elapsed > maxGapMs) break;
    if (elapsed <= 0) continue;
    const east = (end.lng - start.lng) * Math.cos((start.lat + end.lat) * Math.PI / 360);
    const north = end.lat - start.lat;
    if (Math.hypot(east, north) * 111195 >= minBearingDistanceM) {
      return Math.atan2(east, north) * 180 / Math.PI;
    }
  }
  return null;
}

/** Owns the map overlays and animation for one visible vehicle. */
export class TruckTrack {
  private readonly image = new Image(28, 49);
  private readonly marker = new google.maps.marker.AdvancedMarkerElement({zIndex: 5, anchorTop: '-50%'});
  private readonly headingListener: google.maps.MapsEventListener;
  private readonly trails: google.maps.Polyline[] = [];
  private frame = 0;
  private heading: number | null = null;
  private captured = '';
  private signature = '';

  constructor(private readonly map: google.maps.Map, private readonly initialExtent: (bounds: google.maps.LatLngBoundsLiteral) => void) {
    this.image.alt = '';
    this.image.style.cssText = 'direction:ltr;max-width:none;filter:drop-shadow(0 1px 2px #142e3b88);';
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
          map: this.map, path, strokeColor: '#00786b', strokeOpacity: 1, strokeWeight: 6, zIndex: 3,
          clickable: false,
        }));
      }
    }
    if (this.captured === p.captured_at) return;
    const latest = paths.at(-1) ?? [];
    const previousIndex = latest.findIndex(point => Date.parse(point.captured_at) === Date.parse(this.captured));
    if (!this.captured) this.frameLocation(latest, p);
    this.captured = p.captured_at;
    this.marker.map = this.map;
    if (previousIndex >= 0 && previousIndex < latest.length - 1) {
      this.animate(latest, previousIndex);
    } else {
      cancelAnimationFrame(this.frame);
      this.heading = bearing(latest, latest.length - 1);
      this.rotate();
      this.marker.position = {lat: p.lat, lng: p.lng};
    }
  }

  private frameLocation(path: Point[], position: google.maps.LatLngLiteral) {
    const bounds = new google.maps.LatLngBounds(position);
    for (const point of path) bounds.extend(point);
    this.initialExtent(bounds.toJSON());
  }

  private animate(path: Point[], from: number) {
    cancelAnimationFrame(this.frame);
    const first = path[from];
    const headings = path.map((_, index) => bearing(path, index));
    const start = performance.now();
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2400;
    const draw = (now: number) => {
      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      const step = from + progress * (path.length - 1 - from);
      const index = Math.min(Math.floor(step), path.length - 2);
      const a = path[index], b = path[index + 1], t = step - index;
      this.marker.position = {lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t};
      this.heading = headings[index + 1];
      this.rotate();
      if (progress < 1) this.frame = requestAnimationFrame(draw);
    };
    this.marker.position = first;
    this.frame = requestAnimationFrame(draw);
  }

  private rotate() {
    const directed = this.heading !== null;
    const src = directed ? '/images/truck-top.svg' : '/images/truck-location.svg';
    if (this.image.getAttribute('src') !== src) {
      this.image.src = src;
      this.image.height = directed ? 49 : 28;
    }
    this.image.style.transform = this.heading === null ? 'none'
      : 'rotate(' + (this.heading - (this.map.getHeading() ?? 0)) + 'deg)';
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
