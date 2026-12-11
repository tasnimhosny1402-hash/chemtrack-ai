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
interface Incident extends QueueRow {
  description: string;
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
  areas: () => request<{ origin: Origin; organization_id: string }[]>('admin/safety-areas'),
  assign: (origin: Origin, previous: string | null, organization_id: string | null) =>
    request<void>('admin/safety-areas/' + origin, 'PUT', {previous, organization_id}),
};
