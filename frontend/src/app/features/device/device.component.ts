import { Component, input } from '@angular/core';
import type { DevicePage } from '@chemtrack/demo';
import { LocalizedPage, PageHeadingComponent } from '../../shared/presentation';
import { DeviceIdleComponent } from './device-idle.component';
import { DeviceWaitComponent } from './device-wait.component';
import { DeviceReadingsComponent } from './device-readings.component';
import { DeviceControlsComponent } from './device-controls.component';
import { DeviceSimulationComponent } from './device-simulation.component';

@Component({
  selector: 'ct-device',
  imports: [
    PageHeadingComponent,
    DeviceIdleComponent,
    DeviceWaitComponent,
    DeviceReadingsComponent,
    DeviceControlsComponent,
    DeviceSimulationComponent,
  ],
  styles: [':host { display: contents; }'],
  template: `
    @let data = model();
    <div id="ctdev-root" class="stack">
      <ct-page-heading [heading]="data.heading" />
      <div id="ctdev-live" class="stack">
        @switch (data.readings.kind) {
          @case ('device-idle') {
            <ct-device-idle [model]="data.readings" [language]="language()" />
          }
          @case ('device-wait') {
            <ct-device-wait [model]="data.readings" [language]="language()" />
          }
          @case ('device-readings') {
            <ct-device-readings [model]="data.readings" [language]="language()" />
          }
        }
      </div>
      @if (data.simulation; as simulation) {
        <ct-device-simulation [model]="simulation" [language]="language()" />
      }
      @if (data.controls; as controls) {
        <ct-device-controls [model]="controls" [language]="language()" />
      }
    </div>
  `,
})
export class DeviceComponent extends LocalizedPage {
  readonly model = input.required<DevicePage>();
}
