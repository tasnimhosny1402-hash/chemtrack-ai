export type Language = 'ar' | 'en';

export interface ViewContext {
  view: string;
  role: string;
  demo: number | null;
  demoMin: boolean;
}

export interface PrototypeRenderer {
  onClick(event: MouseEvent): void;
  onChange(event: Event): void;
  onInput(event: Event): void;
  onKeydown(event: KeyboardEvent): void;
  onHashchange(): void;
  startDemo(): void;
  boot(context?: ViewContext): void;
  ctx(): ViewContext;
  stop(): void;
}

export interface LanguageSession {
  current: Language;
  toggle?: () => void;
  present(frame: import('./screen-model').DemoFrame): void;
}

export const DEMO_VERSION = 4;

export interface Role {
  name: string;
  tag: string;
  icon: string;
  desc: string;
  perms: string[];
  views: string[];
  hidden?: boolean;
}

export type ShipmentSeed = [
  id: string, chemical: string, quantity: number, importer: string,
  warehouse: string, transporter: string, vehicle: string, driver: string,
  status: string, day: number,
  options?: { h?: number; dev?: number; p?: number; reason?: string; delay?: number }
];

export type { FieldOptions } from '../ui/models';

export interface EnvironmentResult {
  eff: number;
  completeness: number;
  oil: string;
  ind: { lab: number };
}
