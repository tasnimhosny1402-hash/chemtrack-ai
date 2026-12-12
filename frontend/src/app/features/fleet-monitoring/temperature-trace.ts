import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'ct-temperature-trace',
  host: { '[class.paused]': 'paused()' },
  template: `
    <small>{{ ar() ? 'الحرارة · 40 ث' : 'Temp · 40s' }}</small>
    <div class="trace" dir="ltr" aria-hidden="true">
      @for (points of [path()]; track points) {
        <svg viewBox="0 0 100 28" preserveAspectRatio="none">
          <g>
            <path [attr.d]="points + ' V28 H-5 Z'" fill="currentColor" opacity=".1" />
            <path [attr.d]="points" stroke="currentColor" stroke-width="1.8"
              stroke-linejoin="round" fill="none" vector-effect="non-scaling-stroke" />
          </g>
        </svg>
        <i [style.top.px]="tip()" [style.--previous]="previous() + 'px'"></i>
      }
    </div>
  `,
  styles: `
    :host { display:flex; align-items:center; gap:.75rem; margin:.5rem 0; color:var(--tone); }
    small { font-size:.74rem; white-space:nowrap; font-weight:600; }
    .trace { position:relative; flex:1; margin-right:4px; height:28px; }
    svg { width:100%; height:100%; display:block; overflow:hidden; }
    i { position:absolute; right:-3px; width:6px; height:6px; margin-top:-3px; border-radius:50%;
        background:currentColor; box-shadow:0 0 0 3px color-mix(in srgb,currentColor 16%,transparent); }
    @keyframes advance { from { transform:translateX(5%); } to { transform:translateX(0); } }
    @keyframes follow { from { top:var(--previous); } }
    @media (prefers-reduced-motion:no-preference) {
      :host(:not(.paused)) g { animation:advance 1.5s linear; }
      :host(:not(.paused)) i { animation:follow 1.5s linear; }
    }
  `,
})
export class TemperatureTrace {
  readonly history = input.required<number[]>();
  readonly paused = input.required<boolean>();
  readonly ar = input.required<boolean>();
  readonly path = computed(() => 'M' + this.history().map((value, i) => (i - 1) * 5 + ',' + this.y(value)).join(' '));
  readonly tip = computed(() => this.y(this.history().at(-1)!));
  readonly previous = computed(() => this.y(this.history().at(-2)!));
  private y(value: number) { return 14 - value * 2; }
}
