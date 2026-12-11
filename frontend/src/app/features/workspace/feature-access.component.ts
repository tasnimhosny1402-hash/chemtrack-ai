import { Component, computed, signal } from '@angular/core';
import { actionArabic, featureArabic, roleName, scopeArabic } from './labels';
import { WorkspacePage } from './workspace-page';

@Component({
  selector: 'ct-feature-access',
  template: ` <section class="card workspace-sheet">
    <header class="sheet-heading"><h1>{{ ar() ? 'الصلاحيات' : 'Permissions' }}</h1></header>
    @if (roles().length > 1) {
      <label class="fld role-filter"
        >{{ ar() ? 'عرض الصلاحيات حسب الدور' : 'View permissions by role' }}
        <select #role [value]="activeRole()" (change)="selected.set(role.value)">
          @for (key of roles(); track key) {
            <option [value]="key">{{ roleName(key, ar()) }}</option>
          }
        </select>
      </label>
    }
    @if (rows().length) {
      <p class="scope-note">
        {{ ar() ? scopeArabic[activeRole()] : rows()[0].scope }}
      </p>
    }
    <div class="tbl-wrap">
      <table class="tbl">
        <thead>
          <tr>
            <th>{{ ar() ? 'الميزة' : 'Feature' }}</th>
            <th>{{ ar() ? 'متاح الآن' : 'Available now' }}</th>
            <th>{{ ar() ? 'مخطط له' : 'Planned' }}</th>
          </tr>
        </thead>
        <tbody>
          @for (f of rows(); track f.key) {
            <tr>
              <th scope="row">{{ ar() ? featureArabic[f.key] : f.name }}</th>
              <td>{{ actions(f.available) }}</td>
              <td>{{ actions(f.planned) }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  </section>`,
  styles: ['.role-filter { max-width: 28rem } .scope-note { color: var(--ink-2); border-inline-start: 3px solid var(--teal); padding-inline-start: .75rem }'],
})
export class FeatureAccessComponent extends WorkspacePage {
  readonly features = computed(() => this.session.directory()?.features ?? []);

  readonly selected = signal('');
  readonly roles = computed(() => [...new Set(this.features().map((f) => f.role))]);
  readonly activeRole = computed(() =>
    this.roles().includes(this.selected()) ? this.selected() : this.roles()[0],
  );
  readonly rows = computed(() => this.features().filter((f) => f.role === this.activeRole()));
  readonly roleName = roleName;
  readonly scopeArabic = scopeArabic;
  readonly featureArabic = featureArabic;
  actions(values: string[]) {
    return values.length
      ? values.map((v) => (this.ar() ? (actionArabic[v] ?? v) : v)).join(this.ar() ? '، ' : ', ')
      : '—';
  }
}
