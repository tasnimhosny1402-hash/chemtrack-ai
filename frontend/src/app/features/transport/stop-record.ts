import { Component, computed, effect, input, signal } from '@angular/core';
import { omanTimestamp } from '../../shared/oman-time';
import type { Detail } from './transport-api';

@Component({
  selector: 'ct-stop-record',
  template: `
    <div [class.active]="!stop().resumed_at">
      <header>
        <strong>{{ stop().resumed_at ? (ar() ? 'توقف' : 'Stop') : (ar() ? 'توقف جارٍ' : 'Stopped') }}</strong>
        <span>{{ ar() ? 'المدة' : 'Duration' }} <bdi dir="ltr">{{ duration() }}</bdi></span>
      </header>
      <bdi dir="auto">{{ stop().stop_reason }}</bdi>
      <time [attr.datetime]="stop().recorded_at">{{ ar() ? 'من' : 'From' }} <bdi>{{ timestamp(stop().recorded_at) }}</bdi></time>
      @if (stop().resumed_at; as end) {
        <time [attr.datetime]="end">{{ ar() ? 'إلى' : 'To' }} <bdi>{{ timestamp(end) }}</bdi></time>
      }
    </div>
  `,
  styles: [`
    div {display:grid;gap:.3rem;overflow-wrap:anywhere;padding:.75rem;border-radius:var(--r-sm);background:var(--surface-2)}
    .active {background:var(--amber-soft)}
    .active header {color:var(--amber-ink)}
    header {display:flex;justify-content:space-between;gap:.3rem;flex-wrap:wrap;color:var(--teal-ink)}
    header span {font-weight:600;font-variant-numeric:tabular-nums}
    time {font-size:.8125rem;color:var(--ink-2)}
  `],
})
export class StopRecord {
  readonly ar = input.required<boolean>();
  readonly stop = input.required<Detail['events'][number]>();
  readonly timestamp = omanTimestamp;
  private readonly elapsed = signal(0);
  readonly duration = computed(() => {
    const seconds = (this.stop().duration_seconds ?? 0) + this.elapsed();
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
  });
  constructor() {
    effect(cleanup => {
      this.elapsed.set(0);
      if (this.stop().resumed_at) return;
      const base = performance.now();
      const timer = setInterval(() => this.elapsed.set(Math.floor((performance.now() - base) / 1000)), 1000);
      cleanup(() => clearInterval(timer));
    });
  }
}
