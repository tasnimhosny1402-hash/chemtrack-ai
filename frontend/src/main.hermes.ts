import { bootstrapApplication } from '@angular/platform-browser';
import { start } from './bootstrap';

function routeLanding() {
  if (location.hash === '#demo') {
    location.replace('/workspace/tour');
    return false;
  }
  const url = new URL(location.href);
  url.searchParams.delete('demoRole');
  if (!['#home', '#features', '#lifecycle', '#benefits'].includes(url.hash)) url.hash = 'home';
  if (url.href !== location.href) history.replaceState(history.state, '', url);
  return true;
}

start(async () => {
  if (!routeLanding()) return;
  window.addEventListener('hashchange', routeLanding);
  const { LandingPage } = await import('./app/features/home/landing-page');
  return bootstrapApplication(LandingPage);
}).catch(console.error);
