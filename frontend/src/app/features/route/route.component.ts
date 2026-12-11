import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { RouteEmptyModel, RouteDetailModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-route',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './route.component.html',
  styles: [':host { display: contents; }'],
})
export class RouteComponent extends LocalizedPage {
  readonly model = input.required<RouteEmptyModel | RouteDetailModel>();
}
