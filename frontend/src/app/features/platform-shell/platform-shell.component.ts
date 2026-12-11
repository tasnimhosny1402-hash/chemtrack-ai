import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { PlatformShellModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-platform-shell',
  imports: [ThemePickerComponent, FragmentDirective, IconComponent],
  templateUrl: './platform-shell.component.html',
  styles: [':host { display: contents; }'],
})
export class PlatformShellComponent extends LocalizedPage {
  readonly model = input.required<PlatformShellModel>();
}
