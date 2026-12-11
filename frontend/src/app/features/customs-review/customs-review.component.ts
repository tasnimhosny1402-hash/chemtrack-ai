import { Component, input, OnInit, output, signal } from '@angular/core';
import { ApiError } from '../workspace/workspace-api';
import { customsApi, origins, type CustomsCase } from './customs-api';

@Component({ selector: 'ct-customs-review', templateUrl: './customs-review.component.html' })
export class CustomsReviewComponent implements OnInit {
  readonly ar = input(false);
  readonly mayApprove = input.required<boolean>();
  readonly mayReturn = input.required<boolean>();
  readonly failed = output<unknown>();
  readonly cases = signal<CustomsCase[] | null>(null);
  readonly selected = signal<CustomsCase | null>(null);
  readonly busy = signal(false);
  readonly result = signal<{ number: string; returned: boolean } | null>(null);
  readonly returning = signal(false);
  readonly reason = signal('');
  readonly stale = signal(false);
  readonly origins = origins;

  t(en: string, ar: string) {
    return this.ar() ? ar : en;
  }
  name(entry: { name_en: string; name_ar: string }) {
    return this.t(entry.name_en, entry.name_ar);
  }
  ngOnInit() {
    void this.refresh();
  }
  select(item: CustomsCase | null) {
    this.selected.set(item);
    this.returning.set(false);
    this.reason.set('');
  }
  async refresh() {
    if (this.busy()) return;
    this.busy.set(true);
    this.select(null);
    this.cases.set(null);
    this.stale.set(false);
    this.result.set(null);
    try {
      this.cases.set(await customsApi.queue());
    } catch (error) {
      this.failed.emit(error);
    } finally {
      this.busy.set(false);
    }
  }
  async decide(item: CustomsCase, returnReason?: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.result.set(null);
    try {
      if (returnReason === undefined) await customsApi.approve(item);
      else await customsApi.returnForCorrection(item, returnReason.trim());
      this.result.set({ number: item.registration_number, returned: returnReason !== undefined });
      this.select(null);
      this.cases.update(rows => rows?.filter(row => row.id !== item.id) ?? []);
    } catch (error) {
      if (error instanceof ApiError && [404, 409].includes(error.status)) {
        this.select(null);
        this.cases.set(null);
        this.stale.set(true);
      } else this.failed.emit(error);
    } finally {
      this.busy.set(false);
    }
  }
}
