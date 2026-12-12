import { Component, computed, input, output, signal } from '@angular/core';
import type { DepartureChecklist } from './transport-api';

const labels = {
  rested: ['I am rested and ready to drive', 'أخذت قسطًا كافيًا من الراحة'],
  vehicle_checked: ['I checked the vehicle', 'فحصت المركبة'],
  load_secured: ['I checked that the load is secure', 'تأكدت من تثبيت الحمولة'],
  documents_match: ['I matched the documents to the shipment', 'طابقت المستندات مع الشحنة'],
} satisfies Record<keyof DepartureChecklist, [string, string]>;

@Component({
  selector: 'ct-departure-checklist',
  template: `
    @if (record(); as saved) {
      <details>
        <summary>{{ title() }} · <bdi>{{ count() }}/{{ items.length }}</bdi></summary>
        @for (key of items; track key) {
          @if (saved[key]) { <span>✓ {{ label(key) }}</span> }
        }
      </details>
    } @else {
      <fieldset [disabled]="busy()">
        <legend>{{ title() }} <bdi aria-live="polite">{{ count() }}/{{ items.length }}</bdi></legend>
        @for (key of items; track key) {
          <label>
            <input #box type="checkbox" [checked]="answers()[key]" (change)="set(key, box.checked)">
            {{ label(key) }}
          </label>
        }
        <button type="button" class="btn btn-primary" [disabled]="busy() || count() !== items.length"
                (click)="start.emit(answers())">{{ ar() ? 'بدء الرحلة' : 'Start trip' }}</button>
      </fieldset>
    }
  `,
  styles: [`
    fieldset {margin:0;min-width:0;border:0;padding:0;display:grid;gap:.4rem}
    legend {width:100%;padding:0;margin-block-end:.65rem;color:var(--ink);font-weight:700}
    bdi {font-variant-numeric:tabular-nums}
    legend bdi {float:inline-end;border-radius:1rem;padding:.1rem .65rem;font-size:.875rem;
      background:var(--teal-soft);color:var(--teal-ink)}
    label {display:flex;gap:.7rem;align-items:center;padding:.55rem .8rem;min-height:2.75rem;
      border:1px solid var(--line);border-radius:var(--r-sm);cursor:pointer;font-size:.94rem}
    label:has(:checked) {background:var(--teal-soft);color:var(--teal-ink);border-color:var(--teal)}
    input {width:1.15rem;height:1.15rem;accent-color:var(--teal);flex:none}
    button {margin-block-start:.45rem;min-height:2.75rem}
    summary {cursor:pointer;color:var(--teal-ink);font-weight:600;padding-block:.25rem}
    details span {display:block;font-size:.875rem;padding-block:.15rem}
  `],
})
export class DepartureChecklistComponent {
  readonly ar = input.required<boolean>();
  readonly busy = input(false);
  readonly record = input<DepartureChecklist>();
  readonly start = output<DepartureChecklist>();
  readonly items = Object.keys(labels) as (keyof DepartureChecklist)[];
  readonly title = computed(() => this.ar() ? 'فحص قبل الانطلاق' : 'Pre-trip check');
  readonly answers = signal<DepartureChecklist>({
    rested: false, vehicle_checked: false, load_secured: false, documents_match: false,
  });
  readonly count = computed(() => this.items.filter(key => (this.record() ?? this.answers())[key]).length);
  label(key: keyof DepartureChecklist) { return labels[key][this.ar() ? 1 : 0]; }
  set(key: keyof DepartureChecklist, value: boolean) {
    this.answers.update(current => ({ ...current, [key]: value }));
  }
}
