import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WorkspacePage } from './workspace-page';
import { navigationFor } from './workspace-navigation';

type Page = ReturnType<typeof navigationFor>[number];
const guide: Partial<Record<Page['path'], [string, string]>> = {
  accounts: ['Check account status and assigned roles.', 'اطّلع على حالة الحسابات والأدوار الممنوحة.'],
  organizations: ['See which organizations participate in the shipment lifecycle.', 'تعرّف على الجهات المشاركة في دورة الشحنة.'],
  licenses: ['Check importer licenses and expiry dates.', 'راجع تراخيص المستوردين وتواريخ انتهائها.'],
  permissions: ['Compare active and planned permissions for each role.', 'قارن الصلاحيات المتاحة والمخططة لكل دور.'],
  shipments: ['Follow your shipments from submission to the customs decision.', 'تابع شحناتك من الإرسال إلى قرار الجمارك.'],
  traffic: ['Enter the shipment number or scan its QR to check the declaration and credentials.', 'أدخل رقم الشحنة أو امسح رمزها للتحقق من بياناتها والتراخيص.'],
  'traffic-areas': ['Limit roadside checks to the assigned shipment origins.', 'حدّد منافذ الشحنات التي يمكن لموظف المرور فحصها.'],
  customs: ['Find the shipments awaiting review in your jurisdiction.', 'تابع الشحنات التي تنتظر مراجعتك ضمن اختصاصك.'],
  permits: ['Check which approved shipments are awaiting a transport permit.', 'تعرّف على الشحنات المعتمدة التي تنتظر تصريح النقل.'],
  fleet: ['Follow assigned drivers and track active trips on the map.', 'تابع السائقين المعيّنين ومواقع الرحلات الجارية على الخريطة.'],
  trips: ['Your assigned trips include checkpoints, location sharing and incident reporting.', 'من رحلاتك المعيّنة يمكنك تسجيل نقاط المرور ومشاركة الموقع ورفع البلاغات.'],
  team: ['Check account access within your organization.', 'اطّلع على حالة حسابات فريقك.'],
  inbound: ['Find completed trips awaiting warehouse receipt.', 'تعرّف على الرحلات المكتملة التي تنتظر استلام المستودع.'],
  inventory: ['Compare stock balances with movement history.', 'قارن الأرصدة مع سجل حركات المخزون.'],
  releases: ['Follow release orders through recipient confirmation.', 'تابع أوامر الصرف حتى تأكيد المستلم.'],
  deliveries: ['Review deliveries addressed to your organization.', 'اطّلع على الشحنات الموجّهة إلى جهتك.'],
  incidents: ['Review driver reports, safety decisions and linked assessments.', 'اطّلع على إفادات السائقين وقرارات السلامة والتقييمات المرتبطة.'],
  assessments: ['See the incidents referred for environmental review.', 'تابع البلاغات المحالة للتقييم البيئي.'],
  monitoring: ['Explore eight simulated trucks separately from real trips.', 'استكشف 8 شاحنات ببيانات محاكاة منفصلة عن الرحلات الفعلية.'],
  'monitoring/live': ['Compare simulated sensor readings by truck.', 'قارن قراءات الحساسات التجريبية لكل شاحنة.'],
  'monitoring/risk': ['Choose a time on the chart to compare simulated risk scores.', 'اختر وقتًا على الرسم لمقارنة مؤشرات الخطر التجريبية.'],
  'monitoring/alerts': ['Review simulated alerts and their intended recipients.', 'راجع التنبيهات التجريبية والجهات المستهدفة.'],
  profile: ['Your profile contains your account details and password settings.', 'في ملفك الشخصي تجد بيانات الحساب وإعدادات كلمة المرور.'],
};

export function tourSteps(links: Page[]) {
  const reports: [string, string] = ['Use filters to review records within your scope.', 'استخدم عوامل التصفية لمراجعة السجلات ضمن نطاقك.'];
  return links.flatMap(link => {
    const hint = link.path.startsWith('reports/') ? reports : guide[link.path];
    return hint ? [{...link, hint}] : [];
  }).sort((a,b) => Number(a.path === 'profile') - Number(b.path === 'profile'));
}

@Component({
  selector: 'ct-workspace-tour',
  imports: [RouterLink],
  template: `
    @if (steps()[index()]; as current) {
      <section aria-live="polite" [attr.aria-label]="t('Guided tour','العرض الموجّه')">
        <div>
          <strong>{{ t('Guided tour','العرض الموجّه') }} · <bdi>{{ index()+1 }} / {{ steps().length }}</bdi></strong>
          <p>{{ t(current.hint[0], current.hint[1]) }}</p>
          <small>{{ t('Live workspace. Actions here affect your records.', 'هذه مساحة العمل الفعلية. أي إجراء تنفّذه يؤثّر في سجلاتك.') }}</small>
        </div>
        <nav>
          @if (index() > 0) {
            <a class="btn btn-sm btn-outline" [routerLink]="'/workspace/'+steps()[index()-1].path" [queryParams]="{tour:1}">{{ t('Previous','السابق') }}</a>
          }
          @if (steps()[index()+1]; as next) {
            <a class="btn btn-sm btn-primary" [routerLink]="'/workspace/'+next.path" [queryParams]="{tour:1}">{{ t('Next','التالي') }}</a>
          }
          <a class="btn btn-sm btn-ghost" [routerLink]="'/workspace/'+current.path">{{ t('End tour','إنهاء العرض') }}</a>
        </nav>
      </section>
    }
  `,
  styles: [`
    section,nav { display:flex; flex-wrap:wrap; align-items:center; gap:.6rem; }
    section { margin-bottom:1.2rem; padding:.85rem 1rem; background:var(--blue-soft); border-radius:var(--r); color:var(--ink); }
    section>div { flex:1 1 19rem; }
    strong { font-size:.86rem; color:var(--blue-ink); }
    small { color:var(--ink-2); }
    a { text-decoration:none; }
  `],
})
export class WorkspaceTour extends WorkspacePage {
  readonly links = input.required<Page[]>();
  readonly path = input.required<string>();
  readonly steps = computed(() => tourSteps(this.links()));
  readonly index = computed(() => this.steps().findIndex(step => step.path === this.path()));
}
