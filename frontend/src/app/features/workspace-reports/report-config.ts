import { incidentStates } from '../trip-incidents/incident-api';
import { outcomes } from '../environmental-assessments/environment-api';
import { states as tripStates } from '../transport/transport-api';
import { shipmentStates } from '../shipment-registration/shipment-status.component';

import type { Kind } from './report-pages';
export const exportable = new Set<Kind>(['customs','safety','environment']);
export const statusLabels: Record<string, readonly string[]> = {
  ...tripStates, ...incidentStates, ...outcomes,
  ...Object.fromEntries(Object.entries(shipmentStates).map(([key, s]) => [key, [s.en, s.ar]])),
  awaiting_assessment: ['Awaiting assessment','بانتظار التقييم'],
  awaiting_receipt: ['Awaiting receipt','بانتظار الاستلام'], received: ['Received','تم الاستلام'],
};
export const dateLabels: Record<Kind, readonly [string,string]> = {
  importer:['Created at','وقت الإنشاء'], fleet:['Permit issued','وقت إصدار التصريح'],
  customs:['Submitted at','وقت التقديم'], warehouse:['Arrival / receipt','وقت الوصول أو الاستلام'],
  safety:['Reported at','وقت البلاغ'], environment:['Escalated at','وقت التصعيد'],
};
