import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, PageHeadingComponent } from '../../shared/presentation';
import type { AlertsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-alerts',
  imports: [FragmentDirective, PageHeadingComponent],
  templateUrl: './alerts.component.html',
  styles: [':host { display: contents; }'],
})
export class AlertsComponent extends LocalizedPage {
  readonly model = input.required<AlertsModel>();
}
