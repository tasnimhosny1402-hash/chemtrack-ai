import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { AdvisorModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-advisor',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './advisor.component.html',
  styles: [':host { display: contents; }'],
})
export class AdvisorComponent extends LocalizedPage {
  readonly model = input.required<AdvisorModel>();
}
