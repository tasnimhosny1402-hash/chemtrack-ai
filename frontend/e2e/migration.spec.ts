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

test('guided demo advances through all steps in both directions', async ({ page }) => {
  await page.goto('/');
  const demoLink = page.getByRole('link', { name: 'Start guided demo' });
  await expect(demoLink).toHaveAttribute('href', '/#demo');
  await demoLink.click();
  const panel = page.locator('.demo[role="region"]');
  await expect(panel).toBeVisible();
  const dots = panel.locator('[data-a="demo-go"]');
  const count = await dots.count();
  expect(count).toBeGreaterThan(2);
  for (let i = 1; i < count; i++) {
    await panel.locator('[data-a="demo-next"]').click();
    await expect(dots.nth(i)).toHaveClass(/cur/);
  }
  await panel.locator('[data-a="demo-prev"]').click();
  await expect(dots.nth(count - 2)).toHaveClass(/cur/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Expected Impact' })).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test('home shows operational features and handoffs in both languages', async ({ page }) => {
  await page.goto('/#home');
  for (const arabic of [false, true]) {
    if (arabic) await page.locator('.l-head [data-a="lang"]').click();
    const features = page.getByRole('region', { name: arabic ? 'المزايا' : 'Features', exact: true });
    const lifecycle = page.getByRole('region', { name: arabic ? 'دورة حياة الشحنة' : 'Shipment lifecycle' });
    await expect(features.getByRole('heading', { level: 3 })).toHaveCount(4);
    await expect(lifecycle.getByRole('listitem')).toHaveCount(6);
    await expect(lifecycle.getByRole('listitem').last()).toContainText(arabic ? 'المستلم النهائي' : 'Final recipient');
    const incident = lifecycle.getByRole('complementary', { name: arabic ? 'عند وقوع حادث' : 'If an incident occurs' });
    await expect(incident).toContainText(arabic ? /السائق.*مسؤول السلامة.*إذا صعّده.*المراجع البيئي/ : /driver.*safety officer.*If escalated.*environmental reviewer/);
    await expect(features).not.toContainText(/sensors|AI Agent|حساسات|الذكاء الاصطناعي/i);
    await expect(page.locator('.l-cta')).toContainText(arabic ? 'حساسات' : 'sensor');
  }
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('home exploration opens role selection and a dashboard without starting the walkthrough', async ({ page }) => {
  await page.goto('/#home');
  for (const arabic of [false, true]) {
    if (arabic) await page.locator('.l-head [data-a="lang"]').click();
    await page.getByRole('link', { name: arabic ? 'استكشف المنصة' : 'Explore the platform' }).click();
    await expect(page).toHaveURL(/#roles$/);
    await page.locator('[data-a="pick-role"][data-x="admin"]').click();
    await expect(page.locator('ct-dashboard .role-band')).toBeVisible();
    await expect(page.locator('.demo[role="region"]')).toHaveCount(0);
    await page.goBack();
    await page.goBack();
    await expect(page.locator('ct-home')).toBeVisible();
  }
});

test('shared demo link opens the first step in Arabic', async ({ page }) => {
  await page.goto('/');
  await page.locator('.l-head [data-a="lang"]').click();
  const href = await page.getByRole('link', { name: 'بدء العرض التجريبي' }).getAttribute('href');
  await page.goto('/workspace');
  await page.goto(href!);
  await expect(page.locator('.demo [data-a="demo-go"]').first()).toHaveClass(/cur/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});
