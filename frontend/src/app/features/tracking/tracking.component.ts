import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { TrackingEmptyModel, TrackingDetailModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-tracking',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './tracking.component.html',
  styles: [':host { display: contents; }'],
})
export class TrackingComponent extends LocalizedPage {
  readonly model = input.required<TrackingEmptyModel | TrackingDetailModel>();
}
