import { reportPages } from '../workspace-reports/report-config';
import type { Identity } from './workspace-api';

export const demoPermission = 'fleet.demo.view';
export const monitoringPages = {
  overview: { path: 'monitoring', icon: 'dashboard', en: 'Fleet overview', ar: 'نظرة عامة على الأسطول', permission: demoPermission },
  live: { path: 'monitoring/live', icon: 'gauge', en: 'Live monitoring', ar: 'المراقبة المباشرة', permission: demoPermission },
  risk: { path: 'monitoring/risk', icon: 'trend', en: 'AI risk prediction', ar: 'توقّع المخاطر', permission: demoPermission },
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
    icon: 'badgeCheck',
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
  trafficAreas: { path: 'traffic-areas', icon: 'globe', en: 'Traffic jurisdictions', ar: 'اختصاص المرور', permission: 'access.manage' },
  traffic: { path: 'traffic', icon: 'qr', en: 'Roadside checks', ar: 'الفحص الميداني', permission: 'traffic.verify' },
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
    icon: 'clipboard',
    en: 'Review queue',
    ar: 'قائمة المراجعة',
    permission: 'customs.review',
  },
  permits: {
    path: 'permits', icon: 'doc', en: 'Transport permits', ar: 'تصاريح النقل', permission: 'customs.permit.issue',
  },
  fleetLinks: { path: 'fleet-links', icon: 'link', en: 'Fleet links', ar: 'ربط الأسطول', permission: 'access.manage' },
  fleet: { path: 'fleet', icon: 'truck', en: 'Fleet shipments', ar: 'شحنات الأسطول', permission: 'fleet.dispatch' },
  trips: { path: 'trips', icon: 'route', en: 'My trips', ar: 'رحلاتي', permission: 'trip.drive' },
  warehouseAssignments: { path: 'warehouse-assignments', icon: 'warehouse', en: 'Warehouse assignments', ar: 'تعيين المستودعات', permission: 'access.manage' },
  inbound: { path: 'inbound', icon: 'inbox', en: 'Inbound shipments', ar: 'الشحنات الواردة', permission: 'warehouse.receive' },
  inventory: { path: 'inventory', icon: 'layers', en: 'Inventory', ar: 'المخزون', permission: 'warehouse.inventory.read' },
  releases: { path: 'releases', icon: 'upload', en: 'Stock releases', ar: 'صرف المخزون', permission: 'delivery.release' },
  deliveries: { path: 'deliveries', icon: 'pkgcheck', en: 'My deliveries', ar: 'شحنات الاستلام', permission: 'delivery.confirm' },
  safetyAreas: { path: 'safety-areas', icon: 'shield', en: 'Safety response areas', ar: 'نطاقات الاستجابة', permission: 'access.manage' },
  environmentAreas: { path: 'environment-areas', icon: 'leaf', en: 'Environmental jurisdictions', ar: 'الاختصاص البيئي', permission: 'access.manage' },
  assessments: { path: 'assessments', icon: 'waves', en: 'Environmental assessments', ar: 'التقييمات البيئية', permission: 'environment.assess' },
  incidents: { path: 'incidents', icon: 'siren', en: 'Incident reports', ar: 'بلاغات الحوادث', permission: 'incident.review' },
  advisor: { path: 'safety-agent', icon: 'spark', en: 'AI Safety Agent', ar: 'مستشار السلامة', permission: 'advisor.ask' },
  team: { path: 'team', icon: 'team', en: 'My team', ar: 'فريقي', permission: 'team.create' },
  profile: { path: 'profile', icon: 'user', en: 'Profile', ar: 'الملف الشخصي', permission: '' },
  access: {
    path: 'permissions',
    icon: 'lock',
    en: 'Permissions',
    ar: 'الصلاحيات',
    permission: 'access.manage',
  },
} as const;

const driversPage = { ...pages.team, icon: 'wheel', en: 'Drivers', ar: 'السائقون' } as const;

// Keep headings descriptive while reserving a single line for each rail link.
const shortLabels: Record<string, string> = {
  'warehouse-assignments': 'Warehouse Links',
  'safety-areas': 'Safety Areas',
  'environment-areas': 'Environment Areas',
  assessments: 'Assessments',
  'reports/environment': 'Environment Report',
  'reports/warehouse': 'Warehouse Report',
};

export function sidebarLabel(page: {path: string; en: string}) {
  return shortLabels[page.path] ?? page.en.replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

export function navigationFor(user: Identity) {
  return [...Object.values(pages), ...Object.values(reportPages), ...Object.values(monitoringPages)].filter(
    (page) => !page.permission || user.permissions.includes(page.permission),
  ).map(page => page === pages.team && user.roles.includes('transport') ? driversPage : page);
}
