import { PermitRoute } from '../../shared/permit-route';
import { IconComponent } from '../../shared/presentation';
import { ShipmentTransportFacts } from './shipment-transport-facts';
import { RefreshButton } from '../../shared/refresh-button';
import { VerificationQrComponent } from '../verification/verification-qr.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WarehouseReceiptComponent } from '../receiving/receipt.component';
import { WorkspacePage } from '../workspace/workspace-page';
import { ShipmentStatusComponent } from './shipment-status.component';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ApiError } from '../workspace/workspace-api';
import {
  registrationApi,
  type Entry,
  type Fields,
  type Shipment,
  type RegistrationDirectory,
} from './registration-api';

const FIELD_LABELS: Record<keyof Fields | 'importer_license', [string, string]> = {
  material_id: ['Material', 'المادة'],
  quantity_kg: ['Quantity (kg)', 'الكمية (كغ)'],
  origin: ['Origin', 'نقطة الانطلاق'],
  warehouse_id: ['Warehouse', 'المستودع'],
  carrier_id: ['Carrier', 'شركة النقل'],
  vehicle_id: ['Vehicle', 'المركبة'],
  driver_id: ['Driver', 'السائق'],
  importer_license: ['Importer license', 'ترخيص المستورد'],
};
const FIELD_ERRORS: Record<string, [string, string]> = {
  required: ['Choose a value.', 'أدخل قيمة.'],
  unknown: ['Unknown registry entry.', 'السجل غير معروف.'],
  expired: ['The recorded credential has expired.', 'انتهت صلاحية الوثيقة المسجلة.'],
  missing_license: [
    'Ask an administrator to record the importer license.',
    'اطلب من مدير النظام تسجيل ترخيص المستورد.',
  ],
  incompatible: ['The warehouse does not accept this material class.', 'المستودع غير مرخص لفئة هذه المادة.'],
  carrier_mismatch: ['Select an entry belonging to this carrier.', 'اختر سجلًا تابعًا لشركة النقل المحددة.'],
  capacity: ['Quantity exceeds the vehicle capacity.', 'تتجاوز الكمية سعة المركبة.'],
  invalid: ['Enter a valid value.', 'أدخل قيمة صحيحة.'],
};

@Component({
  selector: 'ct-shipment-registration',
  imports: [PermitRoute, IconComponent, ShipmentTransportFacts, RefreshButton, VerificationQrComponent, RouterLink, ShipmentStatusComponent, WarehouseReceiptComponent],
  templateUrl: './shipment-registration.component.html',
  styleUrl: './shipment-registration.component.css',
})
export class ShipmentRegistrationComponent extends WorkspacePage implements OnInit {
  readonly route = inject(ActivatedRoute);
  readonly directory = signal<RegistrationDirectory | null>(null);

  readonly current = signal<Shipment | null>(null);
  readonly fields = signal<Fields | null>(null);
  readonly dirty = signal(false);
  readonly busy = signal(false);
  readonly conflict = signal(false);
  readonly errors = signal<[string, string][]>([]);
  readonly material = computed(() =>
    this.directory()?.materials.find((x) => x.id === this.fields()?.material_id),
  );
  readonly warehouse = computed(() =>
    this.directory()?.warehouses.find((x) => x.id === this.fields()?.warehouse_id),
  );
  readonly vehicles = computed(
    () => this.directory()?.vehicles.filter((x) => x.carrier_id === this.fields()?.carrier_id) ?? [],
  );
  readonly drivers = computed(
    () => this.directory()?.drivers.filter((x) => x.carrier_id === this.fields()?.carrier_id) ?? [],
  );
  readonly carrierEntry = computed(() => this.directory()?.carriers.find(x => x.id === this.fields()?.carrier_id));
  readonly vehicleEntry = computed(() => this.directory()?.vehicles.find(x => x.id === this.fields()?.vehicle_id));
  readonly driverEntry = computed(() => this.directory()?.drivers.find(x => x.id === this.fields()?.driver_id));
  editable(row: Shipment) {
    return row.status === 'draft' || row.status === 'returned';
  }
  label(key: string) {
    const pair = FIELD_LABELS[key as keyof typeof FIELD_LABELS];
    return pair ? this.t(...pair) : key;
  }
  explain(code: string) {
    return this.t(...(FIELD_ERRORS[code] ?? FIELD_ERRORS['invalid']));
  }
  name(option: Entry) {
    return this.ar() ? option.name_ar : option.name_en;
  }
  permitted(permission: string) {
    return this.session.user()?.permissions.includes('shipment.' + permission);
  }
  ngOnInit() {
    void this.refresh();
  }
  private async run(work: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.errors.set([]);
    try {
      await work();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) this.conflict.set(true);
      else if (e instanceof ApiError && Object.keys(e.fields).length)
        this.errors.set(Object.entries(e.fields));
      else this.session.failure(e);
    } finally {
      this.busy.set(false);
    }
  }
  refresh() {
    return this.run(async () => {
      const id = this.route.snapshot.paramMap.get('id')!;
      const [record, directory] = await Promise.all([registrationApi.read(id), registrationApi.directory()]);
      this.directory.set(directory);
      this.open(record);
    });
  }
  open(row: Shipment | null) {
    this.current.set(row);
    this.conflict.set(false);
    this.dirty.set(false);
    this.errors.set([]);
    this.fields.set(
      row
        ? {
            material_id: row.material_id,
            quantity_kg: row.quantity_kg,
            origin: row.origin,
            warehouse_id: row.warehouse_id,
            carrier_id: row.carrier_id,
            vehicle_id: row.vehicle_id,
            driver_id: row.driver_id,
          }
        : null,
    );
  }
  change<K extends keyof Fields>(key: K, value: Fields[K]) {
    const fields = this.fields();
    if (!fields) return;
    const next = { ...fields, [key]: value };
    if (key === 'carrier_id') {
      next.driver_id = null;
      next.vehicle_id = null;
    }
    this.fields.set(next);
    this.dirty.set(true);
    this.errors.set([]);
  }
  save() {
    const row = this.current(),
      fields = this.fields();
    if (!row || !fields) return;
    return this.run(async () => this.open(await registrationApi.save(row.id, row.version, fields)));
  }
  submit() {
    const row = this.current();
    if (!row || this.dirty()) return;
    return this.run(async () => this.open(await registrationApi.submit(row.id, row.version)));
  }
}
