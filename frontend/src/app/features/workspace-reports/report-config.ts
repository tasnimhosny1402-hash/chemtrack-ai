import { incidentStates } from '../trip-incidents/incident-api';
import { outcomes } from '../environmental-assessments/environment-api';
import { states as tripStates } from '../transport/transport-api';
import { shipmentStates } from '../shipment-registration/shipment-status.component';

export const reportPages = {
  importer: {path:'reports/importer', en:'Shipment summary', ar:'ملخص الشحنات', permission:'report.importer', icon:'pie'},
  fleet: {path:'reports/fleet', en:'Fleet summary', ar:'ملخص الأسطول', permission:'report.fleet', icon:'chart'},
  warehouse: {path:'reports/warehouse', en:'Warehouse summary', ar:'ملخص المستودع', permission:'report.warehouse', icon:'ledger'},
  customs: {path:'reports/customs', en:'Customs report', ar:'التقرير الجمركي', permission:'report.customs', icon:'fileCheck'},
  safety: {path:'reports/safety', en:'Safety report', ar:'تقرير السلامة', permission:'report.safety', icon:'activity'},
  environment: {path:'reports/environment', en:'Environmental report', ar:'التقرير البيئي', permission:'report.environment', icon:'report'},
} as const;
export type Kind = keyof typeof reportPages;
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
