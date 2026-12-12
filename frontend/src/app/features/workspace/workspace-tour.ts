import { Component, computed, effect, ElementRef, HostListener, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/presentation';
import { roleName } from './labels';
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
  'safety-agent': ['Explore simulated alerts or ask Luna about a record in your scope.', 'استعرض التنبيهات التجريبية أو اسأل Luna عن سجل ضمن صلاحياتك.'],
  profile: ['Your profile contains your account details and password settings.', 'في ملفك الشخصي تجد بيانات الحساب وإعدادات كلمة المرور.'],
};

export function tourSteps(links: Page[]) {
  const reports: [string, string] = ['Use filters to review records within your scope.', 'استخدم عوامل التصفية لمراجعة السجلات ضمن نطاقك.'];
  const position = (page: Page) => page.path === 'profile' ? 2 : page.path === 'safety-agent' ? 1 : 0;
  return links.flatMap(link => {
    const hint = link.path.startsWith('reports/') ? reports : guide[link.path];
    return hint ? [{...link, hint}] : [];
  }).sort((a,b) => position(a) - position(b));
}

@Component({
  selector: 'ct-workspace-tour',
  imports: [RouterLink, IconComponent],
  templateUrl: './workspace-tour.html',
  styleUrl: './workspace-tour.css',
  host: { '[style.height.px]': 'space()' },
})
export class WorkspaceTour extends WorkspacePage {
  readonly links = input.required<Page[]>();
  readonly path = input.required<string>();
  readonly steps = computed(() => tourSteps(this.links()));
  readonly index = computed(() => this.steps().findIndex(step => step.path === this.path()));
  readonly role = computed(() => roleName(this.session.user()?.roles[0] ?? '', this.ar()));
  readonly small = signal(false);
  readonly running = signal(false);
  readonly space = signal(0);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  constructor() {
    super();
    effect(cleanup => {
      const element = this.panel()?.nativeElement;
      if (!element) return this.space.set(0);
      const observer = new ResizeObserver(() => this.space.set(element.offsetHeight + 22));
      observer.observe(element);
      cleanup(() => observer.disconnect());
    });
    effect(cleanup => {
      if (!this.running()) return;
      const next = this.steps()[this.index()+1];
      if (!next) return this.running.set(false);
      const timer = window.setTimeout(async () => {
        const moved = await this.session.router.navigate(['/workspace/' + next.path], {queryParams:{tour:1}});
        if (!moved) this.running.set(false);
      },5200);
      cleanup(() => window.clearTimeout(timer));
    });
  }

  @HostListener('document:visibilitychange')
  @HostListener('document:input')
  pause() { this.running.set(false); }

  minimize() {
    this.pause();
    this.small.update(value => !value);
  }
}
