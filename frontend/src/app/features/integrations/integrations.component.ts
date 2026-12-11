import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, PageHeadingComponent } from '../../shared/presentation';
import type { IntegrationsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-integrations',
  imports: [FragmentDirective, PageHeadingComponent],
  templateUrl: './integrations.component.html',
  styles: [':host { display: contents; }'],
})
export class IntegrationsComponent extends LocalizedPage {
  readonly model = input.required<IntegrationsModel>();
}
