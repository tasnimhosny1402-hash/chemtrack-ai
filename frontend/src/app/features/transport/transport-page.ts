import { inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { WorkspacePage } from '../workspace/workspace-page';
import { origins } from '../customs-review/customs-api';
import { states, type TransportView } from './transport-api';

export abstract class TransportPage extends WorkspacePage {
  readonly route = inject(ActivatedRoute);
  readonly view: TransportView = this.route.snapshot.data['permission'] === 'fleet.dispatch' ? 'fleet' : 'trips';
  readonly states = states;
  readonly origins = origins;
  readonly busy = signal(false);
  title() { return this.view === 'fleet' ? this.t('Fleet shipments', 'شحنات الأسطول') : this.t('My trips', 'رحلاتي'); }
}
