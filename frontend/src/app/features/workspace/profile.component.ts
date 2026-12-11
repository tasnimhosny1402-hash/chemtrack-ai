import { Component } from '@angular/core';
import { WorkspacePage } from './workspace-page';
import { roleName } from './labels';

@Component({
  templateUrl: './profile.component.html',
  styles: [':host { display: grid; gap: 1rem; }'],
})
export class ProfilePage extends WorkspacePage {
  readonly roleName = roleName;
}
