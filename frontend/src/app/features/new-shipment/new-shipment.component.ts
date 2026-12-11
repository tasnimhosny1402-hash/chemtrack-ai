import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
  FormFieldComponent,
} from '../../shared/presentation';
import type { NewShipmentModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-new-shipment',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent, FormFieldComponent],
  templateUrl: './new-shipment.component.html',
  styles: [':host { display: contents; }'],
})
export class NewShipmentComponent extends LocalizedPage {
  readonly model = input.required<NewShipmentModel>();
}
