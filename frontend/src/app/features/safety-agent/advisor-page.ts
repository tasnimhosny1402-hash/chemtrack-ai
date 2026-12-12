import { RiskPanel } from './risk-panel';
import { Component, computed, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { omanTime } from '../../shared/oman-time';
import { IconComponent } from '../../shared/presentation';
import { WorkspacePage } from '../workspace/workspace-page';
import { request, ApiError } from '../workspace/workspace-api';
import { statusLabels } from '../workspace-reports/report-config';

type Pair = readonly [string,string];
const topics = {
  status: ['What is the status?', 'ما الحالة؟'],
  reported: ['When was it reported?', 'متى تم رفع البلاغ؟'],
  assessment: ['What is the assessment outcome?', 'ما نتيجة التقييم البيئي؟'],
  sheet: ['What is the SDS version?', 'ما إصدار نشرة السلامة؟'],
  material: ['What is the material?', 'ما المادة؟'],
  permit: ['What is the permit number?', 'ما رقم تصريح النقل؟'],
  checkpoint: ['When was the last checkpoint?', 'متى كانت آخر نقطة مرور؟'],
  destination: ['What is the destination?', 'ما وجهة الرحلة؟'],
  escalated: ['When was it escalated?', 'متى تم التصعيد؟'],
} as const;
type Topic = keyof typeof topics;
const names: Record<Topic,Pair> = {
  status:['Status','الحالة'], reported:['Reported','وقت البلاغ'], assessment:['Assessment','التقييم البيئي'],
  sheet:['SDS version','إصدار النشرة'], material:['Material','المادة'], permit:['Transport permit','تصريح النقل'],
  checkpoint:['Last checkpoint','آخر نقطة مرور'], destination:['Destination','الوجهة'], escalated:['Escalated','وقت التصعيد'],
};
const tripTopics: Topic[] = ['status','destination','permit','checkpoint'];
const choices = {
  incidents:['status','reported','assessment','sheet','material'],
  assessments:['status','escalated','assessment'], fleet:tripTopics, trips:tripTopics,
} as const;
interface Scope {
  page: keyof typeof choices;
  records: {id:string; shipment:string; at:string|null}[];
}
interface Item {
  key:Topic;
  fact: {state?:string; value?:string; id?:string; at?:string; en?:string; ar?:string} | null;
}
interface Answer { state:'answered'|'unsupported'; items: Item[]; checked_at?:string }

@Component({
  imports:[IconComponent, RouterLink, RiskPanel],
  templateUrl:'./advisor-page.html',
  styleUrl:'./advisor-page.css',
})
export class AdvisorPage extends WorkspacePage implements OnInit {
  readonly showRisk = signal(true);
  readonly scope = signal<Scope|null>(null);
  readonly target = signal('');
  readonly turns = signal<{question:string; answer:Answer}[]>([]);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly suggestions = computed(() => choices[this.scope()!.page]);
  readonly topics = topics;
  readonly names = names;
  readonly statuses = statusLabels;
  readonly time = omanTime;
  text(pair: readonly string[]) { return pair[this.ar()?1:0]; }

  async ngOnInit() {
    try {
      const scope = await request<Scope>('advisor');
      this.scope.set(scope);
      this.target.set(scope.records[0]?.id ?? '');
    } catch (e) { this.session.failure(e); }
  }

  reset(id:string) {
    this.target.set(id);
    this.turns.set([]);
    this.failed.set(false);
  }

  async ask(value:string) {
    const question = value.trim();
    if (!question || !this.target() || this.busy()) return;
    this.failed.set(false);
    this.busy.set(true);
    try {
      const answer = await request<Answer>('advisor/' + this.target(),'POST',{question});
      this.turns.update(turns => [{question, answer}, ...turns].slice(0,6));
    } catch (e) {
      if (e instanceof ApiError && [401,403,404].includes(e.status)) {
        this.reset('');
        this.scope.set(null);
        this.session.failure(e);
      } else this.failed.set(true);
    } finally { this.busy.set(false); }
  }
}
