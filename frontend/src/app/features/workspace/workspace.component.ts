import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { Component, HostListener, computed, signal } from '@angular/core';
import { RouterLink, RouterOutlet, NavigationEnd, NavigationStart } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IconComponent } from '../../shared/presentation';
import { SignInComponent } from './sign-in.component';
import { WorkspaceTour } from './workspace-tour';
import { WorkspacePage } from './workspace-page';
import { demoPermission, navigationFor, sidebarLabel } from './workspace-navigation';
import { sessionChangeKey } from './workspace-api';
import { roleName } from './labels';

@Component({
  selector: 'chemtrack-root',
  imports: [WorkspaceTour, ThemePickerComponent, RouterLink, RouterOutlet, SignInComponent, IconComponent],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
})
export class WorkspaceComponent extends WorkspacePage {
  roleName(role: string, arabic: boolean) {
    if (arabic) return roleName(role, true);
    if (role === 'admin') return 'System Admin';
    if (role === 'env') return 'Env. Reviewer';
    return roleName(role, false).replace(/\b[a-z]/g, letter => letter.toUpperCase());
  }
  readonly menuOpen = signal(false);
  readonly url = signal('');
  readonly touring = computed(() => this.session.router.parseUrl(this.url()).queryParams['tour'] === '1');
  readonly links = computed(() => {
    const user = this.session.user();
    return user ? navigationFor(user).map(link => ({
      ...link,
      sidebarEn: sidebarLabel(link),
      sidebarAr: link.path === 'monitoring' ? 'نظرة على الأسطول' : link.ar,
    })) : [];
  });
  readonly groups = computed(() => {
    const links = this.links();
    return [
      { en: 'Workspace', ar: 'مساحة العمل', links: links.filter((link) => link.permission && link.permission !== demoPermission) },
      { en: 'Fleet Simulation', ar: 'محاكاة الأسطول', links: links.filter((link) => link.permission === demoPermission) },
      { en: 'My Account', ar: 'حسابي', links: links.filter((link) => !link.permission) },
    ].filter((group) => group.links.length);
  });
  readonly active = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return this.links()
      .filter(
        (link) => path === '/workspace/' + link.path || path.startsWith('/workspace/' + link.path + '/'),
      )
      .sort((a, b) => b.path.length - a.path.length)[0];
  });
  @HostListener('window:storage', ['$event'])
  sessionChanged(event: StorageEvent) {
    if (event.key === sessionChangeKey) location.reload();
  }

  @HostListener('window:pageshow', ['$event'])
  restored(event: PageTransitionEvent) {
    if (event.persisted) location.reload();
  }

  constructor() {
    super();
    this.session.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart && this.session.user()) this.session.clearFeedback();
      if (event instanceof NavigationEnd) {
        this.url.set(event.urlAfterRedirects);
        this.menuOpen.set(false);
      }
    });
  }
}
