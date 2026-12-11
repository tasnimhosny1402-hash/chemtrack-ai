import { customsApi, origins, originKeys } from '../customs-review/customs-api';
import { Component, computed, input, output, signal } from '@angular/core';
import { type Account, type Directory, submitted, workspaceApi } from './workspace-api';
import { kindName, roleName } from './labels';

@Component({
  selector: 'ct-access-admin',
  templateUrl: './admin.component.html',
  styles: [
    ':host { display:grid; gap:1rem } .account-row { display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap } fieldset { border:1px solid var(--line); border-radius:.5rem }',
  ],
})
export class AdminComponent {
  readonly directory = input.required<Directory>();
  readonly userId = input.required<string>();
  readonly ar = input(false);
  readonly changed = output<void>();
  readonly failed = output<unknown>();
  readonly saving = signal(false);
  readonly orgId = signal('');
  readonly editing = signal('');
  readonly licenseOrg = signal('');
  readonly importers = computed(() => this.directory().organizations.filter((o) => o.kind === 'importer'));
  readonly licenseHolder = computed(() => this.importers().find((o) => o.id === this.licenseOrg()));
  readonly origins = origins;
  readonly originKeys = originKeys;
  readonly officerId = signal('');
  readonly officers = computed(() => this.directory().accounts.filter(a => a.active && a.roles.includes('customs')));
  readonly kinds = computed(() => Object.keys(this.directory().allowed_roles));
  readonly organization = computed(() => this.directory().organizations.find((o) => o.id === this.orgId()));
  readonly kindName = kindName;
  readonly roleName = roleName;
  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }
  orgName(id: string) {
    return this.directory().organizations.find((o) => o.id === id)?.name;
  }
  allowed(id: string) {
    const kind = this.directory().organizations.find((o) => o.id === id)?.kind;
    return kind ? this.directory().allowed_roles[kind] : [];
  }
  private async save(event: SubmitEvent, work: (data: FormData) => Promise<unknown>) {
    const form = event.currentTarget as HTMLFormElement;
    const data = submitted(event);
    if (this.saving()) return;
    this.saving.set(true);
    try {
      await work(data);
      form.reset();
      if (form.elements.namedItem('officer')) this.officerId.set('');
      if (form.elements.namedItem('importer')) this.licenseOrg.set('');
      this.orgId.set('');
      this.editing.set('');
      this.changed.emit();
    } catch (e) {
      this.failed.emit(e);
    } finally {
      this.saving.set(false);
    }
  }
  saveJurisdiction(e: SubmitEvent) {
    return this.save(e, d => customsApi.assign(String(d.get('officer')), d.getAll('origin').map(String)));
  }
  async saveLicense(e: SubmitEvent) {
    await this.save(e, (d) =>
      workspaceApi.importerLicense(
        String(d.get('importer')),
        String(d.get('number')),
        String(d.get('expiry')),
      ),
    );
  }
  createOrg(e: SubmitEvent) {
    return this.save(e, (d) => workspaceApi.organization(String(d.get('name')), String(d.get('kind'))));
  }
  createUser(e: SubmitEvent) {
    return this.save(e, (d) =>
      workspaceApi.account(
        String(d.get('username')),
        String(d.get('password')),
        String(d.get('organization')),
        d.getAll('role').map(String),
      ),
    );
  }
  update(e: SubmitEvent, account: Account) {
    return this.save(e, (d) =>
      workspaceApi.access(account.id, d.getAll('role').map(String), d.has('active')),
    );
  }
}
