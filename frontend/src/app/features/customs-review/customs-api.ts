import { request } from '../workspace/workspace-api';
import type { RegistrationDirectory } from '../shipment-registration/registration-api';

export const origins = {
  sohar_port: ['Sohar Port', 'ميناء صحار'],
  sohar_free_zone: ['Sohar Free Zone', 'المنطقة الحرة بصحار'],
} as const;
export type Origin = keyof typeof origins;
export const originKeys = Object.keys(origins) as Origin[];

export interface CustomsCase {
  id: string;
  version: number;
  registration_number: string;
  reference: string;
  importer: string;
  origin: Origin;
  quantity_kg: string | number;
  submitted_at: string;
  evidence: {
    importer_license: NonNullable<RegistrationDirectory['importer_license']>;
    material_id: RegistrationDirectory['materials'][number];
    carrier_id: RegistrationDirectory['carriers'][number];
    warehouse_id: RegistrationDirectory['warehouses'][number];
    vehicle_id: RegistrationDirectory['vehicles'][number];
    driver_id: RegistrationDirectory['drivers'][number];
  };
}
export const customsApi = {
  read: (id: string) => request<CustomsCase>('customs/queue/' + encodeURIComponent(id)),
  queue: () => request<CustomsCase[]>('customs/queue'),
  approve: (item: CustomsCase) =>
    request<void>('customs/queue/' + encodeURIComponent(item.id) + '/approve', 'POST', { version: item.version }),
  returnForCorrection: (item: CustomsCase, reason: string) =>
    request<void>('customs/queue/' + encodeURIComponent(item.id) + '/return', 'POST', { version: item.version, reason }),
  assign: (accountId: string, assigned: string[]) =>
    request<void>('admin/accounts/' + encodeURIComponent(accountId) + '/customs-jurisdiction', 'PUT', { origins: assigned }),
};
