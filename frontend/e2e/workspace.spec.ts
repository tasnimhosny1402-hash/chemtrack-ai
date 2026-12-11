import { expect, test } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';

test('administration, role catalog and persistent importer sign-in work in both languages', async ({
  page,
}) => {
  const admin = process.env.CHEMTRACK_TEST_ADMIN;
  const password = process.env.CHEMTRACK_TEST_PASSWORD;
  test.skip(!admin || !password, 'Run backend/tests/verify_access.py --browser with an isolated database.');
  const id = randomUUID().slice(0, 12),
    org = 'Importer ' + id,
    username = 'buyer-' + id;
  const userPassword = randomBytes(24).toString('hex');
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Username', { exact: true }).fill(admin!);
  await page.getByLabel('Password', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('View permissions by role').selectOption('customs');
  await expect(page.getByRole('cell', { name: /Issue permit/ })).toBeVisible();
  await page.getByLabel('Organization name').fill(org);
  await page.getByLabel('Organization type').selectOption('importer');
  await page.getByRole('button', { name: 'Create organization' }).click();
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Initial password', { exact: false }).fill(userPassword);
  await page.getByRole('combobox', { name: 'Organization', exact: true }).selectOption({ label: org });
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(username, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(userPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByLabel('Shipment reference').fill('Browser draft');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Browser draft', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'العربية' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'مسودات الشحنات' })).toBeVisible();
  await expect(page.getByText('Browser draft', { exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: /إنشاء مسودة/ })).toBeVisible();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('button', { name: 'تسجيل الدخول' })).toBeVisible();
});
