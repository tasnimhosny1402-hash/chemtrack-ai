import { omanTime } from '../../shared/oman-time';
import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'ct-warehouse-receipt',
  template: `<div class="notice ok">
    <strong>{{ ar() ? 'تم الاستلام في المستودع' : 'Received at warehouse' }}</strong> ·
    <time [attr.datetime]="at()">{{ localTime() }}</time> {{ ar() ? 'بتوقيت عُمان' : 'Oman time' }}
  </div>`,
})
export class WarehouseReceiptComponent {
  readonly at = input.required<string>();
  readonly ar = input.required<boolean>();
  readonly localTime = computed(() => omanTime(this.at(), this.ar()));
}
