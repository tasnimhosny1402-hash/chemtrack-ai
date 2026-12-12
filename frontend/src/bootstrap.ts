import { bootstrapApplication } from '@angular/platform-browser';

import { initializeTheme } from './app/shared/theme-preference';

export async function start(openHome: () => Promise<unknown>) {
  initializeTheme();
  if (window.location.pathname === '/mobile-map') {
    const { MobileTripMap } = await import('./app/features/transport/mobile-trip-map');
    await bootstrapApplication(MobileTripMap);
  } else if (/^\/workspace(?:\/|$)/.test(window.location.pathname)) {
    const [{ WorkspaceComponent }, { workspaceConfig }] = await Promise.all([
      import('./app/features/workspace/workspace.component'),
      import('./app/features/workspace/workspace.routes'),
    ]);
    await bootstrapApplication(WorkspaceComponent, workspaceConfig);
  } else if (/^\/verify(?:\/|$)/.test(window.location.pathname)) {
    const { PublicVerificationPage } = await import('./app/features/verification/public-verification.component');
    await bootstrapApplication(PublicVerificationPage);
  } else {
    await openHome();
  }
}
