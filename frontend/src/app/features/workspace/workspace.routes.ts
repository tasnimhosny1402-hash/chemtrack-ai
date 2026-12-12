import { reportPages } from '../workspace-reports/report-config';
import { WorkspaceReportPage } from '../workspace-reports/workspace-report';
import { inject, provideAppInitializer, Injectable, type ApplicationConfig } from '@angular/core';
import {
  provideRouter,
  Router,
  ActivatedRouteSnapshot,
  BaseRouteReuseStrategy,
  RouteReuseStrategy,
  type CanActivateFn,
  type Route,
  type Routes,
} from '@angular/router';
import { DriverReportPage, SafetyQueuePage, IncidentDetailPage } from '../trip-incidents/incident-pages';
import { EnvironmentalQueuePage, EnvironmentalCasePage } from '../environmental-assessments/environment-pages';
import { IncidentSheetPage } from '../trip-incidents/incident-sheet';
import { SafetyAreasPage } from '../trip-incidents/safety-areas';
import { tourSteps } from './workspace-tour';
import { WorkspaceSession } from './workspace-session';
import { monitoringPages, navigationFor, pages } from './workspace-navigation';
import { InboundDetailPage, InboundListPage } from '../receiving/inbound.component';
import { WarehouseAssignmentsPage } from '../receiving/warehouse-assignments.component';
import { DeliveryListPage, DeliveryDetailPage } from '../final-delivery/delivery.component';
import { InventoryListPage, InventoryMaterialPage } from '../inventory/inventory.component';
import { TeamListPage, NewTeamMemberPage } from '../team/team.component';
import { FleetLinksPage } from '../transport/fleet-links.component';
import { TransportListPage, TripDetailPage } from '../transport/trips.component';
import { AccountsPage } from './admin/accounts.component';
import { NewAccountPage } from './admin/new-account.component';
import { NewOrganizationPage } from './admin/new-organization.component';
import { OrganizationsPage } from './admin/organizations.component';
import { LicensesPage } from './admin/licenses.component';
import { JurisdictionsPage } from './admin/jurisdictions.component';
import { ProfilePage } from './profile.component';
import { FeatureAccessComponent } from './feature-access.component';
import { ShipmentListPage } from '../shipment-registration/shipment-list.component';
import { NewShipmentPage } from '../shipment-registration/new-shipment-page.component';
import { ShipmentRegistrationComponent } from '../shipment-registration/shipment-registration.component';
import { CustomsReviewComponent } from '../customs-review/customs-review.component';
import { TransportPermitsPage } from '../customs-review/transport-permits.component';
import { CustomsCasePage } from '../customs-review/customs-case.component';

const authorize: CanActivateFn = async (route, state) => {
  const session = inject(WorkspaceSession);
  const router = inject(Router);
  const user = session.user();
  if (!user) {
    session.rememberDestination(state.url);
    return router.parseUrl('/workspace');
  }
  const permission = route.data['permission'];
  if (permission && !user.permissions.includes(permission)) {
    return router.parseUrl('/workspace/' + navigationFor(user)[0].path);
  }
  if (permission === 'access.manage' && !session.directory()) {
    try {
      await session.loadDirectory();
    } catch (error) {
      session.failure(error);
      return router.parseUrl(session.user() ? '/workspace/profile' : '/workspace');
    }
  }
  return true;
};

function page(
  config: { path: string; permission: string },
  component: Route['component'],
  path: string = config.path,
): Route {
  return { path, component, canActivate: [authorize], data: { permission: config.permission } };
}

const routes: Routes = [
  {
    path: 'workspace',
    children: [
      {
        path: '',
        pathMatch: 'full',
        children: [],
        runGuardsAndResolvers: 'always',
        canActivate: [
          () => {
            const user = inject(WorkspaceSession).user();
            return user ? inject(Router).parseUrl('/workspace/' + navigationFor(user)[0].path) : true;
          },
        ],
      },
      {
        path: 'tour',
        pathMatch: 'full',
        children: [],
        runGuardsAndResolvers: 'always',
        canActivate: [() => {
          const user = inject(WorkspaceSession).user();
          if (!user) return true;
          const first = tourSteps(navigationFor(user))[0];
          return inject(Router).createUrlTree(['/workspace/' + first.path], { queryParams: { tour: 1 } });
        }],
      },
      page(pages.accounts, AccountsPage),
      page(pages.accounts, NewAccountPage, 'accounts/new'),
      page(pages.organizations, OrganizationsPage),
      page(pages.organizations, NewOrganizationPage, 'organizations/new'),
      page(pages.licenses, LicensesPage),
      page(pages.jurisdictions, JurisdictionsPage),
      page(pages.trafficAreas, JurisdictionsPage),
      {
        path: pages.traffic.path, canActivate: [authorize], data: { permission: pages.traffic.permission },
        loadComponent: () => import('../traffic/traffic-page').then(m => m.TrafficPage),
      },
      page(pages.newShipment, NewShipmentPage),
      page(pages.shipments, ShipmentListPage),
      {
        ...page(pages.shipments, ShipmentRegistrationComponent, 'shipments/:id'),
        canDeactivate: [
          (editor: ShipmentRegistrationComponent) =>
            !editor.session.user() ||
            !editor.dirty() ||
            window.confirm(
              editor.t('Discard unsaved shipment changes?', 'هل تريد تجاهل تعديلات الشحنة غير المحفوظة؟'),
            ),
        ],
      },
      page(pages.customs, CustomsReviewComponent),
      page(pages.customs, CustomsCasePage, 'customs/:id'),
      page(pages.permits, TransportPermitsPage),
      page(pages.fleetLinks, FleetLinksPage),
      page(pages.fleet, TransportListPage),
      page(pages.fleet, TripDetailPage, 'fleet/:id'),
      page(pages.trips, TransportListPage),
      page(pages.trips, TripDetailPage, 'trips/:id'),
      page(pages.warehouseAssignments, WarehouseAssignmentsPage),
      page(pages.inbound, InboundListPage),
      page(pages.inbound, InboundDetailPage, 'inbound/:id'),
      page({ path: 'shipments/:id/delivery', permission: 'delivery.request' }, DeliveryDetailPage),
      page(pages.releases, DeliveryListPage),
      page(pages.releases, DeliveryDetailPage, 'releases/:id'),
      page(pages.deliveries, DeliveryListPage),
      page(pages.deliveries, DeliveryDetailPage, 'deliveries/:id'),
      page(pages.inventory, InventoryListPage),
      page(pages.inventory, InventoryMaterialPage, 'inventory/:id'),
      page({path: 'trips/:id/report', permission: 'incident.report'}, DriverReportPage),
      page(pages.safetyAreas, SafetyAreasPage),
      { ...page(pages.environmentAreas, SafetyAreasPage), data: { permission: pages.environmentAreas.permission, areaKind: 'environment' } },
      page(pages.assessments, EnvironmentalQueuePage),
      page(pages.assessments, EnvironmentalCasePage, 'assessments/:id'),
      page(pages.incidents, SafetyQueuePage),
      page(pages.incidents, IncidentSheetPage, 'incidents/:id/sheets/:sheet'),
      page(pages.incidents, IncidentDetailPage, 'incidents/:id'),
      ...Object.entries(reportPages).map(([reportKind, config]) => ({
        ...page(config, WorkspaceReportPage), data: { permission: config.permission, reportKind },
      })),
      ...Object.entries(monitoringPages).map(([view, config]) => ({
        path: config.path, canActivate: [authorize], data: { permission: config.permission, view },
        loadComponent: () => import('../fleet-monitoring/monitoring-page').then(m => m.MonitoringPage),
      })),
      {
        path: pages.advisor.path, canActivate: [authorize], data: { permission: pages.advisor.permission },
        loadComponent: () => import('../safety-agent/advisor-page').then(m => m.AdvisorPage),
      },
      page(pages.team, TeamListPage),
      page(pages.team, NewTeamMemberPage, 'team/new'),
      page(pages.profile, ProfilePage),
      page(pages.access, FeatureAccessComponent),
      { path: '**', redirectTo: '' },
    ],
  },
];

// Switching record IDs must discard the previous editor and load the new scoped record.
@Injectable()
class WorkspaceRouteReuse extends BaseRouteReuseStrategy {
  override shouldReuseRoute(next: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot) {
    return super.shouldReuseRoute(next, current) && next.paramMap.get('id') === current.paramMap.get('id');
  }
}

export const workspaceConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    { provide: RouteReuseStrategy, useClass: WorkspaceRouteReuse },
    provideAppInitializer(() => inject(WorkspaceSession).initialize()),
  ],
};
