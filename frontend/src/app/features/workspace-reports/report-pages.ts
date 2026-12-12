export const reportPages = {
  importer: {path:'reports/importer', en:'Shipment summary', ar:'ملخص الشحنات', permission:'report.importer', icon:'pie'},
  fleet: {path:'reports/fleet', en:'Fleet summary', ar:'ملخص الأسطول', permission:'report.fleet', icon:'chart'},
  warehouse: {path:'reports/warehouse', en:'Warehouse summary', ar:'ملخص المستودع', permission:'report.warehouse', icon:'ledger'},
  customs: {path:'reports/customs', en:'Customs report', ar:'التقرير الجمركي', permission:'report.customs', icon:'fileCheck'},
  safety: {path:'reports/safety', en:'Safety report', ar:'تقرير السلامة', permission:'report.safety', icon:'activity'},
  environment: {path:'reports/environment', en:'Environmental report', ar:'التقرير البيئي', permission:'report.environment', icon:'report'},
} as const;
export type Kind = keyof typeof reportPages;
