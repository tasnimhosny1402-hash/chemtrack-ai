import { request } from '../workspace/workspace-api';
import type { Entry } from '../shipment-registration/registration-api';

export interface TeamAccount {
  id: string;
  username: string;
  roles: string[];
  active: boolean;
  team_manager: boolean;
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
  link: (account: string, driver_id: string) =>
    request<void>('team/accounts/' + encodeURIComponent(account) + '/driver', 'PUT', { driver_id }),
};
