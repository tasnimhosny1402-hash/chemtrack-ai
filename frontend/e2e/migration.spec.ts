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
  await page.locator('[data-a="demo-start"]').first().click();
  const panel = page.locator('.demo[role="region"]');
  const dots = panel.locator('[data-a="demo-go"]');
  const count = await dots.count();
  expect(count).toBeGreaterThan(2);
  for (let i = 1; i < count; i++) {
    await panel.locator('[data-a="demo-next"]').click();
    await expect(dots.nth(i)).toHaveClass(/cur/);
  }
  await panel.locator('[data-a="demo-prev"]').click();
  await expect(dots.nth(count - 2)).toHaveClass(/cur/);
});
