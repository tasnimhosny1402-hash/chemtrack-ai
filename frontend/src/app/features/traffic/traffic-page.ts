import { PermitRoute } from '../../shared/permit-route';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { IconComponent } from '../../shared/presentation';
import { omanTime } from '../../shared/oman-time';
import { origins } from '../customs-review/customs-api';
import { WorkspacePage } from '../workspace/workspace-page';
import { ApiError } from '../workspace/workspace-api';
import { shipmentLookupKey } from '../verification/verification-link';
import { QrCamera } from './qr-camera';
import { verifyTraffic, type Inspection, type Label } from './traffic-api';

@Component({
  imports: [PermitRoute, IconComponent, QrCamera],
  templateUrl: './traffic-page.html',
  styleUrl: './traffic-page.css',
})
export class TrafficPage extends WorkspacePage {
  readonly camera = signal(false);
  readonly busy = signal(false);
  readonly entry = signal('');
  readonly result = signal<Inspection | null>(null);
  readonly problem = signal<'invalid' | 'missing' | 'camera' | 'error' | null>(null);
  readonly origins = origins;
  readonly omanTime = omanTime;
  readonly documentNames = {
    vehicle:['Vehicle registration','تسجيل المركبة'], driver:['Driver certificate','شهادة السائق'],
    license:['Driving license','رخصة القيادة'], eligibility:['Material eligibility','أهلية نقل المادة'],
    carrier:['Carrier license','ترخيص الناقل'], importer:['Importer license','ترخيص المستورد'],
    warehouse:['Warehouse license','ترخيص المستودع'],
  } as const;
  readonly keys = Object.keys(this.documentNames) as (keyof typeof this.documentNames)[];
  readonly statuses = {
    pending_customs:['Awaiting customs review','بانتظار الجمارك'], returned:['Returned for correction','معادة للتعديل'],
    customs_approved:['Customs approved','معتمدة جمركيًا'], assigned:['Assigned','مُسندة'],
    started:['In transit','قيد النقل'], completed:['Trip complete','انتهت الرحلة'],
    received:['At warehouse','في المستودع'], delivered:['Delivered','تم التسليم'],
    expired:['Expired','منتهٍ'], current:['Current','ساري'], missing:['Unavailable','غير متوفر'],
  };
  readonly errors = {
    invalid:['Enter a shipment number or a ChemTrack QR link.', 'أدخل رقم الشحنة أو رابط رمز التحقق من هذا النظام.'],
    missing:['No shipment available in your jurisdiction.', 'لم يُعثر على شحنة متاحة ضمن اختصاصك.'],
    camera:['Camera unavailable. Enter the number or paste the QR link.', 'الكاميرا غير متاحة. أدخل الرقم أو الصق رابط التحقق.'],
    error:['Check failed. Try again.', 'تعذّر التحقق. حاول مجددًا.'],
  };

  constructor() {
    super();
    const token = inject(ActivatedRoute).snapshot.fragment;
    if (token) {
      history.replaceState(history.state, '', location.pathname + location.search);
      void this.check('/verify/' + token);
    }
  }

  label(value: Label) { return this.ar() ? value.ar : value.en; }
  text(value: readonly string[]) { return value[this.ar() ? 1 : 0]; }
  quantity(value: string) { return Number(value).toLocaleString('en-GB', {maximumFractionDigits:3}); }
  clear(value = '') {
    this.entry.set(value);
    this.problem.set(null);
    this.result.set(null);
  }

  async check(value: string) {
    if (this.busy()) return;
    this.camera.set(false);
    const key = shipmentLookupKey(value);
    this.clear(key?.startsWith('CT-') ? key : '');
    if (!key) return this.problem.set('invalid');
    this.busy.set(true);
    try {
      const record = await verifyTraffic(key);
      this.entry.set(record.registration_number);
      this.result.set(record);
    } catch (error) {
      if (error instanceof ApiError && [401,403].includes(error.status)) this.session.failure(error);
      else this.problem.set(error instanceof ApiError && error.status === 404 ? 'missing' : 'error');
    } finally {
      this.busy.set(false);
    }
  }
}
