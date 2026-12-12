// Run from frontend with Node and Playwright Chromium installed. Only public pages are measured.
import { chromium } from 'playwright';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:8000').origin;
const browser = await chromium.launch();
const routes = ['/', '/workspace', '/workspace/tour'];

async function sample(width, route, run) {
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 768 },
    locale: 'en-GB', timezoneId: 'Asia/Muscat', colorScheme: 'light',
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.lastPaint = 0;
      new PerformanceObserver(list => {
        window.lastPaint = list.getEntries().at(-1).startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    for (const visit of ['first', 'repeat']) {
      const cache = {};
      page.removeAllListeners('response');
      page.on('response', response => {
        if (response.request().resourceType() !== 'script') return;
        const status = response.headers()['cf-cache-status'] ?? 'other';
        cache[status] = (cache[status] ?? 0) + 1;
      });
      const response = await page.goto(origin + route, {waitUntil:'commit'});
      if (response.status() !== 200) throw Error('Navigation failed: ' + response.status());
      const ready = route === '/' ? page.getByRole('link',{name:'Sign in',exact:true}) :
        page.getByLabel('Username',{exact:true});
      await ready.waitFor({state:'visible'});
      const interactive = Math.round(await page.evaluate(() => performance.now()));
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      // Allow background images, font swaps and paint notifications to settle.
      await page.waitForLoadState('networkidle');
      const metrics = await page.evaluate(() => {
        const resources = performance.getEntriesByType('resource');
        const scripts = resources.filter(r => r.name.endsWith('.js') && r.name.startsWith(location.origin + '/'));
        const session = resources.filter(r => r.name === location.origin + '/api/me');
        const round = Math.round;
        return {
          ttfb: round(performance.getEntriesByType('navigation')[0].responseStart),
          lcp: round(window.lastPaint), fcp: round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
          jsBytes: scripts.reduce((n,r)=>n+r.decodedBodySize,0),
          jsTransfer: scripts.reduce((n,r)=>n+r.transferSize,0),
          requests: resources.length, sessions: session.length,
          sessionStart: round(session[0]?.startTime), sessionMs: round(session[0]?.duration),
          slowest: resources.sort((a,b) => b.responseEnd - a.responseEnd).slice(0,4)
            .map(r=> [new URL(r.name).pathname,round(r.startTime),round(r.responseEnd)]),
        };
      });
      console.log(JSON.stringify({width,route,run,visit,interactive,...metrics,cache,edge:response.headers()['cf-ray']?.split('-').pop()}));
    }
  } finally {
    await context.close();
  }
}

try {
  for (let run=1; run<=5; run++) {
    for (const width of [1366,390]) {
      for (const route of routes) await sample(width,route,run);
    }
  }
} finally {
  await browser.close();
}
