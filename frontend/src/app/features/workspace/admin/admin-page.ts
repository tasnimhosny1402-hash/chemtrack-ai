import { signal } from '@angular/core';
import { WorkspacePage } from '../workspace-page';
import { submitted } from '../workspace-api';
import { kindName, roleName } from '../labels';

export abstract class AdminPage extends WorkspacePage {
  readonly saving = signal(false);
  readonly roleName = roleName;
  readonly kindName = kindName;
  directory() {
    return this.session.directory()!;
  }
  orgName(id: string) {
    return this.directory().organizations.find((o) => o.id === id)?.name;
  }
  allowed(id: string) {
    const org = this.directory().organizations.find((o) => o.id === id);
    return org ? this.directory().allowed_roles[org.kind] : [];
  }
  protected async save(event: SubmitEvent, work: (data: FormData) => Promise<unknown>) {
    const form = event.currentTarget as HTMLFormElement;
    const data = submitted(event);
    if (this.saving()) return false;
    this.saving.set(true);
    try {
      await work(data);
      await this.session.loadDirectory();
      form.reset();
      this.session.notify('Changes saved.', 'تم حفظ التغييرات.');
      return true;
    } catch (error) {
      this.session.failure(error);
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
