import type { ApprovedRoute } from '../../shared/permit-route';
import { request } from '../workspace/workspace-api';

export interface Entry {
  id: string;
  name_en: string;
  name_ar: string;
}
export interface RegistrationDirectory {
  materials: (Entry & { un_number: string; hazard_class: string; packing_group: string })[];
  carriers: (Entry & { license: string; expires_on: string })[];
  warehouses: (Entry & {
    location_en: string;
    location_ar: string;
    classes: string[];
    license: string;
    expires_on: string;
  })[];
  vehicles: (Entry & { carrier_id: string; capacity_kg: number; expires_on: string })[];
  drivers: (Entry & { carrier_id: string; certificate: string; expires_on: string })[];
  importer_license: { number: string; expires_on: string } | null;
  sample_data: boolean;
}
export interface Fields {
  material_id: string | null;
  quantity_kg: number | null;
  origin: string | null;
  warehouse_id: string | null;
  carrier_id: string | null;
  vehicle_id: string | null;
  driver_id: string | null;
}
export interface Shipment extends Fields {
  id: string;
  reference: string;
  status: 'draft' | 'pending_customs' | 'customs_approved' | 'returned';
  return_reason: string | null;
  version: number;
  registration_number: string | null;
  verification_token: string | null;
  submitted_at: string | null;
  permit_number: string | null;
  approved_route: ApprovedRoute | null;
  received_at: string | null;
  permit_issued_at: string | null;
}
const path = (id: string) => 'shipments/' + encodeURIComponent(id);
type ShipmentHighlight = Pick<Shipment, 'id' | 'reference' | 'registration_number' | 'status' | 'return_reason'>;
export const registrationApi = {
  highlight: () => request<ShipmentHighlight | null>('shipments/highlight'),
  read: (id: string) => request<Shipment>(path(id)),
  list: () => request<Shipment[]>('shipments'),
  directory: () => request<RegistrationDirectory>('shipments/directory'),
  create: (reference: string) => request<Shipment>('shipments', 'POST', { reference }),
  save: (id: string, version: number, fields: Fields) =>
    request<Shipment>(path(id) + '/registration', 'PUT', { version, ...fields }),
  submit: (id: string, version: number) => request<Shipment>(path(id) + '/submit', 'POST', { version }),
};
