import { bootstrapApplication } from '@angular/platform-browser';

async function start() {
  if (window.location.pathname.replace(/\/$/, '') === '/workspace') {
    const { WorkspaceComponent } = await import('./app/features/workspace/workspace.component');
    await bootstrapApplication(WorkspaceComponent);
  } else {
    const { DemoComponent } = await import('./app/features/demo/demo.component');
    await bootstrapApplication(DemoComponent);
  }
}

start().catch(console.error);
