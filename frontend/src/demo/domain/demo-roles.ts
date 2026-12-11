export const demoRoleNames = {
  admin: { en: 'System Admin', ar: 'مدير النظام' },
  owner: { en: 'Importing company', ar: 'الشركة المستوردة' },
  transport: { en: 'Carrier', ar: 'شركة النقل' },
  driver: { en: 'Driver / Courier', ar: 'السائق / المندوب' },
  warehouse: { en: 'Warehouse Manager', ar: 'مدير المخزن' },
  regulator: { en: 'Regulatory Authority', ar: 'الجهة الرقابية' },
  recipient: { en: 'Final recipient', ar: 'المستلم النهائي' },
} as const;

export const demoRoles = Object.entries(demoRoleNames).map(([key, names]) => ({ key, ...names }));

export function demoStartView(role: string) {
  return role === 'driver' ? 'driver-app' : 'dashboard';
}
