import { expect, test, type Page } from '@playwright/test';

async function enterAsAdmin(page: Page): Promise<void> {
  await page.goto('/#roles');
  await page.locator('[data-a="pick-role"][data-x="admin"]').click();
  await expect(page.locator('ct-dashboard .role-band')).toBeVisible();
}

test('bilingual navigation, registry rows, modal details and persisted role', async ({ page }) => {
  await enterAsAdmin(page);
  const registry = page.locator('nav [data-a="go"][data-x="registry"]');
  await registry.click();
  await page.locator('ct-registry tbody [data-a="ent"]').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-a="lang"]').first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('ct-registry tbody tr')).toHaveCount(8);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('#role-quick')).toHaveValue('admin');
});

test('creates and restores a shipment using the Angular form', async ({ page }) => {
  await enterAsAdmin(page);
  await page.locator('nav [data-a="go"][data-x="new-shipment"]').click();
  const form = page.locator('ct-new-shipment');
  const rows = form.locator('tbody tr');
  const before = await rows.count();
  await form.locator('[data-a="create-ship"]').click();
  await expect(form.locator('.has-err').first()).toBeVisible();
  for (const [field, value] of Object.entries({
    chemId: 'CHM-001',
    impId: 'IMP-101',
    whId: 'WH-01',
    trnId: 'TRN-201',
    vehId: 'VH-3317',
    drvId: 'DRV-2041',
  })) {
    await form.locator(`#f-ship-${field}`).selectOption(value);
  }
  await form.locator('#f-ship-qty').fill('1000');
  await form.locator('[data-a="create-ship"]').click();
  await expect(rows).toHaveCount(before + 1);
  await page.reload();
  await expect(rows).toHaveCount(before + 1);
});

test('device simulator starts, accepts scenario changes and stops', async ({ page }) => {
  await enterAsAdmin(page);
  await page.locator('nav [data-a="go"][data-x="device"]').click();
  await page.locator('ct-device-idle [data-dev="sim-start"]').click();
  await expect(page.locator('ct-device-readings .map')).toBeVisible();
  await page.locator('[data-dev="scen"][data-k="heat"]').click();
  await expect(page.locator('[data-dev="scen"][data-k="heat"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-dev="sim-stop"]').click();
  await expect(page.locator('ct-device-idle ol')).toBeVisible();
});

test('both public tour entries lead to the authenticated workspace', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', {name: 'Watch the guided demo'})).toHaveAttribute('href', '/workspace/tour');
  await page.getByRole('link', { name: 'Start guided demo' }).click();
  await expect(page).toHaveURL(/workspace\/tour$/);
  await expect(page.getByText('Sign in to start a guided tour of your workspace.')).toBeVisible();
  await expect(page.locator('.demo[role="region"]')).toHaveCount(0);
  await page.goto('/#demo');
  await expect(page).toHaveURL(/workspace\/tour$/);
});

test('home shows operational features and handoffs in both languages', async ({ page }) => {
  await page.goto('/#home');
  for (const arabic of [false, true]) {
    if (arabic) await page.locator('.l-head [data-a="lang"]').click();
    await expect(page.locator('ct-home a[href="/#roles"]')).toHaveCount(0);
    const verification = page.getByPlaceholder(arabic ? 'أدخل رقم الشحنة' : 'Enter the shipment number');
    await expect(verification).toHaveCSS('direction', arabic ? 'rtl' : 'ltr');
    await verification.fill('/verify/00000000-0000-4000-8000-000000000001');
    await expect(verification).toHaveCSS('direction', 'ltr');
    await verification.fill('');
    await expect(verification).toHaveCSS('direction', arabic ? 'rtl' : 'ltr');
    const features = page.getByRole('region', { name: arabic ? 'المزايا' : 'Features', exact: true });
    const lifecycle = page.getByRole('region', { name: arabic ? 'دورة حياة الشحنة' : 'Shipment lifecycle' });
    await expect(features.getByRole('heading', { level: 3 })).toHaveCount(4);
    await expect(lifecycle.getByRole('listitem')).toHaveCount(6);
    await expect(lifecycle.getByRole('listitem').last()).toContainText(arabic ? 'المستلم النهائي' : 'Final recipient');
    const incident = lifecycle.getByRole('complementary', { name: arabic ? 'عند وقوع حادث' : 'If an incident occurs' });
    await expect(incident).toContainText(arabic ? /السائق.*مسؤول السلامة.*إذا صعّده.*المراجع البيئي/ : /driver.*safety officer.*If escalated.*environmental reviewer/);
    await expect(features).not.toContainText(/sensors|AI Agent|حساسات|الذكاء الاصطناعي/i);
    await expect(page.locator('.l-cta')).toContainText(arabic ? /صلاحيات حسابك.*حساسات.*محاكاة/ : /workspace.*sensor readings.*simulated/i);
  }
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('shared tour opens in Arabic and requires a session', async ({ page }) => {
  await page.goto('/');
  await page.locator('.l-head [data-a="lang"]').click();
  const href = await page.getByRole('link', { name: 'بدء العرض التجريبي' }).getAttribute('href');
  await page.goto('/workspace');
  await page.goto(href!);
  await expect(page.getByText('سجّل الدخول لبدء العرض الموجّه في مساحة عملك.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});

test('carrier homepage distinguishes missing location, empty fleet and a failed request', async ({ page }) => {
  await page.route('**/api/me', route => route.fulfill({ json: { permissions: ['fleet.dispatch'] } }));
  const path = '**/api/transport/fleet/active-trip';
  await page.route(path, route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/#home');
  const card = page.getByRole('region', { name: 'Current fleet trip' });
  await expect(card.getByRole('alert')).toBeVisible();
  await page.unroute(path);
  await page.route(path, route => route.fulfill({ contentType: 'application/json', body: 'null' }));
  await card.getByRole('button', { name: 'Try again' }).click();
  await expect(card).toContainText('Your fleet has no trips in progress.');
  await expect(card.getByRole('link')).toHaveCount(0);
  await page.unroute(path);
  const id = '00000000-0000-4000-8000-000000000123';
  const activeTrip = {
    id, registration_number: 'CT-TEST', status: 'started', last_location_at: null,
    origin: 'sohar_port', warehouse_en: 'Rusayl Warehouse', warehouse_ar: 'مستودع الرسيل',
  };
  await page.route(path, route => route.fulfill({ json: activeTrip }));
  await page.reload();
  await expect(card).toContainText('Sohar Port');
  await expect(card).toContainText('Rusayl Warehouse');
  await expect(card).toContainText('No location reading yet');
  await expect(card.getByRole('link', { name: 'Open trip' })).toHaveAttribute('href', '/workspace/fleet/' + id);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.locator('.l-head [data-a="lang"]').click();
  const arabicCard = page.getByRole('region', { name: 'الرحلة الجارية للأسطول' });
  await expect(arabicCard).toContainText('ميناء صحار');
  await expect(arabicCard).toContainText('مستودع الرسيل');
  expect(await arabicCard.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('inline verification drops stale results and allows a retry after an error', async ({ page }) => {
  const token = '00000000-0000-4000-8000-000000000001';
  const path = '/api/public/verification/' + token;
  await page.goto('/#home');
  const form = page.locator('.hero-track');
  const input = form.getByRole('textbox');
  const verify = form.getByRole('button', { name: 'Verify', exact: true });
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  let response = 200;
  await page.route('**' + path, async route => {
    await delayed;
    await route.fulfill({ status: response, json: { registration_number: 'CT-TEST', status: 'registered' } });
  });
  await input.fill('/verify/' + token);
  const pendingResponse = page.waitForResponse(r => new URL(r.url()).pathname === path);
  await verify.click();
  await expect(form).toContainText('Checking the shipment');
  await input.fill('');
  release();
  await pendingResponse;
  await expect(form).not.toContainText('CT-TEST');
  await input.fill('/verify/' + token);
  response = 404;
  await verify.click();
  await expect(form).toContainText('No registered shipment matches');
  response = 503;
  await verify.click();
  await expect(form).toContainText('Unable to verify');
  response = 200;
  await verify.click();
  await expect(form).toContainText('Registered in ChemTrack');
  await expect(input).toHaveValue('CT-TEST');
});

test.describe('default language', () => {
  test.use({ locale: 'ar-OM' });

  test('starts in English and keeps an explicit Arabic selection in the same tab', async ({page, context}) => {
    await context.addInitScript(() => localStorage.setItem('ct_lang', 'ar'));
    await context.route('**/api/me', route => route.fulfill({status:401, json:{}}));
    await page.goto('/verify/');
    await expect(page.getByRole('heading', {name:'Shipment verification'})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir','ltr');
    await page.goto('/');
    await expect(page.getByRole('link', {name:'Sign in', exact:true})).toBeVisible();
    await page.locator('.l-head [data-a="lang"]').click();
    await page.goto('/workspace');
    await expect(page.getByLabel('اسم المستخدم', {exact:true})).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('اسم المستخدم', {exact:true})).toBeVisible();
    await page.goto('/verify/');
    await expect(page.getByRole('heading', {name:'التحقق من الشحنة'})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir','rtl');
    const fresh = await context.newPage();
    await fresh.goto('/workspace');
    await expect(fresh.getByLabel('Username', {exact:true})).toBeVisible();
    await expect(fresh.locator('html')).toHaveAttribute('lang','en');
  });
});
