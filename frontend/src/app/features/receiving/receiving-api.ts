import { request } from '../workspace/workspace-api';

export interface InboundShipment {
  id: string;
  registration_number: string;
  permit_number: string;
  material_id: string;
  material_ar: string;
  material_en: string;
  warehouse_ar: string;
  warehouse_en: string;
  quantity_kg: number;
  received_at: string | null;
  received_by: string | null;
}

const inbound = 'warehouse/inbound';
export const receivingApi = {
  list: () => request<InboundShipment[]>(inbound),
  detail: (id: string) => request<InboundShipment>(inbound + '/' + encodeURIComponent(id)),
  receive: (id: string) => request<InboundShipment>(inbound + '/' + encodeURIComponent(id) + '/receive', 'POST'),
  assign: (account: string, previous: string | null, warehouse_id: string | null) =>
    request<void>('admin/accounts/' + encodeURIComponent(account) + '/warehouse', 'PUT', { previous, warehouse_id }),
};
