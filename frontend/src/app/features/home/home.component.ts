import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { Component, HostListener, input, OnInit, signal } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { HomeModel } from '@chemtrack/demo';
import { workspaceApi, ApiError } from '../workspace/workspace-api';
import { localVerificationPath } from '../verification/verification-link';

@Component({
  selector: 'ct-home',
  imports: [ThemePickerComponent, FragmentDirective, IconComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent extends LocalizedPage implements OnInit {
  readonly model = input.required<HomeModel>();
  readonly sessionLabel = signal('Open platform');
  readonly invalidLink = signal(false);
  private sessionCheck = 0;

  ngOnInit() {
    void this.refreshSession();
  }

  @HostListener('window:pageshow')
  @HostListener('document:visibilitychange')
  async refreshSession() {
    if (document.hidden) return;
    const check = ++this.sessionCheck;
    let label = 'Workspace';
    try {
      await workspaceApi.me();
    } catch (error) {
      label = error instanceof ApiError && error.status === 401 ? 'Sign in' : 'Open platform';
    }
    if (check === this.sessionCheck) this.sessionLabel.set(label);
  }

  verify(event: SubmitEvent, input: HTMLInputElement) {
    event.preventDefault();
    const path = localVerificationPath(input.value);
    if (path) {
      location.assign(path);
    } else {
      this.invalidLink.set(true);
      input.focus();
    }
  }
}
