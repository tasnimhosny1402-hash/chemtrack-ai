import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { WarehouseModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-warehouse',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './warehouse.component.html',
  styles: [':host { display: contents; }'],
})
export class WarehouseComponent extends LocalizedPage {
  readonly model = input.required<WarehouseModel>();
}
