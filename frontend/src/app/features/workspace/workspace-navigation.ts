import type { Identity } from './workspace-api';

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
  profile: { path: 'profile', icon: 'user', en: 'Profile', ar: 'الملف الشخصي', permission: '' },
  access: {
    path: 'permissions',
    icon: 'shield',
    en: 'Permissions',
    ar: 'الصلاحيات',
    permission: 'access.manage',
  },
} as const;

export function navigationFor(user: Identity) {
  return Object.values(pages).filter(
    (page) => !page.permission || user.permissions.includes(page.permission),
  );
}
