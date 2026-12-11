import { Component, computed, input } from '@angular/core';
import qrcode from 'qrcode-generator';

@Component({
  selector: 'ct-verification-qr',
  template: `
    <details>
      <summary>{{ ar() ? 'رمز التحقق العام' : 'Public verification QR' }}</summary>
      <div class="qr-content">
        <img [src]="image()" [alt]="ar() ? 'رمز QR للتحقق من الشحنة' : 'Shipment verification QR code'" />
        <a class="btn btn-outline" [href]="url()">{{ ar() ? 'فتح رابط التحقق' : 'Open verification link' }}</a>
      </div>
    </details>
  `,
  styles: [`
    details { border-block-start: 1px solid var(--line); padding-block-start: .65rem; }
    summary { cursor: pointer; font-weight: 600; color: var(--blue-ink); padding-block: .35rem; }
    .qr-content { display: flex; align-items: center; flex-wrap: wrap; gap: 1rem; margin-block-start: .65rem; }
    img { display: block; max-width: 100%; height: auto; image-rendering: pixelated; }
  `],
})
export class VerificationQrComponent {
  readonly ar = input.required<boolean>();
  readonly token = input.required<string>();
  readonly url = computed(() => new URL('/verify/' + encodeURIComponent(this.token()), location.origin).href);
  readonly image = computed(() => {
    const code = qrcode(0, 'M');
    code.addData(this.url());
    code.make();
    return code.createDataURL(4, 16);
  });
}
