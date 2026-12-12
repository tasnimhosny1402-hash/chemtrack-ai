import { roleName } from '../../shared/role-names';
import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { Component, HostListener, output, OnInit, signal } from '@angular/core';
import { LocalizedPage, IconComponent } from '../../shared/presentation';
import { workspaceApi, ApiError, sessionChangeKey, type Identity } from '../workspace/workspace-api';
import { CarrierTripCardComponent } from './carrier-trip-card.component';
import { ImporterShipmentCardComponent } from './importer-shipment-card.component';
import { CustomsQueueCardComponent } from './customs-queue-card.component';
import { shipmentLookupKey } from '../verification/verification-link';
import { verifyShipment, type VerificationResult } from '../verification/verification-api';

@Component({
  selector: 'ct-home',
  imports: [ThemePickerComponent, IconComponent, CarrierTripCardComponent, ImporterShipmentCardComponent, CustomsQueueCardComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent extends LocalizedPage implements OnInit {
  readonly toggleLanguage = output<void>();
  readonly features = [
    { icon: 'truck', title: 'Trip tracking', description: 'When the driver shares their phone location, the carrier can follow the trip on the map.' },
    { icon: 'warehouse', title: 'Warehouse stock', description: 'Warehouse staff record receipts and releases and check the balance for each material.' },
    { icon: 'siren', title: 'Incident review', description: 'Safety officers review driver reports and can refer incidents for environmental assessment.' },
    { icon: 'qr', title: 'Public QR verification', description: 'The shipment QR shows its registration number and whether final receipt is confirmed.' },
  ];
  readonly roleName = roleName;
  readonly lifecycle = [
    { icon: 'filePlus', action: 'Submit shipment', role: 'owner' },
    { icon: 'shield', action: 'Review and issue permit', role: 'customs' },
    { icon: 'route', action: 'Assign driver', role: 'transport' },
    { icon: 'truck', action: 'Transport shipment', role: 'driver' },
    { icon: 'warehouse', action: 'Receive and release stock', role: 'warehouse' },
    { icon: 'pkgcheck', action: 'Confirm receipt', role: 'recipient' },
  ];
  readonly sessionLabel = signal('Open platform');
  readonly identity = signal<Identity | null | undefined>(undefined);
  readonly signingOut = signal(false);
  readonly logoutFailed = signal(false);
  readonly invalidLink = signal(false);
  readonly verification = signal<VerificationResult | null>(null);
  private verificationCheck = 0;
  private sessionCheck = 0;

  ngOnInit() {
    void this.refreshSession();
  }

  @HostListener('window:storage', ['$event'])
  sessionChanged(event: StorageEvent) {
    if (event.key === sessionChangeKey) void this.refreshSession();
  }

  @HostListener('window:pageshow', ['$event'])
  restored(event: PageTransitionEvent) {
    if (event.persisted) void this.refreshSession();
  }

  @HostListener('document:visibilitychange')
  async refreshSession() {
    if (this.signingOut()) return;
    const check = ++this.sessionCheck;
    this.identity.set(undefined);
    if (document.hidden) return;
    let label = 'Workspace';
    try {
      const user = await workspaceApi.me();
      if (check === this.sessionCheck) this.identity.set(user);
    } catch (error) {
      if (check === this.sessionCheck) this.identity.set(null);
      label = error instanceof ApiError && error.status === 401 ? 'Sign in' : 'Open platform';
    }
    if (check === this.sessionCheck) this.sessionLabel.set(label);
  }

  async signOut() {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.logoutFailed.set(false);
    ++this.sessionCheck;
    try {
      await workspaceApi.logout();
      this.sessionLabel.set('Sign in');
      location.replace('/workspace');
    } catch {
      this.logoutFailed.set(true);
      this.signingOut.set(false);
    }
  }

  resetVerification() {
    ++this.verificationCheck;
    this.invalidLink.set(false);
    this.verification.set(null);
  }

  async verify(event: SubmitEvent, input: HTMLInputElement) {
    event.preventDefault();
    this.resetVerification();
    const key = shipmentLookupKey(input.value);
    if (!key) {
      this.invalidLink.set(true);
      input.focus();
      return;
    }
    const check = this.verificationCheck;
    this.verification.set({ state: 'loading' });
    const result = await verifyShipment(key);
    if (check !== this.verificationCheck) return;
    if (result.state === 'ready') input.value = result.shipment.registration_number;
    this.verification.set(result);
  }
}
