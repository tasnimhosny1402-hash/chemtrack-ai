import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { RoadmapModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-roadmap',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './roadmap.component.html',
  styles: [':host { display: contents; }'],
})
export class RoadmapComponent extends LocalizedPage {
  readonly model = input.required<RoadmapModel>();
}
