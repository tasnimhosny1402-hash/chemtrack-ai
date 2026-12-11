import { Component, input } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { DeviceSimulationModel } from '@chemtrack/demo';

@Component({
  selector: 'ct-device-simulation',
  imports: [FragmentDirective, IconComponent],
  templateUrl: './device-simulation.component.html',
  styles: [':host { display: contents; }'],
})
export class DeviceSimulationComponent extends LocalizedPage {
  readonly model = input.required<DeviceSimulationModel>();
}
