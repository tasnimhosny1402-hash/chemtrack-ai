import { Component, OnInit, signal } from '@angular/core';
import { AdminComponent } from './admin.component';
import {
  ApiError,
  type Directory,
  type Draft,
  type Identity,
  submitted,
  workspaceApi,
} from './workspace-api';
import { FeatureAccessComponent } from './feature-access.component';
import { roleName } from './labels';

@Component({
  selector: 'chemtrack-root',
  imports: [AdminComponent, FeatureAccessComponent],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
})
export class WorkspaceComponent implements OnInit {
  readonly ar = signal(false);
  readonly user = signal<Identity | null>(null);
  readonly directory = signal<Directory | null>(null);
  readonly drafts = signal<Draft[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly roleName = roleName;
  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }
  async ngOnInit() {
    try {
      this.setLanguage(localStorage.getItem('ct_lang') === 'ar');
    } catch {
      this.setLanguage(false);
    }
    try {
      await this.load();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) this.failure(e);
    } finally {
      this.loading.set(false);
    }
  }
  setLanguage(ar: boolean) {
    this.ar.set(ar);
    document.documentElement.lang = ar ? 'ar' : 'en';
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('ct_lang', ar ? 'ar' : 'en');
    } catch {
      /* Session only. */
    }
  }
  private clear() {
    this.user.set(null);
    this.directory.set(null);
    this.drafts.set([]);
  }
  failure(e: unknown) {
    this.message.set('');
    if (e instanceof ApiError && e.status === 401) {
      const expired = !!this.user();
      this.clear();
      this.error.set(
        expired
          ? this.t('Session ended. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجددًا.')
          : this.t('Invalid username or password.', 'اسم المستخدم أو كلمة المرور غير صحيحة.'),
      );
    } else {
      this.error.set(
        e instanceof ApiError
          ? e.message
          : this.t('Could not reach the API. Try again.', 'تعذّر الاتصال بالخادم. حاول مجددًا.'),
      );
    }
  }
  private async load() {
    const user = await workspaceApi.me();
    this.user.set(user);
    if (user.permissions.includes('access.manage')) this.directory.set(await workspaceApi.directory());
    if (user.permissions.includes('shipment.read')) this.drafts.set(await workspaceApi.drafts());
  }
  private async run(fn: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await fn();
    } catch (e) {
      this.failure(e);
    } finally {
      this.busy.set(false);
    }
  }
  login(e: SubmitEvent) {
    const data = submitted(e);
    return this.run(async () => {
      await workspaceApi.login(String(data.get('username')), String(data.get('password')));
      await this.load();
    });
  }
  logout() {
    return this.run(async () => {
      await workspaceApi.logout();
      this.clear();
    });
  }
  refreshDirectory() {
    return this.run(async () => {
      this.directory.set(await workspaceApi.directory());
      this.message.set(this.t('Access directory updated.', 'تم تحديث دليل الصلاحيات.'));
    });
  }
  saveDraft(e: SubmitEvent) {
    const form = e.currentTarget as HTMLFormElement;
    const data = submitted(e);
    return this.run(async () => {
      const draft = await workspaceApi.createDraft(String(data.get('reference')));
      this.drafts.update((rows) => [draft, ...rows]);
      form.reset();
      this.message.set(this.t('Draft saved.', 'تم حفظ المسودة.'));
    });
  }
  password(e: SubmitEvent) {
    const data = submitted(e);
    return this.run(async () => {
      await workspaceApi.password(String(data.get('current')), String(data.get('new')));
      this.clear();
      this.message.set(this.t('Password changed. Sign in again.', 'تم تغيير كلمة المرور. سجّل الدخول مجددًا.'));
    });
  }
}
