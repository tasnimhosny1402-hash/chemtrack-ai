// Standalone training scenarios. No trip identifiers, sensor rules or external notifications.
type Copy = readonly [string, string];
export const bands = {
  critical: ['Critical','حرجة'], high: ['High','مرتفعة'], medium: ['Medium','متوسطة'], low: ['Low','منخفضة'],
} as const;
export type Band = keyof typeof bands;
interface Scenario {
  truck: string;
  material: Copy;
  band: Band;
  reason: Copy;
  indicator: Copy;
  age: number;
}
const scenarios: Scenario[] = [
  {truck:'SIM-01', material:['Methanol','ميثانول'], band:'critical', age:12,
    reason:['Leak report and a rising sensor signal','بلاغ تسرّب مع ارتفاع إشارة الحساس'],
    indicator:['Two simulated sources agree','توافق مصدرين في المحاكاة']},
  {truck:'SIM-02', material:['Diesel','ديزل'], band:'high', age:48,
    reason:['Unplanned stop and open door','توقف غير مخطّط وفتح الباب'],
    indicator:['Door event during a stop','فتح الباب أثناء التوقف']},
  {truck:'SIM-03', material:['Ammonia','أمونيا'], band:'medium', age:89,
    reason:['Intermittent sensor connection','تقطّع اتصال الحساس'],
    indicator:['Some samples are missing','بعض القراءات مفقودة']},
  {truck:'SIM-04', material:['Gasoline','بنزين'], band:'medium', age:135,
    reason:['Changing temperature trend','تغيّر اتجاه الحرارة'],
    indicator:['The last three samples rose','ارتفاع آخر 3 قراءات']},
  {truck:'SIM-05', material:['Diesel','ديزل'], band:'low', age:177,
    reason:['Steady readings','قراءات مستقرة'], indicator:['No simulated alert','لا يوجد تنبيه تجريبي']},
  {truck:'SIM-06', material:['Methanol','ميثانول'], band:'low', age:224,
    reason:['Consistent signal','إشارة منتظمة'], indicator:['No simulated alert','لا يوجد تنبيه تجريبي']},
];
const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Muscat',hourCycle:'h23',timeStyle:'medium'});
export const timeOf = (epoch: number) => clock.format(epoch);
export const simulatedAssessments = (start: number) => scenarios.map(s => ({...s, at:timeOf(start - s.age * 1000)}));
