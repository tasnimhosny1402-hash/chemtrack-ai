import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { AgentModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-agent',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './agent.component.html',
  styles: [':host { display: contents; }'],
})
export class AgentComponent extends LocalizedPage {
  readonly model = input.required<AgentModel>();
}
