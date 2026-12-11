import { IconComponent } from '../../shared/presentation';
import { ShipmentStatusComponent } from '../shipment-registration/shipment-status.component';
import { ShipmentTransportFacts } from '../shipment-registration/shipment-transport-facts';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { ApiError } from '../workspace/workspace-api';
import { customsApi, type CustomsCase } from './customs-api';

@Component({ imports: [RouterLink, IconComponent, ShipmentStatusComponent, ShipmentTransportFacts], templateUrl: './customs-case.component.html' })
export class CustomsCasePage extends WorkspacePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly selected = signal<CustomsCase | null>(null);
  readonly reason = signal('');
  readonly returning = signal(false);
  readonly busy = signal(false);
  mayApprove() {
    return this.session.user()?.permissions.includes('customs.approve');
  }
  mayReturn() {
    return this.session.user()?.permissions.includes('customs.return');
  }
  async ngOnInit() {
    try {
      this.selected.set(await customsApi.read(this.route.snapshot.paramMap.get('id')!));
    } catch (error) {
      await this.failure(error);
    }
  }
  private async failure(error: unknown) {
    if (error instanceof ApiError && [404, 409].includes(error.status)) {
      await this.session.router.navigateByUrl('/workspace/customs', { replaceUrl: true });
      this.session.notify(
        'This case is no longer available for review.',
        'لم يعد هذا الملف متاحًا للمراجعة.',
      );
    } else this.session.failure(error);
  }
  async decide(item: CustomsCase, returnReason?: string) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      if (returnReason === undefined) await customsApi.approve(item);
      else await customsApi.returnForCorrection(item, returnReason.trim());
      await this.session.router.navigateByUrl('/workspace/customs');
      const number = item.registration_number;
      if (returnReason === undefined)
        this.session.notify('Customs approved shipment ' + number, 'تم الاعتماد الجمركي للشحنة ' + number);
      else this.session.notify('Returned for correction ' + number, 'أُعيدت للتعديل ' + number);
    } catch (error) {
      await this.failure(error);
    } finally {
      this.busy.set(false);
    }
  }
}
