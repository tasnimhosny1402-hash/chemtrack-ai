import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { RegistryModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-registry',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './registry.component.html',
  styles: [':host { display: contents; }'],
})
export class RegistryComponent extends LocalizedPage {
  readonly model = input.required<RegistryModel>();
}
