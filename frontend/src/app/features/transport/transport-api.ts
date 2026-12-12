import type { ApprovedRoute } from '../../shared/permit-route';
import { request } from '../workspace/workspace-api';
import { Origin } from '../customs-review/customs-api';
import type { Entry } from '../shipment-registration/registration-api';

export interface FleetDirectory {
  carriers: (Entry & { organization_id: string | null; version: number })[];
  drivers: (Entry & { carrier_id: string; account_id: string | null })[];
}
export const states = {
  ready: ['Awaiting assignment', 'بانتظار الإسناد'],
  assigned: ['Assigned', 'مسندة'],
  started: ['In transit', 'قيد النقل'],
  completed: ['Completed', 'مكتملة'],
  checkpoint: ['Checkpoint', 'نقطة مرور'],
} as const;
export type ProgressKind = 'started' | 'completed' | 'checkpoint' | 'stopped' | 'resumed';
export interface Trip {
  stopped?: boolean;
  id: string;
  registration_number: string;
  permit_number: string;
  reference: string;
  origin: Origin;
  destination_ar: string;
  destination_en: string;
  warehouse_ar: string;
  warehouse_en: string;
  driver_en: string;
  driver_ar: string;
  vehicle_ar: string;
  vehicle_en: string;
  status: 'assigned' | 'started' | 'completed' | null;
  version: number | null;
}
export interface CheckpointLocation { latitude: number; longitude: number }
export const checks = {
  link: ['Active driver link','ربط حساب السائق'],
  license: ['Driving license','رخصة القيادة'],
  certificate: ['Driver certificate','شهادة السائق'],
  eligibility: ['Material eligibility','أهلية نقل المادة'],
  carrier: ['Carrier license','ترخيص الناقل'],
  vehicle: ['Vehicle registration','تسجيل المركبة'],
  permit: ['Transport permit','تصريح النقل'],
  capacity: ['Vehicle capacity','سعة المركبة'],
} as const;
export interface DepartureChecklist {
  rested: boolean;
  vehicle_checked: boolean;
  load_secured: boolean;
  documents_match: boolean;
}
export interface Detail extends Trip {
  approved_route: ApprovedRoute | null;
  material_ar?: string;
  material_en?: string;
  checks?: Partial<Record<keyof typeof checks, 'expired' | 'current' | 'missing' | 'insufficient'>>;
  maps_browser_key: string;
  incidents?: import('../trip-incidents/incident-api').DriverReport[];
  received_at?: string | null;
  events: {
    kind: Exclude<ProgressKind, 'resumed'> | 'assigned';
    recorded_at: string;
    checklist?: DepartureChecklist | null;
    checkpoint: string | null;
    latitude: number | null;
    longitude: number | null;
    stop_reason?: string | null;
    resumed_at?: string | null;
    duration_seconds?: number | null;
  }[];
}
export type TransportView = 'fleet' | 'trips';
export interface ActiveFleetTrip extends Pick<Trip, 'id' | 'registration_number' | 'origin' | 'warehouse_ar' | 'warehouse_en'> {
  status: 'started';
  last_location_at: string | null;
}
export interface TrackReading {
  lat: number | null;
  lng: number | null;
  captured_at: string;
  received_at?: string;
  course_deg: number | null;
}
export interface GPSState {
  track: TrackReading[];
  latest: { captured_at: string; fix: boolean } | null;
  position: { lat: number; lng: number; captured_at: string; simulated: boolean; source?: 'phone' | 'device'; stale: boolean } | null;
}
export const transportApi = {
  activeTrip: () => request<ActiveFleetTrip | null>('transport/fleet/active-trip'),
  links: () => request<FleetDirectory>('admin/fleet-links'),
  configure: (id: string, version: number, organization_id: string | null, drivers: Record<string, string>) =>
    request<void>('admin/fleet-links/' + encodeURIComponent(id), 'PUT', { version, organization_id, drivers }),
  list: (view: TransportView) => request<Trip[]>('transport/' + view),
  detail: (view: TransportView, id: string) => request<Detail>('transport/' + view + '/' + encodeURIComponent(id)),
  gps: (view: TransportView, id: string) => request<GPSState>('transport/' + view + '/' + encodeURIComponent(id) + '/gps'),
  assign: (id: string) => request<void>('transport/fleet/' + encodeURIComponent(id) + '/assign', 'POST'),
  advance: (id: string, version: number, kind: ProgressKind, fields: {
    checkpoint?: string; location?: CheckpointLocation; checklist?: DepartureChecklist; stop_reason?: string;
  }) =>
    request<void>('transport/trips/' + encodeURIComponent(id) + '/events', 'POST', { version, kind, ...fields }),
};
