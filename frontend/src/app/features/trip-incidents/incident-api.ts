import { request } from '../workspace/workspace-api';
import type { Origin } from '../customs-review/customs-api';

export const incidentStates = {
  open: ['Awaiting review', 'بانتظار المراجعة'],
  closed: ['Closed', 'مغلق'],
  escalated: ['Escalation approved', 'تم اعتماد التصعيد'],
} as const;
export type Decision = 'closed' | 'escalated';
export interface DriverReport {
  id: string;
  description: string;
  status: keyof typeof incidentStates;
  reported_at: string;
}
interface QueueRow extends Omit<DriverReport, 'description'> {
  registration_number: string;
  origin: Origin;
}
export type AreaKind = 'safety' | 'environment';
interface Incident extends QueueRow {
  description: string;
  assessment: import('../environmental-assessments/environment-api').Assessment | null;
  reporter: string;
  reviewed_at: string | null;
  reviewer: string | null;
  note: string | null;
}
export const incidentApi = {
  report: (trip: string, request_id: string, description: string) =>
    request<{id: string}>(`transport/trips/${trip}/incidents`, 'POST', {request_id, description}),
  list: () => request<QueueRow[]>('safety/incidents'),
  detail: (id: string) => request<Incident>('safety/incidents/' + id),
  review: (id: string, status: Decision, note: string) =>
    request<void>(`safety/incidents/${id}/review`, 'POST', {status, note}),
  areas: (kind: AreaKind) => request<{ origin: Origin; organization_id: string }[]>(`admin/${kind}-areas`),
  assign: (kind: AreaKind, origin: Origin, previous: string | null, organization_id: string | null) =>
    request<void>(`admin/${kind}-areas/${origin}`, 'PUT', {previous, organization_id}),
};
