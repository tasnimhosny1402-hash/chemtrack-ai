import { applyLanguage, readLanguage } from '../../shared/language-preference';
import { Component, OnInit, signal } from '@angular/core';
import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { verificationToken } from './verification-link';
import { verifyShipment, type VerificationResult } from './verification-api';

@Component({
  selector: 'chemtrack-root',
  imports: [ThemePickerComponent],
  templateUrl: './public-verification.html',
  styleUrl: './public-verification.css',
})
export class PublicVerificationPage implements OnInit {
  readonly token = verificationToken(location.pathname);
  readonly ar = signal(false);
  readonly result = signal<VerificationResult>({ state: 'loading' });

  ngOnInit() {
    this.setLanguage(readLanguage() === 'ar');
    void this.load();
  }

  setLanguage(arabic: boolean) {
    this.ar.set(arabic);
    applyLanguage(arabic ? 'ar' : 'en');
    document.title = this.t('Shipment verification', 'التحقق من الشحنة') + ' | ChemTrack AI';
  }

  t(en: string, ar: string) { return this.ar() ? ar : en; }

  async load() {
    const token = this.token;
    this.result.set({ state: 'loading' });
    this.result.set(token ? await verifyShipment(token) : { state: 'missing' });
  }
}
