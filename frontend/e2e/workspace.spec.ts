import { expect, test, type Locator } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';

async function expectSessionActionStyle(action: Locator) {
  await expect(action).toHaveCSS('text-decoration-line', 'none');
  await action.hover();
  await expect(action).toHaveCSS('text-decoration-line', 'none');
  const icon = await action.locator('svg').boundingBox();
  const label = await action.locator('span').boundingBox();
  expect(icon).not.toBeNull();
  expect(label).not.toBeNull();
  expect(icon!.x + icon!.width).toBeLessThan(label!.x);
}

// Compare rendered text edges, including LTR identifiers in an RTL cell.
async function expectColumnAlignment(table: Locator, column: number, edge: 'left' | 'right') {
  const positions = await table.evaluate((element, { column, edge }) => {
    const firstLineEdge = (cell: Element) => {
      const range = document.createRange();
      const label = cell.querySelector('a, time') ?? cell;
      range.selectNodeContents(label);
      const rects = Array.from(range.getClientRects()).filter(rect => rect.width > 0);
      return edge === 'right' ? Math.max(...rects.map(r => r.right)) : Math.min(...rects.map(r => r.left));
    };
    return ['thead', 'tbody'].map(section =>
      firstLineEdge(element.querySelector(section + ' tr')!.children[column]));
  }, { column, edge });
  expect(Math.abs(positions[0] - positions[1])).toBeLessThanOrEqual(2);
}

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
  const role = page.getByLabel('Role', { exact: true });
  const options = async (select: Locator) => {
    await expect(select).toBeEnabled();
    return select.locator('option').evaluateAll(nodes => nodes
      .map(node => [(node as HTMLOptionElement).value, node.textContent!.trim()])
      .filter(([value]) => value).sort());
  };
  await expect(role).toHaveValue('');
  const englishRoles = await options(role);
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  const arabicRoles = await options(page.getByLabel('الدور', { exact: true }));
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByLabel('Username', { exact: true }).fill(admin!);
  await page.getByLabel('Password', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(role).toBeFocused();
  expect(await role.evaluate((el: HTMLSelectElement) => el.validity.valueMissing)).toBe(true);
  await role.selectOption('driver');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Check your role');
  expect((await page.request.get('/api/me')).status()).toBe(401);
  await role.selectOption('admin');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  await expect(page).toHaveURL(/workspace\/accounts$/);
  const labels = await page.locator('#workspace-nav a').allInnerTexts();
  expect(labels).toEqual(expect.arrayContaining(['Fleet Links', 'Customs Jurisdictions', 'AI Risk Prediction']));
  expect(labels.every(label => !/\b[a-z]/.test(label))).toBe(true);
  await link('ChemTrack AI home').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Track hazardous chemical shipments across Oman');
  await link('Workspace').click();
  await expect(page).toHaveURL(/workspace\/accounts$/);
  await expect(link('My Shipments')).toHaveCount(0);
  await link('Permissions').click();
  expect(await options(page.getByLabel('View permissions by role'))).toEqual(englishRoles);
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  expect(await options(page.getByLabel('عرض الصلاحيات حسب الدور'))).toEqual(arabicRoles);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByLabel('View permissions by role').selectOption('customs');
  await expect(page.getByRole('cell', { name: /Issue permit/ })).toBeVisible();
  await link('Warehouse Links').click();
  await page.getByLabel('Warehouse Employee').selectOption({ label: 'user-warehouse · warehouse' });
  await page.getByLabel('Assigned warehouse').selectOption('WH-01');
  await page.getByRole('button', { name: 'Save assignment' }).click();
  await expect(page.getByRole('status')).toHaveText('Changes saved.');
  await link('Safety Areas').click();
  await page.getByLabel('Responsible safety organization').selectOption({ label: 'safety' });
  await page.getByRole('button', { name: 'Save area' }).click();
  await expect(page.getByRole('status')).toHaveText('Response area saved.');
  await link('Environment Areas').click();
  await page.getByLabel('Environmental organization').selectOption({ label: 'env' });
  await page.getByRole('button', { name: 'Save area' }).click();
  await expect(page.getByRole('status')).toHaveText('Response area saved.');
  await link('Fleet Links').click();
  await page.getByLabel('Registered carrier').selectOption('TRN-201');
  await expect(page.getByLabel('Workspace organization').locator('option:checked')).toHaveText('transport');
  await expect(page.getByRole('group', { name: 'Driver accounts' }).locator('option:checked').filter({ hasText: 'trip-driver' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Save links' }).click();
  await expect(page.getByRole('status')).toHaveText('Fleet links saved.');
  await link('Traffic Jurisdictions').click();
  await page.getByRole('combobox', {name:'Traffic Police'}).selectOption({label:'user-traffic · traffic'});
  await expect(page.getByRole('checkbox', {name:'Sohar Port'})).toBeChecked();
  await expect(page.getByRole('checkbox', {name:'Sohar Free Zone'})).toBeChecked();
  await page.getByRole('button', {name:'Save jurisdiction'}).click();
  await expect(page.getByRole('button', {name:'Save jurisdiction'})).toHaveCount(0);
  await link('Customs Jurisdictions').click();
  await page
    .getByRole('combobox', { name: 'Customs Officer', exact: true })
    .selectOption({ label: 'user-customs · customs' });
  await page.getByLabel('Sohar Port', { exact: true }).check();
  await page.getByRole('button', { name: 'Save jurisdiction' }).click();
  await expect(page.getByRole('button', { name: 'Save jurisdiction' })).toHaveCount(0);
  await link('Organizations').click();
  await link('Create organization').click();
  await page.getByLabel('Organization name').fill(org);
  await page.getByLabel('Organization type').selectOption('importer');
  await page.getByRole('button', { name: 'Create organization' }).click();
  await expect(page.getByRole('rowheader', { name: org, exact: true })).toBeVisible();
  await link('Importer Licenses').click();
  await page.getByRole('combobox', { name: 'License holder' }).selectOption({ label: org });
  await page.getByLabel('License number').fill('TEST-' + id);
  await page.getByLabel('License expiry').fill('2099-01-01');
  await page.getByRole('button', { name: 'Record license' }).click();
  await expect(page.getByLabel('License number')).toHaveCount(0);
  await link('Accounts').click();
  await link('Create account').click();
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Initial password', { exact: false }).fill(userPassword);
  await page.getByRole('combobox', { name: 'Organization', exact: true }).selectOption({ label: org });
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(username, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await page.getByLabel('Role', { exact: true }).selectOption('owner');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(userPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  async function checkReferenceLayout(reference: string, create: string) {
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      const input = (await page.getByLabel(reference, { exact: true }).boundingBox())!;
      const button = (await page.getByRole('button', { name: create, exact: true }).boundingBox())!;
      if (width === 1280) {
        expect(Math.abs(input.y - button.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(input.height - button.height)).toBeLessThanOrEqual(1);
      } else {
        expect(button.y).toBeGreaterThanOrEqual(input.y + input.height);
        expect(Math.abs(button.x - input.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(button.width - input.width)).toBeLessThanOrEqual(1);
      }
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  await expect(page).toHaveURL(/workspace\/shipments$/);
  await expect(link('Accounts')).toHaveCount(0);
  await expect(link('Permissions')).toHaveCount(0);
  await page.goto('/workspace/permissions');
  await expect(page).toHaveURL(/workspace\/shipments$/);
  await page.goto('/workspace/accounts');
  await expect(page).toHaveURL(/workspace\/shipments$/);
  await link('New Shipment').click();
  await checkReferenceLayout('Shipment reference', 'Create draft');
  await page.getByLabel('Shipment reference').fill('Browser draft');
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name: 'Browser draft' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit for customs review' }).click();
  await expect(page.getByRole('alert')).toContainText('Choose a value');
  await page.getByRole('combobox', { name: 'Material', exact: true }).selectOption('CHM-008');
  await page.getByLabel('Quantity (kg)', { exact: true }).fill('1250.5');
  await page.getByRole('combobox', { name: 'Origin' }).selectOption('sohar_port');
  await page.getByRole('combobox', { name: 'Warehouse' }).selectOption('WH-01');
  await page.getByRole('combobox', { name: 'Carrier' }).selectOption('TRN-201');
  await page.getByRole('combobox', { name: 'Vehicle' }).selectOption('VH-3317');
  await page.getByRole('combobox', { name: 'Driver' }).selectOption('DRV-2041');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Submit for customs review' }).click();
  await expect(page.getByText(/Awaiting customs review/, { exact: false })).toBeVisible();
  await link('My Shipments').click();
  const number = await page.getByRole('cell', { name: /CT-\d{4}-\d+/ }).innerText();
  await page.getByRole('button', { name: 'العربية' }).click();
  await expectSessionActionStyle(page.getByRole('button', { name: 'تسجيل الخروج', exact: true }));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'شحناتي' })).toBeVisible();
  await link('شحنة جديدة').click();
  await checkReferenceLayout('مرجع الشحنة', 'إنشاء مسودة');
  await link('شحناتي').click();
  await expect(page).toHaveURL(/workspace\/shipments$/);
  await page.goBack();
  await expect(page.getByLabel('مرجع الشحنة')).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('cell', { name: number })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'بانتظار المراجعة الجمركية' })).toBeVisible();
  await link('Browser draft').click();
  await expect(page).toHaveURL(/workspace\/shipments\/[a-f0-9-]+$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'تفاصيل النقل' })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '1250.5 كغ' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'الصلاحيات', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('button', { name: 'تسجيل الدخول' })).toBeVisible();
  await page.getByLabel('الدور', { exact: true }).selectOption('customs');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill('user-customs');
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'قائمة المراجعة الجمركية' })).toBeVisible();
  await expect(link('الصلاحيات')).toHaveCount(0);
  await page.goto('/workspace/permissions');
  await expect(page).toHaveURL(/workspace\/customs$/);
  await expect(link(number)).toBeVisible();
  const pending = await page.locator('tbody tr').count();
  await page.goto('/#home');
  const customsCard = page.getByRole('region', { name: 'قائمة المراجعة الجمركية' });
  await expect(customsCard.getByText(String(pending), { exact: true })).toBeVisible();
  await customsCard.getByRole('link', { name: 'فتح قائمة المراجعة' }).click();
  await expect(page).toHaveURL(/workspace\/customs$/);
  await link(number).click();
  await expect(page).toHaveURL(/workspace\/customs\/[a-f0-9-]+$/);
  await page.reload();
  const reason = 'يرجى تصحيح الكمية';
  await page.getByRole('button', { name: 'إرجاع للتعديل' }).click();
  await expect(page.getByRole('button', { name: 'إرجاع إلى المستورد' })).toBeDisabled();
  await page.getByLabel('سبب الإرجاع').fill(reason);
  await page.getByRole('button', { name: 'إرجاع إلى المستورد' }).click();
  await expect(page.getByRole('status').filter({ hasText: number })).toBeVisible();
  async function switchAccount(account: string, pass: string) {
    await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
    const roles: Record<string, string> = { [username]: 'owner', 'trip-driver': 'driver', 'user-driver': 'transport' };
    await page.getByLabel('الدور', { exact: true }).selectOption(roles[account] ?? account.replace(/^user-/, ''));
    await page.getByLabel('اسم المستخدم', { exact: true }).fill(account);
    await page.getByLabel('كلمة المرور', { exact: true }).fill(pass);
    await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  }
  await switchAccount(username, userPassword);
  await expect(page.getByRole('cell', { name: 'معادة للتعديل' })).toBeVisible();
  await page.goto('/#home');
  const returnedCard = page.getByRole('region', { name: 'شحنة معادة للتعديل' });
  await expect(returnedCard).toContainText(number);
  await expect(returnedCard).toContainText(reason);
  await returnedCard.getByRole('link', { name: 'تعديل الشحنة' }).click();
  await expect(page.getByText(reason, { exact: true })).toBeVisible();
  await page.getByLabel('الكمية (كغ)', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'حفظ التغييرات' }).click();
  await page.getByRole('button', { name: 'إعادة الإرسال للمراجعة الجمركية' }).click();
  await expect(page.getByText(/بانتظار المراجعة الجمركية/)).toBeVisible();
  await page.goto('/#home');
  const latestCard = page.getByRole('region', { name: 'آخر شحنة' });
  await expect(latestCard).toContainText(number);
  await expect(latestCard).toContainText('بانتظار المراجعة الجمركية');
  await expect(latestCard).not.toContainText(reason);
  await latestCard.getByRole('link', { name: 'فتح الشحنة' }).click();
  await switchAccount('user-customs', password!);
  await link(number).click();
  await expect(page.getByRole('definition').filter({ hasText: /^10 كغ$/ })).toBeVisible();
  await page.getByRole('button', { name: 'اعتماد الشحنة' }).click();
  await expect(page.getByRole('status').filter({ hasText: number })).toBeVisible();
  await expect(link(number)).toHaveCount(0);
  await link('تصاريح النقل').click();
  const permitRow = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: number, exact: true }) });
  await permitRow.getByRole('button', { name: 'إصدار تصريح' }).click();
  const routeDescription = 'مسار الاختبار 12';
  const routePoints = ['البوابة 1', 'المحطة 2'];
  const routeCard = page.locator('ct-permit-route');
  await expect(page.getByRole('button', {name:'إصدار بدون مسار'})).toBeEnabled();
  await page.getByLabel('نقاط المرور بالترتيب').fill(routePoints.join('\n'));
  await expect(page.getByRole('button', {name:'إصدار بدون مسار'})).toBeDisabled();
  await page.getByLabel('وصف المسار المعتمد').fill(routeDescription);
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/permit-edit.png',fullPage:true});
  await page.getByRole('button', {name:'إصدار مع المسار'}).click();
  const permit = 'CTP-' + number.slice(3);
  await expect(permitRow.getByText(permit, { exact: true })).toBeVisible();
  await page.reload();
  await expect(permitRow.getByText(permit, { exact: true })).toBeVisible();
  await permitRow.getByText(permit, { exact:true }).click();
  await expect(routeCard).toContainText(routeDescription);
  await expect(routeCard.locator('li bdi')).toHaveText(routePoints);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await switchAccount('user-transport', password!);
  await link('السائقون').click();
  const drivers = page.getByRole('table', { name: 'السائقون' });
  await expect(drivers.getByRole('rowheader', { name: 'trip-driver' })).toBeVisible();
  await expect(drivers.getByText('user-transport')).toHaveCount(0);
  const linked = drivers.getByRole('row').filter({hasText: 'trip-driver'});
  await linked.getByRole('link', {name: 'التراخيص'}).click();
  await expect(page.getByLabel('رقم رخصة القيادة')).toHaveValue('TEST-PRIVATE');
  await page.getByLabel('رقم رخصة القيادة').fill('E2E-DRIVER');
  await page.setViewportSize({width:375,height:800});
  await expect(page.locator('input[value="CHM-008"]')).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/credentials-ar.png',fullPage:true});
  await page.getByRole('button',{name:'اعتماد البيانات'}).click();
  await expect(link('إضافة سائق')).toBeVisible();
  await page.setViewportSize({width:1366,height:800});
  await link('إضافة سائق').click();
  await expect(page.getByLabel('الدور', { exact: true })).toHaveCount(0);
  await page.getByLabel('السائق في سجل الأسطول').selectOption('DRV-2042');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill('driver-' + id);
  await page.getByLabel(/كلمة المرور الأولية/).fill(userPassword);
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click();
  const newDriver = drivers.getByRole('row').filter({ hasText: 'driver-' + id });
  await expect(newDriver).toContainText('DRV-2042');
  await expect(newDriver.getByRole('link',{name:'التراخيص'})).toHaveText('ناقصة');
  await expect(linked.getByRole('link',{name:'التراخيص'})).toHaveText('سارية');
  await newDriver.getByRole('button', { name: 'تعطيل' }).click();
  await expect(newDriver).toContainText('معطّل');
  await newDriver.getByRole('button', { name: 'تفعيل' }).click();
  await expect(newDriver).toContainText('نشط');
  await link('شحنات الأسطول').click();
  await link(number).click();
  await expect(routeCard.locator('li bdi')).toHaveText(routePoints);
  await page.getByRole('button', { name: 'إسناد الرحلة للسائق المسجّل' }).click();
  await expect(page.getByRole('heading', { name: 'سجل الرحلة' })).toBeVisible();
  await expect(page.locator('.event-list li').first()).toContainText('إسناد الرحلة');
  await switchAccount('trip-driver', password!);
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.getByRole('row').filter({ has: link(number) }).locator('.mobile-facts')).toBeVisible();
  await link(number).click();
  await expect(routeCard.locator('li bdi')).toHaveText(routePoints);
  const start = page.getByRole('button', { name: 'بدء الرحلة' });
  const checklist = page.getByRole('group', {name:/فحص قبل الانطلاق/});
  const boxes = checklist.getByRole('checkbox');
  await expect(boxes).toHaveCount(4);
  for (let i=0; i<4; i++) {
    await expect(start).toBeDisabled();
    await boxes.nth(i).check();
  }
  await expect(start).toBeEnabled();
  await boxes.first().uncheck();
  await expect(start).toBeDisabled();
  await boxes.first().check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(start).toBeEnabled();
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/predeparture-ar.png',fullPage:true,animations:'disabled'});
  await page.getByRole('button', {name:'English',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start trip'})).toBeEnabled();
  await expect(page.getByText('I checked the vehicle')).toBeVisible();
  await page.setViewportSize({width:1366,height:820});
  await page.getByRole('combobox',{name:'Appearance'}).selectOption('dark');
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/predeparture-en.png',animations:'disabled'});
  await page.setViewportSize({width:375,height:800});
  await page.getByRole('button', {name:'العربية',exact:true}).click();
  await start.click();
  await expect(page.locator('.event-list summary')).toContainText('4/4');
  await expect(checklist).toHaveCount(0);
  await page.getByRole('combobox', { name: 'المظهر' }).selectOption('dark');
  expect(await page.locator('html').evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true);
  const input = (await page.getByLabel('اسم نقطة المرور').boundingBox())!;
  const record = (await page.getByRole('button', { name: 'تسجيل نقطة مرور' }).boundingBox())!;
  expect(record.y).toBeGreaterThanOrEqual(input.y + input.height);
  await page.getByRole('button', {name:'بدء توقف'}).click();
  const stopReason = page.getByLabel('سبب التوقف');
  const confirmStop = page.getByRole('button', {name:'تأكيد التوقف'});
  await stopReason.fill('   ');
  await expect(confirmStop).toBeDisabled();
  await stopReason.fill('استراحة السائق');
  await confirmStop.click();
  const resume = page.getByRole('button', {name:'استئناف الرحلة'});
  await expect(resume).toBeVisible();
  await page.reload();
  await expect(resume).toBeVisible();
  await expect(page.getByRole('button', { name:'إنهاء الرحلة' })).toHaveCount(0);
  const interval = page.locator('ct-stop-record');
  await expect(interval).toHaveCount(1);
  await expect(interval).toContainText('استراحة السائق');
  const elapsed = interval.locator('header bdi');
  const firstDuration = await elapsed.innerText();
  await expect(elapsed).not.toHaveText(firstDuration);
  await expect(link('إبلاغ عن حادث')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/stop-driver-ar.png',fullPage:true,animations:'disabled'});
  await resume.click();
  await expect(interval.locator('time')).toHaveCount(2);
  const finalDuration = await elapsed.innerText();
  expect(finalDuration).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  await link('إبلاغ عن حادث').click();
  await page.getByLabel('ماذا حدث؟').fill('توقف تدريبي لفحص المركبة');
  await page.getByRole('button', { name: 'إرسال البلاغ' }).click();
  await expect(page.getByText('بانتظار المراجعة', { exact: true })).toBeVisible();
  await switchAccount('user-safety', password!);
  await link(number).click();
  await expect(page).toHaveURL(/workspace\/incidents\/[a-f0-9-]+$/);
  // The browser test never calls an external provider.
  const incidentPath = '**/api/safety/incidents/*';
  await page.route(incidentPath, async route => {
    const response = await route.fetch();
    const detail = await response.json();
    await route.fulfill({ response, json: { ...detail, brief_preview: detail.description } });
  });
  let calls = 0;
  await page.route(incidentPath + '/brief', async route => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({ language: 'ar', excerpt: 'توقف تدريبي' });
    if (calls === 1) return route.fulfill({ status: 503 });
    await route.fulfill({ json: { summary: 'توقف ضمن تمرين.', questions: ['متى تم التوقف؟'] } });
  });
  await page.reload();
  const statement = page.getByRole('region', { name: 'إفادة السائق' });
  const decision = page.getByRole('region', { name: 'قرار مسؤول السلامة' });
  await expect(statement).toContainText('توقف تدريبي لفحص المركبة');
  await statement.getByRole('button', {name: 'الملخص الذكي'}).click();
  const excerpt = statement.getByRole('textbox');
  await expect(excerpt).toHaveValue('توقف تدريبي لفحص المركبة');
  expect(calls).toBe(0);
  await excerpt.fill('توقف تدريبي');
  const generate = statement.getByRole('button', {name:'إنشاء الملخص'});
  await generate.click();
  await expect(statement.getByRole('alert')).toBeVisible();
  await generate.click();
  await expect(statement).toContainText('متى تم التوقف؟');
  await expect(statement).toContainText('توقف ضمن تمرين.');
  await expect(decision.getByRole('textbox')).toHaveValue('');
  expect(calls).toBe(2);
  await page.unroute(incidentPath);
  await page.unroute(incidentPath + '/brief');
  const driverPanel = (await statement.boundingBox())!;
  expect((await decision.boundingBox())!.y).toBeGreaterThanOrEqual(driverPanel.y + driverPanel.height);
  expect(await page.locator('html').evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true);
  await expect(page.getByRole('button', { name: 'إغلاق البلاغ' })).toBeDisabled();
  await page.getByLabel('سبب القرار').fill('تمت مراجعة البلاغ التدريبي');
  await page.getByRole('button', { name: 'إغلاق البلاغ' }).click();
  await expect(decision).toContainText('تمت مراجعة البلاغ التدريبي');
  await switchAccount('trip-driver', password!);
  await link(number).click();
  await expect(page.getByText('مغلق', { exact: true })).toBeVisible();
  await link('إبلاغ عن حادث').click();
  await page.getByLabel('ماذا حدث؟').fill('ملاحظة بيئية تدريبية');
  await page.getByRole('button', { name: 'إرسال البلاغ' }).click();
  await expect(page.getByText('بانتظار المراجعة', { exact: true })).toBeVisible();
  await switchAccount('user-safety', password!);
  await page.getByRole('row').filter({hasText: 'بانتظار المراجعة'}).getByRole('link', {name: number}).click();
  await page.getByLabel('سبب القرار').fill('إحالة للمراجعة البيئية');
  await page.getByRole('button', { name: 'اعتماد التصعيد' }).click();
  await expect(page.getByText('بانتظار التقييم البيئي')).toBeVisible();
  await switchAccount('user-env', password!);
  await link(number).click();
  await expect(page.getByText('إحالة للمراجعة البيئية')).toBeVisible();
  await page.getByLabel('نتيجة التقييم').selectOption('possible');
  await page.getByLabel('ملاحظات التقييم').fill('يوصى بمعاينة الموقع ضمن التمرين');
  await page.getByRole('button', {name: 'تسجيل التقييم'}).click();
  await expect(page.getByText('يوصى بمعاينة الموقع ضمن التمرين')).toBeVisible();
  await page.reload();
  await expect(page.getByText('يوصى بمعاينة الموقع ضمن التمرين')).toBeVisible();
  await page.goto('/workspace/reports/environment');
  const envReport = page.getByRole('table', {name: 'التقرير البيئي'});
  const assessed = envReport.getByRole('row').filter({has: link(number)});
  await expect(assessed).toContainText('أثر بيئي محتمل');
  await expect(assessed).toContainText('يوصى بمعاينة الموقع ضمن التمرين');
  await expect(page.getByRole('link', {name: 'تصدير CSV'})).toBeVisible();
  await switchAccount('user-safety', password!);
  await expect(page.getByRole('heading', {name: 'بلاغات الحوادث'})).toBeVisible();
  const refreshButton = page.getByRole('button', {name:'تحديث', exact:true});
  await expect(refreshButton.locator('svg')).toBeVisible();
  await page.goto('/workspace/reports/safety');
  await expect(refreshButton.locator('svg')).toBeVisible();
  await refreshButton.click();
  const safetyReport = page.getByRole('table', {name:'تقرير السلامة'});
  await expect(safetyReport.getByRole('row').filter({has:link(number)})).toHaveCount(2);
  await expect(safetyReport.getByRole('row').filter({hasText:'تم اعتماد التصعيد'})).toContainText('ملاحظة بيئية تدريبية');
  expect(await page.locator('html').evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true);
  await switchAccount('trip-driver', password!);
  await link(number).click();
  await page.getByLabel('اسم نقطة المرور').fill('صحار');
  await page.getByRole('button', { name: 'تسجيل نقطة مرور' }).click();
  await expect(page.locator('.event-list li').first()).toContainText('صحار');
  await page.getByRole('button', { name: 'إنهاء الرحلة' }).click();
  await expect(page.locator('.event-list li').first()).toContainText('اكتمال الرحلة');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Trip details' })).toBeVisible();
  await expect(page.locator('.event-list li').first()).toContainText('Trip completed');
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await switchAccount('user-warehouse', password!);
  await link(number).click();
  await page.getByRole('button', { name: 'تأكيد الاستلام' }).click();
  await expect(page.getByText('تم الاستلام في المستودع', { exact: true })).toBeVisible();
  await expect(page.locator('time')).toHaveText(/^[^٠-٩۰-۹]*[0-9][^٠-٩۰-۹]*$/);
  await expect(page.getByRole('button', { name: 'تأكيد الاستلام' })).toHaveCount(0);
  await link('المخزون').click();
  const balanceRow = page.getByRole('row').filter({ hasText: 'CHM-008' });
  await expect(balanceRow).toContainText('10 كغ');
  await expectColumnAlignment(page.getByRole('table', { name: 'أرصدة المواد' }), 0, 'right');
  await balanceRow.getByRole('link').click();
  const ledger = page.getByRole('table', { name: 'سجل الحركات' });
  await expect(ledger.getByRole('row')).toHaveCount(5);
  await expectColumnAlignment(ledger, 1, 'right');
  await expectColumnAlignment(ledger, 2, 'right');
  await expect(ledger.getByRole('row').filter({ has: link(number) })).toContainText('+10 كغ');
  await expect(page.locator('.stock-total dd')).toHaveText(['10 كغ', '0 كغ', '10 كغ']);
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(ledger.locator('.compact-time').first()).toBeVisible();
  expect(await page.locator('html').evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Movement history' })).toBeVisible();
  const englishHistory = page.getByRole('table', { name: 'Movement history' });
  await expectColumnAlignment(englishHistory, 0, 'left');
  await expectColumnAlignment(englishHistory, 1, 'right');
  await expect(page.locator('.compact-time time').first()).toHaveText(/^[^٠-٩۰-۹]*[0-9][^٠-٩۰-۹]*$/);
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await link(number).click();
  await expect(link('عرض رصيد المادة')).toBeVisible();
  await switchAccount('user-transport', password!);
  await link(number).click();
  await expect(page.getByText('تم الاستلام في المستودع', { exact: true })).toBeVisible();
  await expect(interval).toHaveCount(1);
  await expect(interval).toContainText('استراحة السائق');
  await expect(elapsed).toHaveText(finalDuration);
  await expect(page.getByRole('button', {name:'استئناف الرحلة'})).toHaveCount(0);
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/stop-carrier-ar.png',fullPage:true,animations:'disabled'});
  await expect(page.locator('.event-list summary')).toHaveCount(1);
  await page.locator('.event-list summary').click();
  await expect(page.locator('.event-list details span')).toHaveCount(4);
  await expect(page.locator('.event-list input')).toHaveCount(0);
  await switchAccount(username, userPassword);
  await expect(page.getByRole('cell', { name: 'معتمدة جمركيًا' })).toBeVisible();
  await expect(link('تصاريح النقل')).toHaveCount(0);
  await link('Browser draft').click();
  await expect(routeCard.locator('li bdi')).toHaveText(routePoints);
  await expect(page.getByText(permit, { exact: true })).toBeVisible();
  await expect(page.getByText('تم الاستلام في المستودع', { exact: true })).toBeVisible();
  await link('التسليم النهائي').click();
  await page.getByLabel('المستلم النهائي').selectOption({ label: 'recipient' });
  await page.getByRole('button', { name: 'طلب التسليم' }).click();
  await expect(page.getByRole('status')).toContainText('بانتظار صرف المستودع');
  await switchAccount('user-warehouse', password!);
  await link('صرف المخزون').click();
  await link(number).click();
  await page.getByRole('button', { name: 'صرف الشحنة' }).click();
  await link('عرض رصيد المادة').click();
  await expect(page.locator('.stock-total dd')).toHaveText(['10 كغ', '10 كغ', '0 كغ']);
  await switchAccount('user-recipient', password!);
  await link(number).click();
  await page.getByRole('button', { name: 'تأكيد الاستلام' }).click();
  await expect(page.getByRole('status')).toContainText('استلمتها الجهة النهائية');
  await page.reload();
  await expect(page.getByRole('button', { name: 'تأكيد الاستلام' })).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('استلمتها الجهة النهائية');
  await page.getByText('رمز التحقق العام', { exact: true }).click();
  const qr = page.getByRole('img', { name: 'رمز QR للتحقق من الشحنة' });
  await expect(qr).toBeVisible();
  expect(await qr.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
  const verificationUrl = await link('فتح رابط التحقق').getAttribute('href');
  const visitor = await page.context().browser()!.newContext({ viewport: { width: 375, height: 800 }, locale: 'en-GB' });
  try {
    const tab = await visitor.newPage();
    await tab.goto(new URL('/', verificationUrl!).href);
    await expect(tab.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
    const input = tab.getByLabel('Verify a shipment', { exact: true });
    await input.fill('CT-');
    await input.press('Enter');
    await expect(tab.getByRole('alert')).toBeVisible();
    await input.fill(number.toLowerCase());
    await input.press('Enter');
    await expect(input).toHaveValue(number);
    await expect(tab.locator('.hero-track')).toContainText('Receipt confirmed by final recipient');
    await input.fill(verificationUrl!);
    const apiPaths: string[] = [];
    tab.on('request', req => { if (new URL(req.url()).pathname.startsWith('/api/')) apiPaths.push(new URL(req.url()).pathname); });
    await input.press('Enter');
    const form = tab.locator('.hero-track');
    await expect(form.getByText(number, { exact: true })).toBeVisible();
    await expect(form.getByText('Receipt confirmed by final recipient')).toBeVisible();
    await expect(tab).toHaveURL(/\/#home$/);
    expect(apiPaths).toEqual([new URL(verificationUrl!).pathname.replace('/verify/', '/api/public/verification/')]);
    await expect(input).toHaveValue(number);
    await input.fill('/verify/' + randomUUID());
    await expect(form.getByText(number, { exact: true })).toHaveCount(0);
    await tab.goto(verificationUrl!);
    await expect(tab.getByText(number, { exact: true })).toBeVisible();
    await tab.getByRole('button', { name: 'العربية', exact: true }).click();
    await expect(tab.getByText('أكّد المستلم النهائي الاستلام')).toBeVisible();
    await expect(tab.locator('html')).toHaveAttribute('dir', 'rtl');
    expect(await tab.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await tab.goto(new URL('/verify/' + randomUUID(), verificationUrl!).href);
    await expect(tab.getByRole('alert')).toContainText('لا توجد شحنة مسجّلة');
    await expect(tab.getByText(number, { exact: true })).toHaveCount(0);
  } finally { await visitor.close(); }
  await switchAccount('user-warehouse', password!);
  await link('المخزون').click();
  await balanceRow.getByRole('link').click();
  await expect(page.locator('.stock-total dd')).toHaveText(['0 كغ', '0 كغ', '0 كغ']);
  await ledger.getByRole('row').filter({ has: link(number), hasText: 'صرف نهائي' }).getByRole('link').click();
  await expect(page.getByRole('status')).toContainText('استلمتها الجهة النهائية');
  await switchAccount(username, userPassword);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByRole('button', { name: 'القائمة', exact: true }).click();
  await link('الملف الشخصي').click();
  await expect(page).toHaveURL(/workspace\/profile$/);
  await expect(page.getByRole('heading', { name: 'تغيير كلمة المرور' })).toBeVisible();
  await page.getByLabel('كلمة المرور الحالية', { exact: true }).fill(userPassword);
  const replacement = randomBytes(16).toString('hex');
  await page.getByLabel('كلمة المرور الجديدة', { exact: false }).fill(replacement);
  await page.getByRole('button', { name: 'تغيير كلمة المرور', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'تسجيل الدخول', exact: true })).toBeVisible();
  await page.goto('/workspace/profile');
  await expect(page.getByRole('heading', { name: 'تسجيل الدخول', exact: true })).toBeVisible();
  await page.getByLabel('الدور', { exact: true }).selectOption('owner');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(replacement);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(/workspace\/profile$/);
  await switchAccount('user-driver', password!);
  await expect(page).toHaveURL(/workspace\/fleet$/);
  await page.getByRole('button', { name: 'القائمة', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'تنقل مساحة العمل' });
  await expect(nav.getByRole('link')).toHaveCount(8);
  await expect(nav.getByRole('link', { name: 'مستشار السلامة' })).toBeVisible();
  await expect(nav.getByRole('group', { name: 'محاكاة الأسطول' }).getByRole('link')).toHaveCount(4);
  await expect(nav.getByRole('link', { name: 'الصلاحيات' })).toHaveCount(0);
  await page.goto('/workspace/customs');
  await expect(page).toHaveURL(/workspace\/fleet$/);
});

test('appearance overrides the system across the demo, sign-in and page reloads', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const picker = page.getByRole('combobox', { name: 'Appearance' });
  const root = page.locator('html');
  await expect(picker).toHaveValue('system');
  await expect(root).toHaveCSS('color-scheme', 'dark');
  const darkCanvas = await page.locator('body').evaluate((body) => getComputedStyle(body).backgroundColor);
  await picker.selectOption('light');
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('body')).not.toHaveCSS('background-color', darkCanvas);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(picker).toHaveValue('light');
  await page.reload();
  await expect(root).toHaveCSS('color-scheme', 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  await picker.selectOption('dark');
  await expect(page.locator('body')).toHaveCSS('background-color', darkCanvas);
  await page.getByRole('button', { name: 'العربية' }).click();
  await page.getByRole('combobox', { name: 'المظهر' }).selectOption('system');
  await expect(root).toHaveCSS('color-scheme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'المظهر' })).toHaveValue('system');
});

test('sign-in icon stays left of the label on the bilingual landing page', async ({ page }) => {
  await page.goto('/');
  const toggleLanguage = page.locator('.l-head [data-a="lang"]');
  await expectSessionActionStyle(page.getByRole('link', { name: 'Sign in', exact: true }));
  await toggleLanguage.click();
  const signIn = page.getByRole('link', { name: 'تسجيل الدخول', exact: true });
  await expectSessionActionStyle(signIn);
  await page.setViewportSize({ width: 375, height: 800 });
  await expectSessionActionStyle(signIn);
});

test('the public hero leads to sign-in and choosing a role keeps the form focused on login', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/#home');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Track hazardous chemical shipments across Oman');
  await expect(page.getByLabel('Verify a shipment', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose role' })).toHaveCount(0);
  expect(await page.locator('html').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('link', { name: 'Sign in' }).click();
  const roles = page.getByLabel('Role', { exact: true });
  await expect(roles).toBeVisible();
  const username = page.getByLabel('Username', { exact: true });
  expect((await roles.boundingBox())!.y).toBeLessThan((await username.boundingBox())!.y);
  await expect(roles.locator('option')).toHaveCount(11);
  await expect(roles.locator('[value=traffic]')).toHaveText('Traffic Police');
  await expect(page.getByRole('link', { name: 'Open demo' })).toHaveCount(0);
  await expect(roles.locator('[value=warehouse]')).toHaveText('Warehouse Employee');
  await expect(roles.locator('[value=recipient]')).toHaveText('Final Recipient');
  await roles.selectOption('driver');
  await expect(roles).toHaveValue('driver');
  await expect(page.getByRole('link', { name: 'Open demo' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  const arabicRoles = page.getByRole('combobox', { name: 'الدور', exact: true });
  await expect(arabicRoles.locator('[value=owner]')).toHaveText('المستورد');
  await expect(arabicRoles.locator('[value=warehouse]')).toHaveText('موظف المستودع');
  await expect(arabicRoles.locator('[value=recipient]')).toHaveText('المستلم النهائي');
  await arabicRoles.selectOption('owner');
  await expect(arabicRoles).toHaveValue('owner');
  await expect(page.getByRole('link', { name: 'فتح العرض' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'تسجيل الدخول', exact: true })).toBeVisible();
});

test('sign-in waits for the role catalog and recovers without a default selection', async ({ page }) => {
  await page.route('**/api/auth/roles', route => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto('/workspace');
  const select = page.getByLabel('Role', {exact:true});
  const signIn = page.getByRole('button', { name:'Sign in', exact:true });
  await expect(page.getByRole('alert')).toContainText('Could not load roles');
  await expect(select).toBeDisabled();
  await expect(signIn).toBeDisabled();
  await page.getByRole('button', {name:'Retry'}).click();
  await expect(select).toBeEnabled();
  await expect(select).toHaveValue('');
  await expect(signIn).toBeEnabled();
});

test('admin pages fit the viewport and button links retain their styling', async ({ page }) => {
  const admin = process.env.CHEMTRACK_TEST_ADMIN;
  const password = process.env.CHEMTRACK_TEST_PASSWORD;
  test.skip(!admin || !password, 'Requires the isolated admin fixture.');
  await page.goto('/workspace');
  await page.getByLabel('Role', { exact: true }).selectOption('admin');
  await page.getByLabel('Username', { exact: true }).fill(admin!);
  await page.getByLabel('Password', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/workspace\/accounts$/);

  const pages = [
    ['accounts', 'Accounts', 'الحسابات'],
    ['accounts/new', 'Create account', 'إضافة حساب'],
    ['organizations', 'Organizations', 'الجهات'],
    ['organizations/new', 'Create organization', 'إضافة جهة'],
    ['licenses', 'Importer licenses', 'تراخيص المستوردين'],
    ['jurisdictions', 'Customs jurisdictions', 'الاختصاص الجمركي'],
    ['traffic-areas', 'Traffic jurisdictions', 'اختصاص المرور'],
    ['fleet-links', 'Fleet links', 'ربط الأسطول'],
    ['permissions', 'Permissions', 'الصلاحيات'],
    ['profile', 'Profile', 'الملف الشخصي'],
  ];
  for (const mobile of [false, true]) {
    await page.setViewportSize({ width: mobile ? 375 : 1280, height: 800 });
    await page.getByLabel('Appearance', { exact: true }).selectOption(mobile ? 'dark' : 'light');
    if (mobile) await page.getByRole('button', { name: 'العربية' }).click();
    const header = page.locator('.workspace-header');
    const logout = header.locator('.sign-out');
    const lang = header.locator('.lang-btn');
    const theme = header.locator('ct-theme-picker label');
    const colors = await Promise.all([logout, lang, theme].map(action =>
      action.evaluate(el => getComputedStyle(el).backgroundColor)));
    expect(new Set(colors).size).toBe(3);
    let directoryHeaderStyle: string[] | undefined;
    for (const [path, english, arabic] of pages) {
      await page.goto('/workspace/' + path);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { level: 1, name: mobile ? arabic : english, exact: true })).toBeVisible();
      if (['accounts', 'organizations', 'permissions'].includes(path)) {
        const header = main.getByRole('columnheader').first();
        const style = await header.evaluate(el => {
          const css = getComputedStyle(el);
          return [css.backgroundColor, css.color, css.padding, css.fontSize, css.textAlign, css.borderBottom];
        });
        if (mobile && path === 'accounts') {
          await expect(header).toHaveCSS('font-family', /Noto Sans Arabic Variable/);
          const faces = await header.evaluate(async cell => {
            const font = getComputedStyle(cell);
            return (await document.fonts.load(font.fontWeight + ' ' + font.fontSize + ' ' + font.fontFamily, 'الحساب'))
              .map(face => [face.family, face.status]);
          });
          expect(faces).toContainEqual(['Noto Sans Arabic Variable', 'loaded']);
        }
        if (directoryHeaderStyle) expect(style).toEqual(directoryHeaderStyle);
        else directoryHeaderStyle = style;
      }
      if (path === 'accounts' || path === 'organizations') {
        const list = main.getByRole('table');
        const add = main.locator('.sheet-heading').getByRole('link');
        await expect(add).toHaveAccessibleName(path === 'accounts'
          ? (mobile ? 'إضافة حساب' : 'Create account')
          : (mobile ? 'إضافة جهة' : 'Create organization'));
        await expect(add).toHaveText('');
        await expect(add.locator('svg')).toBeVisible();
        await expect(add).toBeInViewport();
        const buttonBox = (await add.boundingBox())!;
        const listBox = (await list.boundingBox())!;
        expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(listBox.y);
      }
      if (path === 'accounts') {
        const account = main.getByRole('row').filter({ has: page.getByText('user-transport', { exact: true }) });
        const edit = account.getByRole('button', { name: mobile ? 'تعديل الصلاحيات' : 'Edit access' });
        await edit.click();
        await expect(main.getByRole('button', { name: mobile ? 'إلغاء' : 'Cancel' })).toHaveAttribute('aria-expanded', 'true');
        const roles = main.getByRole('group', { name: mobile ? 'الأدوار المعيّنة' : 'Assigned roles' });
        const carrier = roles.getByRole('checkbox', { name: mobile ? 'شركة النقل' : 'Carrier' });
        const driver = roles.getByRole('checkbox', { name: mobile ? 'السائق' : 'Driver' });
        await expect(carrier).toBeChecked();
        await expect(driver).not.toBeChecked();
        const first = (await carrier.boundingBox())!;
        const second = (await driver.boundingBox())!;
        expect(first.x).toBeCloseTo(second.x, 0);
        expect(Math.abs(first.y - second.y)).toBeGreaterThan(first.height);
        await driver.focus();
        await driver.press('Space');
        await expect(driver).toBeChecked();
        await expect(carrier).toBeChecked();
      }
      if (path === 'licenses' || path === 'jurisdictions') {
        await main.getByRole('combobox').selectOption({ index: 1 });
        await expect(main.getByRole('button')).toBeVisible();
      }
      expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      for (const action of await main.locator('a.btn').all()) {
        await expect(action).toHaveCSS('text-decoration-line', 'none');
        await action.hover();
        await expect(action).toHaveCSS('text-decoration-line', 'none');
        await action.focus();
        await expect(action).toHaveCSS('text-decoration-line', 'none');
      }
    }
  }
});

test('password visibility and the home logo work in both languages', async ({ page }) => {
  for (const arabic of [false, true]) {
    await page.goto('/workspace');
    if (arabic) await page.getByRole('button', { name: 'العربية', exact: true }).click();
    const password = page.getByLabel(arabic ? 'كلمة المرور' : 'Password', { exact: true });
    const show = page.getByRole('button', { name: arabic ? 'إظهار كلمة المرور' : 'Show password' });
    await expect(show).toHaveText('');
    await expect(show.locator('svg')).toBeVisible();
    await password.fill('sample');
    await show.press('Space');
    await expect(password).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: arabic ? 'إخفاء كلمة المرور' : 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveValue('sample');
    await page.getByRole('link', { name: arabic ? 'الصفحة الرئيسية لـ ChemTrack AI' : 'ChemTrack AI home' }).press('Enter');
    await expect(page).toHaveURL(/\/(#home)?$/);
    await expect(page.locator('.l-head')).toBeVisible();
  }
});

test('landing sign-out revokes access and updates open tabs', async ({ page, context }) => {
  const admin = process.env.CHEMTRACK_TEST_ADMIN, password = process.env.CHEMTRACK_TEST_PASSWORD;
  test.skip(!admin || !password, 'Requires the isolated admin fixture.');
  await page.goto('/workspace');
  await page.getByLabel('Role', { exact: true }).selectOption('admin');
  await page.getByLabel('Username', { exact: true }).fill(admin!);
  await page.getByLabel('Password', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/workspace\/accounts$/);

  const landing = await context.newPage();
  await landing.goto('/#home');
  await landing.setViewportSize({ width: 375, height: 800 });
  await landing.locator('.l-head [data-a="lang"]').click();
  const logout = landing.getByRole('button', { name: 'تسجيل الخروج', exact: true });
  await expectSessionActionStyle(logout);
  await logout.click();
  await expect(landing.getByRole('heading', { name: 'تسجيل الدخول', exact: true })).toBeVisible();
  await expect(page.locator('ct-sign-in')).toBeVisible();
  expect((await context.request.get('/api/me')).status()).toBe(401);

  await landing.getByRole('link', { name: 'الصفحة الرئيسية لـ ChemTrack AI' }).click();
  await expect(landing.getByRole('link', { name: 'تسجيل الدخول', exact: true })).toBeVisible();
  await expect(logout).toHaveCount(0);
  await expect(landing.getByRole('link', { name: 'مساحة العمل', exact: true })).toHaveCount(0);
});

test('fleet simulation stays isolated, drillable and responsive', async ({page}, testInfo) => {
  const user = {id:'sample', username:'fixture', organization:'ChemTrack', roles:['transport'], permissions:['fleet.demo.view']};
  await page.route('**/api/me', route => route.fulfill({ json: user }));
  const requests: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/') && !req.url().endsWith('/api/me')) requests.push(req.url());
  });
  for (const ar of [false, true]) {
    await page.setViewportSize(ar ? {width:375,height:820} : {width:1380,height:960});
    await page.goto('/workspace/monitoring');
    if (ar) {
      await page.getByLabel('Appearance', {exact:true}).selectOption('dark');
      await page.getByRole('button',{name:'العربية'}).click();
    }
    const main = page.getByRole('main');
    const inspect = async (name: string) => {
      await expect(main).toContainText(ar ? 'بيانات محاكاة' : 'Simulated data');
      expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
      if (process.env.CT_VISUAL) await page.screenshot({path:testInfo.outputPath(name + (ar ? '-ar' : '-en') + '.png'),fullPage:true});
    };
    await expect(main.locator('.truck')).toHaveCount(8);
    await inspect('overview');
    await main.getByRole('button',{name: ar?'مرتفع':'High',exact:true}).click();
    await expect(main.locator('.truck')).toHaveCount(1);
    await main.getByRole('link',{name:/TRK-02/}).click();
    await expect(main.locator('.gauge')).toHaveCount(3);
    await main.locator('.section-title a').click();
    await expect(main.locator('.gauge')).toHaveCount(12);
    await inspect('live');
    await main.locator('.section-title button').click();
    await expect(main.locator('.gauge')).toHaveCount(24);
    await page.goto('/workspace/monitoring/risk');
    await main.getByRole('button',{name:'+60'}).click();
    await expect(main.locator('.legend')).toContainText('37%');
    await inspect('risk');
    await page.goto('/workspace/monitoring/alerts');
    await expect(main.locator('.alert-row')).toHaveCount(3);
    await inspect('alerts');
  }
  expect(requests).toEqual([]);
  user.roles = ['driver'];
  user.permissions = ['trip.drive'];
  await page.route('**/api/transport/trips', route => route.fulfill({json:[]}));
  await page.goto('/workspace/monitoring/live');
  await expect(page).toHaveURL(/workspace\/trips$/);
  await expect(page.locator('a[href*="/monitoring"]')).toHaveCount(0);
});

test('guided tour uses the signed-in workspace without changing records', async ({page}, testInfo) => {
  const password = process.env.CHEMTRACK_TEST_PASSWORD;
  test.skip(!password, 'Requires isolated accounts');
  await page.goto('/workspace/tour');
  await page.getByLabel('Role', { exact: true }).selectOption('safety');
  await page.getByLabel('Username', {exact:true}).fill('user-safety');
  await page.getByLabel('Password', {exact:true}).fill(password!);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/workspace\/incidents\?tour=1$/);
  const tour = page.getByRole('region', {name:'Guided tour'});
  await expect(tour).toContainText('1 / 8');
  await expect(tour).toHaveCSS('position','fixed');
  const rect = await tour.boundingBox();
  expect(Math.abs(rect!.y + rect!.height + 14 - page.viewportSize()!.height)).toBeLessThan(2);
  expect(rect!.width).toBeLessThanOrEqual(720);
  await tour.getByRole('button',{name:'Minimize tour'}).click();
  await expect(tour.getByRole('link',{name:'Next'})).toHaveCount(0);
  await tour.getByRole('button',{name:'Expand tour'}).click();
  if (process.env.CT_VISUAL) await page.screenshot({path:testInfo.outputPath('tour-en.png'),animations:'disabled'});
  const writes: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/') && request.method() !== 'GET') writes.push(request.url());
  });
  await expect(page.getByRole('heading', {name:'Incident reports'})).toBeVisible();
  await tour.getByRole('link',{name:'Next'}).click();
  await expect(page).toHaveURL(/workspace\/reports\/safety\?tour=1$/);
  await tour.getByRole('link',{name:'Next'}).click();
  await expect(page).toHaveURL(/workspace\/monitoring\?tour=1$/);
  await expect(page.getByText('Simulated data')).toBeVisible();
  await tour.getByRole('link',{name:'Previous'}).click();
  await page.setViewportSize({width:375,height:820});
  await page.getByRole('button',{name:'العربية'}).click();
  await expect(page.getByRole('region',{name:'العرض الموجّه'})).toContainText('2 / 8');
  if (process.env.CT_VISUAL) await page.screenshot({path:testInfo.outputPath('tour-ar.png'),animations:'disabled'});
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole('link',{name:'إنهاء العرض'}).click();
  await expect(page).toHaveURL(/workspace\/reports\/safety$/);
  await expect(page.locator('ct-workspace-tour')).toHaveCount(0);
  await page.goto('/#demo');
  await expect(page).toHaveURL(/workspace\/incidents\?tour=1$/);
  const mobile = page.getByRole('region',{name:'العرض الموجّه'});
  await mobile.getByRole('button',{name:'تشغيل تلقائي'}).click();
  await expect(page).toHaveURL(/workspace\/reports\/safety\?tour=1$/, {timeout:9000});
  await mobile.getByRole('button',{name:'إيقاف مؤقت'}).click();
  await mobile.getByRole('link',{name:/8 ·/}).click();
  await expect(page).toHaveURL(/workspace\/profile\?tour=1$/);
  await mobile.getByRole('link',{name:'إعادة العرض'}).click();
  await expect(page).toHaveURL(/workspace\/incidents\?tour=1$/);
  expect(writes).toEqual([]);
});

test('all sidebar labels fit without clipping in English and Arabic', async ({page}, testInfo) => {
  // A layout-only fixture covers every navigation label without granting server permissions.
  const permissions = [
    'access.manage','shipment.read','shipment.create','customs.review','customs.permit.issue','fleet.dispatch',
    'advisor.ask','traffic.verify','trip.drive','warehouse.receive','warehouse.inventory.read','delivery.release','delivery.confirm',
    'environment.assess','incident.review','team.create','fleet.demo.view',
    'report.importer','report.fleet','report.warehouse','report.customs','report.environment','report.safety',
  ];
  await page.route('**/api/me', route => route.fulfill({json:{
    username:'layout', organization:'ChemTrack', roles:['admin'], permissions,
  }}));
  await page.goto('/workspace/profile');
  const links = page.locator('#workspace-nav a');
  await expect(links).toHaveCount(36);
  await expect(page.locator('.identity-text strong')).toHaveText('System Administrator');
  const icons = await links.locator('.nav-icon svg').evaluateAll(nodes => nodes.map(node => node.innerHTML));
  expect(icons.every(icon => icon.length > 0)).toBe(true);
  expect(new Set(icons).size).toBe(36);
  for (const ar of [false,true]) {
    if (ar) await page.getByRole('button',{name:'العربية'}).click();
    for (const width of [1280, 769, 320]) {
      await page.setViewportSize({width,height:850});
      if (width === 320 && !await links.first().isVisible()) await page.locator('.menu-toggle').click();
      await expect(links.first()).toBeVisible();
      await page.evaluate(async () => { await document.fonts.ready; });
      const clipped = await links.evaluateAll(els => els.filter(el => {
        const text = el.lastElementChild!;
        const box = text.getBoundingClientRect();
        const rail = el.closest('aside')!.getBoundingClientRect();
        return box.height > parseFloat(getComputedStyle(text).lineHeight) + 1 ||
          el.scrollWidth > el.clientWidth || box.left < rail.left || box.right > rail.right;
      }).map(el => el.textContent?.trim()));
      expect(clipped, 'width ' + width).toEqual([]);
      if (process.env.CT_VISUAL && width === 769) {
        await page.locator('aside').screenshot({path:testInfo.outputPath(ar ? 'rail-ar.png' : 'rail-en.png')});
      }
    }
  }
});

test('fleet simulation advances, pauses and respects reduced motion', async ({page}) => {
  await page.route('**/api/me', route => route.fulfill({ json: {
    id:'sample', username:'fixture', organization:'ChemTrack', roles:['transport'], permissions:['fleet.demo.view'],
  }}));
  await page.clock.install({time:new Date('2026-12-12T05:10:00Z')});
  await page.clock.pauseAt(new Date('2026-12-12T05:10:10Z'));
  await page.goto('/workspace/monitoring/live');
  const time = page.locator('.sample-time time');
  const trace = page.locator('ct-temperature-trace g').first();
  const path = trace.locator('path').last();
  await time.waitFor({state:'attached'});
  await page.clock.runFor(100);
  await expect(time).toHaveText('09:10:10');
  const initial = await path.getAttribute('d');
  const readings = await page.locator('.gauge strong').allTextContents();
  await page.clock.runFor(2000);
  await expect(time).toHaveText('09:10:12');
  await expect(path).not.toHaveAttribute('d',initial!);
  expect(await page.locator('.gauge strong').allTextContents()).not.toEqual(readings);
  await expect(trace).not.toHaveCSS('animation-name','none');
  await page.getByRole('button',{name:'Pause updates'}).click();
  await page.clock.runFor(100);
  const frozen = await path.getAttribute('d');
  const paused = await page.locator('.gauge strong').allTextContents();
  await expect(trace).toHaveCSS('animation-name','none');
  await page.clock.runFor(8000);
  await expect(time).toHaveText('09:10:12');
  await expect(path).toHaveAttribute('d',frozen!);
  expect(await page.locator('.gauge strong').allTextContents()).toEqual(paused);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.getByRole('button',{name:'Resume updates'}).click();
  await page.clock.runFor(100);
  await expect(time).toHaveText('09:10:20');
  await expect(path).not.toHaveAttribute('d',frozen!);
  await expect(trace).toHaveCSS('animation-name','none');
});

test('traffic checks use the same declaration for the QR, camera and exact number', async ({page}, testInfo) => {
  const token = process.env.CHEMTRACK_TEST_QR, number = process.env.CHEMTRACK_TEST_NUMBER;
  const password = process.env.CHEMTRACK_TEST_PASSWORD;
  test.skip(!token || !number || !password, 'Requires an isolated registered shipment');
  await page.goto('/verify/' + token);
  const link = page.url();
  await expect(page.getByText(number!, {exact:true})).toBeVisible();
  await expect(page.getByText('3082')).toHaveCount(0);
  await page.getByRole('link',{name:/Traffic Police/}).click();
  await page.getByLabel('Role', { exact: true }).selectOption('traffic');
  await page.getByLabel('Username',{exact:true}).fill('user-traffic');
  await page.getByLabel('Password',{exact:true}).fill(password!);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  const heading = page.getByRole('heading',{name:number!,exact:true});
  await expect(heading).toBeVisible();
  await expect(page).toHaveURL(/workspace\/traffic$/);
  await expect(page.locator('#workspace-nav a')).toHaveCount(2);
  await expect(page.getByText('UN 3082')).toBeVisible();
  await expect(page.locator('.records li')).toHaveCount(7);
  if (process.env.CT_VISUAL) await page.screenshot({path:testInfo.outputPath('traffic-en.png'),fullPage:true,animations:'disabled'});
  const input = page.getByLabel('Shipment number or QR link');
  await input.fill('CT-9999-99999');
  await expect(heading).toHaveCount(0);
  await input.press('Enter');
  await expect(page.getByRole('alert')).toContainText('jurisdiction');
  await input.fill('https://other.example/verify/' + token);
  await input.press('Enter');
  await expect(page.getByRole('alert')).toContainText('ChemTrack QR link');
  await input.fill(number!.toLowerCase());
  await input.press('Enter');
  await expect(heading).toBeVisible();
  await input.fill(link);
  await input.press('Enter');
  await expect(input).toHaveValue(number!);
  // Feed an actual encoded QR through a canvas stream without requiring a physical camera.
  const qr = (await import('qrcode-generator')).default(0,'M');
  qr.addData(link);
  qr.make();
  await page.evaluate(async data => {
    const image = new Image();
    image.src = data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(10);
      const timer = window.setInterval(() => {
        if (!stream.active) {
          clearInterval(timer);
          document.body.dataset.cameraStopped = 'yes';
        } else ctx.drawImage(image,0,0);
      },100);
      return stream;
    };
  },qr.createDataURL(6,24));
  await page.getByRole('button',{name:'Scan QR'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-camera-stopped','yes');
  await expect(heading).toBeVisible();
  await page.setViewportSize({width:375,height:830});
  await page.getByLabel('Appearance', {exact:true}).selectOption('dark');
  await page.getByRole('button',{name:'العربية'}).click();
  await expect(page.getByText('شهادة السائق',{exact:true})).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.CT_VISUAL) await page.screenshot({path:testInfo.outputPath('traffic-ar.png'),fullPage:true,animations:'disabled'});
});

test('AI Safety Agent ties answers to one selected source and clears on change', async ({page}, testInfo) => {
  const user = {username:'fixture',organization:'Test', roles:['driver'], permissions:['trip.drive','advisor.ask']};
  await page.route('**/api/me',r=>r.fulfill({json:user}));
  const records = [1,2].map(i => ({id:randomUUID(),shipment:'CT-2026-1000'+i, at:null}));
  await page.route('**/api/advisor',r=>r.fulfill({json:{page:'trips',records}}));
  await page.route('**/api/advisor/*',r=>{
    expect(r.request().url()).toContain(records[0].id);
    const input = r.request().postDataJSON();
    expect(Object.keys(input)).toEqual(['question']);
    return r.fulfill({json:input.question.includes('weather') ?
      {state:'unsupported',items:[]} :
      {state:'answered',checked_at:'2026-12-12T08:00:00Z',items:[{key:'status',fact:{state:'started'}}]}});
  });
  await page.goto('/workspace/safety-agent');
  const main = page.getByRole('main');
  const panel = main.locator('ct-risk-panel');
  await expect(panel.getByText('Training simulation')).toBeVisible();
  await expect(panel.locator('.truck')).toHaveCount(6);
  await expect(panel.locator('.entry')).toHaveCount(4);
  await expect(panel.locator('.bands button')).toHaveCount(4);
  await panel.getByRole('button',{name:'Pause'}).click();
  await panel.locator('.entry').nth(1).click();
  await expect(panel.locator('.finding')).toContainText('Unplanned stop');
  if (process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/risk-en.png',fullPage:true});
  await panel.locator('[data-risk="low"]').first().click();
  await expect(panel.locator('.truck')).toHaveCount(2);
  await expect(panel.locator('.entry')).toHaveCount(0);
  await panel.getByRole('button',{name:'All (6)'}).click();
  await panel.getByRole('button',{name:'Resume'}).click();
  await expect(main.getByRole('textbox')).toHaveCount(0);
  await main.getByRole('button',{name:'Ask Luna'}).click();
  await main.getByRole('button',{name:'What is the status?'}).click();
  await expect(main.getByText('In transit',{exact:true})).toBeVisible();
  await expect(main.getByRole('link',{name:/Open source/})).toHaveAttribute('href','/workspace/trips/'+records[0].id);
  await main.getByRole('textbox').fill('weather');
  await main.getByRole('textbox').press('Enter');
  await expect(main.getByText(/only answer supported/)).toBeVisible();
  await main.getByRole('combobox').selectOption(records[1].id);
  await expect(main.locator('article')).toHaveCount(0);
  await page.setViewportSize({width:375,height:812});
  await page.getByRole('button',{name:'العربية'}).click();
  await expect(main.getByText('ما وجهة الرحلة؟')).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.CT_VISUAL) await page.screenshot({path:testInfo.outputPath('advisor-ar.png'),animations:'disabled'});
  await main.getByRole('button',{name:'محاكاة المخاطر'}).click();
  await expect(panel.getByText('محاكاة تدريبية')).toBeVisible();
  await expect(panel.getByText('سجل التنبيهات')).toBeVisible();
  expect(await page.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  if(process.env.CT_VISUAL) await page.screenshot({path:'output/playwright/risk-ar.png',fullPage:true});
});
