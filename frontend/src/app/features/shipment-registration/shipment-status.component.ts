import { Component, computed, input } from '@angular/core';
import type { Shipment } from './registration-api';

export const shipmentStates = {
  draft: { tone: 'b-muted', en: 'Draft', ar: 'مسودة' },
  returned: { tone: 'b-warn', en: 'Returned for correction', ar: 'معادة للتعديل' },
  customs_approved: { tone: 'b-ok', en: 'Customs approved', ar: 'معتمدة جمركيًا' },
  pending_customs: { tone: 'b-info', en: 'Awaiting customs review', ar: 'بانتظار المراجعة الجمركية' },
} satisfies Record<Shipment['status'], { tone: string; en: string; ar: string }>;

@Component({
  selector: 'ct-shipment-status',
  template: `<span class="badge" [class]="state().tone"><i aria-hidden="true"></i>{{ ar() ? state().ar : state().en }}</span>`,
})
export class ShipmentStatusComponent {
  readonly status = input.required<Shipment['status']>();
  readonly ar = input.required<boolean>();
  protected readonly state = computed(() => shipmentStates[this.status()]);
}
