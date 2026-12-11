import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { DeviceReadingsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-device-readings',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './device-readings.component.html',
  styles: [':host { display: contents; }'],
})
export class DeviceReadingsComponent extends LocalizedPage {
  readonly model = input.required<DeviceReadingsModel>();
}
