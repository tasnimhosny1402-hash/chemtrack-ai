import { computed, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';

export type Level = 'normal' | 'low' | 'medium' | 'high';
export type Copy = readonly [string, string];
export interface Truck {
  id: string;
  material: Copy;
  route: Copy;
  un: string;
  level: Level;
  onTime: boolean;
  temperature: number;
  limit: number;
  gas: number;
  safety: number;
  speed: number;
  eta: number;
  risk: number;
  forecast: number[];
  observation: Copy;
  followUp: Copy;
  alertAgeSeconds?: number;
  timeToLimit?: Copy;
}

// Fictional readings and presentation examples only. No operating thresholds.
const fleet: Truck[] = [
  {
    id: 'TRK-01', material: ['Methanol','ميثانول'], un: '1230', route: ['Sohar → Nizwa','صحار ← نزوى'],
    level: 'medium', onTime: false, temperature: 33.4, limit: 35, gas: 22, safety: 41, speed: 82, eta: 96,
    risk: 68, forecast: [78, 89, 99, 100], alertAgeSeconds: 155, timeToLimit: ['About 9 min','نحو 9 دقائق'],
    observation: ['Temperature is approaching the demo limit.','الحرارة تقترب من الحد التجريبي.'],
    followUp: ['Review the trend with the carrier.','مراجعة اتجاه القراءات مع الناقل.'],
  },
  {
    id: 'TRK-02', material: ['Ammonia','أمونيا'], un: '1005', route: ['Sur → Muscat','صور ← مسقط'],
    level: 'high', onTime: false, temperature: 31.2, limit: 30, gas: 32, safety: 18, speed: 76, eta: 140,
    risk: 92, forecast: [94, 97, 99, 100], alertAgeSeconds: 8, timeToLimit: ['Already exceeded','تم تجاوز الحد'],
    observation: ['Temperature exceeds the demo limit. The sensor signal is elevated.','تجاوزت الحرارة الحد التجريبي مع ارتفاع إشارة الحساس.'],
    followUp: ['Priority review by the safety officer.','إعطاء الأولوية لمراجعة مسؤول السلامة.'],
  },
  {
    id: 'TRK-03', material: ['Chlorine','كلور'], un: '1017', route: ['Sohar → Ibri','صحار ← عبري'],
    level: 'normal', onTime: true, temperature: 18, limit: 35, gas: 3, safety: 90, speed: 70, eta: 110,
    risk: 12, forecast: [], observation: ['Readings are stable.','القراءات مستقرة.'], followUp: ['Continue monitoring.','مواصلة المتابعة.'],
  },
  {
    id: 'TRK-04', material: ['Diesel','ديزل'], un: '1202', route: ['Duqm → Haima','الدقم ← هيماء'],
    level: 'normal', onTime: true, temperature: 27, limit: 50, gas: 4, safety: 94, speed: 73, eta: 85,
    risk: 9, forecast: [], observation: ['Readings are stable.','القراءات مستقرة.'], followUp: ['Continue monitoring.','مواصلة المتابعة.'],
  },
  {
    id: 'TRK-05', material: ['Methanol','ميثانول'], un: '1230', route: ['Salalah → Thumrait','صلالة ← ثمريت'],
    level: 'normal', onTime: true, temperature: 9, limit: 35, gas: 2, safety: 96, speed: 66, eta: 52,
    risk: 6, forecast: [], observation: ['Readings are stable.','القراءات مستقرة.'], followUp: ['Continue monitoring.','مواصلة المتابعة.'],
  },
  {
    id: 'TRK-06', material: ['Gasoline','بنزين'], un: '1203', route: ['Muscat → Sur','مسقط ← صور'],
    level: 'low', onTime: true, temperature: 31, limit: 45, gas: 6, safety: 74, speed: 84, eta: 120,
    risk: 31, forecast: [33, 34, 36, 37], alertAgeSeconds: 661, timeToLimit: ['Stable','مستقر'],
    observation: ['Small change in temperature.','تغيّر طفيف في الحرارة.'],
    followUp: ['Check the next reading.','مقارنة القراءة التالية.'],
  },
  {
    id: 'TRK-07', material: ['Sodium hypochlorite','هيبوكلوريت الصوديوم'], un: '1791', route: ['Sohar → Barka','صحار ← بركاء'],
    level: 'normal', onTime: true, temperature: 21, limit: 40, gas: 4, safety: 93, speed: 75, eta: 69,
    risk: 10, forecast: [], observation: ['Readings are stable.','القراءات مستقرة.'], followUp: ['Continue monitoring.','مواصلة المتابعة.'],
  },
  {
    id: 'TRK-08', material: ['Ammonia','أمونيا'], un: '1005', route: ['Sur → Ibra','صور ← إبراء'],
    level: 'normal', onTime: true, temperature: 10, limit: 30, gas: 3, safety: 95, speed: 64, eta: 71,
    risk: 8, forecast: [], observation: ['Readings are stable.','القراءات مستقرة.'], followUp: ['Continue monitoring.','مواصلة المتابعة.'],
  },
];

export const levels: Record<Level, Copy> = {
  normal: ['Normal','طبيعي'], low: ['Low','منخفض'], medium: ['Medium','متوسط'], high: ['High','مرتفع'],
};
export const recipients: Record<Level, Copy[]> = {
  normal: [],
  low: [['Driver','السائق']],
  medium: [['Driver','السائق'], ['Carrier','الناقل']],
  high: [['Civil Defence','الدفاع المدني'], ['Receiver','المستلم'], ['Sender','المرسل']],
};

const sampleMs = 2000;
const currentTick = () => Math.floor(Date.now() / sampleMs);
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Muscat', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

// Reconstruct the same 40-second window on drill-down without keeping an unbounded log.
// Values are offsets in tenths of a degree from each truck's baseline.
function offset(tick: number, index: number) {
  const phase = tick * .52 + index * 2.3;
  return Math.round(2.6 * Math.sin(phase) + 1.4 * Math.sin(phase * 2.4 + index) + Math.sin(phase * 3.7));
}

export function simulatedFleet(tick: number) {
  return fleet.map((vehicle, i) => {
    // One extra point exits at the left edge during a sample transition.
    const history = Array.from({length: 22}, (_, n) => offset(tick - 21 + n, i));
    const shift = history[21];
    const gasShift = Math.round(1.4 * Math.sin(tick * .82 + i) + shift / 4);
    return {
      ...vehicle,
      history,
      temperature: Math.round(vehicle.temperature * 10 + shift) / 10,
      gas: vehicle.gas + gasShift,
      safety: vehicle.safety - gasShift - Math.sign(shift),
      risk: vehicle.forecast.length ? vehicle.risk + Math.round(shift / 3) : vehicle.risk,
      speed: vehicle.speed + Math.round(4 * Math.sin(tick * .4 - i)),
    };
  });
}

@Injectable()
export class FleetSimulation {
  private readonly start = currentTick();
  private readonly tick = toSignal(interval(sampleMs).pipe(map(currentTick)), {initialValue: this.start});
  private readonly frozen = signal<number | null>(null);
  readonly paused = computed(() => this.frozen() !== null);
  readonly sample = computed(() => this.frozen() ?? this.tick());
  readonly time = computed(() => clock.format(this.sample() * sampleMs));
  readonly trucks = computed(() => simulatedFleet(this.sample()));

  alertTime(ageSeconds: number) { return clock.format(this.start * sampleMs - ageSeconds * 1000); }
  toggle() { this.frozen.set(this.paused() ? null : this.tick()); }
}
