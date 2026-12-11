import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { RestrictedModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-restricted',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './restricted.component.html',
  styles: [':host { display: contents; }'],
})
export class RestrictedComponent extends LocalizedPage {
  readonly model = input.required<RestrictedModel>();
}
