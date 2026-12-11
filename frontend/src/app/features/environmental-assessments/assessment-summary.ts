import { Component, input } from '@angular/core';
import { WorkspacePage } from '../workspace/workspace-page';
import { omanTime } from '../../shared/oman-time';
import { outcomes, type Assessment } from './environment-api';

@Component({
  selector: 'ct-assessment-summary',
  styleUrl: '../trip-incidents/review.css',
  template: `
    <div class="review-panel">
      <div><h3>{{ t('Assessment result', 'نتيجة التقييم') }}</h3>
        <strong>{{ outcomes[assessment().outcome][ar() ? 1 : 0] }}</strong></div>
      <div><h3>{{ t('Findings', 'ملاحظات التقييم') }}</h3><p dir="auto" class="decision-note">{{ assessment().findings }}</p></div>
      <dl class="review-facts">
        <div><dt>{{ t('Environmental reviewer', 'المراجع البيئي') }}</dt><dd><bdi>{{ assessment().reviewer }}</bdi></dd></div>
        <div><dt>{{ t('Recorded at · Oman', 'وقت التسجيل بتوقيت عُمان') }}</dt><dd><time [attr.datetime]="assessment().recorded_at">{{ time(assessment().recorded_at, ar()) }}</time></dd></div>
      </dl>
    </div>`,
  styles: ['.review-panel {padding: 0}']
})
export class AssessmentSummary extends WorkspacePage {
  readonly assessment = input.required<Assessment>();
  readonly outcomes = outcomes;
  readonly time = omanTime;
}
