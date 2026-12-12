import { Component, input } from '@angular/core';
import type { DemoPage, Language } from '@chemtrack/demo';
import { DeviceComponent } from '../device/device.component';
import { FragmentDirective, IconComponent } from '../../shared/presentation';
import { HomeComponent } from '../home/home.component';
import { RolesComponent } from '../roles/roles.component';
import { RestrictedComponent } from '../restricted/restricted.component';
import { DashboardComponent } from '../dashboard/dashboard.component';
import { RegistryComponent } from '../registry/registry.component';
import { NewShipmentComponent } from '../new-shipment/new-shipment.component';
import { CustomsComponent } from '../customs/customs.component';
import { RouteComponent } from '../route/route.component';
import { TrackingComponent } from '../tracking/tracking.component';
import { IncidentComponent } from '../incident/incident.component';
import { WarehouseComponent } from '../warehouse/warehouse.component';
import { DeliveryComponent } from '../delivery/delivery.component';
import { EnvironmentComponent } from '../environment/environment.component';
import { ReportsComponent } from '../reports/reports.component';
import { LookupComponent } from '../lookup/lookup.component';
import { PublicTrackingComponent } from '../public-tracking/public-tracking.component';
import { AlertsComponent } from '../alerts/alerts.component';
import { AgentComponent } from '../agent/agent.component';
import { DriverComponent } from '../driver/driver.component';
import { IntegrationsComponent } from '../integrations/integrations.component';
import { RoadmapComponent } from '../roadmap/roadmap.component';
import { AdvisorComponent } from '../advisor/advisor.component';
import { DocumentsComponent } from '../documents/documents.component';
@Component({
  selector: 'ct-screen-outlet',
  imports: [
    DeviceComponent,
    FragmentDirective, IconComponent,
    HomeComponent,
    RolesComponent,
    RestrictedComponent,
    DashboardComponent,
    RegistryComponent,
    NewShipmentComponent,
    CustomsComponent,
    RouteComponent,
    TrackingComponent,
    IncidentComponent,
    WarehouseComponent,
    DeliveryComponent,
    EnvironmentComponent,
    ReportsComponent,
    LookupComponent,
    PublicTrackingComponent,
    AlertsComponent,
    AgentComponent,
    DriverComponent,
    IntegrationsComponent,
    RoadmapComponent,
    AdvisorComponent,
    DocumentsComponent,
  ],
  templateUrl: './screen-outlet.component.html',
  styles: [`
    :host { display: contents; }
    .shipment-preview { min-width: 0; margin: 0; }
    .shipment-preview figcaption {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
      gap: .6rem; margin-block-start: .8rem; font-size: var(--text-caption); color: var(--ink-2);
    }
    .shipment-preview a { text-decoration: none; }
  `],
})
export class ScreenOutletComponent {
  readonly screen = input.required<DemoPage>();
  readonly language = input.required<Language>();
}
