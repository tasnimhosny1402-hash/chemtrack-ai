import type { ShipmentRegistrationComponent } from '../shipment-registration/shipment-registration.component';
import { reportPages } from '../workspace-reports/report-pages';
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
import { tourSteps } from './workspace-tour';
import { WorkspaceSession } from './workspace-session';
import { monitoringPages, navigationFor, pages } from './workspace-navigation';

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
  loadComponent: NonNullable<Route['loadComponent']>,
  path: string = config.path,
): Route {
  return { path, loadComponent, canActivate: [authorize], data: { permission: config.permission } };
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
      page(pages.accounts, () => import('./admin/accounts.component').then(m => m.AccountsPage)),
      page(pages.accounts, () => import('./admin/new-account.component').then(m => m.NewAccountPage), 'accounts/new'),
      page(pages.organizations, () => import('./admin/organizations.component').then(m => m.OrganizationsPage)),
      page(pages.organizations, () => import('./admin/new-organization.component').then(m => m.NewOrganizationPage), 'organizations/new'),
      page(pages.licenses, () => import('./admin/licenses.component').then(m => m.LicensesPage)),
      page(pages.jurisdictions, () => import('./admin/jurisdictions.component').then(m => m.JurisdictionsPage)),
      page(pages.trafficAreas, () => import('./admin/jurisdictions.component').then(m => m.JurisdictionsPage)),
      {
        path: pages.traffic.path, canActivate: [authorize], data: { permission: pages.traffic.permission },
        loadComponent: () => import('../traffic/traffic-page').then(m => m.TrafficPage),
      },
      page(pages.newShipment, () => import('../shipment-registration/new-shipment-page.component').then(m => m.NewShipmentPage)),
      page(pages.shipments, () => import('../shipment-registration/shipment-list.component').then(m => m.ShipmentListPage)),
      {
        ...page(pages.shipments, () => import('../shipment-registration/shipment-registration.component').then(m => m.ShipmentRegistrationComponent), 'shipments/:id'),
        canDeactivate: [
          (editor: ShipmentRegistrationComponent) =>
            !editor.session.user() ||
            !editor.dirty() ||
            window.confirm(
              editor.t('Discard unsaved shipment changes?', 'هل تريد تجاهل تعديلات الشحنة غير المحفوظة؟'),
            ),
        ],
      },
      page(pages.customs, () => import('../customs-review/customs-review.component').then(m => m.CustomsReviewComponent)),
      page(pages.customs, () => import('../customs-review/customs-case.component').then(m => m.CustomsCasePage), 'customs/:id'),
      page(pages.permits, () => import('../customs-review/transport-permits.component').then(m => m.TransportPermitsPage)),
      page(pages.fleetLinks, () => import('../transport/fleet-links.component').then(m => m.FleetLinksPage)),
      page(pages.fleet, () => import('../transport/trip-list').then(m => m.TransportListPage)),
      page(pages.fleet, () => import('../transport/trips.component').then(m => m.TripDetailPage), 'fleet/:id'),
      page(pages.trips, () => import('../transport/trip-list').then(m => m.TransportListPage)),
      page(pages.trips, () => import('../transport/trips.component').then(m => m.TripDetailPage), 'trips/:id'),
      page(pages.warehouseAssignments, () => import('../receiving/warehouse-assignments.component').then(m => m.WarehouseAssignmentsPage)),
      page(pages.inbound, () => import('../receiving/inbound.component').then(m => m.InboundListPage)),
      page(pages.inbound, () => import('../receiving/inbound.component').then(m => m.InboundDetailPage), 'inbound/:id'),
      page({ path: 'shipments/:id/delivery', permission: 'delivery.request' }, () => import('../final-delivery/delivery.component').then(m => m.DeliveryDetailPage)),
      page(pages.releases, () => import('../final-delivery/delivery.component').then(m => m.DeliveryListPage)),
      page(pages.releases, () => import('../final-delivery/delivery.component').then(m => m.DeliveryDetailPage), 'releases/:id'),
      page(pages.deliveries, () => import('../final-delivery/delivery.component').then(m => m.DeliveryListPage)),
      page(pages.deliveries, () => import('../final-delivery/delivery.component').then(m => m.DeliveryDetailPage), 'deliveries/:id'),
      page(pages.inventory, () => import('../inventory/inventory.component').then(m => m.InventoryListPage)),
      page(pages.inventory, () => import('../inventory/inventory.component').then(m => m.InventoryMaterialPage), 'inventory/:id'),
      page({path: 'trips/:id/report', permission: 'incident.report'}, () => import('../trip-incidents/incident-pages').then(m => m.DriverReportPage)),
      page(pages.safetyAreas, () => import('../trip-incidents/safety-areas').then(m => m.SafetyAreasPage)),
      { ...page(pages.environmentAreas, () => import('../trip-incidents/safety-areas').then(m => m.SafetyAreasPage)), data: { permission: pages.environmentAreas.permission, areaKind: 'environment' } },
      page(pages.assessments, () => import('../environmental-assessments/environment-pages').then(m => m.EnvironmentalQueuePage)),
      page(pages.assessments, () => import('../environmental-assessments/environment-pages').then(m => m.EnvironmentalCasePage), 'assessments/:id'),
      page(pages.incidents, () => import('../trip-incidents/incident-pages').then(m => m.SafetyQueuePage)),
      page(pages.incidents, () => import('../trip-incidents/incident-sheet').then(m => m.IncidentSheetPage), 'incidents/:id/sheets/:sheet'),
      page(pages.incidents, () => import('../trip-incidents/incident-pages').then(m => m.IncidentDetailPage), 'incidents/:id'),
      ...Object.entries(reportPages).map(([reportKind, config]) => ({
        ...page(config, () => import('../workspace-reports/workspace-report').then(m => m.WorkspaceReportPage)), data: { permission: config.permission, reportKind },
      })),
      ...Object.entries(monitoringPages).map(([view, config]) => ({
        path: config.path, canActivate: [authorize], data: { permission: config.permission, view },
        loadComponent: () => import('../fleet-monitoring/monitoring-page').then(m => m.MonitoringPage),
      })),
      {
        path: pages.advisor.path, canActivate: [authorize], data: { permission: pages.advisor.permission },
        loadComponent: () => import('../safety-agent/advisor-page').then(m => m.AdvisorPage),
      },
      page(pages.team, () => import('../team/team.component').then(m => m.TeamListPage)),
      page(pages.team, () => import('../team/credentials').then(m => m.CredentialsPage), 'team/:id/credentials'),
      page(pages.team, () => import('../team/team.component').then(m => m.NewTeamMemberPage), 'team/new'),
      page(pages.profile, () => import('./profile.component').then(m => m.ProfilePage)),
      page(pages.access, () => import('./feature-access.component').then(m => m.FeatureAccessComponent)),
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
