import { RouterLink } from '@angular/router';
import { Component, computed } from '@angular/core';
import { AdminPage } from './admin-page';
import { workspaceApi } from '../workspace-api';
@Component({ imports: [RouterLink], templateUrl: './new-organization.component.html' })
export class NewOrganizationPage extends AdminPage {
  readonly kinds = computed(() => Object.keys(this.directory().allowed_roles));
  async createOrg(e: SubmitEvent) {
    const saved = await this.save(e, (d) =>
      workspaceApi.organization(String(d.get('name')), String(d.get('kind'))),
    );
    if (saved) await this.session.router.navigateByUrl('/workspace/organizations');
  }
}
