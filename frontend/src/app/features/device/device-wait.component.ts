import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective } from '../../shared/presentation';
import type { DeviceWaitModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-device-wait',
  imports: [FragmentDirective],
  templateUrl: './device-wait.component.html',
  styles: [':host { display: contents; }'],
})
export class DeviceWaitComponent extends LocalizedPage {
  readonly model = input.required<DeviceWaitModel>();
}
