import { Component, input } from '@angular/core';
import { IconComponent } from '../../shared/presentation';
import { origins } from '../customs-review/customs-api';
import { WorkspacePage } from '../workspace/workspace-page';
import type { Entry, RegistrationDirectory } from './registration-api';

@Component({
  selector: 'ct-shipment-transport-facts',
  imports: [IconComponent],
  template: `
    <section class="record-panel">
      <h2><ct-icon aria-hidden="true" [icon]="{ name: 'pkg', size: 18 }" />{{ t('Cargo and route', 'الحمولة والمسار') }}</h2>
      <dl class="record-facts cargo-facts">
        <div><dt>{{ t('Material', 'المادة') }}</dt><dd><bdi>{{ name(material()) }}</bdi>
          @if (material(); as m) {
            <small><bdi>UN {{ m.un_number }}</bdi> · {{ t('Class', 'فئة الخطر') }} <bdi>{{ m.hazard_class }}</bdi> · <bdi>PG {{ m.packing_group }}</bdi></small>
          }</dd></div>
        <div><dt>{{ t('Quantity', 'الكمية') }}</dt><dd><bdi>{{ quantity() ?? '—' }}</bdi> {{ t('kg', 'كغ') }}</dd></div>
        <div><dt>{{ t('Origin', 'نقطة الانطلاق') }}</dt><dd>{{ originName() }}</dd></div>
        <div><dt>{{ t('Warehouse', 'المستودع') }}</dt><dd><bdi>{{ name(warehouse()) }}</bdi>
          @if (warehouse(); as w) { <small>{{ t(w.location_en, w.location_ar) }}</small> }</dd></div>
      </dl>
    </section>
    <section class="record-panel">
      <h2><ct-icon aria-hidden="true" [icon]="{ name: 'truck', size: 18 }" />{{ t('Transport details', 'تفاصيل النقل') }}</h2>
      <dl class="record-facts">
        <div><dt>{{ t('Carrier', 'شركة النقل') }}</dt><dd><bdi>{{ name(carrier()) }}</bdi></dd></div>
        <div><dt>{{ t('Vehicle', 'المركبة') }}</dt><dd><bdi>{{ name(vehicle()) }}</bdi>
          @if (vehicle(); as v) { <small><bdi>{{ v.id }}</bdi> · {{ v.capacity_kg }} {{ t('kg', 'كغ') }}</small> }</dd></div>
        <div><dt>{{ t('Driver', 'السائق') }}</dt><dd><bdi>{{ name(driver()) }}</bdi></dd></div>
      </dl>
    </section>
  `,
  styles: [':host { display: grid; gap: 1rem; min-width: 0 }'],
})
export class ShipmentTransportFacts extends WorkspacePage {
  readonly material = input.required<RegistrationDirectory['materials'][number] | undefined>();
  readonly quantity = input.required<number | string | null>();
  readonly origin = input.required<string | null>();
  readonly warehouse = input.required<RegistrationDirectory['warehouses'][number] | undefined>();
  readonly carrier = input.required<Entry | undefined>();
  readonly vehicle = input.required<RegistrationDirectory['vehicles'][number] | undefined>();
  readonly driver = input.required<Entry | undefined>();

  name(entry: Entry | undefined) { return entry ? this.t(entry.name_en, entry.name_ar) : '—'; }
  originName() {
    const key = this.origin();
    return key && Object.hasOwn(origins, key) ? origins[key as keyof typeof origins][this.ar() ? 1 : 0] : key ?? '—';
  }
}
