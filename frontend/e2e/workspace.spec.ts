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
  await page.getByRole('combobox', { name: 'License holder' }).selectOption({ label: org });
  await page.getByLabel('License number').fill('TEST-' + id);
  await page.getByLabel('License expiry').fill('2099-01-01');
  await page.getByRole('button', { name: 'Record license' }).click();
  await expect(page.getByLabel('License number')).toHaveCount(0);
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
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name: 'Browser draft' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit for customs review' }).click();
  await expect(page.getByRole('alert')).toContainText('Choose a value');
  await page.getByRole('combobox', { name: 'Material', exact: true }).selectOption('CHM-001');
  await page.getByLabel('Quantity (kg)', { exact: true }).fill('1250.5');
  await page.getByRole('combobox', { name: 'Origin' }).selectOption('sohar_port');
  await page.getByRole('combobox', { name: 'Warehouse' }).selectOption('WH-01');
  await page.getByRole('combobox', { name: 'Carrier' }).selectOption('TRN-201');
  await page.getByRole('combobox', { name: 'Vehicle' }).selectOption('VH-3317');
  await page.getByRole('combobox', { name: 'Driver' }).selectOption('DRV-2041');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Submit for customs review' }).click();
  await expect(page.getByRole('cell', { name: 'Awaiting customs review' })).toBeVisible();
  const number = await page.getByRole('cell', { name: /CT-\d{4}-\d+/ }).innerText();
  await page.getByRole('button', { name: 'العربية' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'تسجيل الشحنات' })).toBeVisible();
  await expect(page.getByRole('cell', { name: number })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'بانتظار المراجعة الجمركية' })).toBeVisible();
  await page.getByRole('button', { name: 'Browser draft', exact: true }).click();
  await expect(page.getByLabel('الكمية (كغ)', { exact: true })).toHaveValue('1250.5');
  await expect(page.getByLabel('الكمية (كغ)', { exact: true })).toBeDisabled();
  await expect(page.getByRole('cell', { name: /إنشاء مسودة/ })).toBeVisible();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('button', { name: 'تسجيل الدخول' })).toBeVisible();
});
