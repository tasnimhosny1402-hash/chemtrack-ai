import type { DemoData, Route } from '../domain/demo-data';
import { nowIso, daysTo, rel, pad, pad4 } from '../domain/time-and-format';
import type { Language, Role, EnvironmentResult } from '../contracts';
import { operationMessages } from '../i18n/operation-messages';

interface OperationContext {
  state: () => DemoData;
  routes: Record<string, Route>;
  roles: Record<string, Role>;
  kg: (quantity: number) => string;
  licState: (date: string) => string;
  fmtD: (date: string, time?: boolean) => string;
  alertTo: (kind: string) => string[];
  agentAuto: (shipment: unknown, kind: string) => void;
}

function lookup<T extends { id: string }>(records: T[], id: string): Partial<T> {
  return records.find(record => record.id === id) ?? {};
}

export function createDemoOperations(language: Language, context: OperationContext) {
  const { state, routes: ROUTES, roles: ROLES, kg, licState, fmtD, alertTo, agentAuto } = context;
const R = {
  chem: (id: string) => lookup(state().reg.chemicals, id),
  imp: (id: string) => lookup(state().reg.importers, id),
  trn: (id: string) => lookup(state().reg.transporters, id),
  drv: (id: string) => lookup(state().reg.drivers, id),
  veh: (id: string) => lookup(state().reg.vehicles, id),
  wh: (id: string) => lookup(state().reg.warehouses, id),
  rcp: (id: string) => lookup(state().reg.recipients, id)
};
const getShip = id => state().shipments.find(s => s.id === id);
const getInc = id => state().incidents.find(s => s.id === id);
const getDlv = id => state().deliveries.find(s => s.id === id);

function log(text, ref, type = 'system', role = state().role) { state().acts.unshift({ id: 'ACT-' + (++state().seq.act), ts: nowIso(), role, type, text, ref }); }
function addAlert(level, title, desc, ref, kind, incidentId?: string) { const a = { id: 'ALT-' + pad4(++state().seq.alert), level, title, desc, ref, kind, ts: nowIso(), active: true, incidentId: incidentId || null, to: alertTo(kind) }; state().alerts.unshift(a); if (String(ref).startsWith('CT-') && ['deviation', 'door', 'temp', 'leak', 'stop', 'incident'].includes(kind)) agentAuto(getShip(ref), kind); return a; }
function resolveAlerts(ref, kinds?: string[]) { state().alerts.forEach(a => { if (a.ref === ref && a.active && (!kinds || kinds.includes(a.kind))) a.active = false; }); }


  const message = operationMessages(language);
  const nextShipId = () => `CT-2026-${pad4(state().seq.ship)}`;
  function validateShip(f) {
    const e: Record<string, string> = {};
    const req = { chemId: message("Select the chemical substance"), qty: message("Enter the quantity"), impId: message("Select the importer"), whId: message("Select the approved warehouse"), trnId: message("Select the carrier"), vehId: message("Select the vehicle"), drvId: message("Select the driver"), origin: message("Select the origin") };
    Object.entries(req).forEach(([k, m]) => { if (!f[k]) e[k] = m; });
    if (f.qty && (isNaN(+f.qty) || +f.qty <= 0)) e.qty = message("Enter a valid quantity greater than zero");
    if (f.qty && +f.qty > 30000) e.qty = message("Quantity exceeds the maximum capacity of registered vehicles (30,000 kg)");
    if (f.chemId && f.whId) { const c = R.chem(f.chemId), w = R.wh(f.whId); if (!w.classes.includes(c.cls)) e.whId = message("Warehouse not licensed for hazard class {0}", c.cls); }
    if (f.vehId && f.trnId && R.veh(f.vehId).trnId !== f.trnId) e.vehId = message("The vehicle does not belong to the selected carrier");
    if (f.drvId && f.trnId && R.drv(f.drvId).trnId !== f.trnId) e.drvId = message("The driver does not belong to the selected carrier");
    return e;
  }
  function createShipment(f) {
    const id = nextShipId(); state().seq.ship++;
    const w = R.wh(f.whId);
    const sh = { id, chemId: f.chemId, qty: +f.qty, impId: f.impId, whId: f.whId, trnId: f.trnId, vehId: f.vehId, drvId: f.drvId, origin: f.origin, dest: w.loc, route: w.route, status: 'pending_customs', createdAt: nowIso(), permit: null, trip: null, decision: null, incidentId: null, receivedQty: null };
    state().shipments.unshift(sh);
    log(message("New shipment registered ({0} — {1}) and transport request sent to customs", R.chem(f.chemId).name, kg(sh.qty)), id, 'shipment', 'owner');
    return sh;
  }
  function checksFor(sh) {
    const c = R.chem(sh.chemId), imp = R.imp(sh.impId), trn = R.trn(sh.trnId), drv = R.drv(sh.drvId), veh = R.veh(sh.vehId), wh = R.wh(sh.whId);
    const L = (label, iso, ref) => { const s = licState(iso); return { label, st: s === 'valid' ? 'ok' : s === 'soon' ? 'warn' : 'fail', why: s === 'valid' ? message("Valid until {0}", fmtD(iso, false)) : s === 'soon' ? message("expires in {0} days", daysTo(iso)) : message("Expired for {0} days", -daysTo(iso)), ref }; };
    return [
      L(message("Importer license"), imp.expiry, imp.license),
      L(message("Carrier’s hazardous materials license"), trn.expiry, trn.license),
      L(message("Driver’s hazardous materials transport certificate"), drv.expiry, drv.cert),
      L(message("Vehicle technical inspection"), veh.expiry, veh.id),
      L(message("Warehouse license"), wh.expiry, wh.license),
      { label: message("Warehouse licensed for hazard class {0}", c.cls), st: wh.classes && wh.classes.includes(c.cls) ? 'ok' : 'fail', why: wh.classes && wh.classes.includes(c.cls) ? message("Compatible") : message("Not licensed for this class") },
      { label: message("Driver and vehicle belong to the carrier"), st: drv.trnId === sh.trnId && veh.trnId === sh.trnId ? 'ok' : 'fail', why: drv.trnId === sh.trnId && veh.trnId === sh.trnId ? message("Matched") : message("Mismatched") },
      { label: message("QR code data matches the transport request"), st: 'ok', why: message("Matched") }
    ];
  }
  function approveShip(id) {
    const sh = getShip(id); if (!sh) return;
    sh.status = 'approved'; sh.decision = { type: 'approved', ts: nowIso() };
    sh.permit = { no: `EP-2026-${pad4(state().seq.permit++)}`, issued: nowIso(), valid: rel(3) };
    log(message("Customs approval and issue of electronic transport permit {0} (simulated)", sh.permit.no), id, 'customs', 'customs');
    log(message("Approved route activated: {0}", ROUTES[sh.route].name), id, 'trip', 'customs');
    resolveAlerts(id, ['customs']);
  }
  function decideShip(id, type, reason) {
    const sh = getShip(id); if (!sh) return;
    sh.status = type === 'reject' ? 'rejected' : 'needs_edit'; sh.decision = { type: type === 'reject' ? 'rejected' : 'edit', ts: nowIso(), reason };
    log((type === 'reject' ? message("Transport request rejected: ") : message("Change request on transport request: ")) + reason, id, 'customs', 'customs');
    if (type !== 'reject') addAlert('warning', message("Change request on shipment {0}", id), reason, id, 'customs');
  }

  /* ---------- trips ---------- */
  function tripEv(sh, text, tone = 'info') { sh.trip.events.unshift({ ts: nowIso(), text, tone }); }
  function startTrip(id) {
    const sh = getShip(id); if (!sh || sh.status !== 'approved') return false;
    sh.status = 'in_transit';
    sh.trip = { progress: 0, state: 'moving', startedAt: nowIso(), delay: 0, deviated: false, door: false, devCount: 0, passed: [0], events: [] };
    tripEv(sh, message("Trip started, passing through {0} (EC-01) — Simulated QR check", ROUTES[sh.route].cps[0][1]), 'ok');
    log(message("Trip started on the approved route ({0})", ROUTES[sh.route].name), id, 'trip', 'driver');
    return true;
  }
  function checkCps(sh) {
    const r = ROUTES[sh.route], t = sh.trip;
    r.cps.forEach((c, i) => { if (c[0] < 1 && c[0] <= t.progress + 1e-6 && !t.passed.includes(i)) { t.passed.push(i); tripEv(sh, message("Passed electronic checkpoint {0} — {1}", c[2], c[1]), 'ok'); log(message("Passing a checkpoint {0} — {1}", c[2], c[1]), sh.id, 'trip', 'driver'); } });
  }
  function moveTrip(sh, d) {
    const t = sh.trip; if (!t || t.state === 'arrived' || t.state === 'stopped') return;
    if (t.state === 'delayed') { t.state = 'moving'; if (sh.status === 'delayed') sh.status = 'in_transit'; }
    t.stopU = false;
    t.progress = Math.min(0.97, t.progress + d); if (!t.deviated) checkCps(sh);
  }
  function passCp(sh) {
    const r = ROUTES[sh.route], t = sh.trip; const i = r.cps.findIndex((c, k) => c[0] < 1 && !t.passed.includes(k));
    if (i < 0) return false; t.progress = Math.max(t.progress, r.cps[i][0]); if (t.state === 'delayed') { t.state = 'moving'; sh.status = 'in_transit'; } checkCps(sh); return true;
  }
  function delayTrip(sh) {
    const t = sh.trip; t.delay += 20; t.state = 'delayed'; if (sh.status === 'in_transit') sh.status = 'delayed';
    tripEv(sh, message("20-minute delay behind schedule (traffic congestion — simulated)"), 'warn');
    addAlert('warning', message("Shipment delayed {0}", sh.id), message("Total delay of {0} min behind the expected arrival time (simulated).", t.delay), sh.id, 'delay');
    log(message("Delay logged — total delay {0} min", t.delay), sh.id, 'alert', 'driver');
  }
  function deviateTrip(sh) {
    const t = sh.trip; t.deviated = true; t.devCount++; t.state = 'deviated'; if (sh.status !== 'incident') sh.status = 'deviated';
    tripEv(sh, message("Deviation from the approved route by about 3.2 km toward an unauthorized road (simulated)"), 'crit');
    addAlert('critical', message("Route deviation — {0}", sh.id), message("Truck {0} carrying {1} (UN {2}) Off the approved route.", sh.vehId, R.chem(sh.chemId).name, R.chem(sh.chemId).un), sh.id, 'deviation');
    log(message("Deviation from the approved route detected and a critical alert created"), sh.id, 'alert', 'driver');
  }
  function rejoinTrip(sh) {
    const t = sh.trip; t.deviated = false; if (sh.status !== 'incident') { t.state = 'moving'; sh.status = 'in_transit'; }
    tripEv(sh, message("Return to approved route"), 'ok'); resolveAlerts(sh.id, ['deviation']); log(message("Truck returned to the approved route"), sh.id, 'trip', 'driver');
  }
  function doorTrip(sh) {
    sh.trip.door = true; tripEv(sh, message("Door sensor: door/hatch opened outside an authorized location (simulated)"), 'crit');
    addAlert('critical', message("Door opened outside an authorized location — {0}", sh.id), message("Simulated sensor signal from vehicle {0} during the trip.", sh.vehId), sh.id, 'door');
    log(message("Critical alert: door opened outside the authorized location (simulated signal)"), sh.id, 'alert', 'driver');
  }
  function endTrip(sh) {
    const t = sh.trip; const r = ROUTES[sh.route];
    t.progress = 1; t.state = 'arrived'; t.arrivedAt = nowIso(); t.door = false; t.passed = r.cps.map((_, i) => i);
    sh.status = 'arrived'; tripEv(sh, message("Arrived at {0} — Awaiting receipt approval", r.cps[r.cps.length - 1][1]), 'ok');
    resolveAlerts(sh.id, ['delay', 'door', 'deviation']); log(message("Shipment arrived at the warehouse — awaiting receipt approval"), sh.id, 'trip', 'driver');
  }
  function speedOf(sh) { const t = sh.trip; if (!t) return 0; if (t.state === 'arrived' || t.state === 'stopped' || t.stopU) return 0; if (t.state === 'delayed') return 14; if (t.deviated) return 46; return 76 + Math.round(Math.sin(t.progress * 40) * 6); }
  function etaOf(sh) { const t = sh.trip, r = ROUTES[sh.route]; if (!t) return null; const rem = Math.round(r.mins * (1 - t.progress) + (t.state === 'arrived' ? 0 : t.delay)); return { rem, at: new Date(Date.now() + rem * 6e4).toISOString() }; }
  function latLon(sh) { const r = ROUTES[sh.route], p = sh.trip ? sh.trip.progress : 0; const la = r.a[0] + (r.b[0] - r.a[0]) * p, lo = r.a[1] + (r.b[1] - r.a[1]) * p; return message("{0}°N, {1}°E", la.toFixed(3), lo.toFixed(3)); }
  function locText(sh) {
    const r = ROUTES[sh.route], t = sh.trip; if (!t) return sh.origin;
    if (t.state === 'arrived') return r.cps[r.cps.length - 1][1];
    let a = 0; r.cps.forEach((c, i) => { if (c[0] <= t.progress) a = i; });
    const b = Math.min(a + 1, r.cps.length - 1);
    return message("between {0} ({1}) and {2} ({3}){4}", r.cps[a][2], language === 'ar' ? (r.cps[a][1].replace('نقطة ', '').replace('بوابة ', '')) : (r.cps[a][1].replace('Checkpoint ', '').replace('Gate ', '')), r.cps[b][2], language === 'ar' ? (r.cps[b][1].replace('نقطة ', '').replace('بوابة ', '')) : (r.cps[b][1].replace('Checkpoint ', '').replace('Gate ', '')), language === 'ar' ? (t.deviated ? ' — خارج المسار المعتمد بنحو 3.2 كم' : '') : (t.deviated ? ' — Off the approved route by about 3.2 km' : ''));
  }

  /* ---------- incidents & simulated AI ---------- */
  const INC_TYPES = [message("Route deviation with possible leak"), message("Possible substance leak"), message("Route deviation"), message("Road traffic accident"), message("Fire or smoke"), message("Vehicle technical fault"), message("Unauthorized cargo opening")];
  const FLAGS = [['leak', message("Visible or possible leak")], ['gas', message("Gas or vapour leak indicator from sensor")], ['heat', message("Cargo temperature rise")], ['odor', message("Unusual odor or vapours")], ['fire', message("Fire or smoke")], ['injuries', message("Human injuries")], ['residential', message("Near a residential area or wadi channel")], ['deviation', message("Off the approved route")]];
  function analyze(inc, chem) {
    const f = inc.flags || {}; const cls = chem.cls;
    let score = (f.gas ? 4 : 0) + (f.heat ? 3 : 0) + (f.leak ? 3 : 0) + (f.fire ? 4 : 0) + (f.injuries ? 4 : 0) + (f.residential ? 2 : 0) + (f.odor ? 1 : 0) + (f.deviation ? 1 : 0) + (['2.3', '6.1'].includes(cls) ? 2 : ['8', '3', '5.1'].includes(cls) ? 1 : 0);
    const level = score >= 6 ? 'crit' : score >= 4 ? 'warn' : score >= 2 ? 'info' : 'low';
    const L = ({ crit: [message("Critical"), message("Level 3 — multi-agency response"), 3], warn: [message("High"), message("Level 2 — emergency notification and follow-up"), 2], info: [message("Medium"), message("Level 1 — operational follow-up"), 1], low: [message("Low"), message("Level 0 — monitoring without escalation"), 0] } as const)[level];
    const prec = [message("Keep people away from the vehicle and do not approach or touch the substance."), message("Do not attempt to stop or clean up the leak except by trained and equipped teams."), message("Move upwind and wait for Civil Defence instructions on the isolation zone."), message("Provide response teams with the UN number UN {0} and hazard identification number {1} and the Safety Data Sheet (SDS).", chem.un, chem.kemler || '—')];
    if (cls === '3' || f.fire) prec.splice(2, 0, message("Remove ignition sources if safe to do so, and do not start the engine."));
    if (f.residential) prec.push(message("Inform the competent authorities of the nearby residential area or wadi channel to take necessary action."));
    const dept = []; if (f.leak || f.fire || f.injuries || level === 'crit') dept.push(message("Civil Defence and Ambulance Authority")); dept.push(message("Safety & Emergency Officer")); if (f.leak || f.residential) dept.push(message("Environment Authority")); if (f.deviation) dept.push(message("Royal Oman Police — Traffic")); if (f.injuries) dept.push(message("Competent health authorities"));
    const notify = [[message("Safety & Emergency Officer"), message("ChemTrack app — instant alert")], [message("Operations team"), message("Central monitoring dashboard")], ...(dept.includes(message("Civil Defence and Ambulance Authority")) ? [[message("Civil Defence and Ambulance Authority"), message("Emergency channel (simulated)")]] : []), ...(dept.includes(message("Environment Authority")) ? [[message("Environment Authority"), message("Environmental notice (simulated)")]] : []), ...(f.deviation ? [[message("Royal Oman Police — Traffic"), message("Operational notice (simulated)")]] : []), [message("Carrier"), message("Operator notice")]];
    const next = [message("Human review by an authorized officer to approve the escalation level."), message("Send notifications to the relevant authorities after approval."), message("Contact the driver to confirm the situation and current location."), message("Hold the shipment status until the competent authorities give clearance."), message("Document the evidence and attach field reports to the incident report.")];
    return { level, risk: L[0], esc: L[1], bars: L[2], score, prec, dept, notify, next, confidence: message("Medium — based only on the initial report data"), ts: nowIso() };
  }
  function createIncident(f, shipId) {
    const sh = getShip(shipId); const chem = R.chem(sh.chemId);
    const id = `INC-2026-${pad4(state().seq.inc++)}`;
    const flags = {}; FLAGS.forEach(([k]) => { if (f['fl_' + k]) flags[k] = true; });
    const inc = { analysis: null as ReturnType<typeof analyze> | null, id, shipmentId: shipId, vehId: sh.vehId, drvId: sh.drvId, chemId: sh.chemId, location: locText(sh), coords: latLon(sh), type: f.type || INC_TYPES[1], desc: f.desc || '', flags, attach: !!f.attach, ts: nowIso(), status: 'analysed', notifs: [], role: state().role };
    inc.analysis = analyze(inc, chem);
    state().incidents.unshift(inc);
    sh.status = 'incident'; sh.incidentId = id; if (sh.trip && sh.trip.state !== 'arrived') { sh.trip.state = 'stopped'; tripEv(sh, message("Incident report {0}: {1}", id, inc.type), 'crit'); }
    const lv = inc.analysis.level === 'crit' ? 'critical' : inc.analysis.level === 'warn' ? 'warning' : 'info';
    addAlert(lv, message("Incident report {0} — {1}", id, inc.type), message("{0} (UN {1}) — {2}. Preliminary classification: {3}.", chem.name, chem.un, inc.location, inc.analysis.risk), shipId, 'incident', id);
    log(message("Logged report {0} via truck QR scan {1}", id, sh.vehId), shipId, 'incident', state().role);
    log(message("Preliminary analysis via AI Agent: risk {0} — {1} (simulated output)", inc.analysis.risk, inc.analysis.esc), shipId, 'incident', state().role);
    return id;
  }
  function escalateInc(id, instant) {
    const inc = getInc(id); if (!inc) return;
    inc.status = 'escalated'; inc.escalatedAt = nowIso(); inc.reviewer = ROLES[state().role].name;
    inc.notifs = inc.analysis.notify.map((n, i) => ({ to: n[0], ch: n[1], ts: nowIso(), state: instant ? 'ack' : 'sent', ackTs: instant ? rel(0, 0, i + 1) : null }));
    log(message("Approve escalation ({0}) after human review, sending {1} notifications (simulated)", inc.analysis.esc, inc.notifs.length), inc.shipmentId, 'incident', state().role);
  }
  function containInc(id) {
    const inc = getInc(id); if (!inc) return; const sh = getShip(inc.shipmentId);
    inc.status = 'contained'; inc.containedAt = nowIso();
    if (sh && sh.trip && sh.trip.state !== 'arrived') { sh.trip.deviated = false; sh.trip.state = 'moving'; sh.status = 'in_transit'; tripEv(sh, message("Trip allowed to resume on the approved route under escort by the competent authorities (simulated)"), 'ok'); }
    state().alerts.forEach(a => { if (a.incidentId === id || (a.ref === inc.shipmentId && ['deviation', 'door'].includes(a.kind))) a.active = false; });
    log(message("Containment recorded for incident report {0} and trip resumed under escort (simulated)", id), inc.shipmentId, 'incident', state().role);
  }
  function closeInc(id) { const inc = getInc(id); if (!inc) return; inc.status = 'closed'; inc.closedAt = nowIso(); state().alerts.forEach(a => { if (a.incidentId === id) a.active = false; }); log(message("Close report {0}", id), inc.shipmentId, 'incident', state().role); }

  /* ---------- warehouse ---------- */
  function invItem(wh, chemId) { return state().inventory.find(i => i.wh === wh && i.chemId === chemId); }
  function addTx(wh, chemId, qty, type, ref, note) { state().tx.unshift({ id: 'TX-' + pad4(++state().seq.tx), ts: nowIso(), wh, chemId, qty, type, ref, note }); }
  function receiveShip(id, qty, loc, note = undefined) {
    const sh = getShip(id); if (!sh) return;
    let it = invItem(sh.whId, sh.chemId);
    if (!it) { it = { id: 'INV-' + pad(state().inventory.length + 1), wh: sh.whId, chemId: sh.chemId, qty: 0, reserved: 0, loc: loc || message("Temporary receiving area"), min: 5000 }; state().inventory.push(it); }
    if (loc) it.loc = loc;
    it.qty += +qty; sh.receivedQty = +qty; sh.status = 'received'; sh.receivedAt = nowIso();
    addTx(sh.whId, sh.chemId, +qty, 'receipt', id, note || message("Shipment receipt"));
    log(message("Shipment receipt approved at {0} and adding {1} to inventory", R.wh(sh.whId).name, kg(qty)), id, 'warehouse', 'warehouse');
    if (+qty !== sh.qty) log(message("Quantity variance recorded: {0} (linked {1})", kg(sh.qty - qty), language === 'ar' ? (sh.incidentId ? 'بالبلاغ ' + sh.incidentId : 'بمحضر الاستلام') : (sh.incidentId ? 'to incident report ' + sh.incidentId : 'to the receipt record')), id, 'warehouse', 'warehouse');
    resolveAlerts(id);
  }
  /* ---------- deliveries ---------- */
  function authCheck(f) {
    const r = R.rcp(f.recipientId), it = invItem(f.whId, f.chemId), c = R.chem(f.chemId);
    const avail = it ? it.qty - it.reserved : 0; const q = +f.qty || 0; const ls = licState(r.expiry);
    const dt = f.date ? new Date(f.date + 'T23:59') : null;
    return [
      { label: message("Recipient’s license to use hazardous materials"), st: ls === 'expired' ? 'fail' : ls === 'soon' ? 'warn' : 'ok', why: ls === 'expired' ? message("Expired for {0} days", -daysTo(r.expiry)) : message("Valid until {0}", fmtD(r.expiry, false)) },
      { label: message("Recipient authorized for the substance ({0})", c.name || '—'), st: r.permitted && r.permitted.includes(f.chemId) ? 'ok' : 'fail', why: r.permitted && r.permitted.includes(f.chemId) ? message("Listed in the authorization") : message("not listed in the recipient’s authorization") },
      { label: message("Quantity available in the warehouse"), st: q > 0 && q <= avail ? 'ok' : 'fail', why: message("Available: {0}", kg(avail)) },
      { label: message("Delivery date"), st: dt && dt >= new Date(new Date().toDateString()) ? 'ok' : 'fail', why: dt ? fmtD(dt.toISOString(), false) : message("Not set") }
    ];
  }
  function createDelivery(f, src = undefined) {
    const id = `DLV-2026-${pad4(state().seq.dlv++)}`; const r = R.rcp(f.recipientId);
    const d = { id, recipientId: f.recipientId, whId: f.whId, chemId: f.chemId, qty: +f.qty, date: new Date(f.date + 'T' + (f.time || '09:00')).toISOString(), time: f.time || '09:00', dest: r.loc, status: 'scheduled', createdAt: nowIso(), deliveredAt: null, signer: null, sig: null, trnId: 'TRN-201', vehId: 'VH-3320', drvId: 'DRV-2042', dispatched: false, src: src || null };
    state().deliveries.unshift(d);
    log(message("Create final delivery order {0} to {1} ({2}) after verifying authorization", id, r.name, kg(d.qty)), id, 'delivery', 'owner');
    return id;
  }
  function dispatchDlv(id) {
    const d = getDlv(id); if (!d || d.dispatched) return; const it = invItem(d.whId, d.chemId); if (it) it.reserved += d.qty;
    d.dispatched = true; d.status = 'out'; d.dispatchedAt = nowIso();
    addTx(d.whId, d.chemId, d.qty, 'reserve', id, message("Issue movement — quantity reserved pending receipt confirmation"));
    log(message("Create issue movement for delivery order {0} and reserving {1}", id, kg(d.qty)), id, 'warehouse', 'warehouse');
  }
  function confirmDlv(id, signer, sig) {
    const d = getDlv(id); if (!d) return; if (!d.dispatched) dispatchDlv(id);
    const it = invItem(d.whId, d.chemId); if (it) { it.qty -= d.qty; it.reserved = Math.max(0, it.reserved - d.qty); }
    d.status = 'delivered'; d.deliveredAt = nowIso(); d.signer = signer; d.sig = sig;
    addTx(d.whId, d.chemId, -d.qty, 'delivery', id, message("Delivery confirmed with electronic signature"));
    log(message("Final receipt confirmed with an electronic signature ({0}) and inventory updated", signer), id, 'delivery', 'recipient');
  }
  const DLV_ST = { scheduled: [message("Scheduled — awaiting issue"), 'info'], out: [message("Out for delivery"), 'blue'], delivered: [message("Delivered"), 'ok'] };
  const TX_T = { opening: [message("Migrated balance"), 'muted'], receipt: [message("Receipt"), 'ok'], reserve: [message("Issue (reserved)"), 'warn'], delivery: [message("Final delivery"), 'info'] };

  /* ---------- environment ---------- */
  const ENV_FIELDS = ['disp', 'batch', 'conc', 'planned', 'platform', 'operator', 'loc', 'date', 'oil', 'weather', 'sea', 'actual', 'actualLoc', 'eff', 'measures', 'lab'];
  function envCompleteness(o) { const n = ENV_FIELDS.filter(k => o[k] !== undefined && o[k] !== '' && o[k] !== null && o[k] !== message("Not available")).length; return Math.round(n / ENV_FIELDS.length * 100); }
  function envSummary() {
    const done = state().env.filter(o => o.status === message("Completed") && o.eff != null);
    const g: Record<string, EnvironmentResult[]> = {}; done.forEach(o => { (g[o.disp] ||= []).push(o); });
    const rows = Object.entries(g).map(([k, a]) => ({ disp: k, n: a.length, eff: Math.round(a.reduce((s, o) => s + +o.eff, 0) / a.length), comp: Math.round(a.reduce((s, o) => s + +o.completeness, 0) / a.length), oils: [...new Set(a.map(o => o.oil))], lab: a.filter(o => o.ind && o.ind.lab).length })).sort((a, b) => b.eff - a.eff);
    return { rows, n: done.length };
  }

  return {
    R, getShip, getInc, getDlv, log, addAlert, resolveAlerts,
    nextShipId,
    validateShip,
    createShipment,
    checksFor,
    approveShip,
    decideShip,
    tripEv,
    startTrip,
    checkCps,
    moveTrip,
    passCp,
    delayTrip,
    deviateTrip,
    rejoinTrip,
    doorTrip,
    endTrip,
    speedOf,
    etaOf,
    latLon,
    locText,
    INC_TYPES,
    FLAGS,
    analyze,
    createIncident,
    escalateInc,
    containInc,
    closeInc,
    invItem,
    addTx,
    receiveShip,
    authCheck,
    createDelivery,
    dispatchDlv,
    confirmDlv,
    DLV_ST,
    TX_T,
    ENV_FIELDS,
    envCompleteness,
    envSummary
  };
}
