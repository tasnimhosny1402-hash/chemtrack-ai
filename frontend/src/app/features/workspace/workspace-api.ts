export interface FeatureAccess {
  key: string;
  name: string;
  role: string;
  scope: string;
  available: string[];
  planned: string[];
}

export interface Identity {
  id: string;
  username: string;
  organization_id: string;
  organization: string;
  roles: string[];
  permissions: string[];
  features: FeatureAccess[];
}

export interface Organization {
  id: string;
  name: string;
  kind: string;
}
export interface Account {
  id: string;
  username: string;
  organization_id: string;
  roles: string[];
  active: boolean;
}
export interface Directory {
  features: FeatureAccess[];
  organizations: Organization[];
  accounts: Account[];
  allowed_roles: Record<string, string[]>;
}
export interface Draft {
  id: string;
  reference: string;
  status: string;
  created_at: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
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
    throw new ApiError(response.status, message);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const workspaceApi = {
  me: () => request<Identity>('me'),
  login: (username: string, password: string) => request<void>('auth/login', 'POST', { username, password }),
  logout: () => request<void>('auth/logout', 'POST'),
  password: (current_password: string, new_password: string) =>
    request<void>('auth/password', 'POST', { current_password, new_password }),
  directory: () => request<Directory>('admin/directory'),
  organization: (name: string, kind: string) =>
    request<Organization>('admin/organizations', 'POST', { name, kind }),
  account: (username: string, password: string, organization_id: string, roles: string[]) =>
    request<{ id: string }>('admin/accounts', 'POST', { username, password, organization_id, roles }),
  access: (id: string, roles: string[], active: boolean) =>
    request<void>('admin/accounts/' + encodeURIComponent(id), 'PATCH', { roles, active }),
  drafts: () => request<Draft[]>('shipments'),
  createDraft: (reference: string) => request<Draft>('shipments', 'POST', { reference }),
};

export function submitted(event: SubmitEvent): FormData {
  event.preventDefault();
  return new FormData(event.currentTarget as HTMLFormElement);
}
