import { reportPages } from '../workspace-reports/report-config';
import type { Identity } from './workspace-api';

export const demoPermission = 'fleet.demo.view';
export const monitoringPages = {
  overview: { path: 'monitoring', icon: 'dashboard', en: 'Fleet overview', ar: 'نظرة عامة على الأسطول', permission: demoPermission },
  live: { path: 'monitoring/live', icon: 'gauge', en: 'Live monitoring', ar: 'المراقبة المباشرة', permission: demoPermission },
  risk: { path: 'monitoring/risk', icon: 'chart', en: 'AI risk prediction', ar: 'توقّع المخاطر', permission: demoPermission },
  alerts: { path: 'monitoring/alerts', icon: 'bell', en: 'Alerts', ar: 'التنبيهات', permission: demoPermission },
} as const;

export const pages = {
  accounts: { path: 'accounts', icon: 'users', en: 'Accounts', ar: 'الحسابات', permission: 'access.manage' },
  organizations: {
    path: 'organizations',
    icon: 'building',
    en: 'Organizations',
    ar: 'الجهات',
    permission: 'access.manage',
  },
  licenses: {
    path: 'licenses',
    icon: 'id',
    en: 'Importer licenses',
    ar: 'تراخيص المستوردين',
    permission: 'access.manage',
  },
  jurisdictions: {
    path: 'jurisdictions',
    icon: 'pin',
    en: 'Customs jurisdictions',
    ar: 'الاختصاص الجمركي',
    permission: 'access.manage',
  },
  shipments: {
    path: 'shipments',
    icon: 'pkg',
    en: 'My shipments',
    ar: 'شحناتي',
    permission: 'shipment.read',
  },
  newShipment: {
    path: 'shipments/new',
    icon: 'filePlus',
    en: 'New shipment',
    ar: 'شحنة جديدة',
    permission: 'shipment.create',
  },
  customs: {
    path: 'customs',
    icon: 'pkgcheck',
    en: 'Review queue',
    ar: 'قائمة المراجعة',
    permission: 'customs.review',
  },
  permits: {
    path: 'permits', icon: 'doc', en: 'Transport permits', ar: 'تصاريح النقل', permission: 'customs.permit.issue',
  },
  fleetLinks: { path: 'fleet-links', icon: 'users', en: 'Fleet links', ar: 'ربط الأسطول', permission: 'access.manage' },
  fleet: { path: 'fleet', icon: 'truck', en: 'Fleet shipments', ar: 'شحنات الأسطول', permission: 'fleet.dispatch' },
  trips: { path: 'trips', icon: 'route', en: 'My trips', ar: 'رحلاتي', permission: 'trip.drive' },
  warehouseAssignments: { path: 'warehouse-assignments', icon: 'warehouse', en: 'Warehouse assignments', ar: 'تعيين المستودعات', permission: 'access.manage' },
  inbound: { path: 'inbound', icon: 'warehouse', en: 'Inbound shipments', ar: 'الشحنات الواردة', permission: 'warehouse.receive' },
  inventory: { path: 'inventory', icon: 'pkg', en: 'Inventory', ar: 'المخزون', permission: 'warehouse.inventory.read' },
  releases: { path: 'releases', icon: 'pkg', en: 'Stock releases', ar: 'صرف المخزون', permission: 'delivery.release' },
  deliveries: { path: 'deliveries', icon: 'pkgcheck', en: 'My deliveries', ar: 'شحنات الاستلام', permission: 'delivery.confirm' },
  safetyAreas: { path: 'safety-areas', icon: 'pin', en: 'Safety response areas', ar: 'نطاقات الاستجابة', permission: 'access.manage' },
  environmentAreas: { path: 'environment-areas', icon: 'pin', en: 'Environmental jurisdictions', ar: 'الاختصاص البيئي', permission: 'access.manage' },
  assessments: { path: 'assessments', icon: 'waves', en: 'Environmental assessments', ar: 'التقييمات البيئية', permission: 'environment.assess' },
  incidents: { path: 'incidents', icon: 'shield', en: 'Incident reports', ar: 'بلاغات الحوادث', permission: 'incident.review' },
  team: { path: 'team', icon: 'users', en: 'My team', ar: 'فريقي', permission: 'team.create' },
  profile: { path: 'profile', icon: 'user', en: 'Profile', ar: 'الملف الشخصي', permission: '' },
  access: {
    path: 'permissions',
    icon: 'shield',
    en: 'Permissions',
    ar: 'الصلاحيات',
    permission: 'access.manage',
  },
} as const;

const driversPage = { ...pages.team, en: 'Drivers', ar: 'السائقون' } as const;

export function navigationFor(user: Identity) {
  return [...Object.values(pages), ...Object.values(reportPages), ...Object.values(monitoringPages)].filter(
    (page) => !page.permission || user.permissions.includes(page.permission),
  ).map(page => page === pages.team && user.roles.includes('transport') ? driversPage : page);
}
