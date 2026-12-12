import { request } from '../workspace/workspace-api';
import type { Entry } from '../shipment-registration/registration-api';

export interface TeamAccount {
  id: string;
  username: string;
  roles: string[];
  active: boolean;
  team_manager: boolean;
  carrier_suspended: boolean;
  credentials?: 'missing' | 'expired' | 'current' | null;
  driver_name_ar: string | null;
  driver_name_en: string | null;
  driver_id: string | null;
}
export interface TeamDirectory {
  accounts: TeamAccount[];
  roles: string[];
  drivers: Entry[];
  warehouse_id: string | null;
  origins: string[];
}
export const teamApi = {
  directory: () => request<TeamDirectory>('team'),
  create: (username: string, password: string, role: string, driver_id: string | null) =>
    request<{ id: string }>('team/accounts', 'POST', { username, password, role, driver_id }),
  setActive: (id: string, active: boolean) =>
    request<void>('team/drivers/' + encodeURIComponent(id) + '/status', 'PUT', { active }),
  link: (account: string, driver_id: string) =>
    request<void>('team/accounts/' + encodeURIComponent(account) + '/driver', 'PUT', { driver_id }),
};

export interface DriverApproval {
  driver_id: string;
  version: number;
  license_number: string;
  license_expiry: string;
  eligibility_expiry: string;
  material_ids: string[];
}

export interface DriverProfile extends Omit<DriverApproval, 'license_number' | 'license_expiry' | 'eligibility_expiry'> {
  license_number: string | null;
  license_expiry: string | null;
  eligibility_expiry: string | null;
  certificate: string;
  certificate_expiry: string;
  approved_at: string | null;
  name_en: string;
  name_ar: string;
  materials: Entry[];
}
const credentialPath = (id: string) => 'team/drivers/' + encodeURIComponent(id) + '/credentials';
export const driverCredentials = {
  read: (id: string) => request<DriverProfile>(credentialPath(id)),
  approve: (id: string, data: DriverApproval) => request<void>(credentialPath(id), 'PUT', data),
};
