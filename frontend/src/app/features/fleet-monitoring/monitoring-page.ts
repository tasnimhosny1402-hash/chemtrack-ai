import { TemperatureTrace } from './temperature-trace';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { WorkspacePage } from '../workspace/workspace-page';
import { monitoringPages } from '../workspace/workspace-navigation';
import { FleetSimulation, levels, recipients, type Copy, type Level, type Truck } from './fleet-simulation';

@Component({
  host: {'[class.paused]': 'simulation.paused()'},
  imports: [RouterLink, TemperatureTrace],
  providers: [FleetSimulation],
  templateUrl: './monitoring-page.html',
  styleUrl: './monitoring-page.css',
})
export class MonitoringPage extends WorkspacePage {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap);
  readonly view = this.route.snapshot.data['view'] as keyof typeof monitoringPages;
  readonly page = monitoringPages[this.view];
  readonly simulation = inject(FleetSimulation);
  readonly fleet = this.simulation.trucks;
  readonly levels = levels;
  readonly recipients = recipients;
  readonly scales: Level[] = ['normal', 'low', 'medium', 'high'];
  readonly stages: Copy[] = [
    ['Sensor reading', 'قراءة الحساس'], ['Check limits', 'مقارنة الحدود'],
    ['Assign severity', 'تحديد المستوى'], ['Identify recipients', 'تحديد المستلمين'],
  ];
  readonly minutes = [0, 15, 30, 45, 60];
  readonly focusIndex = signal(0);
  readonly filter = signal<Level | null>(null);
  readonly all = signal(false);
  readonly onTime = computed(() => this.fleet().filter(truck => truck.onTime).length);
  readonly filtered = computed(() => this.fleet().filter(truck => !this.filter() || truck.level === this.filter()));
  readonly ranked = computed(() => [...this.fleet()].sort((a, b) => b.risk - a.risk));
  readonly alerts = computed(() => this.fleet().filter(truck => truck.alertAgeSeconds !== undefined)
    .sort((a, b) => a.alertAgeSeconds! - b.alertAgeSeconds!));
  readonly predictions = computed(() => this.ranked().filter(truck => truck.forecast.length));
  readonly selected = computed(() => this.fleet().find(t => t.id === this.params()?.get('truck')));
  readonly visible = computed(() => {
    const selected = this.selected();
    return selected ? [selected] : this.all() ? this.ranked() : this.ranked().slice(0, 4);
  });

  label(pair: Copy) { return pair[this.ar() ? 1 : 0]; }
  percentage(value: number, max: number) { return Math.min(100, Math.round(100 * value / max)); }
  line(truck: Truck) {
    return [truck.risk, ...truck.forecast].map((value, i) => (i * 25) + ',' + (100 - value)).join(' ');
  }
}
