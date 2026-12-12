import type { ApprovedRoute } from '../../shared/permit-route';
import { request } from '../workspace/workspace-api';
import type { Origin } from '../customs-review/customs-api';

export interface Label { en: string; ar: string }
type DocumentKey = 'license' | 'eligibility' | 'vehicle' | 'driver' | 'carrier' | 'importer' | 'warehouse';
export interface Inspection {
  registration_number: string;
  checked_at: string;
  origin: Origin;
  status: 'pending_customs' | 'customs_approved' | 'returned';
  trip: 'assigned' | 'started' | 'completed' | 'received' | 'delivered' | null;
  permit_number: string | null;
  approved_route: ApprovedRoute | null;
  permit_issued_at: string | null;
  material: Label & { un_number: string; hazard_class: string; packing_group: string; quantity_kg: string };
  importer: string;
  vehicle: Label;
  driver: Label;
  warehouse: Label;
  carrier: Label;
  documents: Record<DocumentKey, {
    number: string | null; expires_on: string | null; state: 'current' | 'expired' | 'missing';
  }>;
}

export function verifyTraffic(key: string) {
  return request<Inspection>('traffic/verify', 'POST', {key});
}
