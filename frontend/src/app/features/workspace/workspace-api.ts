export interface FeatureAccess {
  key: string;
  name: string;
  role: string;
  scope: string;
  available: string[];
  planned: string[];
}

export interface LoginCredentials {
  role: string;
  username: string;
  password: string;
}

export interface Identity {
  id: string;
  username: string;
  organization_id: string;
  organization: string;
  roles: string[];
  permissions: string[];
}

export interface Organization {
  id: string;
  name: string;
  kind: string;
  license_number?: string | null;
  expires_on?: string | null;
}
export interface Account {
  id: string;
  username: string;
  organization_id: string;
  roles: string[];
  active: boolean;
  team_manager: boolean;
  origins: string[];
  traffic_origins: string[];
  warehouse_id: string | null;
}
export interface Directory {
  warehouses: { id: string; name_en: string; name_ar: string }[];
  features: FeatureAccess[];
  organizations: Organization[];
  accounts: Account[];
  allowed_roles: Record<string, string[]>;
}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-ChemTrack-Request': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const detail = error.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((item) => item.loc.slice(1).join('.') + ' ' + item.msg).join(', ')
          : response.statusText;
    const fields: Record<string, string> = detail?.fields ?? {};
    if (Array.isArray(detail)) {
      for (const item of detail) fields[item.loc.at(-1)] = 'invalid';
    }
    throw new ApiError(response.status, message, fields);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

// Other tabs re-check the server session. The notification contains no account data.
export const sessionChangeKey = 'ct_session_change';

async function changeSession(path: string, body?: unknown): Promise<void> {
  await request<void>(path, 'POST', body);
  try {
    localStorage.setItem(sessionChangeKey, crypto.randomUUID());
  } catch { /* Storage may be disabled. The server session has already changed. */ }
}

export const workspaceApi = {
  me: () => request<Identity>('me'),
  loginRoles: () => request<string[]>('auth/roles'),
  login: (credentials: LoginCredentials) => changeSession('auth/login', credentials),
  logout: () => changeSession('auth/logout'),
  password: (current_password: string, new_password: string) =>
    changeSession('auth/password', { current_password, new_password }),
  directory: () => request<Directory>('admin/directory'),
  organization: (name: string, kind: string) =>
    request<Organization>('admin/organizations', 'POST', { name, kind }),
  account: (username: string, password: string, organization_id: string, roles: string[], team_manager = false) =>
    request<{ id: string }>('admin/accounts', 'POST', { username, password, organization_id, roles, team_manager }),
  access: (id: string, roles: string[], active: boolean, team_manager: boolean) =>
    request<void>('admin/accounts/' + encodeURIComponent(id), 'PATCH', { roles, active, team_manager }),
  importerLicense: (id: string, number: string, expires_on: string) =>
    request<void>('admin/organizations/' + encodeURIComponent(id) + '/importer-license', 'PUT', {
      number,
      expires_on,
    }),
};

export function submitted(event: SubmitEvent): FormData {
  event.preventDefault();
  return new FormData(event.currentTarget as HTMLFormElement);
}
