import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, PageHeadingComponent } from '../../shared/presentation';
import type { LookupModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-lookup',
  imports: [FragmentDirective, PageHeadingComponent],
  templateUrl: './lookup.component.html',
  styles: [':host { display: contents; }'],
})
export class LookupComponent extends LocalizedPage {
  readonly model = input.required<LookupModel>();
}
