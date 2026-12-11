import { request } from '../workspace/workspace-api';

export type DeliveryView = 'owner' | 'warehouse' | 'recipient';
export interface Delivery {
  id: string;
  registration_number: string;
  verification_token: string;
  material_id: string;
  material_ar: string;
  material_en: string;
  warehouse_ar: string;
  warehouse_en: string;
  quantity_kg: number;
  recipient: string | null;
  status: 'available' | 'requested' | 'released' | 'delivered';
  requested_at: string | null;
  released_at: string | null;
  confirmed_at: string | null;
}

export const states = {
  available: ['Ready for an order', 'جاهزة لطلب التسليم'],
  requested: ['Awaiting warehouse release', 'بانتظار صرف المستودع'],
  released: ['Awaiting recipient confirmation', 'بانتظار تأكيد المستلم'],
  delivered: ['Received by recipient', 'استلمتها الجهة النهائية'],
} as const;

const paths = { owner: 'delivery/orders', warehouse: 'warehouse/releases', recipient: 'recipient/deliveries' };
function record(view: DeliveryView, id: string) { return paths[view] + '/' + encodeURIComponent(id); }

export const deliveryApi = {
  list: (view: 'warehouse' | 'recipient') => request<Delivery[]>(paths[view]),
  detail: (view: DeliveryView, id: string) => request<Delivery>(record(view, id)),
  recipients: () => request<{id: string; name: string}[]>('delivery/recipients'),
  order: (id: string, recipient_id: string) => request<Delivery>(record('owner', id), 'POST', { recipient_id }),
  release: (id: string) => request<Delivery>(record('warehouse', id) + '/release', 'POST'),
  confirm: (id: string) => request<Delivery>(record('recipient', id) + '/confirm', 'POST'),
};
