import { Component, input } from '@angular/core';

export interface ApprovedRoute {
  description: string;
  checkpoints: string[];
}

@Component({
  selector: 'ct-permit-route',
  template: `
    @if (route(); as approved) {
      <section>
        <strong>{{ ar() ? 'المسار المعتمد بالتصريح' : 'Approved permit route' }}</strong>
        <p dir="auto">{{ approved.description }}</p>
        @if (approved.checkpoints.length) {
          <ol [attr.aria-label]="ar() ? 'نقاط المرور المعتمدة' : 'Approved checkpoints'">
            @for (point of approved.checkpoints; track $index) {
              <li><b>{{ $index + 1 }}</b><bdi>{{ point }}</bdi></li>
            }
          </ol>
        }
      </section>
    } @else {
      <small>{{ ar() ? 'لم يُسجّل مسار معتمد في التصريح' : 'No approved route recorded on this permit' }}</small>
    }
  `,
  styles: [`
    :host {display:block;min-width:0;overflow-wrap:anywhere}
    section {padding:.85rem 1rem;background:var(--surface-2);border-inline-start:4px solid var(--teal);border-radius:var(--r-sm)}
    strong {color:var(--teal-ink);font-size:.9rem}
    p {margin:.25rem 0 0;text-align:match-parent}
    ol {list-style:none;display:flex;gap:.5rem 1rem;flex-wrap:wrap;padding:0;margin:.65rem 0 0}
    li {display:flex;gap:.4rem;align-items:baseline;font-size:.875rem;min-width:0}
    b {background:var(--teal-ink);color:var(--surface);border-radius:1rem;padding:.05rem .42rem;font-variant-numeric:tabular-nums}
    small {color:var(--ink-2)}
  `],
})
export class PermitRoute {
  readonly route = input.required<ApprovedRoute | null>();
  readonly ar = input.required<boolean>();
}
