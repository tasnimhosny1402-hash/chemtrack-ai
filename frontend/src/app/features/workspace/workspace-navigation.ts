import type { Identity } from './workspace-api';

export const pages = {
  accounts: { path: 'accounts', en: 'Accounts', ar: 'الحسابات', permission: 'access.manage' },
  organizations: { path: 'organizations', en: 'Organizations', ar: 'الجهات', permission: 'access.manage' },
  licenses: {
    path: 'licenses',
    en: 'Importer licenses',
    ar: 'تراخيص المستوردين',
    permission: 'access.manage',
  },
  jurisdictions: {
    path: 'jurisdictions',
    en: 'Customs jurisdictions',
    ar: 'نطاقات الاختصاص الجمركي',
    permission: 'access.manage',
  },
  shipments: { path: 'shipments', en: 'My shipments', ar: 'شحناتي', permission: 'shipment.read' },
  newShipment: { path: 'shipments/new', en: 'New shipment', ar: 'شحنة جديدة', permission: 'shipment.create' },
  customs: { path: 'customs', en: 'Review queue', ar: 'قائمة المراجعة', permission: 'customs.review' },
  profile: { path: 'profile', en: 'Profile', ar: 'الملف الشخصي', permission: '' },
  access: { path: 'permissions', en: 'Permissions', ar: 'الصلاحيات', permission: '' },
} as const;

export function navigationFor(user: Identity) {
  return Object.values(pages).filter(
    (page) => !page.permission || user.permissions.includes(page.permission),
  );
}
