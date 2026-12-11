import { CustomsReviewComponent } from '../customs-review/customs-review.component';
import { Component, computed, OnInit, signal } from '@angular/core';
import { ShipmentRegistrationComponent } from '../shipment-registration/shipment-registration.component';
import { AdminComponent } from './admin.component';
import { ApiError, type Directory, type Identity, submitted, workspaceApi } from './workspace-api';
import { FeatureAccessComponent } from './feature-access.component';
import { SignInComponent } from './sign-in.component';
import { roleName } from './labels';

@Component({
  selector: 'chemtrack-root',
  imports: [CustomsReviewComponent, AdminComponent, FeatureAccessComponent, ShipmentRegistrationComponent, SignInComponent],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
})
export class WorkspaceComponent implements OnInit {
  readonly ar = signal(false);
  readonly user = signal<Identity | null>(null);
  readonly directory = signal<Directory | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  private readonly errorCopy = signal<[string, string]>(['', '']);
  private readonly messageCopy = signal<[string, string]>(['', '']);
  readonly error = computed(() => this.t(...this.errorCopy()));
  readonly message = computed(() => this.t(...this.messageCopy()));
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
  }
  failure(e: unknown) {
    this.messageCopy.set(['', '']);
    if (e instanceof ApiError && e.status === 401) {
      const expired = !!this.user();
      this.clear();
      this.errorCopy.set(
        expired
          ? ['Session ended. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجددًا.']
          : ['Invalid username or password.', 'اسم المستخدم أو كلمة المرور غير صحيحة.'],
      );
    } else if (e instanceof ApiError && e.status === 429 && !this.user()) {
      this.errorCopy.set(['Too many sign-in attempts. Try again later.', 'محاولات تسجيل الدخول كثيرة. حاول لاحقًا.']);
    } else {
      this.errorCopy.set(
        e instanceof ApiError
          ? [e.message, e.message]
          : ['Could not reach the API. Try again.', 'تعذّر الاتصال بالخادم. حاول مجددًا.'],
      );
    }
  }
  private async load() {
    const user = await workspaceApi.me();
    this.user.set(user);
    if (user.permissions.includes('access.manage')) this.directory.set(await workspaceApi.directory());
  }
  private async run(fn: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.errorCopy.set(['', '']);
    this.messageCopy.set(['', '']);
    try {
      await fn();
    } catch (e) {
      this.failure(e);
    } finally {
      this.busy.set(false);
    }
  }
  login({ username, password }: { username: string; password: string }) {
    return this.run(async () => {
      await workspaceApi.login(username, password);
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
      this.messageCopy.set(['Access directory updated.', 'تم تحديث دليل الصلاحيات.']);
    });
  }
  password(e: SubmitEvent) {
    const data = submitted(e);
    return this.run(async () => {
      await workspaceApi.password(String(data.get('current')), String(data.get('new')));
      this.clear();
      this.messageCopy.set(['Password changed. Sign in again.', 'تم تغيير كلمة المرور. سجّل الدخول مجددًا.']);
    });
  }
}
