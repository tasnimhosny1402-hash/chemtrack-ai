import { Component, input } from '@angular/core';
import {
  LocalizedPage,
  FragmentDirective,
  PageHeadingComponent,
  IconComponent,
} from '../../shared/presentation';
import type { DocumentsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-documents',
  imports: [FragmentDirective, PageHeadingComponent, IconComponent],
  templateUrl: './documents.component.html',
  styles: [':host { display: contents; }'],
})
export class DocumentsComponent extends LocalizedPage {
  readonly model = input.required<DocumentsModel>();
}
