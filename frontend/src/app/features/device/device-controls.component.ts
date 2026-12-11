import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { DeviceControlsModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-device-controls',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './device-controls.component.html',
  styles: [':host { display: contents; }'],
})
export class DeviceControlsComponent extends LocalizedPage {
  readonly model = input.required<DeviceControlsModel>();
}
