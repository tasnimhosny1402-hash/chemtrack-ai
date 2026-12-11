import { Component, computed, signal } from '@angular/core';
import { KeyValuePipe } from '@angular/common';
import { actionArabic, featureArabic, roleName, scopeArabic } from './labels';
import { WorkspacePage } from './workspace-page';
import { ApiError, workspaceApi } from './workspace-api';

@Component({
  selector: 'ct-feature-access',
  imports: [KeyValuePipe],
  templateUrl: './feature-access.component.html',
  styles: [
    '.tbl th { white-space: normal } .tbl td { min-width: 8rem } .controls { display: flex; flex-wrap: wrap; gap: .4rem }',
  ],
})
export class FeatureAccessComponent extends WorkspacePage {
  readonly directory = this.session.directory;
  readonly roles = computed(() => Object.keys(this.directory()?.role_policies ?? {}));
  readonly selected = signal('admin');
  readonly policy = computed(() => this.directory()?.role_policies[this.selected()]);
  readonly rows = computed(
    () => this.directory()?.features.filter((feature) => feature.role === this.selected()) ?? [],
  );
  readonly editable = computed(
    () => this.selected() !== 'admin' && this.rows().some((row) => Object.keys(row.controls).length),
  );
  readonly draft = signal<string[] | null>(null);
  readonly enabled = computed(() => new Set(this.draft() ?? this.policy()?.enabled));
  readonly dirty = computed(() => {
    const current = this.policy()?.enabled ?? [];
    return this.enabled().size !== current.length || current.some((p) => !this.enabled().has(p));
  });
  readonly saving = signal(false);
  readonly roleName = roleName;
  readonly scopeArabic = scopeArabic;
  readonly featureArabic = featureArabic;

  selectRole(role: string) {
    this.draft.set(null);
    this.selected.set(role);
    this.session.clearFeedback();
  }
  toggle(permission: string, checked: boolean) {
    const next = new Set(this.enabled());
    const read = this.policy()?.requires_read;
    if (checked) {
      next.add(permission);
      if (read) next.add(read);
    } else if (permission === read) {
      next.clear();
    } else {
      next.delete(permission);
    }
    this.draft.set([...next]);
  }
  actions(values: string[]) {
    return values.length
      ? values.map((v) => (this.ar() ? (actionArabic[v] ?? v) : v)).join(this.ar() ? '، ' : ', ')
      : '—';
  }
  async save() {
    const policy = this.policy();
    if (!policy || !this.dirty() || this.saving()) return;
    this.saving.set(true);
    this.session.clearFeedback();
    try {
      await workspaceApi.rolePermissions(this.selected(), [...this.enabled()], policy.version);
      await this.session.loadDirectory();
      this.draft.set(null);
      this.session.notify('Role permissions saved.', 'تم حفظ صلاحيات الدور.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        try {
          await this.session.loadDirectory();
          this.draft.set(null);
          this.session.notify(
            'Another administrator updated this role. Review the latest permissions.',
            'عدّل مدير آخر هذا الدور. راجع الصلاحيات المحدّثة.',
          );
        } catch (reloadError) {
          this.session.failure(reloadError);
        }
      } else {
        this.session.failure(error);
      }
    } finally {
      this.saving.set(false);
    }
  }
}
