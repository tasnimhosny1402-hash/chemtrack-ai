import { bootstrapApplication } from '@angular/platform-browser';
import { start } from './bootstrap';

start(async () => {
  const { DemoComponent } = await import('./app/features/demo/demo.component');
  return bootstrapApplication(DemoComponent);
}).catch(console.error);
