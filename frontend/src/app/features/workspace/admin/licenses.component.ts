import { Component, computed, signal } from '@angular/core';
import { AdminPage } from './admin-page';
import { workspaceApi } from '../workspace-api';
@Component({ templateUrl: './licenses.component.html' })
export class LicensesPage extends AdminPage {
  readonly licenseOrg = signal('');
  readonly importers = computed(() => this.directory().organizations.filter((o) => o.kind === 'importer'));
  readonly licenseHolder = computed(() => this.importers().find((o) => o.id === this.licenseOrg()));
  async saveLicense(e: SubmitEvent) {
    if (
      await this.save(e, (d) =>
        workspaceApi.importerLicense(
          String(d.get('importer')),
          String(d.get('number')),
          String(d.get('expiry')),
        ),
      )
    )
      this.licenseOrg.set('');
  }
}
