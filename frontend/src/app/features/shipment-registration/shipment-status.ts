import type { Shipment } from './registration-api';

const labels: Record<Shipment['status'], [string, string]> = {
  draft: ['Draft', 'مسودة'],
  returned: ['Returned for correction', 'معادة للتعديل'],
  customs_approved: ['Customs approved', 'معتمدة جمركيًا'],
  pending_customs: ['Awaiting customs review', 'بانتظار المراجعة الجمركية'],
};

export function shipmentStatus(status: Shipment['status'], ar: boolean) {
  return labels[status][ar ? 1 : 0];
}
