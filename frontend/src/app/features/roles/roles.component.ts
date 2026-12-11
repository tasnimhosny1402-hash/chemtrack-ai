import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { RolesModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-roles',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './roles.component.html',
  styles: [':host { display: contents; }'],
})
export class RolesComponent extends LocalizedPage {
  readonly model = input.required<RolesModel>();
}
