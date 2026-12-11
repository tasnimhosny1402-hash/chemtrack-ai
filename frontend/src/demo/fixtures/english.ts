import { emptyDemoData, type Route } from '../domain/demo-data';
import { defaultUI } from '../application/default-ui';
import { pad4, rel } from '../domain/time-and-format';
import type { ShipmentSeed } from '../contracts';

export const ROUTES: Record<string, Route> = {
  R1: {
    name: 'Sohar Port → Al Rusayl Industrial Estate', km: 196, mins: 150, via: 'Batinah Expressway', dest: 'Al Rusayl',
    pts: [[125, 84], [150, 96], [178, 110], [206, 122], [236, 136], [268, 150], [300, 164], [332, 178], [366, 192], [400, 206], [430, 222], [450, 238], [462, 256]],
    cps: [[0, 'Sohar Port gate', 'EC-01'], [0.27, 'Al Khaburah checkpoint', 'EC-02'], [0.55, 'Al Musanaah checkpoint', 'EC-03'], [0.8, 'Barka checkpoint', 'EC-04'], [1, 'Al Rusayl Industrial Estate gate', 'EC-05']],
    a: [24.50, 56.62], b: [23.56, 58.21]
  },
  R2: {
    name: 'Sohar Port → Nizwa Industrial Estate', km: 248, mins: 205, via: 'Al Khaburah — Al Rustaq — Nizwa', dest: 'Nizwa',
    pts: [[125, 84], [178, 110], [236, 136], [262, 170], [284, 214], [296, 262], [330, 300], [372, 334], [404, 360], [418, 378]],
    cps: [[0, 'Sohar Port gate', 'EC-01'], [0.24, 'Al Khaburah checkpoint', 'EC-21'], [0.55, 'Al Rustaq checkpoint', 'EC-22'], [0.8, 'Jebel Akhdar checkpoint — western entrance', 'EC-23'], [1, 'Nizwa Industrial Estate gate', 'EC-24']],
    a: [24.50, 56.62], b: [22.93, 57.53]
  },
  R3: {
    name: 'Sohar Port → Sohar Industrial Estate', km: 14, mins: 25, via: 'Port road — Industrial Estate', dest: 'Sohar Industrial',
    pts: [[125, 84], [134, 92], [144, 102], [154, 114]], vb: [88, 58, 104, 65],
    cps: [[0, 'Sohar Port gate', 'EC-01'], [1, 'Sohar Industrial Estate gate', 'EC-31']],
    a: [24.50, 56.62], b: [24.36, 56.70]
  }
};
export function seed(analyze: (incident, chemical) => { risk: string; esc: string; notify: string[][] }, kg: (value: number) => string) {
  const reg = {
    chemicals: [
      { id: 'CHM-001', name: 'Sulfuric acid 98%', en: 'Sulfuric acid', un: '1830', kemler: '80', cls: '8', pg: 'II', storage: 'Acid-resistant tanks in a dry, ventilated area, with secondary containment basins and separation from bases and organic materials.', transport: 'Lined tanker approved for class 8, with orange plates 80/1830 and hazard labels on the sides and rear.', safety: 'Personal protective equipment as specified in the Safety Data Sheet (SDS); do not mix with water or bases outside approved procedures.' },
      { id: 'CHM-002', name: 'Sodium hydroxide (solution)', en: 'Sodium hydroxide solution', un: '1824', kemler: '80', cls: '8', pg: 'II', storage: 'Approved steel or plastic tanks, away from acids and light metals such as aluminium.', transport: 'Tanker approved for class 8 with periodic inspection of discharge valves.', safety: 'Eye and skin protection, and eyewash stations at unloading points.' },
      { id: 'CHM-003', name: 'Hydrochloric acid 33%', en: 'Hydrochloric acid', un: '1789', kemler: '80', cls: '8', pg: 'II', storage: 'Lined corrosion-resistant tanks with adequate ventilation to remove vapours.', transport: 'Corrosion-resistant lined tanker, with openings tightly sealed during transport.', safety: 'Avoid inhaling vapours; work in well-ventilated areas with the specified protective equipment.' },
      { id: 'CHM-004', name: 'Methanol', en: 'Methanol', un: '1230', kemler: '336', cls: '3', pg: 'II', storage: 'Approved store for flammable liquids away from ignition sources, with tank grounding.', transport: 'Grounded tanker for class 3; no smoking or spark sources around the vehicle.', safety: 'Remove ignition sources, and refer any exposure to the competent medical authorities.' },
      { id: 'CHM-005', name: 'Ammonium nitrate', en: 'Ammonium nitrate', un: '1942', kemler: '50', cls: '5.1', pg: 'III', storage: 'Dry, non-combustible stores, away from fuels and organic materials, with strict quantity limits.', transport: 'Clean closed truck free of organic residues, on an approved route that avoids crowded areas.', safety: 'Prevent contamination with combustible materials, and report any nearby fire immediately.' },
      { id: 'CHM-006', name: 'Hydrogen peroxide 35%', en: 'Hydrogen peroxide solution', un: '2014', kemler: '58', cls: '5.1', pg: 'II', storage: 'Dedicated vented containers in a cool place, away from organic materials and metals.', transport: 'Containers with approved vents, protected from direct heat.', safety: 'Avoid contact with combustible materials, and use the protective equipment specified in SDS.' },
      { id: 'CHM-007', name: 'Sodium hypochlorite 12%', en: 'Sodium hypochlorite solution', un: '1791', kemler: '80', cls: '8', pg: 'III', storage: 'Approved containers in a shaded place, away from acids to avoid gas release.', transport: 'Keep separate from acids during transport and secure the IBC.', safety: 'Do not mix with acids or ammonia; work in a well-ventilated place.' },
      { id: 'CHM-008', name: 'Oil dispersant DSP-A (fictional product)', en: 'Oil spill dispersant (fictional)', un: '3082', kemler: '90', cls: '9', pg: 'III', storage: 'Closed containers in a shaded store with secondary containment.', transport: 'Transported labelled as environmentally hazardous; secure containers to prevent spills.', safety: 'Used only within approved response plans and with the approval of the competent environmental authorities.' }
    ],
    importers: [
      { id: 'IMP-101', name: 'Gulf Industrial Chemicals Co. LLC', cr: 'CR-1187420', license: 'HZ-IMP-5531', expiry: rel(420), city: 'Sohar', contact: 'Compliance & Safety Department' },
      { id: 'IMP-102', name: 'Al Nakheel Industrial Materials Group', cr: 'CR-1092317', license: 'HZ-IMP-4810', expiry: rel(38), city: 'Muscat', contact: 'Procurement Department' },
      { id: 'IMP-103', name: 'Oman Coast Water Treatment Co.', cr: 'CR-1240556', license: 'HZ-IMP-6027', expiry: rel(210), city: 'Sur', contact: 'Operations Manager' }
    ],
    transporters: [
      { id: 'TRN-201', name: 'Al Aman Specialized Transport Co.', license: 'HZ-TRN-3107', expiry: rel(300), fleet: 24, city: 'Sohar' },
      { id: 'TRN-202', name: 'Blue Star Logistics Services', license: 'HZ-TRN-2854', expiry: rel(25), fleet: 15, city: 'Barka' },
      { id: 'TRN-203', name: 'Al Waha Tanker Transport Co.', license: 'HZ-TRN-1990', expiry: rel(-12), fleet: 9, city: 'Nizwa' }
    ],
    drivers: [
      { id: 'DRV-2041', name: 'Salim bin Khalfan Al Harthi', trnId: 'TRN-201', cert: 'ADR-OM-77120', expiry: rel(180), phone: '+968 9•••• 412' },
      { id: 'DRV-2042', name: 'Ahmed bin Saeed Al Balushi', trnId: 'TRN-201', cert: 'ADR-OM-77188', expiry: rel(400), phone: '+968 9•••• 087' },
      { id: 'DRV-2055', name: 'Mohammed bin Rashid Al Kindi', trnId: 'TRN-202', cert: 'ADR-OM-80311', expiry: rel(20), phone: '+968 9•••• 653' },
      { id: 'DRV-2060', name: 'Yousef bin Nasser Al Amri', trnId: 'TRN-203', cert: 'ADR-OM-69904', expiry: rel(-40), phone: '+968 9•••• 230' }
    ],
    vehicles: [
      { id: 'VH-3317', plate: '48213 R S', type: 'Lined steel tanker 30 m³', trnId: 'TRN-201', capacity: '30,000 kg', expiry: rel(150), gps: 'GPS-SIM-3317' },
      { id: 'VH-3320', plate: '51907 R S', type: 'Aluminium tanker 25 m³', trnId: 'TRN-201', capacity: '25,000 kg', expiry: rel(90), gps: 'GPS-SIM-3320' },
      { id: 'VH-4102', plate: '22874 A M', type: 'Lined tanker 28 m³', trnId: 'TRN-202', capacity: '28,000 kg', expiry: rel(60), gps: 'GPS-SIM-4102' },
      { id: 'VH-5009', plate: '30551 S B', type: 'Closed truck for packaged dangerous goods', trnId: 'TRN-203', capacity: '18,000 kg', expiry: rel(-5), gps: 'GPS-SIM-5009' }
    ],
    warehouses: [
      { id: 'WH-01', name: 'Al Rusayl Hazardous Materials Warehouse', loc: 'Al Rusayl Industrial Estate — Muscat', classes: ['3', '5.1', '8', '9'], capacity: 400, license: 'HZ-WH-1101', expiry: rel(500), route: 'R1' },
      { id: 'WH-02', name: 'Sohar Industrial Warehouse', loc: 'Sohar Industrial Estate', classes: ['2.3', '3', '8'], capacity: 250, license: 'HZ-WH-1145', expiry: rel(260), route: 'R3' },
      { id: 'WH-03', name: 'Nizwa Industrial Warehouse', loc: 'Nizwa Industrial Estate', classes: ['5.1', '8'], capacity: 180, license: 'HZ-WH-1162', expiry: rel(75), route: 'R2' }
    ],
    recipients: [
      { id: 'RCP-301', name: 'Al Wadi Water Treatment Plant', loc: 'Al Rusayl Industrial Estate — Muscat', permitted: ['CHM-001', 'CHM-002', 'CHM-007'], license: 'HZ-USE-7712', expiry: rel(330), rep: 'Eng. Khalid bin Hamad Al Maamari' },
      { id: 'RCP-302', name: 'Al Buraimi Plastic Industries Co.', loc: 'Al Buraimi', permitted: ['CHM-002', 'CHM-004'], license: 'HZ-USE-7650', expiry: rel(140), rep: 'Eng. Laila bint Salim Al Shukaili' },
      { id: 'RCP-303', name: 'Al Sahil Environmental Laboratories', loc: 'Muscat', permitted: ['CHM-003', 'CHM-006'], license: 'HZ-USE-7801', expiry: rel(60), rep: 'Dr. Huda bint Ali Al Rawahi' },
      { id: 'RCP-304', name: 'Al Rimal Industrial Cleaning Est.', loc: 'Barka', permitted: ['CHM-003', 'CHM-007'], license: 'HZ-USE-7533', expiry: rel(-20), rep: 'Saeed bin Mubarak Al Hashmi' }
    ]
  };
  const S0 = emptyDemoData(reg);
  const whRoute = id => reg.warehouses.find(w => w.id === id).route;
  const allIdx = rid => ROUTES[rid].cps.map((_, i) => i);
  const SH: ShipmentSeed[] = [
    ['CT-2026-0418', 'CHM-002', 30000, 'IMP-101', 'WH-01', 'TRN-201', 'VH-3320', 'DRV-2042', 'received', -9],
    ['CT-2026-0419', 'CHM-004', 18000, 'IMP-102', 'WH-02', 'TRN-202', 'VH-4102', 'DRV-2055', 'received', -8],
    ['CT-2026-0420', 'CHM-003', 12000, 'IMP-103', 'WH-01', 'TRN-201', 'VH-3317', 'DRV-2041', 'received', -7, { dev: 1 }],
    ['CT-2026-0421', 'CHM-005', 22000, 'IMP-101', 'WH-03', 'TRN-201', 'VH-3320', 'DRV-2042', 'received', -6],
    ['CT-2026-0422', 'CHM-007', 9000, 'IMP-103', 'WH-01', 'TRN-202', 'VH-4102', 'DRV-2055', 'rejected', -5, { reason: 'Declared quantity does not match the import documents' }],
    ['CT-2026-0423', 'CHM-006', 10000, 'IMP-102', 'WH-03', 'TRN-203', 'VH-5009', 'DRV-2060', 'needs_edit', -4, { reason: 'Carrier license expired — an approved carrier and a vehicle with valid inspection must be assigned' }],
    ['CT-2026-0424', 'CHM-001', 20000, 'IMP-101', 'WH-01', 'TRN-201', 'VH-3317', 'DRV-2041', 'received', -3],
    ['CT-2026-0425', 'CHM-002', 16000, 'IMP-102', 'WH-03', 'TRN-201', 'VH-3320', 'DRV-2042', 'in_transit', 0, { h: -5, p: 0.62 }],
    ['CT-2026-0426', 'CHM-004', 14000, 'IMP-101', 'WH-02', 'TRN-202', 'VH-4102', 'DRV-2055', 'approved', -1],
    ['CT-2026-0427', 'CHM-003', 8000, 'IMP-103', 'WH-01', 'TRN-202', 'VH-4102', 'DRV-2055', 'delayed', 0, { h: -3, p: 0.31, delay: 35 }],
    ['CT-2026-0428', 'CHM-008', 6000, 'IMP-103', 'WH-01', 'TRN-201', 'VH-3320', 'DRV-2042', 'pending_customs', 0, { h: -6 }],
    ['CT-2026-0429', 'CHM-001', 25000, 'IMP-102', 'WH-02', 'TRN-202', 'VH-4102', 'DRV-2055', 'pending_customs', 0, { h: -3 }],
    ['CT-2026-0430', 'CHM-002', 12000, 'IMP-101', 'WH-01', 'TRN-201', 'VH-3317', 'DRV-2041', 'pending_customs', 0, { h: -1 }]
  ];
  const A = (ts, role, type, text, ref) => S0.acts.push({ id: 'ACT-' + (++S0.seq.act), ts, role, type, text, ref });
  let permitN = 2160;
  SH.forEach(([id, chemId, qty, impId, whId, trnId, vehId, drvId, status, d, x = {}]) => {
    const route = whRoute(whId); const created = rel(d - 1, x.h || 0);
    const wh = reg.warehouses.find(w => w.id === whId);
    const sh = { id, chemId, qty, impId, whId, trnId, vehId, drvId, origin: 'Sohar Port', dest: wh.loc, route, status, createdAt: created, permit: null, trip: null, decision: null, incidentId: null, receivedQty: null };
    A(created, 'owner', 'shipment', 'New shipment registered and transport request created', id);
    if (['approved', 'in_transit', 'delayed', 'received'].includes(status)) {
      const ap = rel(d - 1, (x.h || 0) + 2);
      sh.decision = { type: 'approved', ts: ap }; sh.permit = { no: `EP-2026-${pad4(permitN++)}`, issued: ap, valid: rel(d + 2) };
      A(ap, 'customs', 'customs', `Customs approval and issue of electronic transport permit ${sh.permit.no}`, id);
    }
    if (status === 'received') {
      const st = rel(d, -6), ar = rel(d, -3);
      sh.trip = { progress: 1, state: 'arrived', startedAt: st, arrivedAt: ar, delay: 0, deviated: false, door: false, devCount: x.dev || 0, passed: allIdx(route), events: [] };
      sh.receivedQty = qty;
      A(st, 'driver', 'trip', 'Trip started on the approved route', id);
      if (x.dev) A(rel(d, -5), 'driver', 'alert', 'Temporary deviation from the approved route (road closed for maintenance) — returned to route', id);
      A(ar, 'driver', 'trip', 'Shipment arrived at the warehouse', id);
      A(rel(d, -2), 'warehouse', 'warehouse', `Shipment receipt approved, adding ${kg(qty)} to inventory`, id);
    }
    if (status === 'rejected' || status === 'needs_edit') {
      sh.decision = { type: status === 'rejected' ? 'rejected' : 'edit', ts: rel(d - 1, 3), reason: x.reason };
      A(sh.decision.ts, 'customs', 'customs', (status === 'rejected' ? 'Transport request rejected: ' : 'Request changes: ') + x.reason, id);
    }
    if (status === 'in_transit' || status === 'delayed') {
      const st = rel(0, x.h);
      const r = ROUTES[route]; const passed = r.cps.map((c, i) => c[0] <= x.p && c[0] < 1 ? i : -1).filter(i => i >= 0);
      sh.trip = { progress: x.p, state: status === 'delayed' ? 'delayed' : 'moving', startedAt: st, delay: x.delay || 0, deviated: false, door: false, devCount: 0, passed, events: [{ ts: st, text: 'Trip started, passing through the Sohar Port gate (EC-01)', tone: 'ok' }] };
      A(st, 'driver', 'trip', 'Trip started on the approved route', id);
      if (status === 'delayed') { sh.trip.events.unshift({ ts: rel(0, -1), text: '35-minute delay due to congestion near Al Khaburah (simulated)', tone: 'warn' }); A(rel(0, -1), 'transport', 'alert', '35-minute delay behind schedule logged', id); }
    }
    S0.shipments.push(sh);
  });
  S0.seq.permit = permitN + 30;

  /* inventory consistent with receipts and deliveries */
  const inv = (id, wh, chemId, qty, loc, min = 10000) => S0.inventory.push({ id, wh, chemId, qty, reserved: 0, loc, min });
  inv('INV-01', 'WH-01', 'CHM-002', 41500, 'Zone A — Tank T-02');
  inv('INV-02', 'WH-01', 'CHM-003', 9800, 'Zone A — Tank T-05');
  inv('INV-03', 'WH-01', 'CHM-001', 17200, 'Zone B — Tank T-07');
  inv('INV-04', 'WH-01', 'CHM-007', 6400, 'Zone C — Containers IBC', 8000);
  inv('INV-05', 'WH-02', 'CHM-004', 15300, 'Flammable liquids store F-1');
  inv('INV-06', 'WH-03', 'CHM-005', 22000, 'Oxidizers store O-2');
  const T = (ts, wh, chemId, qty, type, ref, note) => S0.tx.push({ id: 'TX-' + pad4(++S0.seq.tx), ts, wh, chemId, qty, type, ref, note });
  T(rel(-30), 'WH-01', 'CHM-002', 15500, 'opening', 'MIG-2026-01', 'Balance migrated from the previous register');
  T(rel(-30), 'WH-01', 'CHM-007', 6400, 'opening', 'MIG-2026-01', 'Balance migrated from the previous register');
  T(rel(-9, -2), 'WH-01', 'CHM-002', 30000, 'receipt', 'CT-2026-0418', 'Shipment receipt');
  T(rel(-8, -2), 'WH-02', 'CHM-004', 18000, 'receipt', 'CT-2026-0419', 'Shipment receipt');
  T(rel(-7, -2), 'WH-01', 'CHM-003', 12000, 'receipt', 'CT-2026-0420', 'Shipment receipt');
  T(rel(-6, -2), 'WH-03', 'CHM-005', 22000, 'receipt', 'CT-2026-0421', 'Shipment receipt');
  T(rel(-5), 'WH-01', 'CHM-003', -2200, 'delivery', 'DLV-2026-0089', 'Delivery confirmed to recipient');
  T(rel(-3, -2), 'WH-01', 'CHM-001', 20000, 'receipt', 'CT-2026-0424', 'Shipment receipt');
  T(rel(-2), 'WH-01', 'CHM-001', -2800, 'delivery', 'DLV-2026-0090', 'Delivery confirmed to recipient');
  T(rel(-2, 2), 'WH-01', 'CHM-002', -4000, 'delivery', 'DLV-2026-0091', 'Delivery confirmed to recipient');
  T(rel(-1), 'WH-02', 'CHM-004', -2700, 'delivery', 'DLV-2026-0092', 'Delivery confirmed to recipient');

  const D = (id, rcp, wh, chemId, qty, d, status) => S0.deliveries.push({ id, recipientId: rcp, whId: wh, chemId, qty, date: rel(d), time: '09:30', dest: reg.recipients.find(r => r.id === rcp).loc, status, createdAt: rel(d - 1), deliveredAt: status === 'delivered' ? rel(d, 1) : null, signer: status === 'delivered' ? reg.recipients.find(r => r.id === rcp).rep : null, sig: null, trnId: 'TRN-201', vehId: 'VH-3320', drvId: 'DRV-2042', dispatched: status === 'delivered' });
  D('DLV-2026-0089', 'RCP-303', 'WH-01', 'CHM-003', 2200, -5, 'delivered');
  D('DLV-2026-0090', 'RCP-301', 'WH-01', 'CHM-001', 2800, -2, 'delivered');
  D('DLV-2026-0091', 'RCP-301', 'WH-01', 'CHM-002', 4000, -2, 'delivered');
  D('DLV-2026-0092', 'RCP-302', 'WH-02', 'CHM-004', 2700, -1, 'delivered');
  D('DLV-2026-0093', 'RCP-303', 'WH-01', 'CHM-003', 1500, 1, 'scheduled');
  S0.deliveries.forEach(d => { A(d.createdAt, 'owner', 'delivery', `Create final delivery order (${kg(d.qty)})`, d.id); if (d.status === 'delivered') A(d.deliveredAt, 'recipient', 'delivery', 'Receipt confirmed with an electronic signature after verification via QR', d.id); });

  /* past incident */
  const inc = { analysis: null as ReturnType<typeof analyze> | null, id: 'INC-2026-0107', shipmentId: 'CT-2026-0420', vehId: 'VH-3317', drvId: 'DRV-2041', chemId: 'CHM-003', location: 'Between EC-02 (Al Khaburah) and EC-03 (Al Musanaah) — temporary detour', type: 'Route deviation', desc: 'Temporary deviation from the approved route for 2.1 km due to a partial road closure for maintenance. No signs of leakage.', flags: { deviation: true }, attach: false, ts: rel(-7, -5), status: 'closed', notifs: [], role: 'driver' };
  inc.analysis = analyze(inc, reg.chemicals.find(c => c.id === 'CHM-003'));
  inc.notifs = inc.analysis.notify.map((n, i) => ({ to: n[0], ch: n[1], ts: rel(-7, -5, 3), state: 'ack', ackTs: rel(-7, -5, 5 + i) }));
  S0.incidents.push(inc); S0.seq.inc = 108;
  S0.shipments.find(s => s.id === 'CT-2026-0420').incidentId = inc.id;
  A(rel(-7, -5, 2), 'driver', 'incident', 'Report INC-2026-0107 logged and pre-analysed via AI Agent', 'CT-2026-0420');
  A(rel(-7, -4), 'safety', 'incident', 'Report INC-2026-0107 closed after returning to route', 'CT-2026-0420');

  const AL = (id, level, title, desc, ref, kind, ts, active, incidentId?: string) => S0.alerts.push({ id, level, title, desc, ref, kind, ts, active, incidentId });
  AL('ALT-0019', 'warning', 'Shipment delayed CT-2026-0427', '35-minute delay behind schedule near Al Khaburah (simulated).', 'CT-2026-0427', 'delay', rel(0, -1), true);
  AL('ALT-0018', 'warning', 'Change request on shipment CT-2026-0423', 'Carrier license expired — awaiting update by the shipment owner.', 'CT-2026-0423', 'customs', rel(-4, 3), true);
  AL('ALT-0017', 'info', 'Carrier license nearing expiry', 'License of "Blue Star Logistics Services" expires in 25 days.', 'transporters:TRN-202', 'license', rel(-1, 2), true);
  AL('ALT-0016', 'info', 'Driver certificate nearing expiry', 'Certificate of driver Mohammed bin Rashid Al Kindi for transporting hazardous materials expires in 20 days.', 'drivers:DRV-2055', 'license', rel(-2), true);
  AL('ALT-0014', 'critical', 'Route deviation — CT-2026-0420', 'Temporary deviation between Al Khaburah and Al Musanaah. Report closed after returning to route.', 'CT-2026-0420', 'deviation', rel(-7, -5), false, 'INC-2026-0107');

  /* environmental (simulated) operations */
  const E = (id, disp, batch, platform, oil, weather, sea, dor, eff, ind, completeness, d, planned, actual) => S0.env.push({ id, disp, batch, conc: '100% (concentrated)', planned, actual, platform, operator: 'Marine response team (hypothetical)', loc: 'Offshore — hypothetical exercise site', actualLoc: 'Within ±0.5 nautical miles of the planned location', date: rel(d), oil, weather, sea, dor, eff, ind, measures: ind.turb ? 'Field turbidity readings before and after the operation (simulated)' : '', lab: ind.lab ? 'Available — surface water samples (simulated)' : 'Not available', completeness, status: 'Completed', simulated: true });
  E('ENV-OP-001', 'Dispersant A (fictional)', 'A-2291', 'Response vessel', 'Light crude oil', 'Wind 10 knots, clear', 'Calm — 0.5 m waves', 5.0, 72, { turb: 1, do: 1, lab: 1 }, 92, -160, 1200, 1150);
  E('ENV-OP-002', 'Dispersant B (fictional)', 'B-1107', 'Response vessel', 'Medium crude oil', 'Wind 14 knots', 'Moderate — 1.2 m waves', 4.0, 64, { turb: 1, do: 0, lab: 1 }, 78, -130, 900, 880);
  E('ENV-OP-003', 'Dispersant A (fictional)', 'A-2304', 'Response boat', 'Heavy marine fuel oil', 'Wind 8 knots', 'Calm — 0.4 m waves', 6.7, 41, { turb: 1, do: 1, lab: 0 }, 70, -95, 1500, 1420);
  E('ENV-OP-004', 'Dispersant C (fictional)', 'C-0412', 'Response vessel', 'Light crude oil', 'Wind 18 knots', 'Rough — 2 m waves', 3.3, 58, { turb: 0, do: 0, lab: 0 }, 45, -70, 800, 760);
  E('ENV-OP-005', 'Dispersant B (fictional)', 'B-1121', 'Response vessel', 'Light crude oil', 'Wind 12 knots', 'Calm — 0.6 m waves', 5.0, 76, { turb: 1, do: 1, lab: 1 }, 95, -40, 1000, 990);
  E('ENV-OP-006', 'Dispersant C (fictional)', 'C-0419', 'Aircraft (simulated exercise scenario)', 'Medium crude oil', 'Wind 9 knots', 'Calm — 0.5 m waves', 4.0, 61, { turb: 1, do: 0, lab: 0 }, 60, -15, 700, 690);
  A(rel(-15, 2), 'env', 'env', 'Results of operation ENV-OP-006 documented (simulated record)', 'ENV-OP-006');

  S0.acts.sort((a, b) => b.ts.localeCompare(a.ts));
  S0.ui = defaultUI();
  return S0;
}
