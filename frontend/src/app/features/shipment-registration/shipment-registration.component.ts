import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { ApiError, type Identity, submitted } from '../workspace/workspace-api';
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

@Component({ selector: 'ct-shipment-registration', templateUrl: './shipment-registration.component.html', styleUrl: './shipment-registration.component.css' })
export class ShipmentRegistrationComponent implements OnInit {
  readonly user = input.required<Identity>();
  readonly ar = input(false);
  readonly failed = output<unknown>();
  readonly directory = signal<RegistrationDirectory | null>(null);
  readonly rows = signal<Shipment[]>([]);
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
  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }
  editable(row: Shipment) {
    return row.status === 'draft' || row.status === 'returned';
  }
  statusLabel(status: Shipment['status']) {
    switch (status) {
      case 'draft': return this.t('Draft', 'مسودة');
      case 'returned': return this.t('Returned for correction', 'معادة للتعديل');
      case 'customs_approved': return this.t('Customs approved', 'معتمدة جمركيًا');
      case 'pending_customs': return this.t('Awaiting customs review', 'بانتظار المراجعة الجمركية');
    }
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
    return this.user().permissions.includes('shipment.' + permission);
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
      else this.failed.emit(e);
    } finally {
      this.busy.set(false);
    }
  }
  refresh() {
    return this.run(async () => {
      const [rows, directory] = await Promise.all([registrationApi.list(), registrationApi.directory()]);
      this.rows.set(rows);
      this.directory.set(directory);
      this.open(rows.find((r) => r.id === this.current()?.id) ?? null);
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
  create(e: SubmitEvent) {
    const form = e.currentTarget as HTMLFormElement;
    const data = submitted(e);
    return this.run(async () => {
      const row = await registrationApi.create(String(data.get('reference')));
      this.rows.update((rows) => [row, ...rows]);
      this.open(row);
      form.reset();
    });
  }
  save() {
    const row = this.current(),
      fields = this.fields();
    if (!row || !fields) return;
    return this.run(async () => this.replace(await registrationApi.save(row.id, row.version, fields)));
  }
  submit() {
    const row = this.current();
    if (!row || this.dirty()) return;
    return this.run(async () => this.replace(await registrationApi.submit(row.id, row.version)));
  }
  private replace(row: Shipment) {
    this.rows.update((rows) => rows.map((r) => (r.id === row.id ? row : r)));
    this.open(row);
  }
}
