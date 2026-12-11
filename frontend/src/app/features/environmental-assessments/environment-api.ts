import { request } from '../workspace/workspace-api';
import type { Origin } from '../customs-review/customs-api';

export const outcomes = {
  none_observed: ['No impact observed', 'لم يُرصد أثر بيئي'],
  possible: ['Possible environmental impact', 'أثر بيئي محتمل'],
  observed: ['Environmental impact observed', 'رُصد أثر بيئي'],
} as const;
export type Outcome = keyof typeof outcomes;
export interface Assessment {
  outcome: Outcome;
  findings: string;
  reviewer: string;
  recorded_at: string;
}
interface Escalation {
  id: string;
  registration_number: string;
  origin: Origin;
  escalated_at: string;
}
export interface EnvironmentCase extends Escalation {
  description: string;
  escalation_reason: string;
  assessment: Assessment | null;
}
export const environmentApi = {
  list: () => request<(Escalation & {assessed: boolean})[]>('environment/incidents'),
  detail: (id: string) => request<EnvironmentCase>('environment/incidents/' + id),
  assess: (id: string, outcome: Outcome, findings: string) =>
    request<void>(`environment/incidents/${id}/assessment`, 'POST', {outcome, findings}),
};
