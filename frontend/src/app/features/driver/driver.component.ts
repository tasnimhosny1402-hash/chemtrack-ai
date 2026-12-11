import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { DriverModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-driver',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './driver.component.html',
  styles: [':host { display: contents; }'],
})
export class DriverComponent extends LocalizedPage {
  readonly model = input.required<DriverModel>();
}
