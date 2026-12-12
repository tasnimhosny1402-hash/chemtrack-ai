import { Component, input, output, signal } from '@angular/core';
import { IconComponent } from '../../shared/presentation';
import { workspaceRoles, roleName } from './labels';
import { submitted } from './workspace-api';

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
  readonly roles = workspaceRoles;
  readonly roleName = roleName;
  readonly credentials = output<{ username: string; password: string }>();
  readonly passwordVisible = signal(false);

  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }

  submit(event: SubmitEvent) {
    const data = submitted(event);
    this.passwordVisible.set(false);
    this.credentials.emit({ username: String(data.get('username')), password: String(data.get('password')) });
  }
}
