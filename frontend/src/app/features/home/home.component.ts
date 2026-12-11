import { ThemePickerComponent } from '../../shared/theme-picker.component';
import { Component, HostListener, input, OnInit, signal } from '@angular/core';
import { LocalizedPage, FragmentDirective, IconComponent } from '../../shared/presentation';
import type { HomeModel } from '@chemtrack/demo';
import { workspaceApi, ApiError } from '../workspace/workspace-api';
import { localVerificationPath } from '../verification/verification-link';

@Component({
  selector: 'ct-home',
  imports: [ThemePickerComponent, FragmentDirective, IconComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent extends LocalizedPage implements OnInit {
  readonly model = input.required<HomeModel>();
  readonly features = [
    { icon: 'truck', title: 'Trip tracking', description: 'When the driver shares their phone location, the carrier can follow the trip on the map.' },
    { icon: 'warehouse', title: 'Warehouse stock', description: 'Warehouse staff record receipts and releases and check the balance for each material.' },
    { icon: 'siren', title: 'Incident review', description: 'Safety officers review driver reports and can refer incidents for environmental assessment.' },
    { icon: 'qr', title: 'Public QR verification', description: 'The shipment QR shows its registration number and whether final receipt is confirmed.' },
  ];
  readonly lifecycle = [
    { icon: 'filePlus', action: 'Submit shipment', role: 'Importer' },
    { icon: 'shield', action: 'Review and issue permit', role: 'Customs officer' },
    { icon: 'route', action: 'Assign driver', role: 'Carrier' },
    { icon: 'truck', action: 'Transport shipment', role: 'Driver' },
    { icon: 'warehouse', action: 'Receive and release stock', role: 'Warehouse staff' },
    { icon: 'pkgcheck', action: 'Confirm receipt', role: 'Final recipient' },
  ];
  readonly sessionLabel = signal('Open platform');
  readonly invalidLink = signal(false);
  private sessionCheck = 0;

  ngOnInit() {
    void this.refreshSession();
  }

  @HostListener('window:pageshow')
  @HostListener('document:visibilitychange')
  async refreshSession() {
    if (document.hidden) return;
    const check = ++this.sessionCheck;
    let label = 'Workspace';
    try {
      await workspaceApi.me();
    } catch (error) {
      label = error instanceof ApiError && error.status === 401 ? 'Sign in' : 'Open platform';
    }
    if (check === this.sessionCheck) this.sessionLabel.set(label);
  }

  verify(event: SubmitEvent, input: HTMLInputElement) {
    event.preventDefault();
    const path = localVerificationPath(input.value);
    if (path) {
      location.assign(path);
    } else {
      this.invalidLink.set(true);
      input.focus();
    }
  }
}
