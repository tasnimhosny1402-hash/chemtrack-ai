import { DEMO_VERSION } from '../contracts';

export interface Entity { id: string }
export interface Licensed extends Entity { name: string; expiry: string; license: string }
export interface Chemical extends Entity {
  name: string; en: string; un: string; kemler: string; cls: string; pg: string;
  storage: string; transport: string; safety: string;
}
export interface Registry {
  chemicals: Chemical[];
  importers: (Licensed & { cr: string; city: string; contact: string })[];
  transporters: (Licensed & { fleet: number; city: string })[];
  drivers: (Entity & { name: string; trnId: string; cert: string; expiry: string; phone: string })[];
  vehicles: (Entity & { plate: string; type: string; trnId: string; capacity: string; expiry: string; gps: string })[];
  warehouses: (Licensed & { loc: string; classes: string[]; capacity: number; route: string })[];
  recipients: (Licensed & { loc: string; permitted: string[]; rep: string })[];
}

export interface Route {
  name: string;
  km: number;
  mins: number;
  via: string;
  dest: string;
  pts: number[][];
  cps: [fraction: number, label: string, id: string][];
  a: number[];
  b: number[];
  vb?: number[];
}

export function emptyDemoData(reg: Registry) {
  return {
    v: DEMO_VERSION, role: 'owner', reg,
    seq: { ship: 431, permit: 2188, inc: 108, dlv: 94, op: 7, alert: 20, tx: 40, act: 0 },
    shipments: [], alerts: [], incidents: [], inventory: [], tx: [], deliveries: [],
    env: [], acts: [], agentLog: [], chat: [], notifRead: {}, ui: null, demo: { active: false }
  };
}

export type DemoData = ReturnType<typeof emptyDemoData>;
