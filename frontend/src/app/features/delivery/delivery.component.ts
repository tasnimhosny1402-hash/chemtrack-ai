import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
  FormFieldComponent,
} from '../../shared/presentation';
import type { DeliveryModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-delivery',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent, FormFieldComponent],
  templateUrl: './delivery.component.html',
  styles: [':host { display: contents; }'],
})
export class DeliveryComponent extends LocalizedPage {
  readonly model = input.required<DeliveryModel>();
}
