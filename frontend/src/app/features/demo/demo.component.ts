import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  inject,
  ElementRef,
  OnDestroy,
  viewChild,
} from '@angular/core';
import type { DemoFrame, Language } from '@chemtrack/demo';
import { PlatformShellComponent } from '../platform-shell/platform-shell.component';
import { ScreenOutletComponent } from './screen-outlet.component';
import { arabicCopy } from './screen-copy';
import { ARABIC_COPY, FragmentDirective } from '../../shared/presentation';
import { DemoSession } from './demo-session';

@Component({
  selector: 'chemtrack-root',
  providers: [{ provide: ARABIC_COPY, useValue: arabicCopy }],
  host: {
    '(click)': 'session?.click($event)',
    '(input)': 'session?.input($event)',
    '(change)': 'session?.change($event)',
    '(document:keydown)': 'session?.keydown($event)',
  },
  imports: [PlatformShellComponent, ScreenOutletComponent, FragmentDirective],
  template: `
    <div #app id="app">
      @if (frame; as current) {
        @if (current.shell; as shell) {
          <ct-platform-shell [model]="shell" [language]="language">
            <ct-screen-outlet [screen]="current.page" [language]="language" />
          </ct-platform-shell>
        } @else {
          <ct-screen-outlet [screen]="current.page" [language]="language" />
        }
        <ng-template [ctFragment]="current.overlays"></ng-template>
      }
    </div>
    <div #toasts id="toasts" aria-live="polite"></div>
  `,
})
export class DemoComponent implements AfterViewInit, OnDestroy {
  protected frame?: DemoFrame;
  protected language: Language = 'en';
  private readonly changeDetector = inject(ChangeDetectorRef);
  protected session?: DemoSession;
  private readonly app = viewChild.required<ElementRef<HTMLElement>>('app');
  private readonly toasts = viewChild.required<ElementRef<HTMLElement>>('toasts');

  ngAfterViewInit(): void {
    this.session = new DemoSession(
      this.app().nativeElement,
      this.toasts().nativeElement,
      (frame, language) => {
        this.frame = frame;
        this.language = language;
        this.changeDetector.detectChanges();
      },
    );
  }

  ngOnDestroy(): void {
    this.session?.destroy();
  }
}
