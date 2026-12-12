import { Component, computed, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';
import { IconComponent } from '../../shared/presentation';
import { bands, type Band, simulatedAssessments, timeOf } from './risk-simulation';

@Component({
  selector: 'ct-risk-panel',
  imports:[IconComponent],
  templateUrl:'./risk-panel.html',
  styleUrl:'./risk-panel.css',
})
export class RiskPanel {
  readonly ar = input.required<boolean>();
  readonly levels = bands;
  readonly rows = simulatedAssessments(Date.now());
  readonly totals = (Object.keys(bands) as Band[]).map(band =>
    ({band, count:this.rows.filter(row => row.band === band).length}));
  readonly filter = signal<Band | null>(null);
  readonly selected = signal(this.rows[0]);
  readonly visible = computed(() => this.rows.filter(row => !this.filter() || row.band === this.filter()));
  readonly alerts = computed(() => this.visible().filter(row => row.band !== 'low'));
  private readonly now = toSignal(interval(2000).pipe(map(() => Date.now())), {initialValue: Date.now()});
  readonly frozen = signal<number | null>(null);
  readonly sample = computed(() => this.frozen() ?? this.now());
  readonly time = computed(() => timeOf(this.sample()));
  readonly signalBars = computed(() => {
    const seed = Number(this.selected().truck.slice(-1));
    return Array.from({length: 32}, (_, i) => {
      const phase = Math.floor(this.sample()/2000) + i;
      return Math.round(48 + 20*Math.sin(phase*.68 + seed) + 15*Math.cos(phase*1.9 + seed));
    });
  });
  text(words: readonly string[]) { return words[this.ar()?1:0]; }
  choose(band:Band | null) {
    this.filter.set(band);
    this.selected.set(this.visible()[0]);
  }
  toggle() { this.frozen.set(this.frozen() === null ? this.now() : null); }
}
