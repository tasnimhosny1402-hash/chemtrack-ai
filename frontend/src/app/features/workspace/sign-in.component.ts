import { Component, input, output, signal } from '@angular/core';
import { IconComponent } from '../../shared/presentation';
import { roleName } from './labels';
import { type LoginCredentials, submitted, workspaceApi } from './workspace-api';

@Component({
  selector: 'ct-sign-in',
  imports: [IconComponent],
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.css',
})
export class SignInComponent {
  readonly tour = input(false);
  readonly ar = input.required<boolean>();
  readonly busy = input.required<boolean>();
  readonly error = input.required<string>();
  readonly message = input.required<string>();
  readonly roles = signal<string[]>([]);
  readonly rolesFailed = signal(false);
  readonly roleName = roleName;
  readonly credentials = output<LoginCredentials>();
  readonly passwordVisible = signal(false);

  ngOnInit() {
    void this.loadRoles();
  }

  async loadRoles() {
    this.rolesFailed.set(false);
    try {
      this.roles.set(await workspaceApi.loginRoles());
      this.rolesFailed.set(!this.roles().length);
    } catch {
      this.rolesFailed.set(true);
    }
  }

  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }

  submit(event: SubmitEvent) {
    const data = submitted(event);
    this.passwordVisible.set(false);
    this.credentials.emit({
      role: String(data.get('role')),
      username: String(data.get('username')),
      password: String(data.get('password')),
    });
  }
}
