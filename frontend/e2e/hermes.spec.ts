import { expect, test } from '@playwright/test';

test.skip(process.env.CHEMTRACK_HERMES_BUILD !== '1', 'Requires the live-only Angular build');

test('old role and device links stay on the public home without starting a prototype session', async ({page}) => {
  for (const url of ['/?demoRole=admin#dashboard', '/#roles', '/#device']) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/#home$/);
    await expect(page.getByRole('link', {name:'Sign in', exact:true})).toBeVisible();
    await expect(page.locator('ct-dashboard, ct-roles, ct-device, .shipment-preview')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('CT-2026-0427');
  }
  await page.getByRole('button', {name:'Features', exact:true}).click();
  await expect(page.locator('#features')).toBeInViewport();
});

test('tour shows a bilingual sign-in notice only for the tour entry', async ({page}, info) => {
  await page.goto('/');
  const tour = page.getByRole('link',{name:'Watch the guided demo'});
  await expect(tour).toBeVisible();
  if (process.env.CT_VISUAL) await page.screenshot({path:info.outputPath('home-en.png')});
  await tour.click();
  await expect(page.getByRole('status')).toHaveText('Sign in to start the tour.');
  await page.setViewportSize({width:375,height:800});
  await page.getByRole('button',{name:'العربية'}).click();
  await expect(page.getByRole('status')).toHaveText('سجّل الدخول لبدء الجولة.');
  expect(await page.locator('html').evaluate(el=>el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.CT_VISUAL) await page.screenshot({path:info.outputPath('notice-ar.png')});
  await page.goto('/workspace');
  await expect(page.getByLabel('اسم المستخدم')).toBeVisible();
  await expect(page.locator('.tour-notice')).toHaveCount(0);
});
