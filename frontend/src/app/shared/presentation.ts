import { Component, Directive, ElementRef, inject, InjectionToken, input, Input, OnDestroy } from '@angular/core';
import DOMPurify from 'dompurify';
import { ic as iconSvg } from '../../ui/icons';
import type { FormField, IconModel, PageHeading } from '../../ui/models';
import type { Language } from './language-preference';
import { arabicCopy } from './home-copy';

export const ARABIC_COPY = new InjectionToken<Record<string, string>>('Arabic copy', {
  providedIn: 'root', factory: () => arabicCopy,
});

@Directive()
export abstract class LocalizedPage {
  private readonly copy = inject(ARABIC_COPY);
  readonly language = input.required<Language>();
  protected t(text: string): string {
    return this.language() === 'ar' ? (this.copy[text] ?? text) : text;
  }
}

/** Compatibility boundary for the prototype's rich widgets, including SVG and table rows. */
@Directive({ selector: 'ng-template[ctFragment]' })
export class FragmentDirective implements OnDestroy {
  private readonly anchor = inject(ElementRef<Comment>).nativeElement;
  private nodes: ChildNode[] = [];

  @Input() set ctFragment(value: string) {
    this.clear();
    const parent = this.anchor.parentElement;
    if (!parent || !value) return;
    const inertDocument = parent.ownerDocument.createElement('template').content.ownerDocument;
    const context = inertDocument.createElement(parent.localName);
    const range = inertDocument.createRange();
    range.selectNodeContents(context);
    // Parse in context so rows and options retain the correct table/select structure.
    const parsed = range.createContextualFragment(value);
    const clean = DOMPurify.sanitize(parsed, { RETURN_DOM_FRAGMENT: true });
    if (!clean) return;
    this.nodes = [...clean.childNodes];
    this.anchor.before(clean);
  }

  private clear(): void {
    for (const node of this.nodes) node.remove();
    this.nodes = [];
  }

  ngOnDestroy(): void {
    this.clear();
  }
}

@Component({
  selector: 'ct-icon',
  imports: [FragmentDirective],
  template: '<ng-template [ctFragment]="svg()"></ng-template>',
  styles: [':host { display: contents; }'],
})
export class IconComponent {
  readonly icon = input.required<IconModel>();
  protected svg(): string {
    const { name, size } = this.icon();
    return iconSvg(name, size);
  }
}

@Component({
  selector: 'ct-page-heading',
  imports: [FragmentDirective],
  template: `
    @let h = heading();
    <div class="phead"
      ><div
        ><h2>{{ h.title }}</h2>
        @if (h.description) {
          <p>{{ h.description }}</p>
        }
      </div>
      @if (h.actions) {
        <div class="row-wrap"><ng-template [ctFragment]="h.actions"></ng-template></div>
      }
    </div>
  `,
  styles: [':host { display: contents; }'],
})
export class PageHeadingComponent {
  readonly heading = input.required<PageHeading>();
}

@Component({
  selector: 'ct-form-field',
  imports: [FragmentDirective],
  templateUrl: './form-field.component.html',
  styles: [':host { display: contents; }'],
})
export class FormFieldComponent {
  readonly field = input.required<FormField>();
}
