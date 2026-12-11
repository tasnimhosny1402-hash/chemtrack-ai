import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { HomeModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-home',
  imports: [ThemePickerComponent, FragmentDirective, IconComponent],
  templateUrl: './home.component.html',
  styles: [':host { display: contents; }'],
})
export class HomeComponent extends LocalizedPage {
  readonly model = input.required<HomeModel>();
}
