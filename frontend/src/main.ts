import { bootstrapApplication } from '@angular/platform-browser';

import { initializeTheme } from './app/shared/theme-preference';

async function start() {
  initializeTheme();
  if (/^\/workspace(?:\/|$)/.test(window.location.pathname)) {
    const { WorkspaceComponent } = await import('./app/features/workspace/workspace.component');
    const { workspaceConfig } = await import('./app/features/workspace/workspace.routes');
    await bootstrapApplication(WorkspaceComponent, workspaceConfig);
  } else {
    const { DemoComponent } = await import('./app/features/demo/demo.component');
    await bootstrapApplication(DemoComponent);
  }
}

start().catch(console.error);
