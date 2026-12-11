import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { DeviceIdleModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-device-idle',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './device-idle.component.html',
  styles: [':host { display: contents; }'],
})
export class DeviceIdleComponent extends LocalizedPage {
  readonly model = input.required<DeviceIdleModel>();
}
