import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { DashboardModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-dashboard',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './dashboard.component.html',
  styles: [':host { display: contents; }'],
})
export class DashboardComponent extends LocalizedPage {
  readonly model = input.required<DashboardModel>();
}
