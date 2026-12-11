import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { PublicTrackingModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-public-tracking',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './public-tracking.component.html',
  styles: [':host { display: contents; }'],
})
export class PublicTrackingComponent extends LocalizedPage {
  readonly model = input.required<PublicTrackingModel>();
}
