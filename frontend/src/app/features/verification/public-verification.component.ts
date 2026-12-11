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
  readonly ar = signal(false);
  readonly result = signal<VerificationResult>({ state: 'loading' });

  ngOnInit() {
    let arabic = navigator.language.startsWith('ar');
    try {
      const saved = localStorage.getItem('ct_lang');
      if (saved === 'ar' || saved === 'en') arabic = saved === 'ar';
    } catch { /* Use the browser language when storage is unavailable. */ }
    this.setLanguage(arabic);
    void this.load();
  }

  setLanguage(arabic: boolean) {
    this.ar.set(arabic);
    document.documentElement.lang = arabic ? 'ar' : 'en';
    document.documentElement.dir = arabic ? 'rtl' : 'ltr';
    document.title = this.t('Shipment verification', 'التحقق من الشحنة') + ' | ChemTrack AI';
    try { localStorage.setItem('ct_lang', arabic ? 'ar' : 'en'); } catch { /* Current page only. */ }
  }

  t(en: string, ar: string) { return this.ar() ? ar : en; }

  async load() {
    const token = verificationToken(location.pathname);
    this.result.set({ state: 'loading' });
    this.result.set(token ? await verifyShipment(token) : { state: 'missing' });
  }
}
