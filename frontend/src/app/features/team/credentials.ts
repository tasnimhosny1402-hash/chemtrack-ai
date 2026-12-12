import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { submitted } from '../workspace/workspace-api';
import { driverCredentials, type DriverProfile } from './team-api';
import { omanTime } from '../../shared/oman-time';

@Component({
  templateUrl: './credentials.html',
  imports: [RouterLink],
  styles: [`
    .identity {display:flex;flex-wrap:wrap;justify-content:space-between;gap:.5rem;padding:.85rem;
      border-radius:.8rem;background:var(--surface-2);border:1px solid var(--line)}
    .materials {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:.5rem}
    .materials label {display:flex;gap:.65rem;align-items:center;cursor:pointer;border:1px solid var(--line);
      padding:.7rem;border-radius:.65rem;font-size:.9rem}
    .materials label:has(:checked) {border-color:var(--blue);background:var(--blue-soft)}
    .materials input {flex:none;width:1.1rem;height:1.1rem;accent-color:var(--blue)}
  `]
})
export class CredentialsPage extends WorkspacePage implements OnInit {
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly profile = signal<DriverProfile | null>(null);
  readonly busy = signal(false);
  readonly omanTime = omanTime;

  async ngOnInit() {
    try { this.profile.set(await driverCredentials.read(this.id)); }
    catch (error) { this.session.failure(error); }
  }

  async approve(event: SubmitEvent) {
    const data = submitted(event);
    const driver = this.profile();
    if (!driver || this.busy()) return;
    this.busy.set(true);
    this.session.clearFeedback();
    try {
      await driverCredentials.approve(this.id, {
        driver_id: driver.driver_id, version: driver.version,
        license_number: String(data.get('license_number')).trim(),
        license_expiry: String(data.get('license_expiry')),
        eligibility_expiry: String(data.get('eligibility_expiry')),
        material_ids: data.getAll('material').map(String),
      });
      await this.session.router.navigateByUrl('/workspace/team');
      this.session.notify('Driver credentials saved.', 'تم اعتماد بيانات السائق.');
    } catch (error) { this.session.failure(error); }
    finally { this.busy.set(false); }
  }
}
