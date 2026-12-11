import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { EnvironmentModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-environment',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './environment.component.html',
  styles: [':host { display: contents; }'],
})
export class EnvironmentComponent extends LocalizedPage {
  readonly model = input.required<EnvironmentModel>();
}
