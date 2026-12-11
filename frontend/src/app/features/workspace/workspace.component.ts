import { Component, computed, signal } from '@angular/core';
import { RouterLink, RouterOutlet, NavigationEnd, NavigationStart } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SignInComponent } from './sign-in.component';
import { WorkspacePage } from './workspace-page';
import { navigationFor } from './workspace-navigation';
import { roleName } from './labels';

@Component({
  selector: 'chemtrack-root',
  imports: [RouterLink, RouterOutlet, SignInComponent],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
})
export class WorkspaceComponent extends WorkspacePage {
  readonly roleName = roleName;
  readonly menuOpen = signal(false);
  readonly url = signal('');
  readonly links = computed(() => {
    const user = this.session.user();
    return user ? navigationFor(user) : [];
  });
  readonly active = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return this.links()
      .filter(
        (link) => path === '/workspace/' + link.path || path.startsWith('/workspace/' + link.path + '/'),
      )
      .sort((a, b) => b.path.length - a.path.length)[0];
  });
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
