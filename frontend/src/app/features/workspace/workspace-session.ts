import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError, type Directory, type Identity, submitted, workspaceApi } from './workspace-api';

@Injectable({ providedIn: 'root' })
export class WorkspaceSession {
  readonly ar = signal(false);
  readonly user = signal<Identity | null>(null);
  readonly directory = signal<Directory | null>(null);
  readonly busy = signal(false);
  private readonly errorCopy = signal<[string, string]>(['', '']);
  private readonly messageCopy = signal<[string, string]>(['', '']);
  readonly error = computed(() => this.t(...this.errorCopy()));
  readonly message = computed(() => this.t(...this.messageCopy()));
  readonly router = inject(Router);
  private requestedUrl = '';
  rememberDestination(url: string) {
    this.requestedUrl = url;
  }
  clearFeedback() {
    this.errorCopy.set(['', '']);
    this.messageCopy.set(['', '']);
  }
  notify(en: string, ar: string) {
    this.messageCopy.set([en, ar]);
  }
  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }
  async initialize() {
    try {
      this.setLanguage(localStorage.getItem('ct_lang') === 'ar');
    } catch {
      this.setLanguage(false);
    }
    try {
      await this.load();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) this.failure(e);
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
      if (expired) {
        this.rememberDestination(this.router.url);
        void this.router.navigateByUrl('/workspace', { replaceUrl: true });
      }
      this.errorCopy.set(
        expired
          ? ['Session ended. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجددًا.']
          : ['Invalid username or password.', 'اسم المستخدم أو كلمة المرور غير صحيحة.'],
      );
    } else if (e instanceof ApiError && e.status === 429 && !this.user()) {
      this.errorCopy.set([
        'Too many sign-in attempts. Try again later.',
        'محاولات تسجيل الدخول كثيرة. حاول لاحقًا.',
      ]);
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
      const destination = this.router.url === '/workspace/tour' ? '/workspace/tour' : this.requestedUrl || '/workspace';
      this.requestedUrl = '';
      // The entry route is already active after a fresh sign-in.
      await this.router.navigateByUrl(destination, { replaceUrl: true, onSameUrlNavigation: 'reload' });
    });
  }
  logout() {
    return this.run(async () => {
      await workspaceApi.logout();
      this.clear();
      this.requestedUrl = '';
      await this.router.navigateByUrl('/workspace', { replaceUrl: true });
    });
  }
  async loadDirectory() {
    const identity = this.user();
    const directory = await workspaceApi.directory();
    if (identity && identity === this.user()) this.directory.set(directory);
  }
  password(e: SubmitEvent) {
    const data = submitted(e);
    return this.run(async () => {
      await workspaceApi.password(String(data.get('current')), String(data.get('new')));
      this.clear();
      await this.router.navigateByUrl('/workspace', { replaceUrl: true });
      this.messageCopy.set(['Password changed. Sign in again.', 'تم تغيير كلمة المرور. سجّل الدخول مجددًا.']);
    });
  }
}
