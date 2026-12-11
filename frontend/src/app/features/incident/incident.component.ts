import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, PageHeadingComponent } from '../../shared/presentation';
import type { IncidentModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-incident',
  imports: [FragmentDirective, PageHeadingComponent],
  templateUrl: './incident.component.html',
  styles: [':host { display: contents; }'],
})
export class IncidentComponent extends LocalizedPage {
  readonly model = input.required<IncidentModel>();
}
