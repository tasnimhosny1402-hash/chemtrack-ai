import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { ReportsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-reports',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './reports.component.html',
  styles: [':host { display: contents; }'],
})
export class ReportsComponent extends LocalizedPage {
  readonly model = input.required<ReportsModel>();
}
