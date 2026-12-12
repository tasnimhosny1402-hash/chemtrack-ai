const roles: Record<string, [string, string]> = {
  admin: ['System Administrator', 'مدير النظام'],
  owner: ['Importer', 'المستورد'],
  transport: ['Carrier', 'شركة النقل'],
  driver: ['Driver', 'السائق'],
  warehouse: ['Warehouse Employee', 'موظف المستودع'],
  recipient: ['Final Recipient', 'المستلم النهائي'],
  traffic: ['Traffic Police', 'شرطة المرور'],
  customs: ['Customs Officer', 'موظف الجمارك'],
  env: ['Environmental Reviewer', 'المراجع البيئي'],
  safety: ['Safety Officer', 'مسؤول السلامة'],
};

export const roleName = (key: string, arabic: boolean) => roles[key]?.[arabic ? 1 : 0] ?? key;
