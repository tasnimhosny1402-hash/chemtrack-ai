import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, PageHeadingComponent } from '../../shared/presentation';
import type { CustomsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-customs',
  imports: [FragmentDirective, PageHeadingComponent],
  templateUrl: './customs.component.html',
  styles: [':host { display: contents; }'],
})
export class CustomsComponent extends LocalizedPage {
  readonly model = input.required<CustomsModel>();
}
