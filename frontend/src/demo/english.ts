import { demoRoleNames, demoRoles, demoStartView } from './domain/demo-roles';
import { toText } from './ui/text';
import type { DemoFrame, DemoPage, FormField } from './screen-model';
import { defaultUI } from './application/default-ui';
import { DemoSnapshotStore } from './persistence/demo-snapshot-store';
import { ic } from './ui/icons';
import { posAt, subPts } from './domain/route-geometry';
import { DAY, nowIso, rel, pad, pad4, daysTo } from './domain/time-and-format';
import { seed, ROUTES } from './fixtures/english';
import { createDemoOperations } from './application/operations';
import Chart from 'chart.js/auto';
import qrcode from 'qrcode-generator';
import type { DevicePanel } from './devices/panel';
import type { LanguageSession, PrototypeRenderer, Role, FieldOptions } from './contracts';

export function createEnglishRenderer(CT_DEVICE: DevicePanel, languageState: LanguageSession, lifetime: AbortSignal): PrototypeRenderer {

/* ================= ChemTrack AI — core: constants, helpers, seed data, domain operations ================= */
const KEY = 'chemtrack_ai_demo_en_v1';
const snapshots = new DemoSnapshotStore(KEY);
const LANG = 'en', LANG_LABEL = 'العربية';
const langBtn = (cls = 'btn btn-outline btn-sm') => `<button class="${cls} lang-btn" data-a="lang" title="${LANG_LABEL}" aria-label="${LANG_LABEL}" lang="ar">ع</button>`;
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = n => Number(n || 0).toLocaleString('en-US');
const AR_M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtD(iso, time = true) { if (!iso) return '—'; const d = new Date(iso); const s = `${pad(d.getDate())} ${AR_M[d.getMonth()]} ${d.getFullYear()}`; return time ? `${s}, ${pad(d.getHours())}:${pad(d.getMinutes())}` : s; }
function fmtT(iso) { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
const isoDate = iso => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const kg = n => `${fmtN(n)} kg`;
const tons = n => `${(Number(n || 0) / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} t`;
const bid = s => `<bdi class="mono">${esc(s)}</bdi>`;
function licState(iso) { if (!iso) return 'na'; const d = daysTo(iso); return d < 0 ? 'expired' : d <= 45 ? 'soon' : 'valid'; }
const LIC = { valid: ['Valid', 'ok'], soon: ['Expiring soon', 'warn'], expired: ['Expired', 'crit'], na: ['N/A', 'muted'] };
const badge = (label, tone = 'muted') => `<span class="badge b-${tone}"><i></i>${label}</span>`;
function licBadge(iso) { const s = licState(iso); const d = daysTo(iso); const extra = s === 'soon' ? ` (${d} days)` : ''; return badge(LIC[s][0] + extra, LIC[s][1]); }

/* ---------- icons (stroke, 24 grid) ---------- */
const LOGO = `<img class="logo-img" src="images/chemtrack-mark.png" alt="ChemTrack logo" width="26" height="34">`;
const LOGO_BIG = (h = 72) => `<img class="logo-full" src="images/chemtrack-full.png" alt="ChemTrack logo" style="height:${h}px;width:auto">`;

/* ---------- hazard placards (ADR / UN Model Regulations) ---------- */
const HZ = {
  '8': { bg: 'linear-gradient(135deg,#fff 50%,#1b1b1b 50%)', fg: '#fff', label: 'Corrosive substances', low: true },
  '3': { bg: '#D9312B', fg: '#fff', label: 'Flammable liquids' },
  '5.1': { bg: '#F2C200', fg: '#111', label: 'Oxidizing substances' },
  '2.3': { bg: '#fff', fg: '#111', label: 'Toxic gases' },
  '6.1': { bg: '#fff', fg: '#111', label: 'Toxic substances' },
  '9': { bg: 'repeating-linear-gradient(45deg,#fff 0 4px,#fff 4px 6px),linear-gradient(135deg,transparent 50%,#fff 50%),repeating-linear-gradient(135deg,#111 0 3px,#fff 3px 6px)', fg: '#111', label: 'Miscellaneous dangerous goods / environmentally hazardous', low: true }
};
HZ['9'].bg = 'linear-gradient(135deg,transparent 50%,#fff 50%),repeating-linear-gradient(45deg,#111 0 2.5px,#fff 2.5px 5px)';
function hz(cls, lg = false) { const h = HZ[cls] || HZ['9']; return `<span class="hz ${lg ? 'hz-lg' : ''}" title="Hazard class ${esc(cls)} — ${h.label}" role="img" aria-label="Hazard class ${esc(cls)}"><span class="hz-d" style="background:${h.bg}"></span><span class="hz-n ${h.low ? 'low' : ''}" style="color:${h.fg}">${esc(cls)}</span></span>`; }
const unp = (k, un, lg = false) => `<span class="unp ${lg ? 'unp-lg' : ''}" title="Orange identification plate: hazard identification number above the UN"><b>${esc(k || '—')}</b><b>${esc(un)}</b></span>`;

/* ---------- QR ---------- */
function qrSvg(text, px = 120) {
  try {
    if (qrcode) {
      const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#0B1B36"/></svg>`;
    }
  } catch (e) { /* fall through */ }
  const n = 25; let h = 2166136261; for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
  let d = '';
  const finder = (x, y) => { d += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5z M${x + 2} ${y + 2}h3v3h-3z`; };
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const inF = (r < 8 && c < 8) || (r < 8 && c > n - 9) || (r > n - 9 && c < 8); if (!inF && rnd() > .52) d += `M${c} ${r}h1v1h-1z`; }
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#0B1B36" fill-rule="evenodd"/></svg>`;
}
const qrBox = (payload, label, px = 112) => `<span class="qr-box">${qrSvg(payload, px)}<small>${esc(label)}</small></span>`;

/* ---------- roles & views ---------- */
const ALL_VIEWS = ['dashboard', 'lookup', 'alerts', 'new-shipment', 'customs', 'route', 'tracking', 'device', 'driver-app', 'agent', 'incident', 'environment', 'warehouse', 'delivery', 'registry', 'reports', 'system', 'roadmap', 'advisor', 'sds'];
const ROLES: Record<string, Role> = {
  admin: { name: demoRoleNames.admin.en, tag: 'System Admin', icon: 'dashboard', desc: 'Full permissions to follow all operations, records, reports and integration status in the platform.', perms: ['Access to all sections', 'Managing records and demo data', 'Monitoring integration and operations status'], views: ALL_VIEWS },
  owner: { name: demoRoleNames.owner.en, tag: 'Importer / Chemical Company', icon: 'building', desc: 'The importing or owning party of the shipment. Registers transport requests and follows them through final delivery.', perms: ['Registering shipments and creating transport requests', 'Status monitoring and live tracking', 'Creating final delivery orders'], views: ['dashboard', 'lookup', 'alerts', 'new-shipment', 'route', 'tracking', 'device', 'warehouse', 'delivery', 'registry', 'reports', 'system'] },
  transport: { name: demoRoleNames.transport.en, tag: 'Logistics Company', icon: 'truck', desc: 'Managing the fleet and drivers and planning trips on approved routes.', perms: ['Viewing approved routes', 'Starting and monitoring trips', 'Reporting incidents'], views: ['dashboard', 'lookup', 'alerts', 'route', 'tracking', 'device', 'driver-app', 'agent', 'incident', 'registry', 'reports', 'system'] },
  driver: { name: demoRoleNames.driver.en, tag: 'Driver', icon: 'id', desc: 'Carrying out the trip on the approved route, passing electronic checkpoints and reporting immediately.', perms: ['Start trip', 'Passing checkpoints', 'Incident report via truck QR'], views: ['driver-app', 'dashboard', 'lookup', 'alerts', 'route', 'tracking', 'device', 'incident', 'system'] },
  warehouse: { name: demoRoleNames.warehouse.en, tag: 'Warehouse Manager', icon: 'warehouse', desc: 'Receiving shipments and managing inventory and issue movements linked to delivery orders.', perms: ['Approving shipment receipts', 'Creating issue movements', 'Inventory movement log'], views: ['dashboard', 'lookup', 'alerts', 'warehouse', 'delivery', 'reports', 'system'] },
  regulator: { name: demoRoleNames.regulator.en, tag: 'Regulatory Authority', icon: 'shield', desc: 'Proposed interface for Customs, the Environment Authority and Civil Defence: approving shipments, reviewing incidents and escalation, and environmental oversight. Integration with government bodies is proposed, not an existing official integration.', perms: ['Customs verification and shipment approval', 'Reviewing incidents and approving escalation', 'Environmental oversight and reports'], views: ['dashboard', 'lookup', 'alerts', 'customs', 'tracking', 'device', 'agent', 'incident', 'environment', 'registry', 'reports', 'system'] },
  recipient: { name: demoRoleNames.recipient.en, tag: 'Recipient', icon: 'pkgcheck', desc: 'The party that uses the substance. Verifies the shipment via QR and signs electronically on receipt.', perms: ['QR verification at delivery', 'Confirm substance and quantity', 'Electronic signature'], views: ['dashboard', 'lookup', 'alerts', 'delivery', 'system'] },
  customs: { hidden: true, name: 'Customs', tag: 'Customs', icon: 'shield', desc: '', perms: [], views: ['dashboard', 'lookup', 'alerts', 'customs', 'tracking', 'device', 'registry', 'reports', 'system'] },
  env: { hidden: true, name: 'Environment Authority', tag: 'Environment Authority', icon: 'waves', desc: '', perms: [], views: ['dashboard', 'lookup', 'alerts', 'environment', 'agent', 'incident', 'registry', 'reports', 'system'] },
  safety: { hidden: true, name: 'Safety & Emergency Officer', tag: 'Safety & Emergency', icon: 'siren', desc: '', perms: [], views: ['dashboard', 'lookup', 'alerts', 'tracking', 'device', 'agent', 'incident', 'environment', 'reports', 'system'] }
};
const ROLE_LIST = demoRoles.map(role => role.key);
const VIEWS = {
  dashboard: ['Operations Dashboard', 'Overview', 'dashboard'],
  lookup: ['Shipment Lookup', 'Overview', 'search'],
  alerts: ['Notification Center', 'Overview', 'bell'],
  'new-shipment': ['Register Shipment & Transport Request', 'Operations', 'filePlus'],
  customs: ['Customs Verification', 'Operations', 'shield'],
  route: ['Smart Route Planning', 'Operations', 'route'],
  tracking: ['Live Shipment Tracking', 'Operations', 'truck'],
  'driver-app': ['Driver App', 'Operations', 'phone'],
  device: [CT_DEVICE.title(LANG), 'Operations', 'signal'],
  agent: ['AI Safety Agent', 'AI & Safety', 'spark'],
  incident: ['Incidents & Escalation', 'AI & Safety', 'siren'],
  environment: ['Environmental impact analysis of dispersants', 'AI & Safety', 'waves'],
  warehouse: ['Warehouse Management', 'Inventory & Delivery', 'warehouse'],
  delivery: ['Final Delivery', 'Inventory & Delivery', 'pkgcheck'],
  registry: ['National Registry of Substances & Parties', 'Records & Admin', 'flask'],
  reports: ['Reports & Audit Log', 'Records & Admin', 'report'],
  system: ['Integration & Operations Status', 'Records & Admin', 'layers'],
  roadmap: ['Roadmap & Market', 'Project', 'flag'],
  advisor: ['Smart Storage Advisor', 'AI & Safety', 'spark'],
  sds: ['Document Reader (SDS)', 'Operations', 'doc'],
};
const NAV: [string, string[]][] = [
  ['Overview', ['dashboard', 'lookup', 'alerts']],
  ['AI & Safety', ['agent', 'advisor', 'incident', 'environment']],
  ['Operations', ['new-shipment', 'sds', 'customs', 'route', 'tracking', 'device', 'driver-app']],
  ['Inventory & Delivery', ['warehouse', 'delivery']],
  ['Records & Admin', ['registry', 'reports', 'system']],
  ['Project', ['roadmap']]
];
const NAV_LABEL = { device: CT_DEVICE.label(LANG), dashboard: 'Dashboard', lookup: 'Shipment Lookup', alerts: 'Notification Center', 'driver-app': 'Driver App', agent: 'AI Safety Agent', system: 'Integration status', 'new-shipment': 'Register Shipment', customs: 'Customs Verification', route: 'Route Planning', tracking: 'Live Tracking', incident: 'Incidents & Escalation', environment: 'Environmental Impact', warehouse: 'Warehouse Management', delivery: 'Final Delivery', registry: 'National Registry', reports: 'Reports & Audit', roadmap: 'Roadmap & Market', advisor: 'Storage Advisor', sds: 'Document Reader' };

/* ---------- shipment statuses ---------- */
const ST = {
  pending_customs: ['Awaiting customs review', 'info'],
  needs_edit: ['Changes required', 'warn'],
  rejected: ['Rejected', 'crit'],
  approved: ['Approved — ready for transport', 'ok-soft'],
  in_transit: ['In transit', 'blue'],
  delayed: ['Delayed', 'warn'],
  deviated: ['Route deviation', 'crit'],
  incident: ['Active incident report', 'crit'],
  arrived: ['Arrived — awaiting receipt', 'info'],
  received: ['Received at warehouse', 'ok']
};
const stBadge = s => badge((ST[s] || [s])[0], (ST[s] || [0, 'muted'])[1]);
const MOVING = ['in_transit', 'delayed', 'deviated', 'incident'];

/* ---------- routes (simulated geometry on a schematic map of northern Oman) ---------- */
/* ---------- registry ---------- */
const ENT = {
  chemicals: { label: 'Chemical Substances', one: 'Chemical substance', prefix: 'CHM', icon: 'flask' },
  importers: { label: 'Importing Companies', one: 'Importing company', prefix: 'IMP', icon: 'building' },
  transporters: { label: 'Carriers', one: 'carrier', prefix: 'TRN', icon: 'truck' },
  drivers: { label: 'Approved Drivers', one: 'Approved driver', prefix: 'DRV', icon: 'id' },
  vehicles: { label: 'Registered Vehicles', one: 'vehicles', prefix: 'VH', icon: 'truck' },
  warehouses: { label: 'Warehouses', one: 'Warehouse', prefix: 'WH', icon: 'warehouse' },
  recipients: { label: 'Final Recipients', one: 'Final recipient', prefix: 'RCP', icon: 'pkgcheck' }
};

/* ================= state ================= */
let S;
/* ---------- shipments ---------- */
const {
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
} = createDemoOperations(LANG, {
  state: () => S, routes: ROUTES, roles: ROLES, kg, licState, fmtD, alertTo, agentAuto,
});

/* ================= views: shell, landing, roles, dashboard, registry, shipments, customs ================= */
const can = v => v === 'roadmap' || v === 'advisor' || v === 'agent' || (v === 'sds' && can('new-shipment')) || ROLES[S.role].views.includes(v);
const phead = (title, desc, actions = '') => `<div class="phead"><div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ''}</div>${actions ? `<div class="row-wrap">${actions}</div>` : ''}</div>`;
const simNote = t => `<div class="notice sim">${ic('info', 16)}<span>${t}</span></div>`;
function initForm(name, defs) { const f = S.ui.forms[name] || (S.ui.forms[name] = {}); Object.entries(defs).forEach(([k, v]) => { if (f[k] === undefined) f[k] = v; }); return f; }
function fieldModel(form: string, key: string, label: string, type = 'text', options: FieldOptions = {}): FormField {
  return {
    id: `f-${form}-${key}`, path: `${form}.${key}`, label, type, options,
    value: String(S.ui.forms[form]?.[key] ?? ''), error: S.ui.errors[form]?.[key],
    placeholder: options.ph ?? (type === 'select' ? 'Select…' : ''),
  };
}

function fld(form, key, label, type = 'text', o: FieldOptions = {}) {
  const v = (S.ui.forms[form] || {})[key] ?? ''; const err = (S.ui.errors[form] || {})[key]; const id = `f-${form}-${key}`;
  let ctl;
  if (type === 'select') ctl = `<select id="${id}" data-f="${form}.${key}" ${o.r ? 'data-r="1"' : ''}><option value="">${o.ph || 'Select…'}</option>${(o.options || []).map(([val, lab]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
  else if (type === 'textarea') ctl = `<textarea id="${id}" data-f="${form}.${key}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>`;
  else if (type === 'ro') ctl = `<div class="ro" id="${id}">${o.html ?? esc(v || '—')}</div>`;
  else ctl = `<input id="${id}" type="${type}" data-f="${form}.${key}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" ${o.min !== undefined ? `min="${o.min}"` : ''} ${o.dir ? `dir="${o.dir}"` : ''} ${o.r ? 'data-r="1"' : ''}>`;
  return `<div class="fld ${o.cls || ''} ${err ? 'has-err' : ''}"><label class="lab" for="${id}">${label}${o.req ? '<i class="req">*</i>' : ''}</label>${ctl}${o.hint ? `<small class="hint">${o.hint}</small>` : ''}${err ? `<small class="err">${ic('alert', 13)} ${err}</small>` : ''}</div>`;
}
const opts = (arr, lab = undefined) => arr.map(x => [x.id, lab ? lab(x) : `${x.name} — ${x.id}`]);

/* ---------- shell ---------- */
function shell() {
  const v = S.ui.view, r = ROLES[S.role]; const act = S.alerts.filter(a => a.active).length;
  const crit = S.alerts.filter(a => a.active && a.level === 'critical').length;
  const nav = NAV.filter(([g, items]) => items.some(it => can(it))).map(([g, items]) => `<div class="nav-g"><small>${g}</small>${items.filter(it => can(it)).map(it => { const ok = can(it); const n = it === 'incident' && crit ? `<span class="n">${crit}</span>` : it === 'customs' && ok ? (() => { const c = S.shipments.filter(s => s.status === 'pending_customs').length; return c ? `<span class="n" style="background:#2F6FD6">${c}</span>` : ''; })() : ''; return `<button class="nav-i ${v === it ? 'on' : ''} ${ok ? '' : 'nav-lock'}" data-a="go" data-x="${it}" ${v === it ? 'aria-current="page"' : ''}>${ic(VIEWS[it][2], 18)}<span>${NAV_LABEL[it]}</span>${ok ? n : `<span class="lk" title="Not available for this role">${ic('lock', 14)}</span>`}</button>`; }).join('')}</div>`).join('');
  return ({
    kind: "platform-shell" as const,
    divClass: "shell " + toText(S.ui.navOpen ? 'nav-open' : '') + " " + toText(S.demo.active ? 'with-demo' : ''),
    icon: ({ name: r.icon, size: 18 }),
    rName: toText(r.name),
    swapIcon: ({ name: 'swap', size: 16 }),
    nav: toText(nav),
    playIcon: ({ name: 'play', size: 15 }),
    refreshIcon: ({ name: 'refresh', size: 15 }),
    menuIcon: ({ name: 'menu', size: 18 }),
    arrowLIcon: ({ name: 'arrowL', size: 16 }),
    dashboardIcon: ({ name: 'dashboard', size: 17 }),
    viewsV: toText(VIEWS[v] ? VIEWS[v][1] : ''),
    vDashboardSection: v !== 'dashboard' ? ({ navLabelV: toText(NAV_LABEL[v] || '') }) : null,
    viewsV2: toText(VIEWS[v] ? VIEWS[v][0] : ''),
    searchIcon: ({ name: 'search', size: 15 }),
    inputValue: toText(S.ui.gq || ''),
    langBtn: toText(langBtn('btn btn-sm')),
    infoIcon: ({ name: 'info', size: 14 }),
    roleListRows: ROLE_LIST.map(k => ({ optionValue: toText(k), selected: toText(k === S.role ? 'selected' : ''), rolesKName: toText(ROLES[k].name) })),
    rolesSRoleHiddenSection: ROLES[S.role].hidden ? ({ optionValue: toText(S.role), rolesSRoleName: toText(ROLES[S.role].name) }) : null,
    buttonNotifToggleClass: "icon-btn bell " + toText(S.ui.notifOpen ? 'on' : ''),
    buttonNotifToggleAriaExpanded: toText(S.ui.notifOpen),
    bellIcon: ({ name: 'bell', size: 18 }),
    unreadCountSection: unreadCount() ? ({ unreadCount: toText(unreadCount()) }) : null,
    sUiNotifOpen: toText(S.ui.notifOpen ? notifPanel() : ''),
    sDemoActive: toText(S.demo.active ? "" : `<button class="btn btn-demo" data-a="demo-start">${ic('play', 14)}<span>Start guided demo</span></button>`)
  });
}
function viewLocked(v) {
  const need = Object.entries(ROLES).filter(([, r]) => !r.hidden && r.views.includes(v));
  return ({
    kind: "restricted" as const,
    lockIcon: ({ name: 'lock', size: 30 }),
    navLabelV: toText(NAV_LABEL[v]),
    rolesSRoleName: toText(ROLES[S.role].name),
    needRows: need.map(([k, r]) => ({ buttonRoleGoDataX: toText(k), buttonRoleGoDataY: toText(v), icon: ({ name: r.icon, size: 16 }), rName: toText(r.name) }))
  });
}

/* ---------- landing ---------- */
const FEATS = [
  ['flask', 'National Registry of Substances & Parties', 'Register substances with UN numbers and hazard classes, alongside parties, licenses and expiry dates in one place.'],
  ['qr', 'Digital identity via QR Code', 'Every shipment, driver, vehicle and warehouse has a unique verification code scanned at every handover and checkpoint.'],
  ['shield', 'Instant customs verification', 'Automatic review of licenses and permits before approving the transport request and issuing the electronic permit.'],
  ['route', 'Electronic routes and checkpoints', 'An approved route for every trip, with roadside checkpoints and an estimated arrival time.'],
  ['truck', 'GPS tracking and deviation detection', 'Tracking the truck’s position, speed and route compliance, with instant alerts for any violation.'],
  ['spark', 'AI Agent for incident reports', 'Preliminary analysis of the report, suggesting the escalation level and the relevant authorities, with mandatory human review.'],
  ['warehouse', 'Inventory and final delivery', 'Inventory updates automatically on receipt and issue, with an electronic signature on delivery to the recipient.'],
  ['waves', 'Environmental impact analysis', 'Documenting oil dispersant operations and comparing results to support specialists’ decisions, not replace them.']
];
const FLOW = [['filePlus', 'Registration', 'Shipment Owner'], ['shield', 'Customs Verification', 'Customs'], ['route', 'Route approval', 'Carrier'], ['truck', 'Transport & tracking', 'Driver'], ['warehouse', 'Receipt at the warehouse', 'Warehouse Officer'], ['pkgcheck', 'Final Delivery', 'Final recipient'], ['report', 'Reports & Audit', 'Regulators']];
function heroPanel() {
  const cps = [0, .27, .55, .8, 1];
  return `<div class="hp" aria-label="Platform preview"><div class="hp-h">${badge('In transit', 'blue')}<bdi class="mono" style="font-weight:600">CT-2026-0427</bdi><span class="muted small" style="margin-inline-start:auto">Simulated update every 30 seconds</span></div>
  <div class="hp-b">
    <div class="hp-ship">${hz('8', true)}${unp('80', '1789', true)}<div><b>Hydrochloric acid 33%</b><small>8,000 kg · Tanker <bdi class="mono">VH-4102</bdi></small></div></div>
    <div class="hp-route"><div class="hp-line"><i></i>${cps.map(p => `<span class="hp-cp ${p <= .55 ? 'd' : ''}" style="left:${p * 100}%"></span>`).join('')}<span class="hp-truck" style="left:58%">${ic('truck', 15)}</span></div>
      <div class="hp-labels"><span>Sohar Port</span><span>Al Khaburah</span><span>Al Musanaah</span><span>Barka</span><span>Al Rusayl</span></div></div>
    <div class="hp-stats"><div><small>Speed</small><b>78 <small>km/h</small></b></div><div><small>ETA</small><b>1 h 04 min</b></div><div><small>Route compliance</small><b style="color:var(--teal-ink)">Compliant</b></div></div>
    <div class="hp-verify">${ic('shield', 18)} QR check at EC-03 · Valid electronic transport permit</div>
  </div></div>`;
}
function viewHome() {
  return ({
    kind: "home" as const,
    langBtn: toText(langBtn()),
    dashboardIcon: ({ name: 'dashboard', size: 18 }),
    playIcon: ({ name: 'play', size: 16 }),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.lookQ || ''),
    heroPanel: toText(heroPanel()),
    sparkIcon2: ({ name: 'spark', size: 14 }),
    sparkIcon3: ({ name: 'spark', size: 17 }),
    playIcon2: ({ name: 'play', size: 16 }),
    featsRows: FEATS.map(f => ({ icon: ({ name: f[0], size: 20 }), f1: toText(f[1]), f2: toText(f[2]) })),
    flowRows: FLOW.map(f => ({ icon: ({ name: f[0], size: 22 }), f1: toText(f[1]), f2: toText(f[2]) })),
    sirenIcon: ({ name: 'siren', size: 18 }),
    playIcon3: ({ name: 'play', size: 16 }),
    logoBig2: toText(LOGO_BIG(56))
  });
}

/* ---------- role selection ---------- */
function viewRoles() {
  return ({
    kind: "roles" as const,
    langBtn: toText(langBtn()),
    arrowLIcon: ({ name: 'arrowL', size: 16 }),
    arrowLIcon2: ({ name: 'arrowL', size: 16 }),
    heading: ({ title: 'Choose your role in the platform', description: 'Each role has a different dashboard, permissions and actions. Switching is instant with no sign-in, for demonstration purposes only, and does not represent a real authentication system.', actions: '' }),
    roles: ROLE_LIST.map(k => [k, ROLES[k]] as const).map(([k, r], i) => ({ buttonPickRoleClass: "rcard " + toText(k === S.role ? 'on' : ''), buttonPickRoleDataX: toText(k), icon: ({ name: r.icon, size: 22 }), i1: toText(i + 1), rTag: toText(r.tag), rName: toText(r.name), rDesc: toText(r.desc), rPermsRows: r.perms.map(p => ({ checkIcon: ({ name: 'check', size: 14 }), p: toText(p) })), arrowRIcon: ({ name: 'arrowR', size: 16 }) })),
    simNote: toText(simNote('Permissions here are an illustrative simulation of role-based access (Role-Based Access). In the real platform, integration would be with accredited digital identity systems.'))
  });
}

/* ---------- dashboard ---------- */
function kpiData() {
  const sh = S.shipments; const inT = sh.filter(s => MOVING.includes(s.status)).length;
  const done = sh.filter(s => s.status === 'received').length; const late = sh.filter(s => s.status === 'delayed').length;
  const al = S.alerts.filter(a => a.active); const crit = al.filter(a => a.level === 'critical').length;
  const stock = S.inventory.reduce((a, i) => a + i.qty, 0); const trips = sh.filter(s => s.trip);
  const dev = trips.filter(s => s.trip.devCount > 0).length; const comp = trips.length ? Math.round((1 - dev / trips.length) * 1000) / 10 : 100;
  return [
    ['Total shipments', sh.length, '', 'pkg', 'blue', 'reports', 'All shipments registered in the prototype'],
    ['Shipments in transit', inT, '', 'truck', 'blue', 'tracking', 'On the road now'],
    ['Completed shipments', done, '', 'check', 'ok', 'warehouse', 'Received at warehouses'],
    ['Delayed shipments', late, '', 'clock', late ? 'warn' : 'ok', 'tracking', 'Exceeded the expected time'],
    ['Active alerts', al.length, '', 'bell', crit ? 'crit' : 'warn', 'alerts', crit ? `${crit} Critical` : 'No critical alerts'],
    ['High-risk shipments', sh.filter(s => s.trip && MOVING.includes(s.status) && ['high', 'crit'].includes(shipRisk(s).lv)).length, '', 'alert', sh.some(s => s.trip && MOVING.includes(s.status) && ['high', 'crit'].includes(shipRisk(s).lv)) ? 'crit' : 'ok', 'agent', 'As assessed by AI Safety Agent'],
    ['Current inventory', (stock / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }), 't', 'warehouse', 'blue', 'warehouse', `in ${S.reg.warehouses.length} warehouses`],
    ['Route compliance rate', comp, '%', 'route', comp >= 90 ? 'ok' : 'warn', 'reports', `${dev} of ${trips.length} trips with a recorded deviation`]
  ];
}
function roleTasks() {
  const c = st => S.shipments.filter(s => st.includes(s.status)).length;
  const dl = st => S.deliveries.filter(d => st.includes(d.status)).length;
  switch (S.role) {
    case 'admin': return [['Active alerts', allAlerts().filter(a => a.active).length, 'alerts', 'warn'], ['Shipments on the road', c(MOVING), 'tracking', 'blue'], ['Integration status', '!', 'system', 'info']];
    case 'regulator': return [['Requests awaiting approval', c(['pending_customs']), 'customs', 'info'], ['Reports awaiting escalation', S.incidents.filter(i => i.status === 'analysed').length, 'incident', 'crit'], ['Planned environmental operations', S.env.filter(o => o.status === 'Planned').length, 'environment', 'blue']];
    case 'owner': return [['Shipments needing changes', c(['needs_edit']), 'new-shipment', 'warn'], ['Awaiting customs review', c(['pending_customs']), 'new-shipment', 'info'], ['Open delivery orders', dl(['scheduled', 'out']), 'delivery', 'blue']];
    case 'customs': return [['Requests awaiting review', c(['pending_customs']), 'customs', 'info'], ['Requests returned for changes', c(['needs_edit']), 'customs', 'warn'], ['Valid permits', c(['approved', ...MOVING]), 'tracking', 'ok']];
    case 'transport': return [['Trips ready to start', c(['approved']), 'route', 'ok'], ['Active trips', c(MOVING), 'tracking', 'blue'], ['Fleet alerts', S.alerts.filter(a => a.active && String(a.ref).startsWith('CT-')).length, 'tracking', 'warn']];
    case 'driver': return [['Active trips', c(MOVING), 'tracking', 'blue'], ['Trips awaiting start', c(['approved']), 'route', 'ok'], ['Report an incident', '!', 'incident', 'crit']];
    case 'warehouse': return [['Shipments awaiting receipt', c(['arrived']), 'warehouse', 'warn'], ['Shipments en route', c(MOVING), 'warehouse', 'blue'], ['Orders awaiting issue', dl(['scheduled']), 'warehouse', 'info']];
    case 'recipient': return [['Deliveries awaiting confirmation', dl(['scheduled', 'out']), 'delivery', 'info'], ['Completed deliveries', dl(['delivered']), 'delivery', 'ok']];
    case 'env': return [['Planned operations', S.env.filter(o => o.status === 'Planned').length, 'environment', 'info'], ['Incidents with environmental impact', S.incidents.filter(i => i.flags && i.flags.leak).length, 'incident', 'warn'], ['Operation records', S.env.length, 'environment', 'blue']];
    case 'safety': return [['Active critical alerts', S.alerts.filter(a => a.active && a.level === 'critical').length, 'incident', 'crit'], ['Reports awaiting escalation', S.incidents.filter(i => i.status === 'analysed').length, 'incident', 'warn'], ['Shipments on the road', c(MOVING), 'tracking', 'blue']];
  }
  return [];
}
function alertItem(a) {
  const icn = a.level === 'critical' ? 'alert' : a.level === 'warning' ? 'clock' : 'info';
  return `<button class="aitem l-${a.level} ${a.active ? '' : 'res'} ${S.ui.hlAlert === a.id ? 'hl' : ''}" data-a="alert" data-x="${a.id}"><span class="a-ic">${ic(icn, 17)}</span><span style="flex:1;min-width:0"><b>${esc(a.title)}</b><p>${esc(a.desc)}</p><time>${fmtD(a.ts)}${a.active ? '' : ' · Resolved'}</time></span></button>`;
}
function shipRow(s, hl = false) {
  const c = R.chem(s.chemId);
  return `<tr class="click ${hl === s.id ? 'hl' : ''}" data-a="ship" data-x="${s.id}"><td class="nowrap">${bid(s.id)}</td><td><div class="row" style="gap:8px">${hz(c.cls)}<div><div class="cellmain">${esc(c.name)}</div><div class="cellsub">UN ${bid(c.un)}</div></div></div></td><td class="nowrap num">${kg(s.qty)}</td><td><div class="cellmain">${esc(R.wh(s.whId).name)}</div><div class="cellsub">${esc(R.imp(s.impId).name)}</div></td><td>${stBadge(s.status)}</td><td class="nowrap cellsub">${fmtD(s.createdAt)}</td></tr>`;
}
const SHIP_TH = '<thead><tr><th>Shipment number</th><th>Substance</th><th>Quantity</th><th>Destination / importer</th><th>Status</th><th>Registration date</th></tr></thead>';
function viewDashboard() {
  const r = ROLES[S.role];
  const tasks = roleTasks();
  const al = allAlerts().slice(0, 7);
  const f = S.ui.dashFilter;
  const list = [...S.shipments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(s => f === 'all' || (f === 'moving' ? MOVING.includes(s.status) : s.status === f)).slice(0, 8);
  const counts = {}; S.shipments.forEach(s => counts[s.status] = (counts[s.status] || 0) + 1);
  const QUICK = [['lookup', 'Shipment Lookup', 'search'], ['new-shipment', 'Register Shipment', 'filePlus'], ['customs', 'Customs Verification', 'shield'], ['tracking', 'Live Tracking', 'truck'], ['incident', 'Incident report', 'siren'], ['warehouse', 'Warehouse', 'warehouse'], ['reports', 'Reports', 'report']];
  return ({
    kind: "dashboard" as const,
    icon: ({ name: r.icon, size: 22 }),
    rName: toText(r.name),
    rDesc: toText(r.desc),
    tasksRows: tasks.map(t => ({ buttonGoClass: "task t-" + toText(t[3]), buttonGoDataX: toText(t[2]), t1: toText(t[1]), t0: toText(t[0]), chevRIcon: ({ name: 'chevR', size: 14 }) })),
    kpiDataRows: kpiData().map(k => ({ buttonGoClass: "kpi t-" + toText(k[4]) + " " + toText(k[4] === 'crit' && k[1] ? 'hot' : ''), buttonGoDataX: toText(k[5]), k0: toText(k[0]), icon: ({ name: k[3], size: 16 }), k1: toText(k[1]), k2Section: k[2] ? ({ k2: toText(k[2]) }) : null, k6: toText(k[6]) })),
    lowMedHighCritRows: ['low', 'med', 'high', 'crit'].map(lv => { const n = S.shipments.filter(s => s.trip && MOVING.includes(s.status) && shipRisk(s).lv === lv).length; return ({ buttonGoClass: "rs rs-" + toText(lv), riskLv0: toText(RISK[lv][0]), n: toText(n) }); }),
    sShipmentsFilterSSTrip: toText(S.shipments.filter(s => s.trip && MOVING.includes(s.status)).length),
    livePill: toText(livePill()),
    fleetMap: toText(fleetMap()),
    livePill2: toText(livePill()),
    liveFeed: toText(liveFeed(8)),
    quickRows: QUICK.map(q => ({ buttonGoDataX: toText(q[0]), icon: ({ name: q[2], size: 15 }), q1: toText(q[1]), canQ0: toText(can(q[0]) ? '' : ' ' + ic('lock', 12)) })),
    buttonDashFClass: "chipbtn " + toText(f === 'all' ? 'on' : ''),
    sShipmentsLength: toText(S.shipments.length),
    objectEntriesCountsRows: Object.entries(counts).map(([k, n]) => ({ buttonDashFClass: "chipbtn " + toText(f === k ? 'on' : ''), buttonDashFDataX: toText(k), stK0: toText(ST[k][0]), spanClass: "badge b-" + toText(ST[k][1]), n: toText(n) })),
    fAll: toText(f === 'all' ? 'Last 8 shipments' : 'Filtered: ' + (ST[f] ? ST[f][0] : '')),
    chevRIcon: ({ name: 'chevR', size: 14 }),
    shipTh: toText(SHIP_TH),
    list: toText(list.map(s => shipRow(s)).join('') || '<tr><td colspan="6" class="empty">No shipments with this status</td></tr>'),
    sAlertsFilterAAActive: toText(S.alerts.filter(a => a.active).length),
    alList: toText(al.map(alertItem).join(''))
  });
}

/* ---------- shipment detail modal ---------- */
function shipTimeline(id) {
  const acts = S.acts.filter(a => a.ref === id || (getShip(id) && getShip(id).incidentId && a.ref === getShip(id).incidentId)).sort((a, b) => a.ts.localeCompare(b.ts));
  const tone = a => a.type === 'alert' || a.type === 'incident' ? (/contain|Close|return/i.test(a.text) ? 'ok' : 'crit') : a.type === 'warehouse' || /approv/i.test(a.text) ? 'ok' : '';
  return `<ol class="tl">${acts.map(a => `<li class="${tone(a)}"><b>${esc(a.text)}</b><time>${fmtD(a.ts)}</time> <span class="who">· ${ROLES[a.role] ? ROLES[a.role].name : ''}</span></li>`).join('') || '<li>No events</li>'}</ol>`;
}
function shipDl(s) {
  const c = R.chem(s.chemId), d = R.drv(s.drvId), v = R.veh(s.vehId);
  return `<dl class="dl">
    <div><dt>Substance</dt><dd>${esc(c.name)}<small>${esc(c.en)} · Class ${c.cls} · packing group ${c.pg}</small></dd></div>
    <div><dt>UN Number / Quantity</dt><dd>UN ${bid(c.un)} · ${kg(s.qty)}${s.receivedQty && s.receivedQty !== s.qty ? `<small>Actually received: ${kg(s.receivedQty)}</small>` : ''}</dd></div>
    <div><dt>Importing company</dt><dd>${esc(R.imp(s.impId).name)}<small>${bid(s.impId)}</small></dd></div>
    <div><dt>Carrier</dt><dd>${esc(R.trn(s.trnId).name)}<small>${bid(s.trnId)}</small></dd></div>
    <div><dt>Driver</dt><dd>${esc(d.name)}<small>${bid(d.id)} · Certificate ${bid(d.cert)}</small></dd></div>
    <div><dt>Vehicle</dt><dd>${esc(v.type)}<small>${bid(v.id)} · Plate ${esc(v.plate)}</small></dd></div>
    <div><dt>Origin</dt><dd>${esc(s.origin)}</dd></div>
    <div><dt>Approved warehouse / destination</dt><dd>${esc(R.wh(s.whId).name)}<small>${esc(s.dest)}</small></dd></div>
    <div><dt>Route</dt><dd>${esc(ROUTES[s.route].name)}<small>${ROUTES[s.route].km} km approx. · ${ROUTES[s.route].cps.length} checkpoints</small></dd></div>
    <div><dt>Electronic transport permit</dt><dd>${s.permit ? `${bid(s.permit.no)}<small>Issued ${fmtD(s.permit.issued)} (simulated)</small>` : '<span class="muted">Not issued yet</span>'}</dd></div>
  </dl>`;
}
function modalShip(id) {
  const s = getShip(id); if (!s) return '';
  const c = R.chem(s.chemId);
  const acts = [];
  if (['pending_customs', 'needs_edit'].includes(s.status)) acts.push(`<button class="btn btn-primary" data-a="open-customs" data-x="${id}">${ic('shield', 16)} Open in customs verification</button>`);
  if (s.status === 'approved') acts.push(`<button class="btn btn-primary" data-a="open-route" data-x="${id}">${ic('route', 16)} View route and start trip</button>`);
  if (MOVING.includes(s.status)) acts.push(`<button class="btn btn-primary" data-a="open-track" data-x="${id}">${ic('truck', 16)} Live Tracking</button>`);
  if (s.incidentId) acts.push(`<button class="btn btn-crit-o" data-a="open-inc" data-x="${s.incidentId}">${ic('siren', 16)} View incident report ${s.incidentId}</button>`);
  if (s.status === 'arrived') acts.push(`<button class="btn btn-ok" data-a="open-wh" data-x="${s.whId}">${ic('warehouse', 16)} Approve receipt at the warehouse</button>`);
  acts.push(`<button class="btn" data-a="ship-report" data-x="${id}">${ic('report', 16)} Shipment report</button>`);
  return modalWrap(`Shipment details <bdi class="mono">${id}</bdi>`, `
    <div class="ent-head">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div style="flex:1;min-width:180px"><h3>${esc(c.name)}</h3><div class="row-wrap" style="gap:8px;margin-top:4px">${stBadge(s.status)}<span class="badge b-sim">Simulated data</span></div></div>${qrBox(`CHEMTRACK|SHIP|${id}|DEMO`, id, 104)}</div>
    ${s.decision && s.decision.reason ? `<div class="notice ${s.status === 'rejected' ? 'crit' : 'warn'}">${ic('alert', 16)}<span><b>${s.status === 'rejected' ? 'Rejection reason' : 'Requested change'}:</b> ${esc(s.decision.reason)}</span></div>` : ''}
    ${shipDl(s)}
    <div><div class="sec-title">${ic('clock', 14)} Event log</div>${shipTimeline(id)}</div>`, acts.join(''), 'lg');
}
function modalWrap(title, body, foot, size = '') {
  return `<div class="modal-back" data-a="modal-close-bg"><div class="modal ${size}" role="dialog" aria-modal="true"><div class="m-head"><h3>${title}</h3><button class="icon-btn" data-a="modal-close" aria-label="Close">${ic('x')}</button></div><div class="m-body">${body}</div>${foot ? `<div class="m-foot">${foot}</div>` : ''}</div></div>`;
}

/* ---------- registry ---------- */
const REG_COLS = {
  chemicals: [['ID', x => bid(x.id)], ['Substance name', x => `<div class="row" style="gap:8px">${hz(x.cls)}<div><div class="cellmain">${esc(x.name)}</div><div class="cellsub" dir="ltr" style="text-align:end">${esc(x.en)}</div></div></div>`], ['UN / Kemler', x => unp(x.kemler, x.un)], ['Hazard class', x => `Class ${x.cls}`], ['Packing group', x => esc(x.pg)]],
  importers: [['ID', x => bid(x.id)], ['Company', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.city)}</div>`], ['Commercial registration', x => bid(x.cr)], ['License', x => bid(x.license)], ['Expiry', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['Status', x => licBadge(x.expiry)]],
  transporters: [['ID', x => bid(x.id)], ['Company', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.city)}</div>`], ['Fleet', x => `${x.fleet} vehicles`], ['License', x => bid(x.license)], ['Expiry', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['Status', x => licBadge(x.expiry)]],
  drivers: [['ID', x => bid(x.id)], ['Driver', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(R.trn(x.trnId).name || '')}</div>`], ['Hazardous materials transport certificate', x => bid(x.cert)], ['Expiry', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['Status', x => licBadge(x.expiry)]],
  vehicles: [['ID', x => bid(x.id)], ['Vehicle', x => `<div class="cellmain">${esc(x.type)}</div><div class="cellsub">Plate ${esc(x.plate)}</div>`], ['Carrier', x => esc(R.trn(x.trnId).name || '')], ['device GPS', x => bid(x.gps)], ['Technical inspection', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['Status', x => licBadge(x.expiry)]],
  warehouses: [['ID', x => bid(x.id)], ['Warehouse', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.loc)}</div>`], ['Approved classes', x => `<div class="row" style="gap:2px">${x.classes.map(c => hz(c)).join('')}</div>`], ['Capacity', x => `${x.capacity} t`], ['Expiry', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['Status', x => licBadge(x.expiry)]],
  recipients: [['ID', x => bid(x.id)], ['Recipient', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.loc)}</div>`], ['Authorized substances', x => `<div class="cellsub">${x.permitted.map(p => esc(R.chem(p).name)).join(', ')}</div>`], ['License', x => bid(x.license)], ['Status', x => licBadge(x.expiry)]]
};
function viewRegistry() {
  const tab = S.ui.regTab, q = S.ui.regQ.trim(), fl = S.ui.regF; const all = S.reg[tab];
  const rows = all.filter(x => (!q || JSON.stringify(x).includes(q) || (tab === 'drivers' && R.trn(x.trnId).name.includes(q))) && (fl === 'all' || tab === 'chemicals' || licState(x.expiry) === fl));
  const cols = REG_COLS[tab];
  return ({
    kind: "registry" as const,
    heading: ({ title: 'National Registry of Substances & Parties', description: 'A unified reference for hazardous materials and licensed parties. Every record has a unique ID and a QR code for field verification.', actions: `<button class="btn btn-primary" data-a="add-ent">${ic('plus', 16)} Add ${ENT[tab].one}</button>` }),
    objectEntriesEntRows: Object.entries(ENT).map(([k, e]) => ({ buttonRegTabClass: "tab " + toText(k === tab ? 'on' : ''), buttonRegTabAriaSelected: toText(k === tab), buttonRegTabDataX: toText(k), icon: ({ name: e.icon, size: 15 }), eLabel: toText(e.label), sRegKLength: toText(S.reg[k].length) })),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.regQ),
    tabChemicalsSection: tab !== 'chemicals' ? ({ allAllValidValidSoonExpiring: [['all', 'All'], ['valid', 'Valid'], ['soon', 'Expiring soon'], ['expired', 'Expired']].map(([k, l]) => ({ buttonRegFClass: toText(fl === k ? 'on' : ''), buttonRegFDataX: toText(k), l: toText(l) })) }) : null,
    colsRows: cols.map(c => ({ c0: toText(c[0]) })),
    rows: toText(rows.map(x => `<tr class="click" data-a="ent" data-x="${tab}:${x.id}">${cols.map(c => `<td>${c[1](x)}</td>`).join('')}<td class="nowrap"><span class="linklike">${ic('qr', 15)} View</span></td></tr>`).join('') || `<tr><td colspan="${cols.length + 1}" class="empty">No matching records</td></tr>`),
    rowsLength: toText(rows.length),
    allLength: toText(all.length)
  });
}
const ENT_FIELDS = {
  chemicals: [['name', 'Substance name', 'text', 1], ['en', 'English name', 'text'], ['un', 'UN Number', 'text', 1], ['kemler', 'Hazard identification number (Kemler)', 'text'], ['cls', 'Hazard class', 'select', 1, ['2.3', '3', '5.1', '6.1', '8', '9']], ['pg', 'Packing group', 'select', 1, ['I', 'II', 'III']], ['storage', 'Storage requirements', 'textarea', 1], ['transport', 'Transport requirements', 'textarea', 1], ['safety', 'Safety instructions', 'textarea', 1]],
  importers: [['name', 'Company name', 'text', 1], ['cr', 'Commercial registration no.', 'text', 1], ['license', 'Hazardous materials license no.', 'text', 1], ['expiry', 'License expiry date', 'date', 1], ['city', 'City', 'text'], ['contact', 'Contact', 'text']],
  transporters: [['name', 'Company name', 'text', 1], ['license', 'License no.', 'text', 1], ['expiry', 'License expiry date', 'date', 1], ['fleet', 'Number of vehicles', 'number'], ['city', 'City', 'text']],
  drivers: [['name', 'Driver name', 'text', 1], ['trnId', 'Carrier', 'select', 1, 'transporters'], ['cert', 'Hazardous materials transport certificate no.', 'text', 1], ['expiry', 'Certificate expiry date', 'date', 1], ['phone', 'Phone number', 'text']],
  vehicles: [['plate', 'Plate number', 'text', 1], ['type', 'Vehicle type', 'text', 1], ['trnId', 'Carrier', 'select', 1, 'transporters'], ['capacity', 'Capacity', 'text'], ['expiry', 'Technical inspection expiry date', 'date', 1], ['gps', 'GPS device no.', 'text']],
  warehouses: [['name', 'Warehouse name', 'text', 1], ['loc', 'Location', 'text', 1], ['capacity', 'Capacity (tonnes)', 'number'], ['license', 'License no.', 'text', 1], ['expiry', 'License expiry date', 'date', 1]],
  recipients: [['name', 'Entity name', 'text', 1], ['loc', 'Location', 'text', 1], ['license', 'Usage license no.', 'text', 1], ['expiry', 'License expiry date', 'date', 1], ['rep', 'Authorized receiving representative', 'text']]
};
function modalAddEnt() {
  const tab = S.ui.regTab; const F = ENT_FIELDS[tab];
  return modalWrap(`Add ${ENT[tab].one}`, `<div class="fgrid">${F.map(([k, l, t, req, o]) => fld('ent', k, l, t, { req: !!req, cls: t === 'textarea' ? 'full' : '', options: t === 'select' ? (typeof o === 'string' ? opts(S.reg[o]) : o.map(x => [x, x])) : undefined }))}</div>${simNote('A unique ID and QR code will be generated automatically. The record is saved in this browser only.')}`,
    `<button class="btn btn-primary" data-a="save-ent">${ic('check', 16)} Save record</button><button class="btn" data-a="modal-close">Cancel</button>`, 'lg');
}
function modalEnt(key) {
  const [tab, id] = key.split(':'); const x = S.reg[tab].find(e => e.id === id); if (!x) return '';
  const F = ENT_FIELDS[tab];
  const val = (k, t) => { const v = x[k]; if (t === 'date') return `${fmtD(v, false)} ${licBadge(v)}`; if (k === 'trnId') return esc(R.trn(v).name); return esc(v ?? '—'); };
  let extra = '';
  if (tab === 'warehouses') extra = `<div><dt>Approved classes</dt><dd><div class="row" style="gap:4px">${x.classes.map(c => hz(c)).join('')}</div></dd></div>`;
  if (tab === 'recipients') extra = `<div style="grid-column:1/-1"><dt>Authorized substances</dt><dd>${x.permitted.map(p => esc(R.chem(p).name)).join(', ')}</dd></div>`;
  const related = tab === 'chemicals' ? S.shipments.filter(s => s.chemId === id) : tab === 'drivers' ? S.shipments.filter(s => s.drvId === id) : tab === 'vehicles' ? S.shipments.filter(s => s.vehId === id) : tab === 'importers' ? S.shipments.filter(s => s.impId === id) : tab === 'transporters' ? S.shipments.filter(s => s.trnId === id) : tab === 'warehouses' ? S.shipments.filter(s => s.whId === id) : [];
  return modalWrap(`${ENT[tab].one}: <bdi class="mono">${id}</bdi>`, `
    <div class="ent-head">${tab === 'chemicals' ? hz(x.cls, true) + unp(x.kemler, x.un, true) : `<span class="role-ic" style="background:var(--blue-soft);color:var(--blue-ink);width:52px;height:52px;border-radius:12px;display:grid;place-items:center">${ic(ENT[tab].icon, 26)}</span>`}<div style="flex:1;min-width:180px"><h3>${esc(x.name || x.type || x.plate)}</h3><div class="row-wrap" style="gap:8px;margin-top:4px">${x.expiry ? licBadge(x.expiry) : badge('Registered', 'ok')}<span class="badge b-sim">Fictional record</span></div></div>${qrBox(`CHEMTRACK|${ENT[tab].prefix}|${id}|DEMO`, id, 104)}</div>
    <dl class="dl">${F.map(([k, l, t]) => `<div style="${t === 'textarea' ? 'grid-column:1/-1' : ''}"><dt>${l}</dt><dd>${val(k, t)}</dd></div>`).join('')}${extra}</dl>
    ${related.length ? `<div><div class="sec-title">${ic('pkg', 14)} Related shipments (${related.length})</div><div class="tbl-wrap"><table class="tbl"><tbody>${related.slice(0, 6).map(s => `<tr class="click" data-a="ship" data-x="${s.id}"><td>${bid(s.id)}</td><td>${esc(R.chem(s.chemId).name)}</td><td class="num">${kg(s.qty)}</td><td>${stBadge(s.status)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`, '', 'lg');
}

/* ---------- new shipment ---------- */
const DEMO_SHIP = { chemId: 'CHM-001', qty: '24000', impId: 'IMP-101', whId: 'WH-01', trnId: 'TRN-201', vehId: 'VH-3317', drvId: 'DRV-2041', origin: 'Sohar Port' };
function viewNewShipment() {
  const f = initForm('ship', { origin: 'Sohar Port' });
  const c = f.chemId ? R.chem(f.chemId) : null; const w = f.whId ? R.wh(f.whId) : null;
  const vehs = S.reg.vehicles.filter(v => !f.trnId || v.trnId === f.trnId); const drvs = S.reg.drivers.filter(v => !f.trnId || v.trnId === f.trnId);
  const created = S.ui.created && getShip(S.ui.created);
  const q = S.ui.shipQ.trim();
  const list = [...S.shipments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(s => !q || (s.id + R.chem(s.chemId).name + R.imp(s.impId).name + (ST[s.status] || [''])[0]).includes(q));
  const editList = S.shipments.filter(s => s.status === 'needs_edit');
  return ({
    kind: "new-shipment" as const,
    heading: ({ title: 'Register shipment & create transport request', description: 'The shipment owner (Main Source) enters the substance and party details; the system checks compatibility and sends the request to customs with a unique QR code.', actions: `<button class="btn" data-a="prefill-ship">${ic('spark', 16)} Fill with demo data</button>` }),
    createdSection: created ? ({ qrBox: toText(qrBox(`CHEMTRACK|SHIP|${created.id}|DEMO`, created.id, 120)), checkIcon: ({ name: 'check', size: 20 }), bid: toText(bid(created.id)), rChemCreatedChemIdName: toText(R.chem(created.chemId).name), kg: toText(kg(created.qty)), createdOrigin: toText(created.origin), rWhCreatedWhIdName: toText(R.wh(created.whId).name), stBadge: toText(stBadge(created.status)), buttonShipDataX: toText(created.id), eyeIcon: ({ name: 'eye', size: 16 }), buttonOpenCustomsDataX: toText(created.id), shieldIcon: ({ name: 'shield', size: 16 }) }) : null,
    editListLengthSection: editList.length ? ({ alertIcon: ({ name: 'alert', size: 16 }), editListLength: toText(editList.length), editListList: toText(editList.map(s => `<button class="linklike" data-a="ship" data-x="${s.id}">${s.id}</button> — ${esc(s.decision.reason)}`).join(' · ')) }) : null,
    flaskIcon: ({ name: 'flask', size: 16 }),
    shipIdField: fieldModel('ship', 'id', 'Shipment number (Shipment ID)', 'ro', { html: `${bid(nextShipId())} <span class="muted small">generated automatically</span>` }),
    shipChemIdField: fieldModel('ship', 'chemId', 'Chemical substance', 'select', { req: 1, r: 1, options: opts(S.reg.chemicals, x => `${x.name} (UN ${x.un})`) }),
    shipUnField: fieldModel('ship', 'un', 'UN Number', 'ro', { html: c ? `${unp(c.kemler, c.un)} ${hz(c.cls)} <span class="small">Class ${c.cls} · PG ${c.pg}</span>` : '<span class="muted">Filled automatically from the registry</span>' }),
    shipQtyField: fieldModel('ship', 'qty', 'Quantity (kg)', 'number', { req: 1, min: 1, ph: 'Example: 24000', dir: 'ltr' }),
    usersIcon: ({ name: 'users', size: 16 }),
    shipImpIdField: fieldModel('ship', 'impId', 'Importing company', 'select', { req: 1, options: opts(S.reg.importers) }),
    shipWhIdField: fieldModel('ship', 'whId', 'Approved warehouse', 'select', { req: 1, r: 1, options: opts(S.reg.warehouses, x => `${x.name} — classes ${x.classes.join(', ')}`) }),
    shipTrnIdField: fieldModel('ship', 'trnId', 'Carrier', 'select', { req: 1, r: 1, options: opts(S.reg.transporters) }),
    shipVehIdField: fieldModel('ship', 'vehId', 'Vehicle', 'select', { req: 1, options: vehs.map(v => [v.id, `${v.id} — ${v.type}`]), ph: f.trnId ? 'Select…' : 'Select a carrier first' }),
    shipDrvIdField: fieldModel('ship', 'drvId', 'Driver', 'select', { req: 1, options: drvs.map(v => [v.id, `${v.name} — ${v.id}`]), ph: f.trnId ? 'Select…' : 'Select a carrier first' }),
    routeIcon: ({ name: 'route', size: 16 }),
    shipOriginField: fieldModel('ship', 'origin', 'Origin', 'select', { req: 1, options: [['Sohar Port', 'Sohar Port'], ['Sohar Free Zone', 'Sohar Free Zone']] }),
    shipDestField: fieldModel('ship', 'dest', 'Destination', 'ro', { html: w ? `${esc(w.loc)}` : '<span class="muted">Set by the approved warehouse</span>' }),
    sendIcon: ({ name: 'send', size: 16 }),
    c: toText(c ? `<div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b>${esc(c.name)}</b><div class="small muted">${f.qty ? kg(f.qty) : 'Quantity not set'}</div></div></div><div class="small"><b>Transport requirements:</b> ${esc(c.transport)}</div><div class="small"><b>Safety instructions:</b> ${esc(c.safety)}</div>` : '<p class="muted small">Choose a substance to view its transport and safety requirements from the National Registry.</p>'),
    wSection: w ? ({ routesWRouteName: toText(ROUTES[w.route].name), routesWRouteKm: toText(ROUTES[w.route].km) }) : null,
    qrSvg: toText(qrSvg('CHEMTRACK|PENDING', 84)),
    simNote: toText(simNote('The prototype checks required fields, hazard-class compatibility with the warehouse, and that the driver and vehicle belong to the carrier.')),
    sShipmentsLength: toText(S.shipments.length),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.shipQ),
    shipTh: toText(SHIP_TH),
    list: toText(list.map(s => shipRow(s, S.ui.created)).join('') || '<tr><td colspan="6" class="empty">No results</td></tr>')
  });
}

/* ---------- customs ---------- */
function scannerBox(scanning, label, act, id) {
  return `<div class="scanner">${scanning ? `<div class="scan-frame"><span class="qr-ghost">${ic('qr', 90)}</span><span class="scan-line"></span></div><p>Reading the QR code and checking the National Registry……</p><span class="scan-id">${esc(id || '')}</span>` : `<div class="scan-frame"><span class="qr-ghost">${ic('qr', 90)}</span></div><p>${label}</p><button class="btn btn-primary btn-lg" data-a="${act}" data-x="${esc(id || '')}">${ic('qr', 18)} ${act === 'scan-customs' ? 'Scan QR' : act === 'scan-truck' ? 'Scan the truck’s QR code' : 'Scan recipient QR'}</button><span class="scan-id">Camera simulation — the device camera is not accessed</span>`}</div>`;
}
function viewCustoms() {
  const queue = S.shipments.filter(s => ['pending_customs', 'needs_edit'].includes(s.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const done = S.shipments.filter(s => s.decision && !['pending_customs', 'needs_edit'].includes(s.status)).sort((a, b) => b.decision.ts.localeCompare(a.decision.ts)).slice(0, 5);
  let sel = S.ui.customsSel ? getShip(S.ui.customsSel) : null; if (!sel) sel = queue[0];
  const scanning = S.ui.scanning === 'customs'; const scanned = sel && S.ui.scanned[sel.id];
  let main = '';
  if (!sel) main = `<div class="card"><div class="empty">${ic('check', 26)}<p>No requests awaiting review.</p></div></div>`;
  else {
    const c = R.chem(sel.chemId), d = R.drv(sel.drvId), v = R.veh(sel.vehId), ch = checksFor(sel);
    const fails = ch.filter(x => x.st === 'fail').length, warns = ch.filter(x => x.st === 'warn').length;
    const decided = !['pending_customs', 'needs_edit'].includes(sel.status);
    main = `<div class="card"><div class="card-h"><div class="row-wrap" style="gap:10px"><h3>Transport request ${bid(sel.id)}</h3>${stBadge(sel.status)}</div><span class="sub">Submitted ${fmtD(sel.createdAt)} · ${esc(R.imp(sel.impId).name)}</span></div>
    <div class="card-b stack">
      ${!scanned ? scannerBox(scanning, `Scan the driver’s QR code ${esc(d.name)} or the company representative to view verification data`, 'scan-customs', sel.id) : `
      <div class="scanned-ok">${qrSvg(`CHEMTRACK|DRV|${d.id}|${sel.id}`, 54)}<div style="flex:1;min-width:200px"><b>Code read successfully</b><div class="small">Driver code ${bid(d.id)} linked to transport request ${bid(sel.id)} — ${fmtT(nowIso())}</div></div><button class="btn btn-sm" data-a="rescan" data-x="${sel.id}">${ic('refresh', 14)} Rescan</button></div>
      <div class="grid g2">
        <div class="stack-s"><div class="sec-title">${ic('flask', 14)} Substance & quantity</div><div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b>${esc(c.name)}</b><div class="small muted">UN ${bid(c.un)} · Class ${c.cls} · ${kg(sel.qty)}</div></div></div></div>
        <dl class="dl one"><div><dt>Importing company</dt><dd>${esc(R.imp(sel.impId).name)}<small>License ${bid(R.imp(sel.impId).license)}</small></dd></div></dl>
      </div>
      <dl class="dl three">
        <div><dt>Carrier</dt><dd>${esc(R.trn(sel.trnId).name)}<small>${bid(R.trn(sel.trnId).license)}</small></dd></div>
        <div><dt>Driver identity</dt><dd>${esc(d.name)}<small>${bid(d.id)} · ${esc(d.phone)}</small></dd></div>
        <div><dt>Vehicle</dt><dd>${esc(v.type)}<small>${bid(v.id)} · Plate ${esc(v.plate)}</small></dd></div>
        <div><dt>Approved warehouse</dt><dd>${esc(R.wh(sel.whId).name)}<small>${esc(R.wh(sel.whId).loc)}</small></dd></div>
        <div><dt>Origin</dt><dd>${esc(sel.origin)}</dd></div>
        <div><dt>Permit</dt><dd>${sel.permit ? bid(sel.permit.no) : '<span class="muted">Issued after approval</span>'}</dd></div>
      </dl>
      <div><div class="sec-title">${ic('shield', 14)} License and permit verification results</div><ul class="cklist">${ch.map(x => `<li class="${x.st}"><span class="ck">${ic(x.st === 'ok' ? 'check' : x.st === 'warn' ? 'clock' : 'x', 13)}</span><span>${x.label}</span><span class="why">${x.why}</span></li>`).join('')}</ul></div>
      ${fails ? `<div class="notice crit">${ic('alert', 16)}<span><b>${fails} items not met..</b> Cannot approve until resolved — "Request changes" is suggested.</span></div>` : warns ? `<div class="notice warn">${ic('clock', 16)}<span>${warns} items close to expiry. Approval is possible with a renewal reminder.</span></div>` : `<div class="notice ok">${ic('check', 16)}<span>All items satisfied.</span></div>`}
      ${decided ? `<div class="notice ${sel.status === 'rejected' ? 'crit' : 'ok'}">${ic(sel.status === 'rejected' ? 'x' : 'check', 16)}<span>${sel.status === 'rejected' ? 'Request rejected.' : `Approved and permit issued ${bid(sel.permit.no)}, and the approved route activated.`}</span>${sel.permit ? `<button class="btn btn-sm" style="margin-inline-start:auto" data-a="permit" data-x="${sel.id}">View permit</button>` : ''}</div>` : ''}
      `}
    </div>
    ${scanned && !decided ? `<div class="card-f"><button class="btn btn-ok btn-lg" data-a="approve" data-x="${sel.id}" ${fails ? 'disabled' : ''}>${ic('check', 17)} Approve</button><button class="btn btn-warn btn-lg" data-a="ask-edit" data-x="${sel.id}">${ic('pen', 16)} Request changes</button><button class="btn btn-crit-o btn-lg" data-a="ask-reject" data-x="${sel.id}">${ic('x', 16)} Reject</button><span class="small muted" style="margin-inline-start:auto">Simulated customs decisions, not actual government approvals</span></div>` : ''}
    </div>`;
  }
  return ({
    kind: "customs" as const,
    heading: ({ title: 'Customs Verification', description: 'The customs officer scans the QR code of the driver or company representative, and the shipment data and license verification results appear on one screen.', actions: '' }),
    queueLength: toText(queue.length),
    queue: toText(queue.map(s => `<button class="qitem ${sel && sel.id === s.id ? 'on' : ''}" data-a="customs-sel" data-x="${s.id}"><span class="qt">${bid(s.id)}${stBadge(s.status)}</span><span class="small">${esc(R.chem(s.chemId).name)} · ${kg(s.qty)}</span><small>${esc(R.imp(s.impId).name)} · ${fmtD(s.createdAt)}</small></button>`).join('') || '<div class="empty small">No requests</div>'),
    done: toText(done.map(s => `<button class="qitem ${sel && sel.id === s.id ? 'on' : ''}" data-a="customs-sel" data-x="${s.id}"><span class="qt">${bid(s.id)}${stBadge(s.status)}</span><small>${fmtD(s.decision.ts)}</small></button>`).join('') || '<div class="empty small">No decisions</div>'),
    main: toText(main)
  });
}
function modalPermit(id) {
  const s = getShip(id); if (!s || !s.permit) return ''; const c = R.chem(s.chemId); const r = ROUTES[s.route];
  return modalWrap('Electronic transport permit', `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · Prototype</span></div><h2>Electronic hazardous materials transport permit</h2><div class="p-meta">Permit no. ${bid(s.permit.no)} · Issued ${fmtD(s.permit.issued)} · Valid until ${fmtD(s.permit.valid)}</div></div>${qrBox(`CHEMTRACK|PERMIT|${s.permit.no}|${id}|DEMO`, s.permit.no, 96)}</div>
    <span class="p-stamp">Simulated document — not valid for actual use</span>
    <h4>Shipment data</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>Shipment number</th><td>${bid(id)}</td><th>Substance</th><td>${esc(c.name)}</td></tr><tr><th>UN Number</th><td>${bid(c.un)} (Class ${c.cls})</td><th>Quantity</th><td>${kg(s.qty)}</td></tr><tr><th>Importer</th><td>${esc(R.imp(s.impId).name)}</td><th>Warehouse</th><td>${esc(R.wh(s.whId).name)}</td></tr><tr><th>Carrier</th><td>${esc(R.trn(s.trnId).name)}</td><th>Driver / vehicle</th><td>${esc(R.drv(s.drvId).name)} · ${bid(s.vehId)}</td></tr></tbody></table></div>
    <h4>Approved route and checkpoints</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>Route</th><td colspan="3">${esc(r.name)} — ${esc(r.via)} — ${r.km} km approx.</td></tr>${r.cps.map(cp => `<tr><td>${bid(cp[2])}</td><td colspan="3">${esc(cp[1])}</td></tr>`).join('')}</tbody></table></div>
    <div class="p-foot">This permit was issued automatically within a demonstration. It is not an actual government approval.</div></div>`, `${printBtn()}<button class="btn btn-primary" data-a="open-route" data-x="${id}">${ic('route', 16)} View approved route</button><button class="btn" data-a="modal-close">Close</button>`, 'lg');
}
function modalReason(type, id) {
  const preset = type === 'reject' ? ['Declared quantity does not match the import documents', 'Substance not listed in the importer’s license', 'Shipment documents incomplete'] : ['Renew the driver’s hazardous materials transport certificate', 'Assign a vehicle with valid technical inspection', 'Correct the quantity to match the bill of lading'];
  initForm('reason', { text: preset[0] });
  return modalWrap(type === 'reject' ? `Transport request rejected ${id}` : `Change request on ${id}`, `<div class="chips">${preset.map(p => `<button class="chipbtn" data-a="reason-pick" data-x="${esc(p)}">${esc(p)}</button>`).join('')}</div>${fld('reason', 'text', type === 'reject' ? 'Rejection reason' : 'Requested change', 'textarea', { req: 1, rows: 3 })}${simNote('The decision is sent to the shipment owner and recorded in the audit log.')}`,
    `<button class="btn ${type === 'reject' ? 'btn-crit' : 'btn-warn'}" data-a="${type === 'reject' ? 'do-reject' : 'do-edit'}" data-x="${id}">${type === 'reject' ? 'Confirm rejection' : 'Send change request'}</button><button class="btn" data-a="modal-close">Cancel</button>`);
}

/* ================= views: map, route, tracking, incident ================= */
const TOWNS = [['Saham', 170, 96], ['Al Khaburah', 222, 120], ['Al Suwaiq', 282, 146], ['Al Musanaah', 330, 170], ['Barka', 396, 194], ['Seeb', 474, 206], ['Muscat', 560, 210], ['Quriyat', 640, 270], ['Al Rustaq', 268, 278], ['Nizwa', 436, 392], ['Ibri', 150, 380], ['Al Rusayl', 486, 270]];
function mapSvg(rid, o: { progress?: number; truck?: boolean; deviated?: boolean; passed?: number[]; alert?: boolean } = {}) {
  const r = ROUTES[rid]; const vb = r.vb || [40, 30, 640, 400]; const k = vb[2] / 640;
  const coast = 'M0 36 L60 48 L100 62 L125 76 L180 100 L240 126 L300 154 L350 178 L410 202 L470 214 L530 218 L575 222 L620 246 L680 296 L760 380 L800 420';
  const t = o.progress ?? 0; let pos = o.truck ? posAt(r, t) : null; let dev = '';
  if (pos && o.deviated) {
    const n = [-Math.sin(pos.ang), Math.cos(pos.ang)]; const d = 34 * k; const dp = [pos.x + n[0] * d, pos.y + n[1] * d]; const back = posAt(r, Math.max(0, t - 0.06));
    dev = `<path d="M${back.x} ${back.y} Q ${(back.x + dp[0]) / 2 + n[0] * 8 * k} ${(back.y + dp[1]) / 2 + n[1] * 8 * k} ${dp[0]} ${dp[1]}" class="m-dev" stroke-width="${3.2 * k}" stroke-dasharray="${6 * k} ${5 * k}"/><circle cx="${dp[0]}" cy="${dp[1]}" r="${26 * k}" fill="var(--red)" opacity=".12"/>`;
    pos = { ...pos, x: dp[0], y: dp[1] };
  }
  const passed = o.passed || [];
  const cps = r.cps.map((c, i) => { const p = posAt(r, c[0]); const done = passed.includes(i); return `<g transform="translate(${p.x} ${p.y}) scale(${k})"><circle r="7.5" class="m-cp ${done ? 'done' : ''}"/>${done ? '<path d="M-3.2 0l2.2 2.2 4.2-4.4" class="m-cp-ck"/>' : ''}<rect x="-19" y="11" width="38" height="15" rx="4" class="m-cp-lb"/><text y="22" class="m-cp-l">${c[2]}</text></g>`; }).join('');
  const end = r.pts[r.pts.length - 1], st = r.pts[0];
  return `<svg class="map" viewBox="${vb.join(' ')}" role="img" aria-label="Illustrative route map ${esc(r.name)}">
    <rect x="-200" y="-200" width="1200" height="900" class="m-land"/>
    <path d="M170 248 C250 222 352 236 430 284 S596 326 676 326 L640 382 C560 384 470 354 398 332 S246 300 160 300 Z" class="m-mtn"/>
    <path d="${coast} L900 420 L900 -200 L-200 -200 L-200 36 Z" class="m-sea"/>
    <path d="${coast}" class="m-coast" stroke-width="${1.6 * k}" fill="none"/>
    <text x="520" y="120" class="m-sl" font-size="${15 * k}" text-anchor="middle">Gulf of Oman</text>
    <text x="520" y="350" class="m-ml" font-size="${12 * k}" text-anchor="middle">Hajar Mountains</text>
    ${Object.entries(ROUTES).filter(([id]) => id !== rid).map(([, x]) => `<polyline points="${x.pts.map(p => p.join(',')).join(' ')}" class="m-road" stroke-width="${3 * k}"/>`).join('')}
    ${TOWNS.filter(([n]) => n !== r.dest).map(([n, x, y]) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="2.6" class="m-town"/><text y="-6" class="m-tl" font-size="11" text-anchor="middle">${n}</text></g>`).join('')}
    <polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route-casing" stroke-width="${9 * k}"/>
    <polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route" stroke-width="${4.5 * k}"/>
    ${t > 0 ? `<polyline points="${subPts(r, t)}" class="m-done" stroke-width="${4.5 * k}"/>` : ''}
    ${dev}${cps}
    <g transform="translate(${st[0]} ${st[1]}) scale(${k})"><rect x="-6" y="-6" width="12" height="12" rx="2" class="m-end"/><text x="0" y="-12" class="m-end-l" font-size="11.5" text-anchor="middle">Sohar Port</text></g>
    <g transform="translate(${end[0]} ${end[1]}) scale(${k})"><path d="M0 0 L0 -20 L13 -15 L0 -10" class="m-end"/><text x="0" y="-25" class="m-end-l" font-size="11.5" text-anchor="middle">${esc(r.dest)}</text></g>
    ${pos ? `<g class="m-truck ${o.alert ? 'alert' : ''}" transform="translate(${pos.x} ${pos.y}) scale(${k})"><circle r="18" class="m-pulse"/><circle r="12" class="m-truck-bg"/><path d="M-6.5 -3.5h7v7h-7zM1.5 -1.5h3l2.2 2.2v2.8h-5.2z" class="m-truck-ic"/></g>` : ''}
  </svg>`;
}
const mapLegend = () => `<div class="map-legend"><span><i style="background:var(--blue)"></i>Approved route</span><span><i style="background:var(--teal)"></i>Covered</span><span><i style="background:var(--red)"></i>Deviation</span><span><i style="background:var(--map-road)"></i>Other routes</span></div>`;

/* ---------- route planning ---------- */
function viewRoute() {
  const cand = S.shipments.filter(s => ['approved', ...MOVING, 'arrived'].includes(s.status)).sort((a, b) => (a.status === 'approved' ? -1 : 1) - (b.status === 'approved' ? -1 : 1));
  const pend = S.shipments.filter(s => s.status === 'pending_customs');
  let sel = S.ui.routeSel ? getShip(S.ui.routeSel) : null; if (!sel) sel = cand[0];
  if (!sel) return ({
    kind: "route-empty" as const,
    heading: ({ title: 'Route Planning', description: '', actions: '' })
  });
  const r = ROUTES[sel.route], d = R.drv(sel.drvId), v = R.veh(sel.vehId); const approved = !!sel.permit;
  const etaAt = new Date(Date.now() + r.mins * 6e4).toISOString();
  return ({
    kind: "route" as const,
    heading: ({ title: 'Route Planning', description: 'The approved route is activated automatically after customs approval, with electronic checkpoints where the shipment’s QR code is verified.', actions: '' }),
    candRows: cand.map(s => ({ buttonRouteSelClass: "chipbtn " + toText(s.id === sel.id ? 'on' : ''), buttonRouteSelDataX: toText(s.id), bid: toText(bid(s.id)), stBadge: toText(stBadge(s.status)) })),
    pendLengthSection: pend.length ? ({ pendLength: toText(pend.length) }) : null,
    rName: toText(r.name),
    rVia: toText(r.via),
    approved: toText(approved ? badge('Approved route', 'ok') : badge('Awaiting approval', 'warn')),
    mapSvg: toText(mapSvg(sel.route, { truck: !!sel.trip, progress: sel.trip ? sel.trip.progress : 0, passed: sel.trip ? sel.trip.passed : [], deviated: sel.trip && sel.trip.deviated })),
    mapLegend: toText(mapLegend()),
    stBadge: toText(stBadge(sel.status)),
    routeIcon: ({ name: 'route', size: 13 }),
    rKm: toText(r.km),
    clockIcon: ({ name: 'clock', size: 13 }),
    floor: toText(Math.floor(r.mins / 60)),
    pad: toText(pad(r.mins % 60)),
    flagIcon: ({ name: 'flag', size: 13 }),
    fmtT: toText(fmtT(etaAt)),
    shieldIcon: ({ name: 'shield', size: 13 }),
    rCpsLength: toText(r.cps.length),
    selOrigin: toText(sel.origin),
    rWhSelWhIdName: toText(R.wh(sel.whId).name),
    dName: toText(d.name),
    bid: toText(bid(d.id)),
    bid2: toText(bid(v.id)),
    vPlate: toText(v.plate),
    rChemSelChemIdName: toText(R.chem(sel.chemId).name),
    bid3: toText(bid(R.chem(sel.chemId).un)),
    kg: toText(kg(sel.qty)),
    selPermit: toText(sel.permit ? bid(sel.permit.no) : '—'),
    selStatusApproved: toText(sel.status === 'approved' ? `<button class="btn btn-primary btn-lg" data-a="start-trip" data-x="${sel.id}">${ic('play', 16)} Start trip</button>` : MOVING.includes(sel.status) ? `<button class="btn btn-primary" data-a="open-track" data-x="${sel.id}">${ic('truck', 16)} Trip in progress — open tracking</button>` : `<span class="small muted">Trip completed</span>`),
    approvedMovingIncludesSelStatus: toText(['approved', ...MOVING].includes(sel.status) ? smartRoutes(sel) : ''),
    rCpsRows: r.cps.map((c, i) => { const done = sel.trip && sel.trip.passed.includes(i); return ({ liClass: toText(done ? 'done' : ''), done: toText(done ? ic('check', 12) : i + 1), c1: toText(c[1]), bid: toText(bid(c[2])), round: toText(Math.round(c[0] * r.km)) }); })
  });
}

/* ---------- live tracking ---------- */
function viewTracking() {
  const act = S.shipments.filter(s => s.trip && (MOVING.includes(s.status) || s.status === 'arrived'));
  const ready = S.shipments.filter(s => s.status === 'approved');
  let sel = S.ui.trackId ? getShip(S.ui.trackId) : null; if (!sel || !sel.trip) sel = act.find(s => MOVING.includes(s.status)) || act[0];
  const chips = `<div class="chips">${act.map(s => `<button class="chipbtn ${sel && s.id === sel.id ? 'on' : ''}" data-a="track-sel" data-x="${s.id}">${ic('truck', 14)} ${bid(s.id)} ${stBadge(s.status)}</button>`).join('')}${ready.map(s => `<button class="chipbtn" data-a="open-route" data-x="${s.id}">${ic('play', 13)} ${bid(s.id)} <span class="badge b-ok-soft">Ready to start</span></button>`).join('')}</div>`;
  if (!sel) return ({
    kind: "tracking-empty" as const,
    heading: ({ title: 'Live Shipment Tracking', description: '', actions: '' }),
    chips: toText(chips)
  });
  const t = sel.trip, r = ROUTES[sel.route], c = R.chem(sel.chemId), d = R.drv(sel.drvId), v = R.veh(sel.vehId);
  const eta = etaOf(sel); const spd = speedOf(sel); const arrived = t.state === 'arrived';
  const comp = t.deviated ? ['Off route', 'crit'] : t.door ? ['Door sensor violation', 'crit'] : t.state === 'delayed' ? ['Compliant — delayed', 'warn'] : ['On approved route', 'ok'];
  const nextI = r.cps.findIndex((cp, i) => !t.passed.includes(i));
  const banner = sel.status === 'incident' ? `<div class="map-alert">${ic('siren', 15)} Active incident report ${sel.incidentId} — Trip stopped</div>` : t.deviated ? `<div class="map-alert">${ic('alert', 15)} Deviation from approved route</div>` : t.door ? `<div class="map-alert">${ic('door', 15)} Door opened outside an authorized location</div>` : t.state === 'delayed' ? `<div class="map-alert warn">${ic('clock', 15)} Delay ${t.delay} min</div>` : '';
  const dis = arrived || sel.status === 'incident';
  return ({
    kind: "tracking" as const,
    heading: ({ title: 'Live Shipment Tracking', description: 'Simulation of the truck’s position and route compliance. The prototype is not connected to real GPS devices or vehicle sensors.', actions: '' }),
    chips: toText(chips),
    tHeatSection: (t.heat || t.gas) && sel.status !== 'incident' && !t.deviated && !t.door ? ({ alertIcon: ({ name: 'alert', size: 24 }), tGas: toText(t.gas ? 'Critical alert: gas leak indicator from the tank sensor' : 'Alert: cargo temperature above the operating limit'), sparkIcon: ({ name: 'spark', size: 16 }) }) : null,
    tDeviatedSection: (t.deviated || t.door) && sel.status !== 'incident' ? ({ alertIcon: ({ name: 'alert', size: 24 }), tDeviated: toText(t.deviated ? 'Critical alert: deviation from the approved route' : 'Critical alert: door opened outside the authorized location'), cName: toText(c.name), cUn: toText(c.un), vId: toText(v.id), buttonOpenIncidentForDataX: toText(sel.id), qrIcon: ({ name: 'qr', size: 16 }) }) : null,
    bid: toText(bid(sel.id)),
    rName: toText(r.name),
    livePill: toText(livePill(MOVING.includes(sel.status) && t.state !== 'stopped')),
    stBadge: toText(stBadge(sel.status)),
    mapSvg: toText(mapSvg(sel.route, { truck: true, progress: t.progress, passed: t.passed, deviated: t.deviated, alert: t.deviated || t.door || sel.status === 'incident' })),
    banner: toText(banner),
    mapLegend: toText(mapLegend()),
    round: toText(Math.round(t.progress * 100)),
    divClass: "prog " + toText(t.deviated || sel.status === 'incident' ? 'crit' : t.state === 'delayed' ? 'warn' : ''),
    iStyle: "width:" + toText(t.progress * 100) + "%",
    playIcon: ({ name: 'play', size: 13 }),
    disabled: toText(dis ? 'disabled' : ''),
    icon: ({ name: S.ui.auto ? 'pause' : 'play', size: 14 }),
    sUiAuto: toText(S.ui.auto ? 'Stop auto-play' : 'Start trip (auto-play)'),
    disabled2: toText(dis ? 'disabled' : ''),
    truckIcon: ({ name: 'truck', size: 14 }),
    disabled3: toText(dis ? 'disabled' : ''),
    shieldIcon: ({ name: 'shield', size: 14 }),
    disabled4: toText(dis ? 'disabled' : ''),
    clockIcon: ({ name: 'clock', size: 14 }),
    tDeviated: toText(t.deviated ? `<button class="btn btn-sm btn-ok" data-a="trk" data-x="rejoin" ${dis ? 'disabled' : ''}>${ic('route', 14)} Back to route</button>` : `<button class="btn btn-sm btn-crit-o" data-a="trk" data-x="deviate" ${dis ? 'disabled' : ''}>${ic('alert', 14)} Simulate route deviation</button>`),
    disabled5: toText(dis || t.door ? 'disabled' : ''),
    doorIcon: ({ name: 'door', size: 14 }),
    disabled6: toText(dis ? 'disabled' : ''),
    flagIcon: ({ name: 'flag', size: 14 }),
    signalIcon: ({ name: 'signal', size: 13 }),
    disabled7: toText(dis || t.heat ? 'disabled' : ''),
    flaskIcon: ({ name: 'flask', size: 14 }),
    disabled8: toText(dis || t.gas ? 'disabled' : ''),
    alertIcon: ({ name: 'alert', size: 14 }),
    disabled9: toText(dis || t.stopU ? 'disabled' : ''),
    pauseIcon: ({ name: 'pause', size: 14 }),
    tHeatSection2: t.heat || t.gas || t.stopU || t.door ? ({ disabled: toText(arrived ? 'disabled' : ''), refreshIcon: ({ name: 'refresh', size: 14 }) }) : null,
    selStatusIncidentSection: sel.status === 'incident' ? ({ selIncidentId: toText(sel.incidentId), buttonOpenIncDataX: toText(sel.incidentId) }) : null,
    arrivedSection: arrived ? ({ buttonOpenWhDataX: toText(sel.whId) }) : null,
    divClass2: "stat " + toText(arrived ? '' : 'ok'),
    signalIcon2: ({ name: 'signal', size: 13 }),
    spanClass: "gps " + toText(arrived ? 'off' : ''),
    arrived: toText(arrived ? 'Stopped' : 'Strong'),
    gaugeIcon: ({ name: 'gauge', size: 13 }),
    spd: toText(spd),
    divClass3: "stat " + toText(t.state === 'delayed' ? 'warn' : ''),
    clockIcon2: ({ name: 'clock', size: 13 }),
    arrived2: toText(arrived ? 'Arrived' : `${fmtT(eta.at)}`),
    arrivedSection2: !arrived ? ({ floor: toText(Math.floor(eta.rem / 60)), pad: toText(pad(eta.rem % 60)) }) : null,
    divClass4: "stat " + toText(comp[1] === 'crit' ? 'crit' : comp[1] === 'warn' ? 'warn' : 'ok'),
    routeIcon: ({ name: 'route', size: 13 }),
    comp0: toText(comp[0]),
    pinIcon: ({ name: 'pin', size: 13 }),
    round2: toText(Math.round(r.km * (1 - t.progress))),
    divClass5: "stat " + toText(t.door ? 'crit' : ''),
    doorIcon2: ({ name: 'door', size: 13 }),
    tDoor: toText(t.door ? 'Open!!' : 'Closed'),
    pinIcon2: ({ name: 'pin', size: 13 }),
    locTextSel: toText(locText(sel)),
    latLon: toText(latLon(sel)),
    telemetryCard: toText(telemetryCard(sel)),
    tPassedLength: toText(t.passed.length),
    rCpsLength: toText(r.cps.length),
    rCpsRows: r.cps.map((cp, i) => ({ liClass: toText(t.passed.includes(i) ? 'done' : i === nextI ? 'next' : ''), tPassedIncludesI: toText(t.passed.includes(i) ? ic('check', 12) : i + 1), cp1: toText(cp[1]), bid: toText(bid(cp[2])), round: toText(Math.round(cp[0] * r.km)) })),
    dName: toText(d.name),
    bid2: toText(bid(d.id)),
    dPhone: toText(d.phone),
    bid3: toText(bid(v.id)),
    vType: toText(v.type),
    vPlate: toText(v.plate),
    cName: toText(c.name),
    bid4: toText(bid(c.un)),
    kg: toText(kg(sel.qty)),
    bid5: toText(bid(v.gps)),
    tEvents: toText(t.events.map(e => `<li><time>${fmtT(e.ts)}</time><span class="t-${e.tone}">${esc(e.text)}</span></li>`).join('') || '<li>No events</li>')
  });
}

/* ---------- incidents ---------- */
const INC_ST = { analysed: ['Awaiting escalation approval', 'warn'], escalated: ['Escalated', 'crit'], contained: ['Contained', 'info'], closed: ['Closed', 'ok'] };
function aiCard(inc) {
  const a = inc.analysis; const c = R.chem(inc.chemId);
  return `<div class="ai-card"><div class="ai-h">${ic('spark', 20)}<b>Preliminary analysis — AI Agent</b><span class="badge b-sim" style="margin-inline-start:auto">Simulated output for demonstration only</span></div>
  <div class="ai-b">
    <div class="stack-s"><h5>Preliminary risk classification</h5><div class="risk ${a.level}">${meter4(a.bars + 1)}<b>${a.risk}</b><span class="small" style="margin-inline-start:auto">${a.esc}</span></div><span class="small muted">Confidence level: ${a.confidence}</span>
      <h5 style="margin-top:8px">Suggested responsible authorities</h5><div class="row-wrap" style="gap:6px">${a.dept.map(x => `<span class="tag">${x}</span>`).join('')}</div>
      <h5 style="margin-top:8px">Substance data for response teams</h5><div class="row">${hz(c.cls)}${unp(c.kemler, c.un)}<span class="small">${esc(c.name)} · ${kg(getShip(inc.shipmentId) ? getShip(inc.shipmentId).qty : 0)}</span></div></div>
    <div><h5>Suggested general safety precautions</h5><ul>${a.prec.map(p => `<li>${p}</li>`).join('')}</ul></div>
    <div style="grid-column:1/-1"><h5>Recommended next steps</h5><ul>${a.next.map(p => `<li>${p}</li>`).join('')}</ul></div>
  </div>
  <div class="notice warn" style="border-radius:0">${ic('alert', 16)}<span><b>Alert:</b> This analysis is illustrative for demonstration purposes and does not represent official emergency procedures. It contains no instructions for handling the substance, and any critical decision requires review and approval by an authorized officer and the competent authorities.</span></div></div>`;
}
function escFlow(inc) {
  const st = inc.status; const stepDone = { analysed: 2, escalated: 4, contained: 5, closed: 6 }[st];
  const notifs = inc.notifs.length ? inc.notifs : inc.analysis.notify.map(n => ({ to: n[0], ch: n[1], state: 'pending' }));
  const N = { pending: ['Awaiting approval', 'muted'], sent: ['Sent', 'warn'], ack: ['Received', 'ok'] };
  const steps = [
    ['Incident logged via QR', `${fmtD(inc.ts)} — by ${ROLES[inc.role] ? ROLES[inc.role].name : ''}`],
    ['Preliminary analysis via AI Agent', `Risk ${inc.analysis.risk} — ${inc.analysis.esc}`],
    ['Human review and escalation approval', inc.escalatedAt ? `Approved by: ${inc.reviewer} — ${fmtD(inc.escalatedAt)}` : 'Requires an authorized officer (Safety & Emergency Officer)'],
    ['Notifying relevant authorities (simulated)', `<div class="stack-s">${notifs.map(n => `<div class="notif">${ic(n.to.includes('Defence') ? 'siren' : n.to.includes('Environment') ? 'waves' : n.to.includes('Police') ? 'shield' : 'bell', 15)}<b>${n.to}</b><span class="muted">${n.ch}</span>${badge(N[n.state][0] + (n.ackTs && n.state === 'ack' ? ' ' + fmtT(n.ackTs) : ''), N[n.state][1])}</div>`).join('')}</div>`],
    ['Field response and containment', inc.containedAt ? `Containment recorded ${fmtD(inc.containedAt)} (simulated)` : 'Awaiting field authorities’ report'],
    ['Close report', inc.closedAt ? fmtD(inc.closedAt) : '—']
  ];
  return `<ol class="esc">${steps.map((s, i) => `<li class="${i < stepDone ? 'done' : i === stepDone ? 'cur' : ''}"><span class="en">${i < stepDone ? ic('check', 13) : i + 1}</span><div class="eb"><b>${s[0]}</b><div class="small muted">${s[1]}</div>
    ${i === 2 && st === 'analysed' ? `<div class="row-wrap"><button class="btn btn-crit" data-a="escalate" data-x="${inc.id}">${ic('send', 15)} Approve escalation and send notifications</button><span class="small muted">${['safety', 'regulator', 'admin'].includes(S.role) ? '' : 'Switching to the Regulatory Authority role is recommended'}</span></div>` : ''}
    ${i === 4 && st === 'escalated' ? `<div class="row-wrap"><button class="btn btn-ok" data-a="contain" data-x="${inc.id}">${ic('check', 15)} Record containment (simulated)</button></div>` : ''}
    ${i === 5 && st === 'contained' ? `<div class="row-wrap"><button class="btn" data-a="close-inc" data-x="${inc.id}">${ic('check', 15)} Close report</button></div>` : ''}
  </div></li>`).join('')}</ol>`;
}
function viewIncident() {
  const list = S.incidents; const sel = S.ui.incidentId ? getInc(S.ui.incidentId) : null;
  const side = `<div class="card"><div class="card-h"><h3>Incident Reports</h3><button class="btn btn-sm btn-primary" data-a="new-inc">${ic('plus', 14)} New report</button></div><div class="qlist">${list.map(i => `<button class="inc-item ${i.analysis.level} ${sel && sel.id === i.id ? 'on' : ''}" data-a="open-inc" data-x="${i.id}"><span class="qt row between">${bid(i.id)}${badge(INC_ST[i.status][0], INC_ST[i.status][1])}</span><span class="small"><b>${esc(i.type)}</b></span><small class="muted">${bid(i.shipmentId)} · ${fmtD(i.ts)}</small></button>`).join('') || '<div class="empty small">No incident reports</div>'}</div></div>`;
  let main;
  if (sel) {
    const sh = getShip(sel.shipmentId) || {}; const c = R.chem(sel.chemId);
    const open = sel.status === 'analysed' || sel.status === 'escalated';
    main = `${open ? `<div class="crit-banner ${sel.analysis.level === 'crit' ? '' : 'warn'}">${ic('siren', 26)}<div style="flex:1;min-width:220px"><b>${sel.analysis.level === 'crit' ? 'Critical alert' : 'Alert'}: ${esc(sel.type)} — ${esc(c.name)} (UN ${c.un})</b><p>${esc(sel.location)} · ${sel.status === 'analysed' ? 'Awaiting escalation approval by an authorized officer' : 'Relevant authorities notified — awaiting containment'}</p></div></div>` : sel.status === 'contained' ? `<div class="crit-banner ok">${ic('check', 24)}<div><b>Situation contained (simulated)</b><p>The trip was allowed to resume under escort by the competent authorities.</p></div></div>` : ''}
    <div class="card"><div class="card-h"><div class="row-wrap"><h3>Incident report ${bid(sel.id)}</h3>${badge(INC_ST[sel.status][0], INC_ST[sel.status][1])}</div><button class="btn btn-sm" data-a="ship" data-x="${sel.shipmentId}">${ic('pkg', 14)} Shipment ${bid(sel.shipmentId)}</button></div><div class="card-b stack">
      <dl class="dl three"><div><dt>Incident type</dt><dd>${esc(sel.type)}</dd></div><div><dt>Vehicle</dt><dd>${bid(sel.vehId)}<small>${esc(R.veh(sel.vehId).plate)}</small></dd></div><div><dt>Driver</dt><dd>${esc(R.drv(sel.drvId).name)}<small>${bid(sel.drvId)}</small></dd></div><div><dt>Substance</dt><dd>${esc(c.name)}<small>UN ${bid(c.un)} · Class ${c.cls}</small></dd></div><div><dt>Last known location</dt><dd>${esc(sel.location)}${sel.coords ? `<small><bdi class="mono">${sel.coords}</bdi> (approx.)</small>` : ''}</dd></div><div><dt>Report time</dt><dd>${fmtD(sel.ts)}</dd></div></dl>
      ${sel.desc ? `<div class="notice sim">${ic('doc', 16)}<span><b>Description:</b> ${esc(sel.desc)}</span></div>` : ''}
      <div class="row-wrap" style="gap:6px">${FLAGS.filter(([k]) => sel.flags[k]).map(([, l]) => `<span class="badge b-crit">${l}</span>`).join('')}${sel.attach ? `<span class="tag">${ic('upload', 13)} Photo_Location_01.jpg (simulated attachment)</span>` : ''}</div>
    </div></div>
    ${aiCard(sel)}
    <div class="card"><div class="card-h"><h3>Escalation path</h3><span class="sub">Notifications are simulated and not sent to any real party</span></div><div class="card-b">${escFlow(sel)}</div></div>`;
  } else main = incForm();
  return ({
    kind: "incident" as const,
    heading: ({ title: 'Incident Reports & AI Agent', description: 'The driver or employee scans the truck’s QR code and the shipment data fills in automatically; the AI Agent then provides a preliminary analysis that is subject to human review before any escalation.', actions: '' }),
    side: toText(side),
    simNote: toText(simNote('The smart assistant here is a simple rule-based simulation for demonstration purposes, not a model trained on official emergency procedures.')),
    main: toText(main)
  });
}
function incForm() {
  const cand = S.shipments.filter(s => MOVING.includes(s.status) && s.status !== 'incident');
  const pref = cand.find(s => s.status === 'deviated') || cand[0];
  if (!S.ui.incShip || !getShip(S.ui.incShip)) S.ui.incShip = pref ? pref.id : null;
  const sh = S.ui.incShip ? getShip(S.ui.incShip) : null; const scanning = S.ui.scanning === 'truck'; const scanned = S.ui.incScanned && sh;
  const f = initForm('inc', { type: sh && sh.trip && sh.trip.deviated ? INC_TYPES[0] : INC_TYPES[1] });
  if (S.ui.analyzing) return `<div class="card"><div class="ai-h">${ic('spark', 20)}<b>AI Agent is analyzing the report…</b></div><ul class="analyzing">${['Reading substance data from the National Registry (UN, hazard class)', 'Matching the location against the approved route and sensitive areas', 'Estimating the preliminary risk level from the report indicators', 'Suggesting relevant authorities and escalation level'].map(x => `<li><span class="spin"></span>${x}</li>`).join('')}</ul></div>`;
  if (!sh) return `<div class="card"><div class="empty">No trucks are currently on the road to simulate a report. Start a trip from the Route Planning page.</div></div>`;
  const c = R.chem(sh.chemId);
  return `<div class="card"><div class="card-h"><h3>1. Identify the truck via QR</h3>${scanned ? badge('Read complete', 'ok') : ''}</div><div class="card-b stack">
    ${!scanned ? `<div class="fld"><label class="lab" for="inc-ship">Truck whose QR scan to simulate</label><select id="inc-ship" data-ch="incship">${cand.map(s => `<option value="${s.id}" ${s.id === sh.id ? 'selected' : ''}>${s.vehId} — ${s.id} (${ST[s.status][0]})</option>`).join('')}</select></div>${scannerBox(scanning, 'Point the camera at the QR label on the truck door', 'scan-truck', sh.id)}` : `
    <div class="scanned-ok">${qrSvg(`CHEMTRACK|VEH|${sh.vehId}|${sh.id}`, 54)}<div style="flex:1;min-width:200px"><b>Truck code read ${bid(sh.vehId)}</b><div class="small">The following data was filled in automatically from the platform</div></div><button class="btn btn-sm" data-a="unscan-truck">${ic('refresh', 14)} Rescan</button></div>
    <dl class="dl three"><div><dt>Vehicle number</dt><dd>${bid(sh.vehId)}<small>${esc(R.veh(sh.vehId).plate)}</small></dd></div><div><dt>Shipment number</dt><dd>${bid(sh.id)}</dd></div><div><dt>Substance</dt><dd>${esc(c.name)}</dd></div><div><dt>UN Number</dt><dd><span class="row">${unp(c.kemler, c.un)}${hz(c.cls)}</span></dd></div><div><dt>Last known location</dt><dd>${esc(locText(sh))}<small><bdi class="mono">${latLon(sh)}</bdi></small></dd></div><div><dt>Driver</dt><dd>${esc(R.drv(sh.drvId).name)}<small>${bid(sh.drvId)} · ${esc(R.drv(sh.drvId).phone)}</small></dd></div></dl>`}
  </div></div>
  ${scanned ? `<div class="card"><div class="card-h"><h3>2. Incident details</h3></div><div class="card-b stack">
    <div class="fgrid">${fld('inc', 'type', 'Incident type', 'select', { req: 1, options: INC_TYPES.map(x => [x, x]) })}<div class="fld"><span class="lab">Attachments (optional)</span><div class="attach">${ic('upload', 18)}${f.attach ? `<span class="tag">Photo_Location_01.jpg</span><button class="linklike" data-a="inc-attach">Remove</button>` : `<span class="small muted">Photo or video from the site</span><button class="btn btn-sm" data-a="inc-attach">Attach file (simulated)</button>`}</div></div>
    ${fld('inc', 'desc', 'Incident description', 'textarea', { cls: 'full', rows: 3, ph: 'Describe what you observe without approaching the substance…' })}</div>
    <div><div class="sec-title">${ic('alert', 14)} Risk indicators</div><div class="checks">${FLAGS.map(([k, l]) => `<label class="chk ${f['fl_' + k] ? 'on' : ''}" for="fl-${k}"><input type="checkbox" id="fl-${k}" data-f="inc.fl_${k}" data-r="1" ${f['fl_' + k] ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
    <div class="notice warn">${ic('alert', 16)}<span>In case of immediate danger, move away from the vehicle and call emergency services immediately. This prototype does not send real reports.</span></div>
  </div><div class="card-f"><button class="btn btn-primary btn-lg" data-a="analyze">${ic('spark', 17)} Analyze incident with AI Agent</button></div></div>` : ''}`;
}

/* ================= views: warehouse, delivery, environment, reports, demo ================= */
function viewWarehouse() {
  const whId = S.ui.whId; const w = R.wh(whId); const tab = S.ui.whTab;
  const inc = S.shipments.filter(s => s.whId === whId && (MOVING.includes(s.status) || s.status === 'arrived' || s.status === 'approved'));
  const items = S.inventory.filter(i => i.wh === whId);
  const txs = S.tx.filter(x => x.wh === whId).sort((a, b) => b.ts.localeCompare(a.ts));
  const stock = items.reduce((a, i) => a + i.qty, 0); const res = items.reduce((a, i) => a + i.reserved, 0);
  const m30 = Date.now() - 30 * DAY; const inQ = txs.filter(x => x.type === 'receipt' && new Date(x.ts).getTime() > m30).reduce((a, x) => a + x.qty, 0); const outQ = -txs.filter(x => x.type === 'delivery' && new Date(x.ts).getTime() > m30).reduce((a, x) => a + x.qty, 0);
  const pend = S.deliveries.filter(d => d.whId === whId && d.status === 'scheduled');
  const T = [['incoming', 'Incoming shipments', inc.length], ['stock', 'View inventory', items.length], ['issue', 'Issue movements', pend.length], ['tx', 'Movement log', txs.length]];
  let body = '';
  if (tab === 'incoming') body = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Shipment number</th><th>Substance</th><th>Quantity</th><th>Status</th><th>Expected arrival</th><th>Action</th></tr></thead><tbody>${inc.map(s => { const c = R.chem(s.chemId); const e = etaOf(s); return `<tr><td><button class="linklike" data-a="ship" data-x="${s.id}">${bid(s.id)}</button></td><td><div class="row" style="gap:8px">${hz(c.cls)}<div><div class="cellmain">${esc(c.name)}</div><div class="cellsub">UN ${bid(c.un)}</div></div></div></td><td class="num">${kg(s.qty)}</td><td>${stBadge(s.status)}</td><td class="cellsub">${s.status === 'arrived' ? 'Arrived ' + fmtT(s.trip.arrivedAt) : e ? fmtT(e.at) : 'Not started'}</td><td>${s.status === 'arrived' ? `<button class="btn btn-ok btn-sm" data-a="ask-receive" data-x="${s.id}">${ic('check', 14)} Approve shipment receipt</button>` : `<span class="small muted">Available on arrival</span>`}</td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">No incoming shipments for this warehouse</td></tr>'}</tbody></table></div>`;
  if (tab === 'stock') body = `${items.some(i => i.qty - i.reserved < (i.min || 10000)) ? `<div class="card-b"><div class="notice warn">${ic('alert', 16)}<span>Low stock alert: ${items.filter(i => i.qty - i.reserved < (i.min || 10000)).map(i => esc(R.chem(i.chemId).name)).join(', ')} below the minimum level.</span></div></div>` : ''}<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Substance</th><th>UN</th><th>Storage location</th><th>Balance</th><th>Reserved for issue</th><th>Available</th><th>Minimum</th><th>Last reference</th></tr></thead><tbody>${items.map(i => { const c = R.chem(i.chemId); const last = txs.find(x => x.chemId === i.chemId); return `<tr class="${S.ui.hlInv === i.id ? 'hl' : ''}"><td><div class="row" style="gap:8px">${hz(c.cls)}<span class="cellmain">${esc(c.name)}</span></div></td><td>${unp(c.kemler, c.un)}</td><td class="cellsub">${esc(i.loc)}</td><td class="num cellmain">${kg(i.qty)}</td><td class="num">${i.reserved ? `<span class="badge b-warn">${kg(i.reserved)}</span>` : '—'}</td><td class="num">${kg(i.qty - i.reserved)}</td><td>${i.qty - i.reserved < (i.min || 10000) ? badge('Low — ' + kg(i.min || 10000), 'warn') : `<span class="small muted">${kg(i.min || 10000)}</span>`}</td><td>${last ? `<button class="linklike" data-a="ref" data-x="${last.ref}">${bid(last.ref)}</button>` : '—'}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">No inventory</td></tr>'}</tbody></table></div>`;
  if (tab === 'issue') body = `<div class="card-b stack"><div class="row-wrap between"><p class="small muted">Every issue movement is linked to an approved final delivery order. Stock is reserved at issue and deducted when the recipient confirms.</p><button class="btn btn-primary" data-a="ask-dispatch" ${pend.length ? '' : 'disabled'}>${ic('plus', 15)} Create issue movement</button></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Delivery order</th><th>Recipient</th><th>Substance</th><th>Quantity</th><th>Scheduled</th><th>Status</th></tr></thead><tbody>${S.deliveries.filter(d => d.whId === whId && d.status !== 'delivered').map(d => `<tr class="click" data-a="dlv-sel" data-x="${d.id}"><td>${bid(d.id)}</td><td>${esc(R.rcp(d.recipientId).name)}</td><td>${esc(R.chem(d.chemId).name)}</td><td class="num">${kg(d.qty)}</td><td class="cellsub">${fmtD(d.date, false)} ${d.time}</td><td>${badge(DLV_ST[d.status][0], DLV_ST[d.status][1])}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No open delivery orders</td></tr>'}</tbody></table></div>`;
  if (tab === 'tx') body = txTable(txs);
  return ({
    kind: "warehouse" as const,
    heading: ({ title: 'Warehouse Management', description: 'Inventory updates automatically when receipt or issue is approved, and every movement is linked to a shipment number or delivery order.', actions: '' }),
    sRegWarehousesRows: S.reg.warehouses.map(x => ({ buttonWhSelClass: "chipbtn " + toText(x.id === whId ? 'on' : ''), buttonWhSelDataX: toText(x.id), warehouseIcon: ({ name: 'warehouse', size: 14 }), xName: toText(x.name) })),
    truckIcon: ({ name: 'truck', size: 16 }),
    incLength: toText(inc.length),
    incFilterSSStatusArrived: toText(inc.filter(s => s.status === 'arrived').length),
    arrowLIcon: ({ name: 'arrowL', size: 16 }),
    toFixed: toText((inQ / 1000).toFixed(1)),
    arrowRIcon: ({ name: 'arrowR', size: 16 }),
    toFixed2: toText((outQ / 1000).toFixed(1)),
    layersIcon: ({ name: 'layers', size: 16 }),
    toFixed3: toText((stock / 1000).toFixed(1)),
    res: toText(res ? `${tons(res)} reserved · ` : ''),
    wCapacity: toText(w.capacity),
    round: toText(Math.round(stock / 10 / w.capacity)),
    tRows: T.map(([k, l, n]) => ({ buttonWhTabClass: "tab " + toText(tab === k ? 'on' : ''), buttonWhTabDataX: toText(k), l: toText(l), n: toText(n) })),
    body: toText(body),
    licBadge: toText(licBadge(w.expiry)),
    wLoc: toText(w.loc),
    wClassesList: toText(w.classes.map(c => hz(c)).join('')),
    bid: toText(bid(w.license))
  });
}
function txTable(txs) {
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Movement</th><th>Date</th><th>Type</th><th>Substance</th><th>Quantity</th><th>Reference</th><th>Warehouse</th></tr></thead><tbody>${txs.map(x => `<tr><td>${bid(x.id)}</td><td class="cellsub nowrap">${fmtD(x.ts)}</td><td>${badge(TX_T[x.type][0], TX_T[x.type][1])}</td><td>${esc(R.chem(x.chemId).name)}</td><td class="num ${x.type === 'reserve' ? '' : x.qty >= 0 ? 'qty-pos' : 'qty-neg'}" dir="ltr" style="text-align:end">${x.type === 'reserve' ? `(${fmtN(x.qty)})` : (x.qty > 0 ? '+' : '') + fmtN(x.qty)} kg</td><td><button class="linklike" data-a="ref" data-x="${x.ref}">${bid(x.ref)}</button></td><td class="cellsub">${bid(x.wh)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No movements</td></tr>'}</tbody></table></div>`;
}
function modalReceive(id) {
  const s = getShip(id); const c = R.chem(s.chemId); const it = invItem(s.whId, s.chemId);
  initForm('rcv', { qty: String(s.qty), loc: it ? it.loc : 'Temporary receiving area', c1: true, c2: true, c3: true });
  const f = S.ui.forms.rcv;
  return modalWrap(`Approve shipment receipt ${bid(id)}`, `<div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b>${esc(c.name)}</b><div class="small muted">Shipped quantity ${kg(s.qty)} · ${esc(R.wh(s.whId).name)}</div></div></div>
  <div class="fgrid">${fld('rcv', 'qty', 'Quantity actually received (kg)', 'number', { req: 1, dir: 'ltr' })}${fld('rcv', 'loc', 'Storage location', 'text', { req: 1 })}</div>
  <div><div class="sec-title">Receipt inspection</div><div class="checks">${[['c1', 'Seals intact'], ['c2', 'Labels and plates match'], ['c3', 'No visible leakage']].map(([k, l]) => `<label class="chk ${f[k] ? 'on' : ''}" for="rc-${k}"><input type="checkbox" id="rc-${k}" data-f="rcv.${k}" data-r="1" ${f[k] ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
  ${+f.qty !== s.qty ? `<div class="notice warn">${ic('alert', 16)}<span>Quantity variance of ${kg(s.qty - (+f.qty || 0))} will be recorded and linked ${s.incidentId ? 'to incident report ' + s.incidentId : 'to the receipt record'}.</span></div>` : ''}
  ${simNote('The stock will be added to inventory and a receipt movement linked to the shipment number will be recorded.')}`,
    `<button class="btn btn-ok" data-a="do-receive" data-x="${id}">${ic('check', 16)} Approve receipt and update inventory</button><button class="btn" data-a="modal-close">Cancel</button>`);
}
function modalDispatch() {
  const pend = S.deliveries.filter(d => d.whId === S.ui.whId && d.status === 'scheduled');
  initForm('disp', { dlv: pend[0] ? pend[0].id : '' });
  const d = getDlv(S.ui.forms.disp.dlv);
  return modalWrap('Create issue movement', `${fld('disp', 'dlv', 'Linked delivery order', 'select', { req: 1, r: 1, options: pend.map(x => [x.id, `${x.id} — ${R.rcp(x.recipientId).name} — ${kg(x.qty)}`]) })}
  ${d ? `<dl class="dl"><div><dt>Substance</dt><dd>${esc(R.chem(d.chemId).name)}</dd></div><div><dt>Quantity</dt><dd>${kg(d.qty)}</dd></div><div><dt>Recipient</dt><dd>${esc(R.rcp(d.recipientId).name)}</dd></div><div><dt>Currently available</dt><dd>${(() => { const it = invItem(d.whId, d.chemId); return it ? kg(it.qty - it.reserved) : '—'; })()}</dd></div></dl>` : ''}
  ${simNote('The quantity is reserved now and deducted from stock when the recipient confirms with an electronic signature.')}`, `<button class="btn btn-primary" data-a="do-dispatch" ${d ? '' : 'disabled'}>${ic('send', 15)} Confirm issue movement</button><button class="btn" data-a="modal-close">Cancel</button>`);
}

/* ---------- final delivery ---------- */
function viewDelivery() {
  const f = initForm('dlv', { whId: 'WH-01', date: isoDate(rel(1)), time: '09:30' });
  const r = f.recipientId ? R.rcp(f.recipientId) : null;
  const items = S.inventory.filter(i => i.wh === f.whId);
  const auth = S.ui.auth;
  const sel = S.ui.deliveryId ? getDlv(S.ui.deliveryId) : null;
  const list = [...S.deliveries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return ({
    kind: "delivery" as const,
    heading: ({ title: 'Final Delivery', description: 'The shipment owner creates a delivery order from the warehouse to the final recipient, the system checks the recipient’s authorization, and the recipient then confirms receipt via QR and an electronic signature.', actions: '' }),
    sparkIcon: ({ name: 'spark', size: 14 }),
    dlvRecipientIdField: fieldModel('dlv', 'recipientId', 'Final recipient', 'select', { req: 1, r: 1, options: opts(S.reg.recipients) }),
    dlvWhIdField: fieldModel('dlv', 'whId', 'Source warehouse', 'select', { req: 1, r: 1, options: opts(S.reg.warehouses) }),
    dlvChemIdField: fieldModel('dlv', 'chemId', 'Substance', 'select', { req: 1, r: 1, options: items.map(i => [i.chemId, `${R.chem(i.chemId).name} — Available ${kg(i.qty - i.reserved)}`]) }),
    dlvQtyField: fieldModel('dlv', 'qty', 'Quantity (kg)', 'number', { req: 1, min: 1, dir: 'ltr' }),
    dlvDateField: fieldModel('dlv', 'date', 'Delivery date', 'date', { req: 1, dir: 'ltr' }),
    dlvTimeField: fieldModel('dlv', 'time', 'Delivery time', 'time', { req: 1, dir: 'ltr' }),
    dlvDestField: fieldModel('dlv', 'dest', 'Destination', 'ro', { cls: 'full', html: r ? esc(r.loc) : '<span class="muted">Set from the recipient’s data</span>' }),
    shieldIcon: ({ name: 'shield', size: 16 }),
    auth: toText(auth ? (auth.ok ? badge('Authorized', 'ok') : badge('Not authorized', 'crit')) : ''),
    auth2: toText(auth ? `<ul class="cklist">${auth.checks.map(x => `<li class="${x.st}"><span class="ck">${ic(x.st === 'ok' ? 'check' : x.st === 'warn' ? 'clock' : 'x', 13)}</span><span>${x.label}</span><span class="why">${x.why}</span></li>`).join('')}</ul>
      ${auth.ok ? `<div class="notice ok">${ic('check', 16)}<span>Delivery order created ${bid(auth.id)} and a delivery trip with vehicle ${bid('VH-3320')} and driver Ahmed bin Saeed Al Balushi (simulated).</span></div>` : `<div class="notice crit">${ic('x', 16)}<span>The delivery order was not created. Resolve the failed items or choose an authorized recipient.</span></div>`}` : `<p class="muted small">Fill in the form and click "Verify authorization". The system checks the recipient’s license, its authorization for the substance, stock availability and the date.</p>${simNote('Try choosing "Al Rimal Industrial Cleaning Est." to see an expired-license case.')}`),
    listRows: list.map(d => ({ trDlvSelClass: "click " + toText(sel && sel.id === d.id ? 'hl' : ''), trDlvSelDataX: toText(d.id), bid: toText(bid(d.id)), rRcpDRecipientIdName: toText(R.rcp(d.recipientId).name), dDest: toText(d.dest), rChemDChemIdName: toText(R.chem(d.chemId).name), kg: toText(kg(d.qty)), fmtD: toText(fmtD(d.date, false)), dTime: toText(d.time), badge: toText(badge(DLV_ST[d.status][0], DLV_ST[d.status][1])) })),
    sel: toText(sel ? dlvVerify(sel) : '')
  });
}
function dlvVerify(d) {
  const rc = R.rcp(d.recipientId), c = R.chem(d.chemId); const done = d.status === 'delivered';
  const scanned = done || S.ui.dlvScanned[d.id]; const scanning = S.ui.scanning === 'dlv';
  const ck = S.ui.dlvChecks[d.id] || {}; const sig = done ? d.sig : S.ui.sig;
  const st = done ? 5 : !scanned ? 0 : !(ck.chem && ck.qty) ? 2 : !sig ? 3 : 4;
  const steps = ['Scan recipient QR', 'Review shipment', 'Confirm substance and quantity', 'Electronic signature', 'Confirm receipt'];
  initForm('sign', { name: rc.rep });
  return `<div class="card" id="dlv-verify"><div class="card-h"><div class="row-wrap"><h3>2. Verification at delivery — ${bid(d.id)}</h3>${badge(DLV_ST[d.status][0], DLV_ST[d.status][1])}</div><span class="sub">Final recipient action</span></div><div class="card-b stack">
    <div class="steps">${steps.map((s, i) => `<div class="st ${i < st ? 'done' : i === st ? 'cur' : ''}"><i>${i < st ? ic('check', 13) : i + 1}</i><span>${s}</span></div>`).join('')}</div>
    ${!scanned ? scannerBox(scanning, `Scan the QR code of the representative of ${esc(rc.name)}`, 'scan-dlv', d.id) : `
    <div class="scanned-ok">${qrSvg(`CHEMTRACK|RCP|${rc.id}|${d.id}`, 54)}<div style="flex:1;min-width:200px"><b>Recipient identity verified ${bid(rc.id)}</b><div class="small">${esc(rc.name)} · License ${bid(rc.license)} ${licBadge(rc.expiry)}</div></div></div>
    <div class="grid g2"><dl class="dl"><div><dt>Substance</dt><dd>${esc(c.name)}<small>UN ${bid(c.un)} · Class ${c.cls}</small></dd></div><div><dt>Quantity</dt><dd>${kg(d.qty)}</dd></div><div><dt>Source warehouse</dt><dd>${esc(R.wh(d.whId).name)}</dd></div><div><dt>Vehicle / driver</dt><dd>${bid(d.vehId)}<small>${esc(R.drv(d.drvId).name)}</small></dd></div><div><dt>Destination</dt><dd>${esc(d.dest)}</dd></div><div><dt>Scheduled</dt><dd>${fmtD(d.date, false)} · ${d.time}</dd></div></dl>
    <div class="stack-s"><div class="sec-title">Recipient confirmation</div>${done ? `<div class="notice ok">${ic('check', 16)}<span>Delivered ${fmtD(d.deliveredAt)} — Signed by: ${esc(d.signer)}</span></div>${d.sig ? `<img class="sig-img" src="${d.sig}" alt="Electronic signature">` : ''}` : `
      <label class="chk ${ck.chem ? 'on' : ''}" for="dc-chem"><input type="checkbox" id="dc-chem" data-dck="${d.id}.chem" ${ck.chem ? 'checked' : ''}>Substance matches: ${esc(c.name)} (UN ${c.un})</label>
      <label class="chk ${ck.qty ? 'on' : ''}" for="dc-qty"><input type="checkbox" id="dc-qty" data-dck="${d.id}.qty" ${ck.qty ? 'checked' : ''}>Quantity matches: ${kg(d.qty)}</label>
      ${fld('sign', 'name', 'Signer’s name', 'text', { req: 1 })}
      <div class="sigpad"><canvas id="sig" aria-label="Electronic signature area"></canvas>${sig ? '' : '<span class="sig-ph">Sign here with mouse or finger</span>'}<span class="sig-line"></span></div>
      <div class="row-wrap"><button class="btn btn-sm" data-a="sig-clear">${ic('refresh', 14)} Clear signature</button><button class="btn btn-sm" data-a="sig-auto">${ic('pen', 14)} Demo signature</button></div>`}
    </div></div>`}
  </div>${scanned && !done ? `<div class="card-f"><button class="btn btn-ok btn-lg" data-a="confirm-dlv" data-x="${d.id}" ${ck.chem && ck.qty && sig ? '' : 'disabled'}>${ic('check', 17)} Confirm receipt</button><span class="small muted">Inventory and delivery status update upon confirmation</span></div>` : ''}</div>`;
}

/* ---------- environment ---------- */
function viewEnvironment() {
  const tab = S.ui.envTab;
  const T = [['overview', 'Records & comparative analysis', 'chart'], ['before', 'Before operation', 'doc'], ['after', 'After operation', 'check']];
  let body = '';
  if (tab === 'overview') {
    const sm = envSummary();
    body = `<div class="grid g2">
      <div class="card"><div class="card-h"><div><h3>Dose versus observed effectiveness</h3><span class="sub">Dispersant-to-oil ratio (DOR %) · Visual effectiveness estimate (simulated)</span></div></div><div class="card-b"><div class="chart-box"><canvas data-chart="envScatter" aria-label="Dose vs. effectiveness"></canvas></div></div></div>
      <div class="card"><div class="card-h"><div><h3>Data completeness per operation</h3><span class="sub">Share of documented fields, including environmental and lab measurements</span></div></div><div class="card-b"><div class="chart-box"><canvas data-chart="envComplete" aria-label="Data completeness"></canvas></div></div></div>
    </div>
    <div class="card"><div class="card-h"><div><h3>Operations log</h3><span class="sub">${S.env.length} operations — all simulated records</span></div><button class="btn btn-primary" data-a="env-analyze">${ic('spark', 16)} Analyze results</button></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Operation</th><th>Substance type</th><th>Platform</th><th>Oil type / sea</th><th>Dose (DOR)</th><th>Observed effectiveness</th><th>Available environmental indicators</th><th>Data completeness</th><th>Status</th></tr></thead><tbody>${S.env.map(o => `<tr><td>${bid(o.id)}<div class="cellsub">${fmtD(o.date, false)}</div></td><td><div class="cellmain">${esc(o.disp)}</div><div class="cellsub">Batch ${bid(o.batch)}</div></td><td class="cellsub">${esc(o.platform)}</td><td><div>${esc(o.oil)}</div><div class="cellsub">${esc(o.sea)}</div></td><td class="num">${o.dor ? `1:${Math.round(100 / o.dor)} <span class="cellsub">(${o.dor}%)</span>` : '—'}</td><td class="num">${o.eff != null ? o.eff + '%' : '—'}</td><td><span class="ind">${o.ind ? [['turb', 'Turbidity'], ['do', 'Dissolved oxygen'], ['lab', 'Lab results']].map(([k, l]) => `<span class="badge ${o.ind[k] ? 'b-ok' : 'b-muted'}">${l}</span>`).join('') : '<span class="badge b-muted">None</span>'}</span></td><td><div class="cap"><div class="prog ${o.completeness < 60 ? 'warn' : ''}"><i style="width:${o.completeness}%"></i></div><span class="num small">${o.completeness}%</span></div></td><td>${badge(o.status, o.status === 'Completed' ? 'ok' : 'info')} <span class="badge b-sim">simulated</span></td></tr>`).join('')}</tbody></table></div></div>
    ${S.ui.envAnalysis ? envAnalysisCard(sm) : ''}`;
  }
  if (tab === 'before') {
    initForm('envb', { disp: 'Dispersant A (fictional)', conc: '100% (concentrated)', platform: 'Response vessel', date: isoDate(rel(2)) + 'T08:00', oil: 'Light crude oil' });
    body = `<div class="card"><div class="card-h"><h3>Pre-operation documentation</h3><button class="btn btn-sm" data-a="prefill-envb">${ic('spark', 14)} Demo data</button></div><div class="card-b"><div class="fgrid">
      ${fld('envb', 'disp', 'Substance name (dispersant)', 'select', { req: 1, options: ['Dispersant A (fictional)', 'Dispersant B (fictional)', 'Dispersant C (fictional)'].map(x => [x, x]) })}
      ${fld('envb', 'batch', 'Batch number (Batch)', 'text', { req: 1, dir: 'ltr' })}
      ${fld('envb', 'conc', 'Concentration', 'text', { req: 1 })}
      ${fld('envb', 'planned', 'Planned quantity (litres)', 'number', { req: 1, dir: 'ltr' })}
      ${fld('envb', 'platform', 'Aircraft or vessel type', 'select', { req: 1, options: ['Response vessel', 'Response boat', 'Aircraft (simulated exercise scenario)'].map(x => [x, x]) })}
      ${fld('envb', 'operator', 'Operating party', 'text', { req: 1 })}
      ${fld('envb', 'loc', 'Location', 'text', { req: 1 })}
      ${fld('envb', 'date', 'Date and time', 'datetime-local', { req: 1, dir: 'ltr' })}
      ${fld('envb', 'oil', 'Oil type', 'select', { req: 1, options: ['Light crude oil', 'Medium crude oil', 'Heavy marine fuel oil'].map(x => [x, x]) })}
      ${fld('envb', 'weather', 'Weather conditions', 'text', { req: 1, ph: 'Example: wind 10 knots, clear' })}
      ${fld('envb', 'sea', 'Sea state', 'text', { req: 1, ph: 'Example: calm — 0.5 m waves' })}
      ${fld('envb', 'dor', 'Planned dispersant-to-oil ratio (%)', 'number', { dir: 'ltr', hint: 'A planning value set by specialists; the system does not suggest it' })}
    </div></div><div class="card-f"><button class="btn btn-primary" data-a="save-envb">${ic('check', 16)} Save pre-operation record</button></div></div>
    ${simNote('The prototype does not assume that dispersant use or aerial spraying is routine practice in the Sultanate of Oman. Records are hypothetical, to illustrate the documentation process only.')}`;
  }
  if (tab === 'after') {
    const planned = S.env.filter(o => o.status === 'Planned');
    initForm('enva', { op: planned[0] ? planned[0].id : '', effLvl: 'Medium', lab: 'Awaiting results' });
    body = `<div class="card"><div class="card-h"><h3>Post-operation documentation</h3></div><div class="card-b">${planned.length ? `<div class="fgrid">
      ${fld('enva', 'op', 'Planned operation', 'select', { req: 1, options: planned.map(o => [o.id, `${o.id} — ${o.disp} — ${fmtD(o.date, false)}`]) })}
      ${fld('enva', 'actual', 'Actual quantity used (litres)', 'number', { req: 1, dir: 'ltr' })}
      ${fld('enva', 'actualLoc', 'Actual location', 'text', { req: 1 })}
      ${fld('enva', 'effLvl', 'Observed effectiveness', 'select', { req: 1, options: ['Low', 'Medium', 'High'].map(x => [x, x]) })}
      ${fld('enva', 'eff', 'Effectiveness estimate (%)', 'number', { dir: 'ltr', hint: 'Visual estimate by the field team' })}
      ${fld('enva', 'lab', 'Lab results', 'select', { options: ['Available', 'Awaiting results', 'Not available'].map(x => [x, x]) })}
      ${fld('enva', 'measures', 'Available environmental measurements', 'textarea', { cls: 'full', ph: 'Example: turbidity and dissolved oxygen readings before and after the operation' })}
    </div>` : `<div class="empty">No planned operations. Record an operation in the "Before operation" tab first.</div>`}</div>${planned.length ? `<div class="card-f"><button class="btn btn-primary" data-a="save-enva">${ic('check', 16)} Save operation results</button></div>` : ''}</div>`;
  }
  return ({
    kind: "environment" as const,
    heading: ({ title: 'Environmental impact analysis of oil dispersants', description: 'Documenting chemical dispersant operations used in marine oil-spill response, and comparing their results while highlighting data limitations.', actions: '' }),
    alertIcon: ({ name: 'alert', size: 16 }),
    tRows: T.map(([k, l, i]) => ({ buttonEnvTabClass: "tab " + toText(tab === k ? 'on' : ''), buttonEnvTabDataX: toText(k), iIcon: ({ name: i, size: 15 }), l: toText(l) })),
    body: toText(body)
  });
}
function envAnalysisCard(sm) {
  const top = sm.rows[0]; const low = [...sm.rows].sort((a, b) => a.comp - b.comp)[0];
  return `<div class="ai-card" id="env-analysis"><div class="ai-h">${ic('spark', 20)}<b>Illustrative analytical summary — AI-assisted</b><span class="badge b-sim" style="margin-inline-start:auto">Simulated outputs</span></div>
  <div class="card-b stack">
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Substance</th><th>No. of operations</th><th>Average observed effectiveness</th><th>Average data completeness</th><th>Oil types</th><th>Operations with lab results</th></tr></thead><tbody>${sm.rows.map(r => `<tr><td class="cellmain">${esc(r.disp)}</td><td class="num">${r.n}</td><td class="num">${r.eff}%</td><td><div class="cap"><div class="prog ${r.comp < 60 ? 'warn' : ''}"><i style="width:${r.comp}%"></i></div><span class="num small">${r.comp}%</span></div></td><td class="cellsub">${r.oils.join(', ')}</td><td class="num">${r.lab} of ${r.n}</td></tr>`).join('')}</tbody></table></div>
    <div class="grid g2">
      <div class="stack-s"><h4 style="font-size:14px">What the simulated data suggests</h4><ul class="lims" style="color:var(--ink)">
        <li>Across ${sm.n} operations recorded; the highest average observed effectiveness was with ${esc(top.disp)} (${top.eff}%, n = ${top.n}).</li>
        <li>Observed effectiveness appears higher with light crude oil and in calm seas across all substances, which means operating conditions may explain much of the differences.</li>
        <li>Lowest data completeness is for ${esc(low.disp)} (${low.comp}%), so its comparison is less reliable.</li>
      </ul></div>
      <div class="stack-s"><h4 style="font-size:14px">Comparison limitations</h4><ul class="lims">
        <li>Sample size is very small (1–2 operations per substance) and does not allow statistical inference.</li>
        <li>Effectiveness is a visual field estimate, not a standardized lab measurement.</li>
        <li>Oil type, sea state and weather differ between operations, and there is no control group.</li>
        <li>Environmental measurements are incomplete, and lab results are missing for several operations.</li>
      </ul></div>
    </div>
    <div class="notice crit">${ic('alert', 16)}<span><b>This summary is not</b> an environmental safety assessment of any substance, nor a recommendation of a dose or of a specific substance. Scientific evaluation by authorized specialists and accredited environmental bodies is required before any decision.</span></div>
  </div></div>`;
}

/* ---------- reports ---------- */
const REP = {
  shipments: ['Shipments', 'pkg'], transport: ['Transport history', 'truck'], deviations: ['Route deviations', 'alert'], incidents: ['Incidents', 'siren'], inventory: ['Inventory', 'warehouse'], deliveries: ['Delivery confirmations', 'pkgcheck'], environment: ['Environmental analysis', 'waves'], audit: ['Audit log', 'shield']
};
function repData() {
  const t = S.ui.repType; let cols = [], rows = [], statuses = [], counts = {};
  const add = (k) => counts[k] = (counts[k] || 0) + 1;
  if (t === 'shipments') { cols = ['Shipment number', 'Substance', 'Quantity', 'Importer', 'Warehouse', 'Status', 'Date']; statuses = Object.keys(ST).map(k => [k, ST[k][0]]); rows = S.shipments.map(s => ({ date: s.createdAt, st: s.status, key: s.id, a: 'ship', cells: [bid(s.id), esc(R.chem(s.chemId).name), kg(s.qty), esc(R.imp(s.impId).name), esc(R.wh(s.whId).name), stBadge(s.status), fmtD(s.createdAt)], raw: [s.id, R.chem(s.chemId).name, s.qty, R.imp(s.impId).name, R.wh(s.whId).name, ST[s.status][0], isoDate(s.createdAt)] })); }
  if (t === 'transport') { cols = ['Shipment number', 'Route', 'Start trip', 'Arrival', 'Progress', 'Delay', 'Deviations', 'Status']; statuses = Object.keys(ST).map(k => [k, ST[k][0]]); rows = S.shipments.filter(s => s.trip).map(s => ({ date: s.trip.startedAt, st: s.status, key: s.id, a: 'ship', cells: [bid(s.id), esc(ROUTES[s.route].name), fmtD(s.trip.startedAt), s.trip.arrivedAt ? fmtD(s.trip.arrivedAt) : '—', Math.round(s.trip.progress * 100) + '%', s.trip.delay ? s.trip.delay + ' min' : '—', s.trip.devCount ? badge(s.trip.devCount, 'crit') : '0', stBadge(s.status)], raw: [s.id, ROUTES[s.route].name, isoDate(s.trip.startedAt), s.trip.arrivedAt ? isoDate(s.trip.arrivedAt) : '', Math.round(s.trip.progress * 100), s.trip.delay, s.trip.devCount, ST[s.status][0]] })); }
  if (t === 'deviations') { cols = ['Alert', 'Shipment', 'Type', 'Description', 'Level', 'Status', 'Time']; statuses = [['active', 'Active'], ['resolved', 'Resolved']]; const K = { deviation: 'Route deviation', door: 'Door opened', delay: 'Delay' }; rows = S.alerts.filter(a => K[a.kind]).map(a => ({ date: a.ts, st: a.active ? 'active' : 'resolved', key: a.ref, a: 'ship', cells: [bid(a.id), bid(a.ref), K[a.kind], esc(a.desc), badge(a.level === 'critical' ? 'Critical' : 'Warning', a.level === 'critical' ? 'crit' : 'warn'), a.active ? badge('Active', 'crit') : badge('Resolved', 'ok'), fmtD(a.ts)], raw: [a.id, a.ref, K[a.kind], a.desc, a.level, a.active ? 'Active' : 'Resolved', isoDate(a.ts)] })); }
  if (t === 'incidents') { cols = ['Incident report', 'Shipment', 'Type', 'Risk (AI)', 'Status', 'Time']; statuses = Object.keys(INC_ST).map(k => [k, INC_ST[k][0]]); rows = S.incidents.map(i => ({ date: i.ts, st: i.status, key: i.id, a: 'open-inc', cells: [bid(i.id), bid(i.shipmentId), esc(i.type), badge(i.analysis.risk, i.analysis.level), badge(INC_ST[i.status][0], INC_ST[i.status][1]), fmtD(i.ts)], raw: [i.id, i.shipmentId, i.type, i.analysis.risk, INC_ST[i.status][0], isoDate(i.ts)] })); }
  if (t === 'inventory') { cols = ['Movement', 'Type', 'Warehouse', 'Substance', 'Quantity (kg)', 'Reference', 'Date']; statuses = Object.keys(TX_T).map(k => [k, TX_T[k][0]]); rows = S.tx.map(x => ({ date: x.ts, st: x.type, key: x.ref, a: 'ref', cells: [bid(x.id), badge(TX_T[x.type][0], TX_T[x.type][1]), bid(x.wh), esc(R.chem(x.chemId).name), `<bdi class="num">${x.type === 'reserve' ? '(' + fmtN(x.qty) + ')' : fmtN(x.qty)}</bdi>`, bid(x.ref), fmtD(x.ts)], raw: [x.id, TX_T[x.type][0], x.wh, R.chem(x.chemId).name, x.qty, x.ref, isoDate(x.ts)] })); }
  if (t === 'deliveries') { cols = ['Delivery order', 'Recipient', 'Substance', 'Quantity', 'Status', 'Signer', 'Delivery date']; statuses = Object.keys(DLV_ST).map(k => [k, DLV_ST[k][0]]); rows = S.deliveries.map(d => ({ date: d.deliveredAt || d.createdAt, st: d.status, key: d.id, a: 'ref', cells: [bid(d.id), esc(R.rcp(d.recipientId).name), esc(R.chem(d.chemId).name), kg(d.qty), badge(DLV_ST[d.status][0], DLV_ST[d.status][1]), esc(d.signer || '—'), d.deliveredAt ? fmtD(d.deliveredAt) : '—'], raw: [d.id, R.rcp(d.recipientId).name, R.chem(d.chemId).name, d.qty, DLV_ST[d.status][0], d.signer || '', d.deliveredAt ? isoDate(d.deliveredAt) : ''] })); }
  if (t === 'environment') { cols = ['Operation', 'Substance', 'Oil type', 'Dose %', 'Observed effectiveness', 'Data completeness', 'Status']; statuses = [['Completed', 'Completed'], ['Planned', 'Planned']]; rows = S.env.map(o => ({ date: o.date, st: o.status, key: null, cells: [bid(o.id), esc(o.disp), esc(o.oil), o.dor ?? '—', o.eff != null ? o.eff + '%' : '—', o.completeness + '%', badge(o.status, o.status === 'Completed' ? 'ok' : 'info')], raw: [o.id, o.disp, o.oil, o.dor, o.eff, o.completeness, o.status] })); }
  if (t === 'audit') { cols = ['ID', 'Time', 'Role', 'Action', 'Reference']; statuses = Object.entries(ROLES).map(([k, r]) => [k, r.name]); rows = S.acts.map(a => ({ date: a.ts, st: a.role, key: a.ref, a: 'ref', cells: [bid(a.id), fmtD(a.ts), esc(ROLES[a.role] ? ROLES[a.role].name : a.role), esc(a.text), a.ref ? bid(a.ref) : '—'], raw: [a.id, a.ts, ROLES[a.role] ? ROLES[a.role].name : a.role, a.text, a.ref || ''] })); }
  const q = S.ui.repQ.trim(), fs = S.ui.repStatus, from = S.ui.repFrom, to = S.ui.repTo;
  rows = rows.filter(r => (fs === 'all' || r.st === fs) && (!q || r.raw.join(' ').includes(q)) && (!from || isoDate(r.date) >= from) && (!to || isoDate(r.date) <= to)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  rows.forEach(r => add((statuses.find(s => s[0] === r.st) || [0, r.st])[1]));
  return { cols, rows, statuses, counts };
}
function viewReports0() {
  const t = S.ui.repType; const d = repData(); const ref = S.ui.reportRef && getShip(S.ui.reportRef);
  return ({
    kind: "reports" as const,
    heading: ({ title: 'Reports & Audit Log', description: 'Filterable reports for every stage of the shipment lifecycle, with an audit log recording every action, its role and its time.', actions: `<button class="btn" data-a="rep-preview">${ic('doc', 16)} Printable preview</button><button class="btn btn-primary" data-a="rep-csv">${ic('copy', 16)} Copy data (CSV)</button>` }),
    refSection: ref ? ({ bid: toText(bid(ref.id)), stBadge: toText(stBadge(ref.status)), buttonShipReportDataX: toText(ref.id), docIcon: ({ name: 'doc', size: 14 }), xIcon: ({ name: 'x', size: 14 }), shipDl: toText(shipDl(ref)), shipTimeline: toText(shipTimeline(ref.id)) }) : null,
    objectEntriesRepRows: Object.entries(REP).map(([k, [l, i]]) => ({ buttonRepTypeClass: "tab " + toText(t === k ? 'on' : ''), buttonRepTypeDataX: toText(k), iIcon: ({ name: i, size: 15 }), l: toText(l) })),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.repQ),
    tAudit: toText(t === 'audit' ? 'Role' : 'Status'),
    dStatusesRows: d.statuses.map(([k, l]) => ({ optionValue: toText(k), selected: toText(S.ui.repStatus === k ? 'selected' : ''), l: toText(l) })),
    inputValue2: toText(S.ui.repFrom),
    inputValue3: toText(S.ui.repTo),
    dColsRows: d.cols.map(c => ({ c: toText(c) })),
    dRows: toText(d.rows.map(r => `<tr class="${r.key ? 'click' : ''}" ${r.key ? `data-a="${r.a}" data-x="${r.key}"` : ''}>${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${d.cols.length}" class="empty">No results match the filters</td></tr>`),
    dRowsLength: toText(d.rows.length)
  });
}
function modalRepPreview() {
  const d = repData(); const t = S.ui.repType;
  return modalWrap('Report preview', `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · Prototype</span></div><h2>Report ${REP[t][0]}</h2><div class="p-meta">Issue date ${fmtD(nowIso())} · ${d.rows.length} records${S.ui.repFrom || S.ui.repTo ? ` · Period ${S.ui.repFrom || '—'} to ${S.ui.repTo || '—'}` : ''}</div></div><span class="p-stamp">Simulated data</span></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr>${d.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r => `<tr>${r.raw.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="p-foot">This report was generated automatically within a competition prototype. Names and numbers are fictional. To print, use the browser’s print command after opening the page directly.</div></div>`, `${printBtn()}<button class="btn" data-a="rep-csv">${ic('copy', 16)} Copy data (CSV)</button><button class="btn" data-a="modal-close">Close</button>`, 'xl');
}
function modalShipReport(id) {
  const s = getShip(id); if (!s) return ''; const c = R.chem(s.chemId); const inc = s.incidentId ? getInc(s.incidentId) : null;
  const dl = S.deliveries.filter(d => d.src === id); const tx = S.tx.filter(x => x.ref === id || dl.some(d => d.id === x.ref));
  return modalWrap(`Shipment report ${bid(id)}`, `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · Shipment lifecycle report</span></div><h2>${esc(c.name)} — ${kg(s.qty)}</h2><div class="p-meta">Shipment number ${bid(id)} · UN ${bid(c.un)} · Class ${c.cls} · Generated ${fmtD(nowIso())}</div></div>${qrBox(`CHEMTRACK|SHIP|${id}|DEMO`, id, 92)}</div>
  <span class="p-stamp">Simulated report — for demonstration purposes</span>
  <h4>Basic data</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>Importer</th><td>${esc(R.imp(s.impId).name)}</td><th>Carrier</th><td>${esc(R.trn(s.trnId).name)}</td></tr><tr><th>Driver</th><td>${esc(R.drv(s.drvId).name)}</td><th>Vehicle</th><td>${bid(s.vehId)}</td></tr><tr><th>Route</th><td>${esc(ROUTES[s.route].name)}</td><th>Permit</th><td>${s.permit ? bid(s.permit.no) : '—'}</td></tr><tr><th>Status</th><td>${ST[s.status][0]}</td><th>Received at warehouse</th><td>${s.receivedQty ? kg(s.receivedQty) : '—'}</td></tr></tbody></table></div>
  ${s.trip ? `<h4>Trip summary</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>Start</th><td>${fmtD(s.trip.startedAt)}</td><th>Arrival</th><td>${s.trip.arrivedAt ? fmtD(s.trip.arrivedAt) : '—'}</td></tr><tr><th>Checkpoints</th><td>${s.trip.passed.length} of ${ROUTES[s.route].cps.length}</td><th>Deviations / delay</th><td>${s.trip.devCount} / ${s.trip.delay} min</td></tr></tbody></table></div>` : ''}
  ${inc ? `<h4>Related incident report</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>Incident report</th><td>${bid(inc.id)}</td><th>Type</th><td>${esc(inc.type)}</td></tr><tr><th>Preliminary classification (AI — simulated)</th><td>${inc.analysis.risk}</td><th>Status</th><td>${INC_ST[inc.status][0]}</td></tr></tbody></table></div>` : ''}
  ${tx.length ? `<h4>Related inventory movements</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Movement</th><th>Type</th><th>Quantity (kg)</th><th>Reference</th></tr></thead><tbody>${tx.map(x => `<tr><td>${bid(x.id)}</td><td>${TX_T[x.type][0]}</td><td>${fmtN(x.qty)}</td><td>${bid(x.ref)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${dl.length ? `<h4>Final Delivery</h4><div class="tbl-wrap"><table class="tbl"><tbody>${dl.map(d => `<tr><th>${bid(d.id)}</th><td>${esc(R.rcp(d.recipientId).name)}</td><td>${kg(d.qty)}</td><td>${DLV_ST[d.status][0]}${d.signer ? ' — ' + esc(d.signer) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <h4>Audit log</h4>${shipTimeline(id)}
  <div class="p-foot">All data, decisions and analyses in this report are simulated. It is not an official document.</div></div>`, `${printBtn()}<button class="btn" data-a="modal-close">Close</button>`, 'xl');
}
function modalReset() {
  return modalWrap('Reset demo data', `<p>All changes you made (new shipments, decisions, incident reports, inventory movements) will be deleted and the platform will return to its initial data. This applies to the current browser only.</p>`, `<button class="btn btn-crit" data-a="do-reset">${ic('refresh', 16)} Reset</button><button class="btn" data-a="modal-close">Cancel</button>`);
}

/* ================= live data engine, fleet map, shipment lookup (public + in-platform) ================= */
const pad2s = d => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const livePill = (on = true) => `<span class="live ${on ? '' : 'off'}"><i></i>${on ? 'Live' : 'Paused'} · <bdi class="mono">${pad2s(new Date())}</bdi></span>`;
function seedOf(id) { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 997; }
const TELEM = {
  temp: (sh, t) => 31.5 + (sh.trip && sh.trip.heat ? 17 : 0) + 1.6 * Math.sin(t / 47 + seedOf(sh.id)) + 0.4 * Math.sin(t / 9 + seedOf(sh.id) * 3),
  gas: (sh, t) => (sh.trip && sh.trip.gas ? 42 : 0.6) + (sh.trip && sh.trip.gas ? 4 : 0.25) * Math.sin(t / 11 + seedOf(sh.id)),
  press: (sh, t) => 1.12 + 0.035 * Math.sin(t / 31 + seedOf(sh.id)) + 0.01 * Math.sin(t / 5),
  speed: (sh, t) => { const b = speedOf(sh); return b ? Math.max(0, b + 3 * Math.sin(t / 7 + seedOf(sh.id))) : 0; },
  sats: (sh, t) => Math.round(10 + 2 * Math.sin(t / 13 + seedOf(sh.id)))
};
function spark(sh, key, tone = '--blue') {
  const now = Date.now() / 1000; const pts = []; for (let i = 23; i >= 0; i--) pts.push(TELEM[key](sh, now - i * 3));
  const mn = Math.min(...pts), mx = Math.max(...pts), r = (mx - mn) || 1;
  const P = pts.map((v, i) => `${(i * 100 / 23).toFixed(1)},${(27 - (v - mn) / r * 22).toFixed(1)}`).join(' ');
  const last = P.split(' ').pop().split(',');
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${P}" fill="none" stroke="var(${tone})" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="var(${tone})"/></svg>`;
}
const TEMP_LIMIT = { '1830': 40, '1824': 40, '1789': 40, '1230': 30, '1942': 35, '2014': 30, '1791': 30, '1005': 30 };
function limitNote(sh) {
  const c = R.chem(sh.chemId); const lim = TEMP_LIMIT[c.un] || 40; const cur = TELEM.temp(sh, Date.now() / 1000); const over = cur > lim;
  return `<div class="lim ${over ? 'bad' : ''}"><div><small>Safe limit for ${esc(c.en || c.name)}</small><b class="num">${lim} °C</b></div><div class="lim-bar"><i style="width:${Math.min(100, cur / (lim * 1.25) * 100)}%"></i><u style="left:${100 / 1.25}%"></u></div><span class="small">${over ? 'Above limit: alert raised' : 'Within limit'}</span></div><p class="small muted lim-off">${ic('signal', 13)} If the mobile network drops, the gateway keeps readings and sends them when it returns; critical alerts go by satellite.</p>`;
}
function telemetryCard(sh) {
  const t = Date.now() / 1000; const live = sh.trip && MOVING.includes(sh.status) && sh.trip.state !== 'stopped';
  const tile = (label, icn, val, unit, key, tone) => `<div class="tel ${(key === 'temp' && sh.trip && sh.trip.heat) || (key === 'gas' && sh.trip && sh.trip.gas) ? 'bad' : ''}"><small>${ic(icn, 13)} ${label}</small><b class="num">${val} <small>${unit}</small></b>${key ? spark(sh, key, tone) : ''}</div>`;
  return `<div class="card"><div class="card-h"><div><h3>Live Vehicle Data</h3><span class="sub">Simulated sensor readings updating every 3 seconds</span></div>${livePill(live)}</div><div class="card-b"><div class="tels">
    ${tile('Speed', 'gauge', Math.round(TELEM.speed(sh, t)), 'km/h', live ? 'speed' : '', '--blue')}
    ${tile('Cargo temperature', 'flask', TELEM.temp(sh, t).toFixed(1), '°C', 'temp', '--amber')}
    ${tile('Tank pressure', 'layers', TELEM.press(sh, t).toFixed(2), 'bar', 'press', '--teal')}
    ${tile('Gas indicator', 'alert', TELEM.gas(sh, t).toFixed(1), 'ppm', 'gas', sh.trip && sh.trip.gas ? '--red' : '--navy')}
  </div>${connCard(sh)}${limitNote(sh)}<div class="row-wrap small" style="margin-top:10px;gap:14px"><span>${ic('door', 14)} Door sensor: <b style="color:${sh.trip && sh.trip.door ? 'var(--red-ink)' : 'var(--teal-ink)'}">${sh.trip && sh.trip.door ? 'Open!' : 'Closed'}</b></span><span>${ic('signal', 14)} ${live ? TELEM.sats(sh, t) : 0} GPS satellites</span><span>${ic('pin', 14)} <bdi class="mono">${latLon(sh)}</bdi></span></div></div></div>`;
}

/* ---------- live engine ---------- */
let liveT = null;
function liveTick() {
  if (languageState.current && languageState.current !== LANG) return;
  if (!S.demo.active) {
    S.shipments.forEach(sh => {
      const t = sh.trip; if (!t || !MOVING.includes(sh.status) || ['arrived', 'stopped'].includes(t.state) || t.stopU) return;
      const d = 30 / (ROUTES[sh.route].mins * 60) * (t.state === 'delayed' ? 0.35 : 1);
      if (t.progress + d >= 0.97) { if (!t.deviated && sh.status !== 'incident') { endTrip(sh); toast(`Arrived: ${sh.id} to ${R.wh(sh.whId).name} — Awaiting receipt approval`, 'ok'); } return; }
      t.progress += d; if (!t.deviated) checkCps(sh);
    });
    save();
  }
  const ae = document.activeElement;
  if (['dashboard', 'tracking', 'route', 'lookup', 'track', 'agent', 'driver-app', 'alerts'].includes(S.ui.view) && !S.ui.modal && !S.demo.active && !(ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName))) render();
}
function startLive() { clearInterval(liveT); liveT = setInterval(liveTick, 3000); }

/* ---------- fleet map (all live trucks) ---------- */
function truckXY(sh) {
  const r = ROUTES[sh.route]; const t = sh.trip; let p = posAt(r, t.progress);
  if (t.deviated) { const n = [-Math.sin(p.ang), Math.cos(p.ang)]; p = { ...p, x: p.x + n[0] * 34, y: p.y + n[1] * 34 }; }
  return p;
}
function fleetMap() {
  const coast = 'M0 36 L60 48 L100 62 L125 76 L180 100 L240 126 L300 154 L350 178 L410 202 L470 214 L530 218 L575 222 L620 246 L680 296 L760 380 L800 420';
  const live = S.shipments.filter(s => s.trip && MOVING.includes(s.status));
  return `<svg class="map" viewBox="40 30 640 400" role="img" aria-label="Live Fleet Map">
    <rect x="-200" y="-200" width="1200" height="900" class="m-land"/>
    <path d="M170 248 C250 222 352 236 430 284 S596 326 676 326 L640 382 C560 384 470 354 398 332 S246 300 160 300 Z" class="m-mtn"/>
    <path d="${coast} L900 420 L900 -200 L-200 -200 L-200 36 Z" class="m-sea"/>
    <path d="${coast}" class="m-coast" stroke-width="1.6" fill="none"/>
    <text x="520" y="120" class="m-sl" font-size="15" text-anchor="middle">Gulf of Oman</text>
    ${TOWNS.map(([n, x, y]) => `<g transform="translate(${x} ${y})"><circle r="2.6" class="m-town"/><text y="-6" class="m-tl" font-size="11" text-anchor="middle">${n}</text></g>`).join('')}
    ${Object.values(ROUTES).map(r => `<polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route-casing" stroke-width="7"/><polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route" stroke-width="3" opacity=".55"/>`).join('')}
    <g transform="translate(125 84)"><rect x="-6" y="-6" width="12" height="12" rx="2" class="m-end"/></g>
    ${live.map(sh => { const p = truckXY(sh); const al = sh.trip.deviated || sh.trip.door || sh.status === 'incident'; const wn = sh.status === 'delayed'; return `<g class="m-truck ${al ? 'alert' : ''} ${wn ? 'warn' : ''}" transform="translate(${p.x} ${p.y})" data-a="open-track" data-x="${sh.id}" style="cursor:pointer"><title>${sh.id}</title><circle r="16" class="m-pulse"/><circle r="11" class="m-truck-bg"/><path d="M-6 -3.2h6.4v6.4h-6.4zM1.4 -1.4h2.8l2 2v2.6h-4.8z" class="m-truck-ic"/><rect x="13" y="-9" width="40" height="17" rx="5" class="m-tag-bg"/><text x="33" y="3.5" class="m-tag" text-anchor="middle">${sh.id.slice(-4)}</text></g>`; }).join('')}
  </svg>`;
}
function liveFeed(n = 7) {
  const acts = [...S.acts].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, n);
  const ago = ts => { const s = Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 1000)); return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : fmtD(ts, false); };
  const tone = a => a.type === 'alert' || a.type === 'incident' ? 'crit' : a.type === 'trip' ? 'blue' : a.type === 'warehouse' || a.type === 'delivery' ? 'ok' : a.type === 'customs' ? 'info' : 'muted';
  return `<ul class="lfeed">${acts.map((a, i) => `<li class="${i === 0 ? 'new' : ''}"><span class="lf-dot t-${tone(a)}"></span><div><b>${esc(a.text)}</b><small>${a.ref ? `<button class="linklike" data-a="ref" data-x="${a.ref}">${bid(a.ref)}</button> · ` : ''}${ROLES[a.role] ? ROLES[a.role].name : ''} · ${ago(a.ts)}</small></div></li>`).join('')}</ul>`;
}

/* ---------- shipment lookup ---------- */
function findShip(q) {
  q = String(q || '').trim().toUpperCase(); if (!q) return null;
  return S.shipments.find(s => s.id.toUpperCase() === q) || S.shipments.find(s => q.length >= 3 && s.id.endsWith(q)) || S.shipments.find(s => s.vehId.toUpperCase() === q || (s.permit && s.permit.no.toUpperCase() === q)) || null;
}
function lookupSearch(pub) {
  const samples = S.shipments.filter(s => MOVING.includes(s.status)).concat(S.shipments.filter(s => !MOVING.includes(s.status))).slice(0, 5);
  return `<div class="look-search ${pub ? 'pub' : ''}"><div class="ls-row"><div class="search" style="flex:1;min-width:220px">${ic('search', 18)}<input class="inp inp-lg" id="${pub ? 'pub-q' : 'look-q'}" data-q="lookQ" data-enter="look-go" value="${esc(S.ui.lookQ || '')}" placeholder="Enter a shipment number, e.g. CT-2026-0425" autocomplete="off" dir="ltr"></div><button class="btn btn-primary btn-lg" data-a="look-go">${ic('search', 16)} Search</button><button class="btn btn-outline btn-lg" data-a="look-scan">${ic('qr', 16)} Scan shipment QR</button></div>
  <div class="row-wrap small" style="gap:6px;margin-top:10px"><span class="muted">Try:</span>${samples.map(s => `<button class="chipbtn" data-a="look-pick" data-x="${s.id}">${bid(s.id)}</button>`).join('')}</div></div>`;
}
function lookupResult(pub) {
  if (S.ui.scanning === 'look') return `<div class="card"><div class="card-b">${scannerBox(true, '', '', 'QR')}</div></div>`;
  if (!S.ui.lookId) return S.ui.lookMiss ? `<div class="card"><div class="empty">${ic('search', 26)}<p>No shipment found with number “${esc(S.ui.lookMiss)}”. Check the number or scan the QR code on the truck.</p></div></div>` : '';
  const sh = getShip(S.ui.lookId); if (!sh) return '';
  const c = R.chem(sh.chemId), r = ROUTES[sh.route], t = sh.trip, v = R.veh(sh.vehId);
  const moving = t && MOVING.includes(sh.status); const eta = t ? etaOf(sh) : null;
  const STEPS = [['Registration', true], ['Customs approval', !!sh.permit], ['Transport', !!t], ['Arrival', t && t.state === 'arrived' || sh.status === 'received'], ['Receipt at the warehouse', sh.status === 'received']];
  const curI = STEPS.findIndex(s => !s[1]);
  return `<div class="card look-head"><div class="card-b row-wrap" style="gap:16px;align-items:center">
      ${qrBox(`CHEMTRACK|SHIP|${sh.id}|DEMO`, sh.id, 84)}
      <div style="flex:1;min-width:220px"><div class="row-wrap" style="gap:10px"><h2 style="font-size:22px">${bid(sh.id)}</h2>${stBadge(sh.status)}${moving ? livePill(sh.trip.state !== 'stopped') : ''}</div><p class="muted" style="margin-top:4px">${esc(sh.origin)} ${ic('arrowR', 14)} ${esc(R.wh(sh.whId).name)}</p></div>
      ${pub ? '' : `<div class="row-wrap"><button class="btn" data-a="ship" data-x="${sh.id}">${ic('eye', 15)} Full details</button>${moving ? `<button class="btn btn-primary" data-a="open-track" data-x="${sh.id}">${ic('truck', 15)} Tracking panel</button>` : ''}</div>`}
    </div>
    <div class="card-b" style="border-top:1px solid var(--line)"><div class="steps">${STEPS.map((s, i) => `<div class="st ${s[1] ? 'done' : i === curI ? 'cur' : ''}"><i>${s[1] ? ic('check', 13) : i + 1}</i><span>${s[0]}</span></div>`).join('')}</div></div></div>
  <div class="grid g-map">
    <div class="stack">
      <div class="card"><div class="card-h"><div><h3>Live Tracking</h3><span class="sub">${t ? esc(locText(sh)) : 'Trip has not started yet'}</span></div>${t ? `<span class="badge b-sim">Simulated location</span>` : ''}</div><div class="card-b stack">
        <div class="map-wrap">${mapSvg(sh.route, { truck: !!t, progress: t ? t.progress : 0, passed: t ? t.passed : [], deviated: t && t.deviated, alert: t && (t.deviated || t.door || sh.status === 'incident') })}${mapLegend()}</div>
        ${t ? `<div class="stats st4"><div class="stat"><small>${ic('route', 13)} Progress</small><b>${Math.round(t.progress * 100)}%</b></div><div class="stat"><small>${ic('clock', 13)} ETA</small><b>${t.state === 'arrived' ? 'Arrived' : fmtT(eta.at)}</b></div><div class="stat"><small>${ic('pin', 13)} Remaining</small><b>${Math.round(r.km * (1 - t.progress))} <small>km</small></b></div><div class="stat"><small>${ic('shield', 13)} Checkpoints</small><b>${t.passed.length}/${r.cps.length}</b></div></div><div class="prog ${t.deviated ? 'crit' : ''}"><i style="width:${t.progress * 100}%"></i></div>` : `<div class="notice info">${ic('info', 16)}<span>${sh.status === 'pending_customs' ? 'The shipment is awaiting customs review; its location will appear once the trip starts.' : sh.status === 'approved' ? 'The shipment is approved and ready for transport; its location will appear once the trip starts.' : 'No tracking data available for this shipment.'}</span></div>`}
      </div></div>
      ${t ? telemetryCard(sh) : ''}
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>Shipment contents</h3><span class="badge b-sim">Simulated data</span></div><div class="card-b stack">
        <div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b style="font-size:15.5px">${esc(c.name)}</b><div class="small muted" dir="ltr" style="text-align:start">${esc(c.en)}</div></div></div>
        <dl class="dl">
          <div><dt>Quantity</dt><dd>${kg(sh.qty)}<small>${tons(sh.qty)}</small></dd></div>
          <div><dt>UN Number</dt><dd>UN ${bid(c.un)}</dd></div>
          <div><dt>Hazard class</dt><dd>Class ${c.cls}<small>${(HZ[c.cls] || HZ['9']).label}</small></dd></div>
          <div><dt>Packing group</dt><dd>${esc(c.pg)}</dd></div>
          <div><dt>Transport mode</dt><dd>${esc(v.type)}<small>${bid(v.id)}</small></dd></div>
          <div><dt>Carrier</dt><dd>${esc(R.trn(sh.trnId).name)}</dd></div>
          <div><dt>Sender</dt><dd>${esc(R.imp(sh.impId).name)}</dd></div>
          <div><dt>Destination</dt><dd>${esc(R.wh(sh.whId).name)}<small>${esc(sh.dest)}</small></dd></div>
          ${pub ? '' : `<div><dt>Driver</dt><dd>${esc(R.drv(sh.drvId).name)}<small>${bid(sh.drvId)}</small></dd></div><div><dt>Transport permit</dt><dd>${sh.permit ? bid(sh.permit.no) : '—'}</dd></div>`}
        </dl>
        <div class="small"><b>Transport requirements:</b> ${esc(c.transport)}</div>
      </div></div>
      <div class="card safety-card"><div class="card-b row" style="align-items:flex-start;gap:12px">${ic('siren', 22)}<div class="stack-s" style="gap:4px"><b>If you see this truck in an incident</b><span class="small">Move away from it and from any liquid or vapour, and do not try to help handle the substance. Call emergency services on <bdi class="mono" style="font-weight:700">9999</bdi> and give them the UN number shown on the orange plate: <bdi class="mono" style="font-weight:700">${c.un}</bdi>.</span></div></div></div>
      <div class="card"><div class="card-h"><h3>Shipment log</h3></div><div class="card-b">${t && t.events.length ? `<ul class="feed">${t.events.slice(0, 8).map(e => `<li><time>${fmtT(e.ts)}</time><span class="t-${e.tone}">${esc(e.text)}</span></li>`).join('')}</ul>` : shipTimeline(sh.id)}</div></div>
    </div>
  </div>`;
}
function viewLookup() {
  return ({
    kind: "lookup" as const,
    heading: ({ title: 'Shipment Lookup', description: 'Search by shipment number, vehicle number or permit number to view its contents, location and live data.', actions: '' }),
    lookupSearch: toText(lookupSearch(false)),
    lookupResult: toText(lookupResult(false))
  });
}
function viewTrackPublic() {
  return ({
    kind: "public-tracking" as const,
    langBtn: toText(langBtn()),
    arrowLIcon: ({ name: 'arrowL', size: 16 }),
    truckIcon: ({ name: 'truck', size: 14 }),
    lookupSearch: toText(lookupSearch(true)),
    lookupResult: toText(lookupResult(true)),
    simNote: toText(simNote('Tracking and live readings in this prototype are simulated and update every 3 seconds; they are not connected to real GPS devices or sensors.'))
  });
}

/* ================= AI Safety Agent, notification center, driver app, smart routes, system status ================= */
const RISK = { low: ['Low', 'ok', 1], med: ['Medium', 'info', 2], high: ['High', 'warn', 3], crit: ['Critical', 'crit', 4] };
const riskBadge = lv => badge(RISK[lv][0] + ' risk', RISK[lv][1]);
const meter4 = n => `<span class="meter">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
function shipRisk(sh) {
  const t = sh.trip || {}; const c = R.chem(sh.chemId); let s = 0; const why = [];
  if (sh.status === 'incident') { s += 4; why.push('There is an active incident report on the shipment'); }
  if (t.gas) { s += 4; why.push('The gas sensor recorded a concentration above the normal limit'); }
  if (t.heat) { s += 3; why.push('Cargo temperature exceeded the operating limit (45°C)'); }
  if (t.deviated) { s += 2; why.push('The truck is off the approved route'); }
  if (t.door) { s += 2; why.push('Cargo door opened outside an authorized location'); }
  if (t.stopU) { s += 1; why.push('Unusual stop outside approved stopping points'); }
  if (sh.status === 'delayed') { s += 1; why.push('Behind schedule'); }
  if (['2.3', '6.1'].includes(c.cls) && s) s += 1;
  const lv = s >= 6 ? 'crit' : s >= 4 ? 'high' : s >= 2 ? 'med' : 'low';
  return { s, lv, why };
}
const ALERT_KINDS = {
  temp: ['Temperature rise', 'flask'], leak: ['Chemical leak indicator', 'alert'], deviation: ['Route deviation', 'route'], stop: ['Unusual stop', 'pause'],
  delay: ['Delivery delay', 'clock'], license: ['Permit expiry', 'id'], incident: ['Incident requiring urgent review', 'siren'], door: ['Unauthorized door opening', 'door'],
  customs: ['Customs change request', 'shield'], stock: ['Low stock', 'warehouse']
};
function alertTo(kind) {
  const m = { temp: ['Safety officer', 'Carrier', 'Driver'], leak: ['Safety officer', 'Regulatory Authority', 'Carrier'], deviation: ['Carrier', 'Safety officer'], stop: ['Carrier'], delay: ['Importing company', 'Warehouse Manager'], license: ['The company concerned', 'Regulatory Authority'], incident: ['Safety officer', 'Regulatory Authority', 'Carrier'], door: ['Carrier', 'Safety officer'], customs: ['Importing company'] };
  return m[kind] || ['System Admin'];
}
function stockAlerts() {
  return S.inventory.filter(i => i.qty - i.reserved < (i.min || 10000)).map(i => ({ id: 'STK-' + i.id, level: 'warning', kind: 'stock', title: `Low stock: ${R.chem(i.chemId).name}`, desc: `Available ${kg(i.qty - i.reserved)} below the minimum of ${kg(i.min || 10000)} in ${R.wh(i.wh).name}.`, ref: i.wh, ts: nowIso(), active: true, to: ['Warehouse Manager', 'Importing company'], dynamic: true }));
}
function allAlerts() { return [...S.alerts, ...stockAlerts()].sort((a, b) => (b.active - a.active) || String(b.ts).localeCompare(String(a.ts))); }
function unreadCount() { S.notifRead ||= {}; return allAlerts().filter(a => a.active && !S.notifRead[a.id]).length; }

/* ---------- AI agent: automatic analysis ---------- */
function agentAuto(sh, kind) {
  if (!sh) return; S.agentLog ||= [];
  const r = shipRisk(sh); const c = R.chem(sh.chemId); const t = sh.trip || {};
  const trig = (ALERT_KINDS[kind] || [kind])[0];
  const acts = [];
  if (t.gas || kind === 'leak') acts.push('Stop the truck in a safe place away from residential areas and gatherings, and keep people away from it.');
  if (t.heat || kind === 'temp') acts.push('Do not open the tank; check the temperature reading every minute and notify the safety officer if it keeps rising.');
  if (t.deviated || kind === 'deviation') acts.push('Contact the driver to verify the reason for the deviation and guide them to the nearest point on the approved route.');
  if (t.stopU || kind === 'stop') acts.push('Call the driver to confirm their safety and the reason for stopping.');
  if (t.door || kind === 'door') acts.push('Check seal integrity at the nearest checkpoint.');
  acts.push(`Prepare substance data for response teams: UN ${c.un}, hazard class ${c.cls}, and the Safety Data Sheet (SDS).`);
  const e = { id: 'AGT-' + pad4((S.agentLog.length ? +S.agentLog[0].id.slice(4) : 0) + 1), ts: nowIso(), shipId: sh.id, trigger: trig, kind, lv: r.lv, why: r.why.length ? r.why : [trig], acts, status: 'new' };
  S.agentLog.unshift(e); if (S.agentLog.length > 40) S.agentLog.length = 40;
  return e;
}

/* ---------- notification center (dropdown) ---------- */
function notifPanel() {
  const f = S.ui.notifF; const list = allAlerts().filter(a => f === 'all' || (f === 'crit' ? a.level === 'critical' : a.kind === f)).slice(0, 12);
  const kinds = ['all', 'crit', 'temp', 'leak', 'deviation', 'stop', 'delay', 'license', 'stock'];
  const lab = k => k === 'all' ? 'All' : k === 'crit' ? 'Critical' : ALERT_KINDS[k][0];
  return `<div class="notif-panel" role="dialog" aria-label="Notification Center"><div class="np-h"><b>Notification Center</b><span class="small muted">${unreadCount()} unread</span><button class="linklike small" data-a="notif-readall">Mark all as read</button></div>
  <div class="np-f">${kinds.map(k => `<button class="chipbtn ${f === k ? 'on' : ''}" data-a="notif-f" data-x="${k}">${lab(k)}</button>`).join('')}</div>
  <div class="np-l">${list.map(a => notifItem(a)).join('') || '<div class="empty small">No alerts of this type</div>'}</div>
  <div class="np-foot"><button class="btn btn-sm" data-a="go" data-x="alerts">View all alerts</button><span class="small muted">Alerts are sent within the platform only (simulated)</span></div></div>`;
}
function notifItem(a, full = false) {
  const k = ALERT_KINDS[a.kind] || ['Alert', 'bell']; const unread = a.active && !(S.notifRead || {})[a.id];
  const sh = String(a.ref).startsWith('CT-') ? getShip(a.ref) : null;
  return `<div class="np-i l-${a.level} ${a.active ? '' : 'res'} ${unread ? 'unread' : ''}"><span class="a-ic">${ic(k[1], 16)}</span><div style="flex:1;min-width:0">
    <div class="row between" style="gap:8px"><b>${esc(a.title)}</b>${a.level === 'critical' ? badge('Critical', 'crit') : a.level === 'warning' ? badge('Warning', 'warn') : badge('Info', 'info')}</div>
    <p>${esc(a.desc)}</p>
    <small>${k[0]} · ${fmtD(a.ts)}${sh && sh.trip ? ` · ${ic('pin', 11)} ${esc(locText(sh))}` : ''}</small>
    ${full ? `<small>Sent within the platform to: ${(a.to || alertTo(a.kind)).join(', ')}</small>` : ''}
    <div class="row-wrap" style="gap:6px;margin-top:6px">
      <button class="btn btn-sm" data-a="alert-open" data-x="${a.id}">${ic('eye', 13)} Open</button>
      ${a.active && (a.level === 'critical' || a.kind === 'incident') && sh ? `<button class="btn btn-sm btn-crit-o" data-a="alert-escalate" data-x="${a.id}">${ic('send', 13)} Review & escalate</button>` : ''}
      ${unread ? `<button class="btn btn-sm btn-ghost" data-a="notif-read" data-x="${a.id}">Mark as read</button>` : ''}
    </div></div></div>`;
}
function viewAlerts() {
  const f = S.ui.notifF; const list = allAlerts().filter(a => f === 'all' || (f === 'crit' ? a.level === 'critical' : a.kind === f));
  const kinds = ['all', 'crit', ...Object.keys(ALERT_KINDS)];
  const cnt = k => allAlerts().filter(a => a.active && (k === 'all' || (k === 'crit' ? a.level === 'critical' : a.kind === k))).length;
  return ({
    kind: "alerts" as const,
    heading: ({ title: 'Notification Center', description: 'All automatic alerts in one place: sensors, route, delays, licenses, inventory and incidents. When a risk is detected, an alert is created and sent to responsible users within the platform, and it can be escalated to the competent authority after verification and approval.', actions: `<button class="btn" data-a="notif-readall">${ic('check', 15)} Mark all as read</button>` }),
    kindsRows: kinds.map(k => ({ buttonNotifFClass: "chipbtn " + toText(f === k ? 'on' : ''), buttonNotifFDataX: toText(k), kAll: toText(k === 'all' ? 'All' : k === 'crit' ? 'Critical' : ALERT_KINDS[k][0]), cnt: toText(cnt(k)) })),
    list: toText(list.map(a => notifItem(a, true)).join('') || '<div class="empty">No alerts of this type at the moment</div>'),
    simNote: toText(simNote('Alerts are not sent to any real government body. Real operation requires a notification service (SMS, email, app push) and official integration agreements.'))
  });
}

/* ---------- AI Safety Agent page ---------- */
let agentImg = null;
function agentReply0(q) {
  const s = String(q || '').trim(); const low = s.toLowerCase();
  const m = s.match(/CT-\d{4}-\d{4}/i) || s.match(/\b0\d{3}\b/); const sh = m ? findShip(m[0]) : null;
  const has = arr => arr.some(w => low.includes(String(w).toLowerCase()));
  if (sh) {
    const r = shipRisk(sh); const c = R.chem(sh.chemId); const t = sh.trip;
    return `Shipment ${sh.id}: ${c.name} (UN ${c.un}) — ${kg(sh.qty)}. Status: ${ST[sh.status][0]}.${t ? ` Progress ${Math.round(t.progress * 100)}%, location: ${locText(sh)}.` : ''} Current risk level: ${RISK[r.lv][0]}${r.why.length ? ` — reason: ${r.why.join(', ')}` : ''}.`;
  }
  if (has(['risk', 'Risk', 'risks', 'risk', 'danger'])) {
    const l = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => [x, shipRisk(x)]).sort((a, b) => b[1].s - a[1].s);
    if (!l.length) return 'There are no shipments on the road right now.';
    return 'Shipments on the road ranked by risk: ' + l.map(([x, r]) => `${x.id} (${RISK[r.lv][0]}${r.why.length ? ': ' + r.why[0] : ''})`).join('; ') + '.';
  }
  if (has(['Alert', 'alerts', 'alert'])) {
    const a = allAlerts().filter(x => x.active);
    return a.length ? `There are ${a.length} active alerts, of which ${a.filter(x => x.level === 'critical').length} are critical. Latest: ${a.slice(0, 3).map(x => x.title).join('; ')}.` : 'There are no active alerts right now.';
  }
  if (has(['inventory', 'Inventory', 'inventory', 'stock'])) {
    const l = stockAlerts(); const tot = S.inventory.reduce((x, i) => x + i.qty, 0);
    return `Total inventory ${tons(tot)} in ${S.reg.warehouses.length} warehouses. ${l.length ? `Substances below minimum: ${l.map(x => x.title.replace('Low stock: ', '')).join(', ')}.` : 'No substances are below the minimum.'}`;
  }
  if (has(['incident', 'incidents', 'report', 'incident'])) {
    const o = S.incidents.filter(i => i.status !== 'closed');
    return `Registered reports: ${S.incidents.length}, open: ${o.length}.${o.length ? ' Latest: ' + o[0].id + ' — ' + o[0].type + ' (Risk ' + o[0].analysis.risk + ').' : ''}`;
  }
  if (has(['safety', 'leak', 'procedure', 'safety', 'leak'])) return 'General initial steps: keep people away from the vehicle, do not touch the substance or try to contain it unless you are a trained team, stand upwind, and call emergency services on 9999 citing the UN number. These are general guidelines, not official emergency procedures.';
  return 'I can answer about: a specific shipment’s status (type its number, e.g. CT-2026-0425), the highest-risk shipments, active alerts, low stock, incident reports, or general safety steps.';
}
/* ---------- AI agent spotlight: temperature knowledge, sensor link, capability map ---------- */
const AGT_MAT = [
  { n: 'Sulfuric acid', al: ['sulfuric', 'sulphuric', '1830'], lim: 40 },
  { n: 'Sodium hydroxide', al: ['sodium hydroxide', 'caustic', '1824'], lim: 40 },
  { n: 'Hydrochloric acid', al: ['hydrochloric', '1789'], lim: 40 },
  { n: 'Methanol', al: ['methanol', '1230'], lim: 30 },
  { n: 'Ammonium nitrate', al: ['ammonium nitrate', '1942'], lim: 35 },
  { n: 'Hydrogen peroxide', al: ['peroxide', '2014'], lim: 30 },
  { n: 'Sodium hypochlorite', al: ['hypochlorite', 'bleach', '1791'], lim: 30 },
  { n: 'Ammonia', al: ['ammonia', '1005'], lim: 30 },
  { n: 'Chlorine', al: ['chlorine'], lim: 40 },
  { n: 'Acetone', al: ['acetone'], lim: 30 },
  { n: 'Nitric acid', al: ['nitric'], lim: 40 }
];
const AGT_AMBIENT = 45;
function agtFind(low) {
  let best = null, bl = 0;
  AGT_MAT.forEach(m => m.al.forEach(a => { if (low.includes(a) && a.length > bl) { best = m; bl = a.length; } }));
  return best;
}
function agtCool(m) {
  return m.lim <= 30
    ? `On an Omani summer day the cargo can reach ${AGT_AMBIENT}° or more, which is above this limit. A cooled or well-insulated, shaded tank is recommended, and the agent will alert if the sensor passes ${m.lim}°.`
    : `This limit is only a little below peak summer heat, so use an insulated, shaded tank and switch on cooling if the sensor nears ${m.lim}°. The agent will alert above it.`;
}
function agtLive(sh) {
  const c = R.chem(sh.chemId); const m = agtFind((c.en + ' ' + c.name + ' ' + c.un).toLowerCase()); const lim = m ? m.lim : 40;
  const cur = TELEM.temp(sh, Date.now() / 1000); return { c, lim, cur, over: cur > lim, near: cur > lim - 4 };
}
function agentReply(q) {
  if (FLOW_Q.test(String(q || '').toLowerCase())) return '§flow';
  const s = String(q || '').trim(); const low = s.toLowerCase();
  const m = agtFind(low); const hasN = /\b\d{4}-\d{4}\b|CT-\d{4}-\d{4}/i.test(s);
  const tempQ = /temperature|degree|°|hot|heat|cool|refrigerat|cold|tolerate|withstand|how hot/.test(low);
  const sensorQ = /sensor|reading|live|now|current/.test(low) && /temperature|temp|sensor|reading|heat/.test(low);
  if (m && tempQ && !hasN) {
    return `${m.n}: recommended maximum storage and transport temperature is ${m.lim}°C. ${agtCool(m)} (Demo value, to be confirmed by a chemical engineer from the safety data sheet.)`;
  }
  if (/need.*(cool|refrigerat)|which.*(cool|refrigerat)|refrigerat.*which|cooling/.test(low) && !m) {
    const live = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => ({ x, ...agtLive(x) }));
    if (!live.length) return 'There are no shipments on the road right now.';
    const need = live.filter(r => r.lim < AGT_AMBIENT - 5 || r.near);
    return need.length ? 'Shipments that need temperature control now: ' + need.map(r => `${r.x.id} (${r.c.en || r.c.name}, limit ${r.lim}°, now ${r.cur.toFixed(1)}°${r.over ? ', ABOVE LIMIT' : ''})`).join('; ') + '.' : 'None of the shipments on the road need extra cooling right now.';
  }
  if (sensorQ || (hasN && tempQ)) {
    const one = hasN ? findShip((s.match(/CT-\d{4}-\d{4}/i) || s.match(/\b0\d{3}\b/) || [''])[0]) : null;
    const list = (one && one.trip ? [one] : S.shipments.filter(x => x.trip && MOVING.includes(x.status))).map(x => ({ x, ...agtLive(x) }));
    if (!list.length) return 'No truck is sending sensor data right now.';
    return 'Live sensor readings: ' + list.map(r => `${r.x.id} (${r.c.en || r.c.name}) is at ${r.cur.toFixed(1)}° against a limit of ${r.lim}°. ${r.over ? 'Above limit: switch on cooling and notify the safety officer.' : r.near ? 'Close to the limit: watch closely.' : 'Within limit.'}`).join(' ');
  }
  return agentReply0(q);
}
function sensorLinkCard() {
  const rows = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => ({ x, ...agtLive(x) }));
  const step = (i, t, d) => `<div class="pl"><b>${i}</b><span>${t}<small>${d}</small></span></div>`;
  return `<div class="card"><div class="card-h"><div><h3>${ic('signal', 17)} Agent connected to the truck sensors</h3><span class="sub">The agent compares every temperature reading with the limit of the material on board</span></div>${livePill()}</div><div class="card-b stack">
    <div class="pipe">${step(1, 'Sensors', 'Temperature, gas, door, GPS')}<i>›</i>${step(2, 'Gateway', '5G or satellite')}<i>›</i>${step(3, 'AI agent', 'Compares with material limit')}<i>›</i>${step(4, 'Action', 'Alert and advice')}</div>
    ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Shipment</th><th>Material</th><th>Now</th><th>Limit</th><th>Agent decision</th></tr></thead><tbody>${rows.map(r => `<tr><td>${bid(r.x.id)}</td><td>${esc(r.c.en || r.c.name)}</td><td class="nowrap"><b class="num">${r.cur.toFixed(1)}°</b></td><td class="nowrap num">${r.lim}°</td><td>${r.over ? badge('Above limit: cool and alert', 'crit') : r.near ? badge('Close to limit: watching', 'warn') : badge('Within limit', 'ok')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty small">No trucks are sending data right now.</div>'}
    <p class="small muted">Readings are simulated here. The mechatronics team connects the real sensor, and the agent logic stays the same.</p></div></div>`;
}
function agentCaps() {
  const caps = [['Logistics chat assistant', 'Answers questions such as “What temperature can this material tolerate?” so logistics teams can decide on cooling.', 'agent', 'AI Safety Agent'], ['Sensor watcher', 'Reads truck temperature, gas and door sensors and compares them with the limit of each material.', 'tracking', 'Live Tracking'], ['Incident triage', 'Reads a driver’s report and photo, rates the risk and names the responsible authority.', 'incident', 'Incidents'], ['Loading and storage check', 'Tells whether two substances can be stored or loaded together, and why.', 'advisor', 'Storage Advisor'], ['Smart routing', 'Picks the approved safest route after customs and re-plans in an emergency.', 'route', 'Route Planning'], ['Document reader', 'Extracts substance, UN number and hazard class from a safety data sheet.', 'sds', 'Document Reader'], ['Environmental advisor', 'Compares past oil-spill dispersant operations and suggests lower-impact options.', 'environment', 'Environmental Impact'], ['Automatic reports', 'Writes the weekly regulator report from live data.', 'reports', 'Reports']];
  const crit = [['Problem relevance (30%)', 'Answers a daily question for logistics teams and watches cargo that can be dangerous in Oman’s heat.'], ['Market potential (25%)', 'One agent serves carriers, warehouses, factories and regulators, which supports a subscription per company.'], ['Innovation (20%)', 'The agent is tied to real sensors and to each material’s limit, not a generic chatbot.'], ['Technical feasibility (15%)', 'Works today on rules; the same flow moves to an AI model through a secure server, with a person approving critical decisions.'], ['Team capability (10%)', 'Software, chemistry and mechatronics roles each own a part of the loop.']];
  return `<div class="notice info">${ic('spark', 16)}<span><b>One agent across the whole journey.</b> It watches, answers, explains and recommends. People approve every critical decision.</span></div>
  <div class="grid g2">${caps.map(c => `<div class="card"><div class="card-b stack" style="gap:8px"><h3 style="margin:0">${c[0]}</h3><p style="margin:0;color:var(--ink-2)">${c[1]}</p><div><button class="btn btn-sm" data-a="go" data-x="${c[2]}">${ic('chevR', 14)} ${c[3]}</button></div></div></div>`).join('')}</div>
  <div class="card"><div class="card-h"><h3>How the agent supports the judging criteria</h3></div><div class="tbl-wrap"><table class="tbl"><tbody>${crit.map(r => `<tr><td class="nowrap"><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div></div>`;
}

const FLOW_Q = /how.*(data|reading|sensor).*(travel|flow|get|reach|move)|data flow|architecture|how does the system work|sensor to (the )?platform/;
const FLOW_ROWS = [['GNSS satellites', 'Nothing', 'Broadcast the signal to everyone', 'Radio from space'], ['OmanCORSNet stations', 'GNSS satellites', 'Gateway (corrections)', 'Internet'], ['Sensors (door, temperature, gas)', 'Direct measurement in the truck', 'Gateway', 'Cable or short-range wireless'], ['Gateway (+ GPS)', 'GNSS satellites + sensors', 'Platform', '4G'], ['Omantel 4G network', 'Gateway', 'Internet → platform', 'Mobile network'], ['Platform (cloud)', 'Gateway', 'Screens and alerts', 'Internet'], ['AI', 'Platform data', 'Alerts to authorities', 'Inside the platform'], ['Civil Defence / company', 'Platform', 'Report or action', 'Notification or app']];
function msgHtml(t) {
  if (t === '§flow') return `<p style="margin:0 0 8px">Here is how data travels from the truck to the platform, step by step:</p><div class="tbl-wrap"><table class="tbl flow-t"><thead><tr><th>Part</th><th>Receives from</th><th>Sends to</th><th>By what means</th></tr></thead><tbody>${FLOW_ROWS.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:8px 0 0">Proposed architecture. OmanCORSNet and Omantel are proposed integration partners, not an existing integration.</p>`;
  return esc(t);
}
function chatBox() {
  const msgs = (S.chat || []).slice(-14);
  const sugg = ['What temperature can sulfuric acid tolerate?', 'Does ammonia need refrigeration?', 'Which shipments need cooling now?', 'Current sensor readings', 'Which shipments are highest risk now?', 'How does data travel from the sensor to the platform?'];
  return `<div class="card chat"><div class="card-h"><div><h3>${ic('spark', 17)} Chat with AI Safety Agent</h3><span class="sub">A rule-based assistant reading platform data — not a connected language model</span></div>${(S.chat || []).length ? `<button class="btn btn-sm btn-ghost" data-a="chat-clear">Clear chat</button>` : ''}</div>
  <div class="chat-l" id="chat-l">${msgs.length ? msgs.map(m => `<div class="msg ${m.who}"><div class="bubble">${msgHtml(m.text)}</div><small>${fmtT(m.ts)}</small></div>`).join('') : `<div class="empty small">${ic('spark', 22)}<p>Ask about shipment status, risks or alerts.</p></div>`}${S.ui.chatBusy ? '<div class="msg agent"><div class="bubble typing"><i></i><i></i><i></i></div></div>' : ''}</div>
  <div class="chat-s">${sugg.map(x => `<button class="chipbtn" data-a="chat-sugg" data-x="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  <div class="chat-in"><input class="inp" id="chat-q" data-q="chatQ" data-enter="chat-send" value="${esc(S.ui.chatQ || '')}" placeholder="Type your question…" autocomplete="off"><button class="btn btn-primary" data-a="chat-send" ${S.ui.chatBusy ? 'disabled' : ''}>${ic('send', 15)} Send</button></div></div>`;
}
function agentEntry(e) {
  const sh = getShip(e.shipId) || {}; const open = S.ui.agentSel === e.id;
  return `<div class="ag-i ${open ? 'open' : ''}"><button class="ag-h" data-a="agent-sel" data-x="${e.id}"><span class="lv-dot lv-${e.lv}"></span><span style="flex:1;min-width:0;text-align:start"><b>${esc(e.trigger)}</b> · ${bid(e.shipId)}<small class="muted" style="display:block">${fmtD(e.ts)}</small></span>${riskBadge(e.lv)}</button>
  ${open ? `<div class="ag-b"><div class="risk ${RISK[e.lv][1] === 'ok' ? 'low' : RISK[e.lv][1]}">${meter4(RISK[e.lv][2])}<b>${RISK[e.lv][0]}</b><span class="small" style="margin-inline-start:auto">${esc(R.chem(sh.chemId).name || '')}</span></div>
    <div><h5>Why was this alert raised?</h5><ul>${e.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
    <div><h5>Suggested initial safety actions</h5><ul>${e.acts.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
    <div class="row-wrap"><button class="btn btn-sm btn-primary" data-a="agent-report" data-x="${e.id}">${ic('doc', 14)} Incident report</button><button class="btn btn-sm" data-a="open-track" data-x="${e.shipId}">${ic('truck', 14)} Track shipment</button>${sh.incidentId ? `<button class="btn btn-sm btn-crit-o" data-a="open-inc" data-x="${sh.incidentId}">${ic('siren', 14)} Report & escalation</button>` : `<button class="btn btn-sm btn-crit-o" data-a="agent-to-inc" data-x="${e.shipId}">${ic('siren', 14)} Open report & escalate</button>`}</div></div>` : ''}</div>`;
}
function viewAgent() {
  const live = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => [x, shipRisk(x)]);
  const cnt = lv => live.filter(([, r]) => r.lv === lv).length;
  const log = S.agentLog || [];
  const cand = S.shipments.filter(x => x.trip && MOVING.includes(x.status));
  if (!S.ui.agentShip || !getShip(S.ui.agentShip)) S.ui.agentShip = cand[0] ? cand[0].id : (S.shipments[0] || {}).id;
  const fl = S.ui.imgFlags || {};
  return ({
    kind: "agent" as const,
    heading: ({ title: 'AI Safety Agent', description: 'An AI agent that monitors shipment, sensor and incident data, classifies risk into four levels, explains the reason for each alert, and suggests initial actions subject to human review.', actions: livePill() }),
    alertIcon: ({ name: 'alert', size: 16 }),
    lowMedHighCritRows: ['low', 'med', 'high', 'crit'].map(lv => ({ divClass: "rs rs-" + toText(lv), riskLv0: toText(RISK[lv][0]), cnt: toText(cnt(lv)) })),
    sensorLinkCard: toText(sensorLinkCard()),
    chatBox: toText(chatBox()),
    uploadIcon: ({ name: 'upload', size: 17 }),
    sShipmentsFilterXXTrip: S.shipments.filter(x => x.trip).map(x => ({ optionValue: toText(x.id), selected: toText(x.id === S.ui.agentShip ? 'selected' : ''), xId: toText(x.id), rChemXChemIdName: toText(R.chem(x.chemId).name) })),
    agentImg: toText(agentImg ? `<img src="${agentImg}" alt="Uploaded incident photo">` : `${ic('upload', 26)}<span>Click to choose a photo from your device</span><small class="muted">JPG or PNG — the image stays in your browser only</small>`),
    agentImg2: toText(agentImg ? `<button class="linklike small" data-a="agent-img-clear">Remove image</button>` : ''),
    leakLeakingLiquidFireSmokeOr: [['leak', 'Leaking liquid'], ['fire', 'Smoke or fire'], ['odor', 'Vapours or odor'], ['injuries', 'Injuries'], ['residential', 'Near a residential area']].map(([k, l]) => ({ labelClass: "chk " + toText(fl[k] ? 'on' : ''), labelFor: "if-" + toText(k), inputId: "if-" + toText(k), inputDataImgf: toText(k), checked: toText(fl[k] ? 'checked' : ''), l: toText(l) })),
    disabled: toText(S.ui.analyzing ? 'disabled' : ''),
    sUiAnalyzing: toText(S.ui.analyzing ? '<span class="spin"></span> Analyzing…' : ic('spark', 16) + ' Analyze & create report'),
    liveLength: toText(live.length ? `<ul class="mon">${live.sort((a, b) => b[1].s - a[1].s).map(([x, r]) => `<li><span class="lv-dot lv-${r.lv}"></span><div style="flex:1;min-width:0"><b>${bid(x.id)}</b> · ${esc(R.chem(x.chemId).name)}<small class="muted" style="display:block">${r.why.length ? esc(r.why.join(', ')) : 'No abnormal indicators'}</small></div>${riskBadge(r.lv)}<button class="icon-btn" data-a="open-track" data-x="${x.id}" aria-label="Track">${ic('truck', 15)}</button></li>`).join('')}</ul>` : '<div class="empty small">No trucks on the road</div>'),
    logLength: toText(log.length),
    logLength2: toText(log.length ? log.slice(0, 12).map(agentEntry).join('') : `<div class="empty small">${ic('spark', 22)}<p>No analyses yet. Try simulating a temperature rise or a gas leak from the tracking page.</p></div>`)
  });
}
function modalAgentReport(id) {
  const e = (S.agentLog || []).find(x => x.id === id); if (!e) return '';
  const sh = getShip(e.shipId) || {}; const c = R.chem(sh.chemId);
  return modalWrap('Incident report — AI Safety Agent', `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · AI Safety Agent</span></div><h2>Preliminary incident report ${bid(e.id)}</h2><div class="p-meta">Date ${fmtD(e.ts)} · Shipment ${bid(e.shipId)}</div></div><span class="p-stamp">Simulated analysis — for human review</span></div>
  <div class="tbl-wrap"><table class="tbl"><tbody><tr><th>Substance</th><td>${esc(c.name)} (UN ${c.un}, class ${c.cls})</td><th>Quantity</th><td>${kg(sh.qty)}</td></tr><tr><th>Location</th><td colspan="3">${sh.trip ? esc(locText(sh)) + ' — ' + latLon(sh) : '—'}</td></tr><tr><th>Trigger</th><td>${esc(e.trigger)}</td><th>Risk level</th><td>${RISK[e.lv][0]}</td></tr><tr><th>Vehicle / driver</th><td>${bid(sh.vehId)}</td><td colspan="2">${esc(R.drv(sh.drvId).name || '')}</td></tr></tbody></table></div>
  <h4>Reason for alert</h4><ul>${e.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
  <h4>Suggested initial actions</h4><ul>${e.acts.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
  <div class="p-foot">Automatic report within a prototype. It does not represent official emergency procedures; any decision requires review by an authorized officer and the competent authorities.</div></div>`, `${printBtn()}<button class="btn" data-a="modal-close">Close</button>`, 'xl');
}
const canPrint = () => { try { return window.self === window.top; } catch (e) { return false; } };
const printBtn = () => canPrint() ? `<button class="btn btn-primary" data-a="print">${ic('doc', 15)} Download PDF / Print</button>` : `<span class="small muted">${ic('info', 13)} PDF download is available when the site is opened directly (e.g. the Netlify link)</span>`;

/* ---------- driver app ---------- */
function viewDriverApp() {
  const drv = R.drv(S.ui.drvId); const mine = S.shipments.filter(s => s.drvId === S.ui.drvId && (['approved', 'arrived'].includes(s.status) || MOVING.includes(s.status)));
  const cur = mine.find(s => MOVING.includes(s.status)) || mine[0];
  const c = cur ? R.chem(cur.chemId) : null; const t = cur && cur.trip;
  return ({
    kind: "driver" as const,
    heading: ({ title: 'Driver App', description: 'A simplified mobile interface used by the driver or courier during the trip.', actions: `<div class="fld" style="min-width:220px"><label class="lab" for="drv-sel">Driver (demo)</label><select id="drv-sel" data-ch="drvId">${S.reg.drivers.map(d => `<option value="${d.id}" ${d.id === S.ui.drvId ? 'selected' : ''}>${d.name}</option>`).join('')}</select></div>` }),
    idIcon: ({ name: 'id', size: 16 }),
    drvName: toText(drv.name || ''),
    licBadge: toText(licBadge(drv.expiry)),
    sUiDrvMsgSection: S.ui.drvMsg ? ({ checkIcon: ({ name: 'check', size: 16 }), sUiDrvMsg: toText(S.ui.drvMsg) }) : null,
    sUiSosSection: S.ui.sos ? ({ sirenIcon: ({ name: 'siren', size: 18 }) }) : null,
    cur: toText(cur ? `<div class="ph-card"><div class="row between"><b>${bid(cur.id)}</b>${stBadge(cur.status)}</div><div class="row" style="gap:10px;margin-top:8px">${hz(c.cls)}${unp(c.kemler, c.un)}<span class="small"><b>${esc(c.name)}</b><br>${kg(cur.qty)}</span></div>
      <div class="map-wrap" style="margin-top:10px">${mapSvg(cur.route, { truck: !!t, progress: t ? t.progress : 0, passed: t ? t.passed : [], deviated: t && t.deviated, alert: t && (t.deviated || t.door || t.heat || t.gas) })}</div>
      ${t ? `<div class="row between small" style="margin-top:8px"><span>${ic('flag', 13)} ${t.state === 'arrived' ? 'Arrived' : 'Arrival ' + fmtT(etaOf(cur).at)}</span><span>${Math.round(t.progress * 100)}%</span></div><div class="prog"><i style="width:${t.progress * 100}%"></i></div>` : `<p class="small muted" style="margin-top:8px">${ROUTES[cur.route].name}</p>`}
    </div>
    <div class="ph-acts">
      ${cur.status === 'approved' ? `<button class="btn btn-primary btn-lg" data-a="drv-act" data-x="start">${ic('play', 16)} Start trip</button>` : ''}
      ${t && MOVING.includes(cur.status) && cur.status !== 'incident' ? `<button class="btn" data-a="drv-act" data-x="cp">${ic('shield', 15)} Passed a checkpoint</button><button class="btn" data-a="drv-act" data-x="${t.stopU ? 'resume' : 'rest'}">${ic(t.stopU ? 'play' : 'pause', 15)} ${t.stopU ? 'Resume trip' : 'Rest stop'}</button><button class="btn btn-ok" data-a="drv-act" data-x="arrive">${ic('flag', 15)} Arrived — confirm delivery</button>` : ''}
      ${t && t.state === 'arrived' ? `<div class="notice ok">${ic('check', 16)}<span>Arrival confirmed electronically. Awaiting receipt approval by the warehouse.</span></div>` : ''}
      <button class="btn" data-a="drv-act" data-x="report">${ic('upload', 15)} Upload photo or report</button>
      <button class="btn btn-crit btn-lg sos" data-a="sos">${ic('siren', 18)} Emergency SOS</button>
    </div>
    <div class="ph-card"><b>${ic('shield', 15)} Basic safety instructions</b><ul class="lims" style="margin-top:6px"><li>${esc(c.safety)}</li><li>${esc(c.transport)}</li><li>Stay on the approved route and stop only at permitted stopping points.</li><li>In case of a leak or fire: move away from the vehicle, call 9999 and give them UN ${c.un}.</li></ul></div>`
    : `<div class="empty">${ic('truck', 26)}<p>No shipments are assigned to this driver right now.</p></div>`),
    mineLength1Section: mine.length > 1 ? ({ mineLength: toText(mine.length), mineRows: mine.map(s => ({ bid: toText(bid(s.id)), rChemSChemIdName: toText(R.chem(s.chemId).name), stBadge: toText(stBadge(s.status)) })) }) : null
  });
}

/* ---------- smart route suggestions ---------- */
function routeOptions(sh) {
  const r = ROUTES[sh.route]; const c = R.chem(sh.chemId);
  const base = [{ k: 'safe', name: 'Approved safe route', via: r.via, km: r.km, mins: r.mins, ok: true, score: 94, note: 'Avoids residential centres and tunnels, passes the electronic checkpoints, and is permitted for hazmat transport.' }];
  if (r.km > 30) {
    base.push({ k: 'short', name: 'Shortest route', via: 'Via inner roads and residential areas', km: Math.round(r.km * 0.88), mins: Math.round(r.mins * 0.86), ok: false, score: 38, note: `Not allowed: passes through dense residential areas and roads not classified for transporting class ${c.cls}. Not chosen even though it is the shortest.` });
    base.push({ k: 'alt', name: 'Backup alternative route', via: 'Old coastal road', km: Math.round(r.km * 1.09), mins: r.mins + 24, ok: true, score: 81, note: 'Allowed, but longer, with an expected delay of about 20 minutes due to maintenance works (simulated).' });
  }
  return base;
}
function smartRoutes(sh) {
  const opts = routeOptions(sh); const pick = (S.ui.routePick || {})[sh.id] || 'safe';
  return `<div class="card"><div class="card-h"><div><h3>${ic('spark', 17)} Smart route suggestions</h3><span class="sub">Suggested after customs approval, taking hazmat transport restrictions into account</span></div><span class="badge b-warn">${ic('info', 12)} Google Maps not enabled</span></div><div class="card-b stack">
  ${opts.map(o => `<div class="ropt ${o.ok ? '' : 'bad'} ${pick === o.k ? 'on' : ''}"><div class="row between" style="gap:8px"><b>${o.name}</b>${o.ok ? (o.k === 'safe' ? badge('Recommended', 'ok') : badge('Allowed', 'info')) : badge('Not allowed', 'crit')}</div><small class="muted">${esc(o.via)}</small>
    <div class="row-wrap small" style="gap:14px;margin-top:6px"><span>${ic('route', 13)} ${o.km} km</span><span>${ic('clock', 13)} ${Math.floor(o.mins / 60)} h ${pad(o.mins % 60)} min</span><span>${ic('shield', 13)} Safety index ${o.score}/100</span></div>
    <p class="small" style="margin-top:6px">${esc(o.note)}</p>${o.ok && sh.status === 'approved' && pick !== o.k ? `<button class="btn btn-sm" style="margin-top:6px" data-a="route-pick" data-x="${sh.id}|${o.k}">Choose this route</button>` : ''}</div>`).join('')}
  <div class="notice sim">${ic('info', 16)}<span>The routes above are simulated. Integrating Google Maps Routes API requires an API key stored on a server (backend), not in the browser; hazmat restrictions are then applied to the suggested routes.</span></div>
  </div></div>`;
}

/* ---------- system / integration status ---------- */
function viewSystem() {
  const W = ['Works for real', 'ok'], M = ['simulated', 'warn'], B = ['Needs backend or integration', 'crit'];
  const rows = [
    ['Platform interface, navigation, roles and Back button', W, 'Fully works in the browser', '—'],
    ['Saving demo data', W, 'Saved separately in each user’s browser', 'Shared server-side database'],
    ['QR Code generation for every shipment and record', W, 'Real, scannable QR codes', '—'],
    ['Validating fields, licenses and expiry dates', W, 'Real logic on demo data', 'Integration with official license registers'],
    ['Inventory, receipt, issue and electronic signature', W, 'Real balance updates within the prototype', 'Database and legally certified signature'],
    ['Camera QR scanning', M, 'Simulated without camera access', 'Camera permission and a reader library for QR'],
    ['GPS tracking and map', M, 'Simulated positions moving every 3 seconds on an illustrative map', 'Tracking devices in trucks, a data-receiving server and real maps'],
    ['Temperature, pressure, gas and door sensors', M, 'Simulated readings and buttons to simulate anomalies', 'IoT devices in tankers'],
    ['Smart route planning (Google Maps Routes API)', B, 'Simulated route options with hazmat restrictions', 'API key on a proxy server and a route-restriction layer'],
    ['AI Safety Agent and chat', M, 'Simple rules reading platform data', 'AI model via backend and specialist review'],
    ['Incident photo analysis', M, 'Photo is attached only, not analysed', 'A trained computer vision model'],
    ['Alerts and notifications', M, 'In-platform only', 'Notification service (SMS, email, push)'],
    ['Integration with Customs, Civil Defence and the Environment Authority', B, 'Proposed interface for the regulatory authority', 'Official integration agreements and government APIs'],
    ['Sign-in and digital identity', B, 'Demo role switching without sign-in', 'Authentication system and accredited digital identity'],
    ['Reports PDF', W, 'Via browser printing when the site is opened directly', 'Server-side PDF generation (optional)'],
    ['Environmental analysis of dispersants', M, 'Hypothetical data and illustrative analysis', 'Accredited lab data and scientific evaluation']
  ];
  const n = k => rows.filter(r => r[1] === k).length;
  return ({
    kind: "integrations" as const,
    heading: ({ title: 'Integration & Operations Status', description: 'What actually works in the prototype, what works by simulation, and what needs a backend or external integration for real operation.', actions: '' }),
    n: toText(n(W)),
    n2: toText(n(M)),
    n3: toText(n(B)),
    rowsRows: rows.map(r => ({ r0: toText(r[0]), badge: toText(badge(r[1][0], r[1][1])), r2: toText(r[2]), r3: toText(r[3]) })),
    simNote: toText(simNote('No secret API keys are stored in browser code. Any external integration goes through a proxy server.'))
  });
}

/* ================= app: render, events, actions, charts, guided demo ================= */
/* ---------- roadmap, scope and market ---------- */
function viewRoadmap() {
  const tab = S.ui.rmTab || 'phases';
  const T = [['phases', 'Development phases', 'flag'], ['scope', 'MVP scope', 'check'], ['market', 'Market & competitors', 'chart'], ['agent', 'AI Agent', 'spark'], ['qa', 'Judges Q&A', 'spark']];
  const PH = [
    { n: 1, t: 'Transport & Delivery', w: 'Weeks 1–6', st: ['Shown in this prototype', 'ok'], pts: ['Shipment, company, driver and vehicle records with QR identity and licence checks (pilot model)', 'Trip creation and route planning after approval, with live GPS tracking, checkpoints and deviation alerts', 'Driver app for fault and incident photos', 'First AI agent for report classification, with human review of critical decisions', 'Electronic receipt and delivery records'] },
    { n: 2, t: 'Chemical Materials Management', w: 'Weeks 7–11', st: ['Partly simulated', 'warn'], pts: ['Complete hazardous chemical and UN number database, licences and access rights', 'Warehouse inventory: incoming, outgoing and remaining stock linked to approved shipments', 'Truck sensor tests (door, temperature, gas) with alerts specific to each material', 'Dashboards and audit logs, with permission and data protection tests'] },
    { n: 3, t: 'Intelligent Environmental Analysis', w: 'Weeks 12–17', st: ['Simulated only', 'info'], pts: ['Records of chemicals used in oil-spill treatment: type, concentration, quantity, place, time and conditions', 'AI comparison with past operations and scientific data, as preliminary advice for expert review', 'End-to-end test from registration to delivery and environmental analysis, with reports and KPIs'] }
  ];
  const cost = [['Cloud servers and hosting', '1,650 / year'], ['Smart tracking (GPS, maps)', '460 / year'], ['Platform development', '3,500 one-time'], ['AI agent', '2,000 one-time'], ['Pilot sensors', '1,200 one-time'], ['Operations and maintenance', '300 / month']];
  let body = '';
  if (tab === 'agent') { body = agentCaps(); } else if (tab === 'phases') {
    body = `<div class="rm-line">${PH.map(p => `<article class="rm-ph"><div class="rm-dot">${p.n}</div><div class="card"><div class="card-h"><div><h3>${p.t}</h3><span class="sub">${p.w}</span></div>${badge(p.st[0], p.st[1])}</div><div class="card-b"><ul class="rm-ul">${p.pts.map(x => `<li>${x}</li>`).join('')}</ul></div></div></article>`).join('')}</div>
    <div class="grid g2">
      <div class="card"><div class="card-h"><div><h3>Estimated first-year budget</h3><span class="sub">About OMR 12,410. Planning estimate, not an approved quotation.</span></div></div><div class="tbl-wrap"><table class="tbl"><tbody>${cost.map(c => `<tr><td>${c[0]}</td><td class="nowrap"><b>OMR ${c[1]}</b></td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-h"><h3>Proposed KPIs</h3></div><div class="card-b"><ul class="rm-ul"><li>Time to detect an incident and route its report</li><li>Route compliance</li><li>Inventory accuracy</li><li>Approval processing time</li><li>Distance travelled and fuel use</li></ul></div></div>
    </div>
    ${simNote('These are pilot estimates. Customs and regulator integrations need separate approvals, agreements and testing. AI recommendations are not safety certifications.')}`;
  } else if (tab === 'scope') {
    const col = (h, tone, items) => `<div class="card rm-col"><div class="card-h"><h3>${h}</h3>${badge(items.length + ' items', tone)}</div><div class="card-b"><ul class="rm-ul">${items.map(x => `<li>${x}</li>`).join('')}</ul></div></div>`;
    body = `<div class="notice info">${ic('info', 16)}<span><b>Magic moment:</b> a truck's temperature rises on the map, the alert reaches the right people in seconds, and the AI explains the risk and the next action.</span></div>
    <div class="grid g2">
      ${col('Must have', 'crit', ['Shipment registration with QR identity', 'Live tracking with route and sensor alerts', 'AI storage advisor: safe, safe with conditions, danger', 'Incident report with AI preliminary risk assessment', 'Regulator dashboard'])}
      ${col('Should have', 'warn', ['Route planning after customs approval', 'Warehouse inventory and final delivery with e-signature', 'Automatic weekly reports and audit trail'])}
      ${col('Could have', 'info', ['Environmental analysis of oil-spill dispersants', 'One real temperature sensor for a live reading', 'Per-material temperature limits'])}
      ${col('Not now', 'muted', ['Official integration with government systems', 'Full official chemical database (start with 20 to 30 substances)', 'Mobile app in the stores (a mobile-friendly site instead)', 'Thousands of trucks, certifications and legal compliance'])}
    </div>`;
  } else if (tab === 'market') {
    const rows = [['Real-time shipment location', 'Yes', 'No', 'Yes'], ['Substance and hazard linked to the truck', 'No', 'Partly', 'Yes'], ['Leak and temperature sensors by substance', 'No', 'No', 'Yes'], ['Automatic alert to Civil Defence', 'No', 'No', 'Yes'], ['Whole material lifecycle', 'Transport only', 'Storage and reports', 'Import to disposal']];
    const comp = [['FMS Tech (Oman)', 'OPAL-approved vehicle monitoring for oil and gas', 'Does not know what substance is carried'], ['Ooredoo Oman', 'IVMS fleet tracking', 'General tracking, not hazardous materials'], ['MiX Telematics', 'Fleet and driver safety', 'Focus on the vehicle, not the substance'], ['SEZAD (Duqm)', 'Periodic hazardous waste reports', 'Duqm only, no live tracking'], ['Abu Dhabi ADHM', 'Central hazardous materials data', 'UAE only, no shipment tracking'], ['Chemwatch / SAP EHS', 'Safety data and in-company inventory', 'Does not cover road transport']];
    body = `<div class="grid g2">
      <div class="card"><div class="card-h"><div><h3>Market size</h3><span class="sub">Third-party research estimates, to be validated in a pilot</span></div></div><div class="card-b"><dl class="dl">
        <div><dt>TAM</dt><dd>About USD 8.4 billion<small>Dangerous goods logistics in the GCC, 2026</small></dd></div>
        <div><dt>SAM</dt><dd>About USD 1.1 billion<small>Chemical management services in Oman, base year 2024</small></dd></div>
        <div><dt>SOM</dt><dd>OMR 240,000 per year<small>50 companies in 3 years at about OMR 400 per month</small></dd></div></dl></div></div>
      <div class="card"><div class="card-h"><h3>Revenue model</h3></div><div class="card-b"><ul class="rm-ul"><li>Monthly subscription: OMR 150 to 400 per company, by trucks, warehouses and users</li><li>Sensor and gateway rental, monthly</li><li>One-time setup and training fee</li><li>After the pilot: per-shipment fee, national dashboard licence, aggregated risk data for insurers and ports</li></ul><p class="small muted" style="margin-top:10px">Who pays: licensed importers, carriers, warehouses and factories. Government bodies are strategic partners and pay nothing in phase one.</p></div></div>
    </div>
    <div class="card"><div class="card-h"><h3>How ChemTrack AI compares</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Capability</th><th>Vehicle trackers</th><th>Material systems</th><th>ChemTrack AI</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td><b>${r[3]}</b></td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><div class="card-h"><h3>Existing players</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Player</th><th>What it offers</th><th>What it lacks</th></tr></thead><tbody>${comp.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div></div>`;
  } else {
    const qa = [['What if the AI is wrong?', 'The AI assists and never decides alone. Critical alerts come straight from the sensors and a qualified person makes the final decision. Every alert is logged to improve accuracy over time.'], ['How do you protect the data?', 'Each party sees only its own data, with role-based permissions. Data is encrypted and meant to be hosted inside Oman, in line with Oman’s personal data protection law.'], ['What does it cost to scale?', 'Cloud hosting scales with use, so no large upfront investment. Most cost is sensors, which sit inside the company subscription and get cheaper per unit as users grow.'], ['Where does the data come from?', 'This prototype uses simulated data. In the real version it comes from IoT sensors with GPS, company inventory records, and government systems after partnership.'], ['What works today?', 'Shipment registration, live tracking on the map, alerts, storage advice, inventory, delivery and reports, all on simulated data. Next: real sensors, government links and local cloud hosting.'], ['Why these tools?', 'They let us build a working model within the hackathon that is easy to extend. A local cloud keeps sensitive data inside the Sultanate.']];
    body = `<div class="stack">${qa.map(q => `<details class="card rm-qa"><summary><b>${q[0]}</b></summary><p>${q[1]}</p></details>`).join('')}</div>`;
  }
  return ({
    kind: "roadmap" as const,
    heading: ({ title: 'Roadmap & Market', description: 'How the project grows from this prototype to a national pilot, what is in scope, and where it fits in the market.', actions: '' }),
    tRows: T.map(x => ({ buttonRmTabClass: "tab " + toText(tab === x[0] ? 'on' : ''), buttonRmTabAriaSelected: toText(tab === x[0]), buttonRmTabDataX: toText(x[0]), icon: ({ name: x[2], size: 15 }), x1: toText(x[1]) })),
    body: toText(body)
  });
}

/* ---------- first-prototype features: storage advisor, SDS reader, weekly report, connectivity ---------- */
const ADV = {
  nh3: { n: 'Ammonia', al: ['ammonia'], cls: 'Toxic, corrosive gas (2.3)', maxT: 30, store: 'cool, well-ventilated place away from heat and direct sunlight' },
  cl2: { n: 'Chlorine', al: ['chlorine'], cls: 'Toxic, oxidizing gas (2.3)', maxT: 40, store: 'secured cylinders in a dry, well-ventilated place' },
  h2so4: { n: 'Sulfuric acid', al: ['sulfuric', 'sulphuric'], cls: 'Corrosive (8)', maxT: 40, store: 'acid-resistant shelving with spill containment trays' },
  naoh: { n: 'Sodium hydroxide', al: ['sodium hydroxide', 'caustic soda', 'lye'], cls: 'Corrosive base (8)', maxT: 40, store: 'dry place away from acids and aluminium' },
  acetone: { n: 'Acetone', al: ['acetone'], cls: 'Flammable liquid (3)', maxT: 30, store: 'fire-resistant cabinet away from any ignition source' },
  h2o2: { n: 'Hydrogen peroxide', al: ['peroxide'], cls: 'Oxidizer (5.1)', maxT: 30, store: 'cool, dark place away from organic and flammable materials' },
  hno3: { n: 'Nitric acid', al: ['nitric'], cls: 'Oxidizing, corrosive (8)', maxT: 40, store: 'separate acid cabinet, apart from organic acids and flammables' },
  naocl: { n: 'Sodium hypochlorite', al: ['hypochlorite', 'bleach'], cls: 'Corrosive (8)', maxT: 30, store: 'cool, dark place away from acids and ammonia' }
};
const ADV_BAD = { 'nh3|cl2': 'Mixing them forms toxic gases (chloramines) and can cause an explosion.', 'nh3|naocl': 'Mixing them releases toxic chloramine gas.', 'nh3|h2so4': 'Violent reaction that releases intense heat.', 'nh3|hno3': 'Violent reaction that releases intense heat.', 'cl2|acetone': 'Chlorine is a strong oxidizer; with a flammable liquid it raises the risk of fire and dangerous reactions.', 'h2so4|naoh': 'An acid–base reaction releases intense heat and can cause splattering.', 'hno3|naoh': 'An acid–base reaction releases intense heat and can cause splattering.', 'acetone|h2o2': 'Oxidizer with a flammable liquid: risk of ignition or explosion.', 'acetone|hno3': 'Oxidizing acid with a flammable liquid: risk of violent reaction and fire.', 'h2so4|naocl': 'Releases toxic chlorine gas.', 'hno3|naocl': 'Releases toxic chlorine gas.' };
const advPair = (x, y) => ADV_BAD[x + '|' + y] || ADV_BAD[y + '|' + x] || null;
const ADV_SAMPLES = ['Can I store ammonia next to chlorine?', 'Acetone with hydrogen peroxide?', 'Sulfuric acid next to sodium hydroxide?', 'Sodium hydroxide next to bleach?'];
function advParse() {
  const q = (S.ui.advQ || '').toLowerCase(); const found = [];
  for (const [k, v] of Object.entries(ADV)) { let at = -1; for (const a of v.al) { const i = q.indexOf(a); if (i > -1 && (at < 0 || i < at)) at = i; } if (at > -1) found.push([at, k]); }
  found.sort((p, q2) => p[0] - q2[0]); if (found[0]) S.ui.advA = found[0][1]; if (found[1]) S.ui.advB = found[1][1];
}
function advResult() {
  const a = S.ui.advA || 'nh3', b = S.ui.advB || 'cl2', T = Number(S.ui.advT ?? 28) || 0, vent = (S.ui.advV || '1') === '1', A = ADV[a], B = ADV[b];
  let lvl = 'ok'; const why = [], todo = [];
  const r = a !== b && advPair(a, b);
  if (r) { lvl = 'bad'; why.push(r); todo.push(`Store ${A.n} and ${B.n} in two separate areas, divided by a wall or a safe distance.`); }
  const hot = [A, B].filter((x, i, s) => s.indexOf(x) === i && T > x.maxT);
  if (hot.length) { if (lvl === 'ok') lvl = 'warn'; why.push(`Storage temperature ${T}° is above the recommended limit for ${hot.map(x => x.n + ' (' + x.maxT + '°)').join(' and ')}.`); todo.push('Lower the temperature with cooling, or move the material to a cooler, shaded area.'); }
  if (!vent && [a, b].some(k => ['nh3', 'cl2', 'acetone', 'hno3'].includes(k))) { if (lvl === 'ok') lvl = 'warn'; why.push('Ventilation is poor, and vapours from these materials can build up.'); todo.push('Improve ventilation or install an extraction system and a gas sensor.'); }
  if (lvl === 'ok') { why.push(a === b ? 'Same material, so there is no conflict.' : 'No known dangerous reaction between the two materials under current conditions.'); todo.push('Add clear labels and keep separate shelves for each material.'); }
  return { lvl, why, todo, A, B, T, vent };
}
function viewAdvisor() {
  const o = Object.entries(ADV).map(([k, v]) => ({ k, n: v.n })); const r = advResult(); const a = S.ui.advA || 'nh3', b = S.ui.advB || 'cl2';
  const sel = (id, cur) => `<select id="${id}" data-q="${id}">${o.map(x => `<option value="${x.k}" ${x.k === cur ? 'selected' : ''}>${x.n}</option>`).join('')}</select>`;
  const head = { ok: '🟢 Safe', warn: '🟡 Safe with conditions', bad: '🔴 Danger — do not store together' }[r.lvl];
  return ({
    kind: "advisor" as const,
    heading: ({ title: 'Smart Storage Advisor', description: 'Ask whether a substance can be stored here, or next to another one.', actions: '' }),
    sUiAdvQ: toText(S.ui.advQ || ''),
    advSamplesRows: ADV_SAMPLES.map((s, i) => ({ buttonAdvChipDataX: toText(i), s: toText(s) })),
    sel: toText(sel('advA', a)),
    sel2: toText(sel('advB', b)),
    inputValue: toText(r.T),
    selected: toText(r.vent ? 'selected' : ''),
    selected2: toText(r.vent ? '' : 'selected'),
    sparkIcon: ({ name: 'spark', size: 16 }),
    divClass: "verdict v-" + toText(r.lvl),
    head: toText(head),
    rAN: toText(r.A.n),
    rBN: toText(r.B.n),
    rT: toText(r.T),
    rVent: toText(r.vent ? 'good' : 'poor'),
    rWhyRows: r.why.map(x => ({ x: toText(x) })),
    rTodoRows: r.todo.map(x => ({ x: toText(x) })),
    rARBFilterX: [r.A, r.B].filter((x, i, s) => s.indexOf(x) === i).map(x => ({ xN: toText(x.n), xCls: toText(x.cls), xStore: toText(x.store) })),
    simNote: toText(simNote('This prototype uses simplified rules. The full version analyses the question with AI based on safety data sheets. All data needs review by a chemical engineer before use.'))
  });
}

const SDS_STEPS = ['Reading the document', 'Identifying the material name and UN number', 'Determining hazard class and storage conditions', 'Checking incompatible materials'];
function sdsRun(name) {
  S.ui.sdsName = name; S.ui.sdsStep = 0; S.ui.sdsDone = false; render();
  SDS_STEPS.forEach((s, i) => setTimeout(() => { if (S.ui.sdsName !== name) return; S.ui.sdsStep = i + 1; if (i === SDS_STEPS.length - 1) S.ui.sdsDone = true; if (S.ui.view === 'sds') render(); }, 600 * (i + 1)));
}
function viewSds() {
  const c = R.chem('CHM-007'); const st = S.ui.sdsStep || 0;
  return ({
    kind: "documents" as const,
    heading: ({ title: 'Document Reader (SDS)', description: 'Upload a safety data sheet or bill of lading and AI extracts its details.', actions: '' }),
    docIcon: ({ name: 'doc', size: 16 }),
    sUiSdsNameSection: S.ui.sdsName ? ({ docIcon: ({ name: 'doc', size: 14 }), sUiSdsName: toText(S.ui.sdsName), sdsStepsRows: SDS_STEPS.map((s, i) => ({ liClass: toText(st > i ? 'done' : ''), s: toText(s) })) }) : null,
    sUiSdsDone: toText(S.ui.sdsDone ? `<dl class="dl"><div><dt>Material</dt><dd>${esc(c.en || c.name)}</dd></div><div><dt>UN number</dt><dd>UN ${bid(c.un)}</dd></div><div><dt>Hazard class</dt><dd>${c.cls} ${hz(c.cls)}</dd></div><div><dt>Quantity</dt><dd>12 tonnes</dd></div><div><dt>Route</dt><dd>Sohar Port → Sur</dd></div><div><dt>Storage</dt><dd><small>${esc(c.storage)}</small></dd></div></dl><div style="margin-top:14px"><button class="btn btn-primary" data-a="sds-use">${ic('filePlus', 16)} Use this data to register a shipment</button></div>` : '<div class="empty">Upload a document or use the sample to see the extracted data here.</div>'),
    simNote: toText(simNote('Extraction is simulated in this prototype. The full version reads real documents with AI and a person confirms the result.'))
  });
}

function weeklyText() {
  const sh = S.shipments, inT = sh.filter(s => MOVING.includes(s.status)).length, done = sh.filter(s => s.status === 'received').length, al = S.alerts.filter(a => a.active).length;
  return `WEEKLY REPORT — ChemTrack AI
Period: last 7 days (sample data)

Summary
• Total shipments: ${sh.length} (${done} completed, ${inT} in transit)
• Connected warehouses: ${S.reg.warehouses.length}
• Active alerts: ${al}; incident reports: ${S.incidents.length}
• Average alert response time: 7 minutes

Key observations
• 6 trips crossed areas outside mobile coverage and stayed tracked over satellite.
• Temperature rises recurred on ammonia shipments around midday.
• The Smart Storage Advisor answered 58 questions, including 9 "danger" cases corrected before storage.

Recommendations
• Schedule ammonia shipments in the early morning or evening.
• Review ventilation at the Sohar industrial warehouse.`;
}
function weeklyCard() {
  return `<div class="card"><div class="card-h"><div><h3>Weekly regulator report</h3><span class="sub">Generated automatically from shipment, warehouse and alert data</span></div><div class="row-wrap"><button class="btn btn-primary btn-sm" data-a="wk-gen">${ic('report', 15)} Generate report</button>${S.ui.weekly ? `<button class="btn btn-sm" data-a="wk-copy">${ic('copy', 15)} ${S.ui.wkCopied ? 'Copied ✓' : 'Copy'}</button>` : ''}</div></div>${S.ui.weekly ? `<div class="card-b"><pre class="wk-pre">${esc(S.ui.weekly)}</pre></div>` : ''}</div>`;
}
function viewReports() { return { ...viewReports0(), weekly: weeklyCard() }; }

const SAT_ZONE = [0.38, 0.64];
const onSat = sh => !!(sh.trip && sh.trip.progress >= SAT_ZONE[0] && sh.trip.progress < SAT_ZONE[1]);
function connCard(sh) {
  if (!sh.trip) return ''; const t = sh.trip, sat = onSat(sh), urgent = t.heat || t.gas || t.deviated || t.door;
  return `<div class="conn ${sat ? 'sat' : ''}"><div class="conn-h"><span class="badge ${sat ? 'b-blue' : 'b-ok'}"><i></i>${sat ? '🛰️ Satellite' : '📶 5G network'}</span><span class="small">${sat ? 'Out of mobile coverage: data every 5 minutes' + (urgent ? ', alerts sent instantly' : '') : 'Data sent every 5 seconds'}</span></div><div class="conn-bar"><i style="left:${SAT_ZONE[0] * 100}%;width:${(SAT_ZONE[1] - SAT_ZONE[0]) * 100}%"></i><b style="left:${t.progress * 100}%"></b></div><div class="conn-l"><span>Mobile coverage</span><span>Satellite zone</span><span>Mobile coverage</span></div></div>`;
}

const VIEWFN = { device: () => CT_DEVICE.view({ lang: LANG, ic, phead, toast, towns: TOWNS, routes: ROUTES }), dashboard: viewDashboard, lookup: viewLookup, alerts: viewAlerts, agent: viewAgent, 'driver-app': viewDriverApp, system: viewSystem, 'new-shipment': viewNewShipment, customs: viewCustoms, route: viewRoute, tracking: viewTracking, incident: viewIncident, environment: viewEnvironment, warehouse: viewWarehouse, delivery: viewDelivery, registry: viewRegistry, reports: viewReports, roadmap: viewRoadmap, advisor: viewAdvisor, sds: viewSds };
const DEMO_SIG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 150"><path d="M28 96 C 44 44, 64 42, 72 90 S 98 122, 114 72 S 140 34, 150 82 S 178 112, 198 64 C 208 42, 230 50, 224 86 S 258 102, 292 70 M 56 112 C 140 102, 220 106, 302 98" fill="none" stroke="#0B2A5B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>');

function load() {
  S = snapshots.load() ?? seed(analyze, kg);
  S.ui = Object.assign(defaultUI(), S.ui || {}, { modal: null, scanning: null, analyzing: false, navOpen: false, auto: false });
  if (!S.demo) S.demo = { active: false };
  S.agentLog ||= []; S.chat ||= []; S.notifRead ||= {}; S.inventory.forEach(i => { if (i.min == null) i.min = i.id === 'INV-04' ? 8000 : 10000; });
}
function save() { snapshots.save(S); }

/* ---------- toasts ---------- */
function toast(msg, tone = 'ok') {
  if (languageState.current && languageState.current !== LANG) return;
  const box = document.getElementById('toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = `toast ${tone}`; el.setAttribute('role', 'status');
  el.innerHTML = `${ic(tone === 'ok' ? 'check' : tone === 'crit' ? 'alert' : tone === 'warn' ? 'clock' : 'info', 18)}<span>${msg}</span>`;
  box.appendChild(el); setTimeout(() => el.remove(), tone === 'crit' ? 6000 : 4200);
  while (box.children.length > 4) box.firstChild.remove();
}

/* ---------- render ---------- */
function modalHtml() {
  const m = S.ui.modal; if (!m) return '';
  switch (m.t) {
    case 'ship': return modalShip(m.id);
    case 'ent': return modalEnt(m.id);
    case 'addEnt': return modalAddEnt();
    case 'permit': return modalPermit(m.id);
    case 'reason': return modalReason(m.type, m.id);
    case 'receive': return modalReceive(m.id);
    case 'dispatch': return modalDispatch();
    case 'shipReport': return modalShipReport(m.id);
    case 'repPreview': return modalRepPreview();
    case 'reset': return modalReset();
    case 'agentReport': return modalAgentReport(m.id);
    case 'csv': return modalWrap('Copy data', `<p class="small muted">Automatic copy failed. Select the text and copy it manually:</p><textarea id="csv-out" class="inp" rows="10" readonly dir="ltr">${esc(m.text)}</textarea>`, `<button class="btn" data-a="modal-close">Close</button>`, 'lg');
  }
  return '';
}
function demoPanel() {
  if (!S.demo.active) return '';
  const k = S.demo.step, st = DEMO[k];
  return `<div class="demo ${S.ui.demoMin ? 'min' : ''}" role="region" aria-label="Guided demo"><div class="demo-h"><span class="dn">${k + 1} / ${DEMO.length}</span><b>${st.t}</b><span class="demo-role">${ic(ROLES[st.role].icon, 14)} Role: ${ROLES[st.role].name}</span><button class="icon-btn" data-a="demo-min" aria-label="${S.ui.demoMin ? 'Expand' : 'Minimize'}">${ic(S.ui.demoMin ? 'expand' : 'min', 16)}</button><button class="icon-btn" data-a="demo-end" aria-label="Close demo">${ic('x', 16)}</button></div>
  <div class="demo-b"><p>${DEMO_SHORT[k] || st.d}</p><div class="row"><button class="btn" data-a="demo-prev" ${k === 0 ? 'disabled' : ''}>${ic('chevL', 16)} Previous</button>${k < DEMO.length - 1 ? `<button class="btn" data-a="demo-auto">${ic(S.ui.demoAuto ? 'pause' : 'play', 15)} ${S.ui.demoAuto ? 'Pause' : 'Auto-play'}</button>` : ''}${k < DEMO.length - 1 ? `<button class="btn btn-primary" data-a="demo-next">Next ${ic('chevR', 16)}</button>` : `<button class="btn" data-a="demo-restart">${ic('refresh', 15)} Restart demo</button><button class="btn btn-ok" data-a="demo-end">${ic('check', 16)} End demo</button>`}</div></div>
  <div class="dots">${DEMO.map((d, i) => `<button class="${i < k ? 'done' : i === k ? 'cur' : ''}" data-a="demo-go" data-x="${i}" title="${i + 1}. ${d.t}" aria-label="Step ${i + 1}: ${d.t}"></button>`).join('')}</div></div>`;
}
function render() {
  if (languageState.current && languageState.current !== LANG) return;
  const ae = document.activeElement; const fid = ae && ae.id; let ss = null, se = null; try { if (ae instanceof HTMLInputElement || ae instanceof HTMLTextAreaElement) { ss = ae.selectionStart; se = ae.selectionEnd; } } catch (e) { /* not a text input */ }
  const v = S.ui.view;
  let frame: DemoFrame;
  try {
    const isPublic = v === 'home' || v === 'roles' || v === 'track';
    const page: DemoPage = v === 'home' ? viewHome() : v === 'roles' ? viewRoles()
      : v === 'track' ? viewTrackPublic() : can(v) ? VIEWFN[v]() : viewLocked(v);
    frame = { page, shell: isPublic ? undefined : shell(), overlays: modalHtml() + demoPanel() };
  } catch (error) {
    console.error(error);
    frame = { shell: shell(), overlays: '', page: { kind: 'error',
      content: `<div class="card locked"><p>${esc(error instanceof Error ? error.message : String(error))}</p><button class="btn" data-a="ask-reset">Reset demo data</button></div>` } };
  }
  const _sd = document.querySelector('.side'); const _st = _sd ? _sd.scrollTop : 0;
  languageState.present(frame);
  if (_st) { const _sd2 = document.querySelector('.side'); if (_sd2) _sd2.scrollTop = _st; }
  if (fid) { const n = document.getElementById(fid); if (n && n !== document.body) { n.focus({ preventScroll: true }); try { if (ss != null && (n instanceof HTMLInputElement || n instanceof HTMLTextAreaElement)) n.setSelectionRange(ss, se); } catch (e) { /* ignore */ } } }
  mountCharts(); mountSig();
}
function commit() { save(); render(); }
const navStack = [];
function backTarget() { const v = S.ui.view; return v === 'home' ? null : (v === 'dashboard' || v === 'roles' || v === 'track') ? 'home' : 'dashboard'; }
function goBack() {
  if (S.ui.modal) { S.ui.modal = null; render(); return; }
  if (navStack.length) { try { history.back(); return; } catch (e) { /* fall through */ } }
  const t = backTarget(); if (t) go(t, { noStack: true });
}
function go(v, opts: { noStack?: boolean; fromHistory?: boolean; keepHl?: boolean; keepScroll?: boolean } = {}) {
  if (v !== 'tracking') setAuto(false);
  if (!opts.noStack && !opts.fromHistory && v !== S.ui.view) navStack.push(S.ui.view);
  S.ui.view = v; S.ui.navOpen = false; S.ui.modal = null; S.ui.hlAlert = opts.keepHl ? S.ui.hlAlert : null;
  try { if (location.hash !== '#' + v) history.pushState(null, '', '#' + v); } catch (e) { /* ignore */ }
  commit(); if (!opts.keepScroll) window.scrollTo(0, 0);
}

/* ---------- auto-play tracking ---------- */
let autoT = null;
function trackSel() { const act = S.shipments.filter(s => s.trip && (MOVING.includes(s.status) || s.status === 'arrived')); let sel = S.ui.trackId ? getShip(S.ui.trackId) : null; if (!sel || !sel.trip) sel = act.find(s => MOVING.includes(s.status)) || act[0]; return sel; }
function setAuto(on) {
  clearInterval(autoT); autoT = null; if (!S) return; S.ui.auto = on;
  if (on) autoT = setInterval(() => {
    const sh = trackSel();
    if (!sh || !sh.trip || S.ui.view !== 'tracking' || ['arrived', 'stopped'].includes(sh.trip.state)) { setAuto(false); render(); return; }
    if (sh.trip.progress >= 0.965) { if (sh.trip.deviated) rejoinTrip(sh); endTrip(sh); setAuto(false); toast(`Arrived: ${sh.id} — Awaiting receipt approval at the warehouse`, 'ok'); }
    else moveTrip(sh, 0.012);
    commit();
  }, 700);
}

/* ---------- guided demo ---------- */
const DEMO = [
  { t: 'Register a hazardous chemical shipment', role: 'owner', view: 'new-shipment', d: 'The shipment owner fills in the transport request: Sulfuric acid 98% (UN 1830), 24 tonnes, from Sohar Port to Al Rusayl Hazardous Materials Warehouse. The data is pre-filled, so no field needs to be entered.', apply(c) { S.ui.forms.ship = { ...DEMO_SHIP }; S.ui.created = null; } },
  { t: 'Submit the request for customs review', role: 'owner', view: 'new-shipment', d: 'The system checks the fields and that hazard class 8 is compatible with the warehouse, then generates the shipment number and QR code, and the status becomes "Awaiting customs review".', apply(c) { createShipment(DEMO_SHIP); S.ui.created = c.sid; S.ui.forms.ship = { origin: 'Sohar Port' }; } },
  { t: 'Driver QR scan at customs', role: 'regulator', view: 'customs', anim: 'customs', d: 'The customs officer scans the driver’s QR code, revealing the importer, carrier, vehicle and substance data, along with automatic license verification results.', apply(c) { S.ui.customsSel = c.sid; S.ui.scanned[c.sid] = true; } },
  { t: 'Customs approval of the shipment', role: 'regulator', view: 'customs', d: 'Once all items are satisfied, the officer approves the request: an electronic transport permit is issued, the approved route is activated and the decision is recorded in the audit log (simulated decision).', apply(c) { approveShip(c.sid); } },
  { t: 'Select the safe route', role: 'transport', view: 'route', d: 'The system suggests three routes and picks the approved safe route via the Batinah road, excluding the shortest route because it passes through residential areas not permitted for hazmat transport.', apply(c) { S.ui.routeSel = c.sid; } },
  { t: 'Start the transport trip', role: 'driver', view: 'tracking', d: 'The driver starts the trip. The truck appears on the map with speed and estimated arrival time, and passage through checkpoints EC-01 andEC-02.', apply(c) { startTrip(c.sid); moveTrip(getShip(c.sid), 0.3); S.ui.trackId = c.sid; } },
  { t: 'Simulate temperature rise and deviation', role: 'driver', view: 'tracking', d: 'The truck leaves the approved route and the cargo temperature rises above the operating limit. The system creates automatic alerts and the AI Safety Agent analyses them immediately.', apply(c) { const sh = getShip(c.sid); moveTrip(sh, 0.14); deviateTrip(sh); sh.trip.heat = true; addAlert('warning', `Cargo temperature rise — ${sh.id}`, 'Tank sensor recorded a temperature above 45°C (simulated reading).', sh.id, 'temp'); } },
  { t: 'Alert reaches the Notification Center', role: 'regulator', view: 'dashboard', d: 'The alert appears in the Notification Center with risk level and location, and is sent to responsible users within the platform. It can be opened or escalated after review.', apply(c) { const a = S.alerts.find(x => x.ref === c.sid && x.kind === 'deviation' && x.active); S.ui.hlAlert = a ? a.id : null; S.ui.notifOpen = true; } },
  { t: 'Scan the truck QR to report an incident', role: 'driver', view: 'incident', anim: 'truck', d: 'The driver notices an odor and a possible leak. Scanning the QR code on the truck door automatically fills in the vehicle, shipment, substance and location data.', apply(c) { S.ui.incidentId = null; S.ui.incShip = c.sid; S.ui.incScanned = true; S.ui.forms.inc = { type: INC_TYPES[0], desc: 'Strong odor near the rear discharge valve with traces of liquid on the ground. The truck is stopped off the approved route near Al Musanaah, and the driver has moved away from the vehicle.', fl_leak: true, fl_odor: true, fl_deviation: true, attach: true }; } },
  { t: 'Preliminary analysis via AI Agent', role: 'regulator', view: 'incident', anim: 'analyze', d: 'The AI Agent provides a preliminary risk classification, general precautions, the relevant authorities and a suggested escalation level. These are simulated outputs and do not represent official emergency procedures.', apply(c) { const r = S.role; S.role = 'driver'; createIncident(S.ui.forms.inc, c.sid); S.role = r; S.ui.incidentId = c.iid; S.ui.forms.inc = {}; S.ui.incScanned = false; } },
  { t: 'Approve escalation and notify authorities', role: 'regulator', view: 'incident', d: 'The safety officer reviews the analysis and approves escalation; simulated notifications are sent to the operations team, Civil Defence, the Environment Authority and the traffic police.', apply(c) { escalateInc(c.iid, true); } },
  { t: 'Shipment received at the warehouse', role: 'warehouse', view: 'warehouse', d: 'Once the situation is contained, the trip resumes under escort and the shipment arrives. The warehouse officer approves receipt, inventory updates automatically, and a 150 kg variance is recorded and linked to the incident report.', apply(c) { containInc(c.iid); const sh = getShip(c.sid); endTrip(sh); receiveShip(c.sid, 23850, 'Zone B — Tank T-07', 'Shipment receipt — 150 kg variance linked to the incident report ' + c.iid); S.ui.whId = 'WH-01'; S.ui.whTab = 'stock'; const it = invItem('WH-01', 'CHM-001'); S.ui.hlInv = it ? it.id : null; } },
  { t: 'Create final delivery order', role: 'owner', view: 'delivery', d: 'The shipment owner creates a 6-tonne delivery order to Al Wadi Water Treatment Plant. The system checks the recipient’s license, its authorization for the substance and stock availability, then creates the delivery trip.', apply(c) { const f = { recipientId: 'RCP-301', whId: 'WH-01', chemId: 'CHM-001', qty: '6000', date: isoDate(rel(1)), time: '09:30' }; S.ui.forms.dlv = { ...f }; const checks = authCheck(f); createDelivery(f, c.sid); S.ui.auth = { ok: true, checks, id: c.did }; S.ui.deliveryId = c.did; } },
  { t: 'Recipient QR verification and electronic signature', role: 'recipient', view: 'delivery', d: 'The recipient’s representative scans the QR code, confirms the substance and quantity match, and signs electronically. The delivery status updates and the stock is deducted from inventory.', apply(c) { S.ui.deliveryId = c.did; S.ui.auth = null; confirmDlv(c.did, R.rcp('RCP-301').rep, DEMO_SIG); } },
  { t: 'Final dashboard and report', role: 'owner', view: 'reports', d: 'The report shows the complete shipment lifecycle: registration, approval, trip, deviation, incident report, receipt and final delivery, with an audit log for every action.', apply(c) { S.ui.reportRef = c.sid; S.ui.repType = 'shipments'; S.ui.repStatus = 'all'; } }
];
const DEMO_SHORT = ['The owner enters sulfuric acid, 24 t, Sohar to Al Rusayl. The data is pre-filled.', 'The system checks the request and issues a shipment number and QR code.', 'Customs scans the driver QR and sees the licence checks.', 'Customs approves and a transport permit is issued.', 'The safest approved route is chosen.', 'The driver starts the trip and the truck appears on the map.', 'If the truck leaves the route and the temperature rises, alerts fire and the AI starts analysing.', 'The alert reaches the Notification Center with its risk level and location.', 'The driver scans the truck QR to report a leak. The details fill in automatically.', 'The AI gives a preliminary risk rating and suggested actions.', 'The safety officer approves escalation and the authorities are notified.', 'The shipment arrives, receipt is approved and the variance is logged.', 'The owner creates a 6-tonne delivery order after the system checks licence and stock.', 'The recipient scans the QR and signs. Stock is deducted.', 'The final report shows the whole journey with an audit log.'];
let demoT = null;
function demoSchedule() {
  clearTimeout(demoT); if (!S.demo.active || !S.ui.demoAuto) return;
  const k = S.demo.step; if (k >= DEMO.length - 1) { S.ui.demoAuto = false; commit(); return; }
  demoT = setTimeout(() => { if (S.demo.active && S.ui.demoAuto && S.demo.step === k) goStep(k + 1); }, 5200 + (DEMO[k].anim ? 1800 : 0));
}
let animT = null;
function startDemo() {
  setAuto(false); clearTimeout(animT);
  let baseStr;
  if (S.demo.active && S.demo.base) baseStr = S.demo.base;
  else { const b = clone(S); delete b.ui; b.demo = { active: false }; baseStr = JSON.stringify(b); }
  const b = JSON.parse(baseStr);
  S.demo = { active: true, step: 0, base: baseStr, ctx: { sid: `CT-2026-${pad4(b.seq.ship)}`, iid: `INC-2026-${pad4(b.seq.inc)}`, did: `DLV-2026-${pad4(b.seq.dlv)}` } };
  S.ui.demoAuto = true; goStep(0);
}
function goStep(k) {
  clearTimeout(animT); setAuto(false);
  const { base, ctx } = S.demo; const min = S.ui.demoMin; const auto = S.ui.demoAuto;
  S = JSON.parse(base); S.ui = defaultUI(); S.ui.demoMin = min; S.ui.demoAuto = auto; S.demo = { active: true, step: k, base, ctx };
  for (let i = 0; i <= k; i++) { S.role = DEMO[i].role; DEMO[i].apply(ctx); }
  const st = DEMO[k]; S.role = st.role; S.ui.view = st.view;
  try { history.replaceState(null, '', '#' + st.view); } catch (e) { /* ignore */ }
  if (st.anim === 'customs') { S.ui.scanned[ctx.sid] = false; S.ui.scanning = 'customs'; }
  if (st.anim === 'truck') { S.ui.incScanned = false; S.ui.scanning = 'truck'; }
  if (st.anim === 'analyze') { S.ui.analyzing = true; }
  commit(); window.scrollTo(0, 0); demoSchedule();
  if (st.anim) animT = setTimeout(() => {
    S.ui.scanning = null; S.ui.analyzing = false;
    if (st.anim === 'customs') S.ui.scanned[ctx.sid] = true;
    if (st.anim === 'truck') S.ui.incScanned = true;
    commit();
  }, st.anim === 'analyze' ? 1800 : 1400);
}
function endDemo() { clearTimeout(animT); clearTimeout(demoT); S.ui.scanning = null; S.ui.analyzing = false; S.demo = { active: false }; toast('The demo has ended. You can keep exploring the platform with the resulting data or reset it.', 'info'); commit(); }

/* ---------- actions ---------- */
const reqErr = (form, keys) => { const f = S.ui.forms[form] || {}; const e = {}; keys.forEach(k => { if (f[k] === undefined || f[k] === '' || f[k] === null) e[k] = 'This field is required'; }); return e; };
function scanThen(kind, fn, ms = 1400) { S.ui.scanning = kind; render(); setTimeout(() => { S.ui.scanning = null; fn(); commit(); }, ms); }
const A = {
  go: x => go(x),
  'role-go': (role, v) => { S.role = role; toast(`Switched to role: ${ROLES[role].name}`, 'info'); go(v); },
  'pick-role': k => { S.role = k; toast(`Demo role: ${ROLES[k].name}`, 'info'); go(demoStartView(k)); },
  scroll: id => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'nav-toggle': () => { S.ui.navOpen = !S.ui.navOpen; render(); },
  'nav-close': () => { S.ui.navOpen = false; render(); },
  'ask-reset': () => { S.ui.modal = { t: 'reset' }; render(); },
  'do-reset': () => { setAuto(false); clearTimeout(animT); const v = S.ui.view; S = seed(analyze, kg); S.ui.view = v === 'home' ? 'home' : 'dashboard'; toast('Demo data has been reset', 'ok'); go(S.ui.view); },
  'demo-start': () => startDemo(),
  'demo-restart': () => goStep(0),
  'notif-toggle': () => { S.ui.notifOpen = !S.ui.notifOpen; render(); },
  'notif-f': x => { S.ui.notifF = x; render(); },
  'notif-read': id => { (S.notifRead ||= {})[id] = true; commit(); },
  'notif-readall': () => { S.notifRead ||= {}; allAlerts().forEach(a => S.notifRead[a.id] = true); toast('All alerts marked as read', 'ok'); commit(); },
  'alert-escalate': id => { const a = allAlerts().find(x => x.id === id); if (!a) return; S.ui.notifOpen = false; (S.notifRead ||= {})[id] = true; const sh = getShip(a.ref); if (!sh) return; if (sh.incidentId && getInc(sh.incidentId) && getInc(sh.incidentId).status !== 'closed') { S.ui.incidentId = sh.incidentId; go('incident'); } else { S.ui.incidentId = null; S.ui.incShip = sh.id; S.ui.incScanned = true; S.ui.forms.inc = { type: a.kind === 'temp' || a.kind === 'leak' ? INC_TYPES[1] : a.kind === 'deviation' ? INC_TYPES[2] : INC_TYPES[0], fl_heat: !!(sh.trip && sh.trip.heat), fl_gas: !!(sh.trip && sh.trip.gas), fl_deviation: !!(sh.trip && sh.trip.deviated), desc: a.desc }; go('incident'); toast('Review the data, then click analyze to create a report that can be escalated', 'info'); } },
  'chat-sugg': x => { S.ui.chatQ = x; A['chat-send'](); },
  'chat-send': () => { const q = (S.ui.chatQ || '').trim(); if (!q || S.ui.chatBusy) return; S.chat ||= []; S.chat.push({ who: 'me', text: q, ts: nowIso() }); S.ui.chatQ = ''; S.ui.chatBusy = true; commit(); const l = document.getElementById('chat-l'); if (l) l.scrollTop = l.scrollHeight; setTimeout(() => { S.chat.push({ who: 'agent', text: agentReply(q), ts: nowIso() }); if (S.chat.length > 40) S.chat.splice(0, S.chat.length - 40); S.ui.chatBusy = false; commit(); const l2 = document.getElementById('chat-l'); if (l2) l2.scrollTop = l2.scrollHeight; }, 750); },
  'chat-clear': () => { S.chat = []; commit(); },
  'agent-sel': id => { S.ui.agentSel = S.ui.agentSel === id ? null : id; render(); },
  'agent-report': id => { S.ui.modal = { t: 'agentReport', id }; render(); },
  'agent-to-inc': id => { const sh = getShip(id); if (!sh) return; S.ui.incidentId = null; S.ui.incShip = id; S.ui.incScanned = true; S.ui.forms.inc = { type: INC_TYPES[1], fl_heat: !!(sh.trip && sh.trip.heat), fl_gas: !!(sh.trip && sh.trip.gas), fl_deviation: !!(sh.trip && sh.trip.deviated) }; go('incident'); },
  'agent-img-clear': () => { agentImg = null; render(); },
  'agent-img': () => { const sh = getShip(S.ui.agentShip); if (!sh) { toast('Select the affected shipment', 'warn'); return; } if (!agentImg && !Object.values(S.ui.imgFlags || {}).some(Boolean)) { toast('Upload a photo or select what is visible at the site', 'warn'); return; } S.ui.analyzing = true; render(); setTimeout(() => { const f = { type: INC_TYPES[1], desc: 'Report submitted from the site with a photo via AI Safety Agent.', attach: !!agentImg }; Object.entries(S.ui.imgFlags || {}).forEach(([k, v]) => { if (v) f['fl_' + k] = true; }); const prevRole = S.role; const id = createIncident(f, sh.id); S.role = prevRole; S.ui.analyzing = false; S.ui.imgFlags = {}; agentImg = null; S.ui.incidentId = id; toast(`Agent created report ${id} and classified its risk — awaiting human review`, 'crit'); go('incident'); }, 1500); },
  'route-pick': x => { const [id, k] = String(x).split('|'); (S.ui.routePick ||= {})[id] = k; log(`Selected ${k === 'alt' ? 'backup alternative' : 'safe approved'} route for the trip (smart route suggestion)`, id, 'trip', 'transport'); toast('Route selected', 'ok'); commit(); },
  print: () => { try { window.print(); } catch (e) { toast('Printing failed in this browser', 'warn'); } },
  sos: () => { S.ui.sos = true; render(); },
  'sos-cancel': () => { S.ui.sos = false; render(); },
  'sos-go': () => { S.ui.sos = false; const sh = S.shipments.find(s => s.drvId === S.ui.drvId && MOVING.includes(s.status)) || S.shipments.find(s => s.drvId === S.ui.drvId && s.trip); addAlert('critical', `SOS emergency from driver ${R.drv(S.ui.drvId).name}`, `Immediate emergency report${sh ? ' — Shipment ' + sh.id + ' — ' + locText(sh) : ''}.`, sh ? sh.id : 'drivers:' + S.ui.drvId, 'incident'); log('Driver pressed the emergency button SOS', sh ? sh.id : S.ui.drvId, 'alert', 'driver'); S.ui.drvMsg = 'The emergency report was sent to the safety officer and the carrier within the platform. For immediate danger, call 9999.'; toast('Emergency report sent within the platform', 'crit'); commit(); },
  'drv-act': x => { const cur = S.shipments.filter(s => s.drvId === S.ui.drvId && (['approved', 'arrived'].includes(s.status) || MOVING.includes(s.status))); const sh = cur.find(s => MOVING.includes(s.status)) || cur[0]; if (x === 'report') { if (sh) S.ui.agentShip = sh.id; go(can('agent') ? 'agent' : 'incident'); return; } if (!sh) return; let msg = '';
    if (x === 'start') { if (startTrip(sh.id)) msg = 'Trip started. Stay on the approved route.'; }
    if (x === 'cp') { msg = passCp(sh) ? 'Checkpoint passage recorded.' : 'No checkpoints remain before the destination.'; }
    if (x === 'rest') { sh.trip.stopU = true; tripEv(sh, 'Rest stop reported by the driver', 'warn'); log('Rest stop reported by the driver', sh.id, 'trip', 'driver'); msg = 'Stop recorded.'; }
    if (x === 'resume') { sh.trip.stopU = false; tripEv(sh, 'Resume trip', 'ok'); msg = 'Trip resumed.'; }
    if (x === 'arrive') { if (sh.trip.deviated) { toast('Return to the approved route first', 'warn'); return; } endTrip(sh); msg = 'Arrival and delivery confirmed electronically.'; }
    S.ui.drvMsg = msg; if (msg) toast(msg, 'ok'); commit(); },
  back: () => goBack(),
  'look-go': () => { const q = (S.ui.lookQ || '').trim(); const sh = findShip(q); S.ui.lookId = sh ? sh.id : null; S.ui.lookMiss = sh ? null : (q || null); if (sh) S.ui.lookQ = sh.id; if (S.ui.view === 'home') go('track'); else render(); },
  'look-pick': id => { S.ui.lookQ = id; S.ui.lookId = id; S.ui.lookMiss = null; render(); },
  'look-scan': () => { const c = S.shipments.filter(s => MOVING.includes(s.status)); const sh = c[Math.floor(Math.random() * c.length)] || S.shipments[0]; S.ui.lookId = null; scanThen('look', () => { S.ui.lookQ = sh.id; S.ui.lookId = sh.id; S.ui.lookMiss = null; toast(`Shipment QR code read ${sh.id}`, 'ok'); }); },
  gsearch: () => { const q = (S.ui.gq || '').trim(); const sh = findShip(q); S.ui.lookQ = sh ? sh.id : q; S.ui.lookId = sh ? sh.id : null; S.ui.lookMiss = sh ? null : (q || null); S.ui.gq = ''; go('lookup'); },
  lang: () => { languageState.toggle?.(); },
  'demo-auto': () => { S.ui.demoAuto = !S.ui.demoAuto; commit(); demoSchedule(); },
  'demo-next': () => { S.ui.demoAuto = false; goStep(Math.min(DEMO.length - 1, S.demo.step + 1)); },
  'demo-prev': () => { S.ui.demoAuto = false; goStep(Math.max(0, S.demo.step - 1)); },
  'demo-go': x => { S.ui.demoAuto = false; goStep(+x); },
  'demo-end': () => endDemo(),
  'demo-min': () => { S.ui.demoMin = !S.ui.demoMin; render(); },
  'modal-close': () => { S.ui.modal = null; render(); },
  'modal-close-bg': () => { S.ui.modal = null; render(); },
  'dash-f': x => { S.ui.dashFilter = x; render(); },
  alert: id => A['alert-open'](id),
  'alert-open': id => {
    const a = allAlerts().find(x => x.id === id); if (!a) return; (S.notifRead ||= {})[id] = true; S.ui.notifOpen = false;
    if (a.kind === 'stock') { S.ui.whId = a.ref; S.ui.whTab = 'stock'; go('warehouse'); return; }
    if (a.incidentId && can('incident')) { S.ui.incidentId = a.incidentId; go('incident'); return; }
    if (String(a.ref).startsWith('CT-')) { S.ui.modal = { t: 'ship', id: a.ref }; render(); return; }
    if (String(a.ref).includes(':')) { S.ui.modal = { t: 'ent', id: a.ref }; render(); }
  },
  ship: id => { if (!getShip(id)) return; S.ui.modal = { t: 'ship', id }; render(); },
  'ship-report': id => { S.ui.modal = { t: 'shipReport', id }; render(); },
  'open-customs': id => { S.ui.customsSel = id; go('customs'); },
  'open-route': id => { S.ui.routeSel = id; go('route'); },
  'open-track': id => { S.ui.trackId = id; go('tracking'); },
  'open-inc': id => { S.ui.incidentId = id; go('incident', { keepScroll: S.ui.view === 'incident' }); },
  'open-wh': wh => { S.ui.whId = wh; S.ui.whTab = 'incoming'; go('warehouse'); },
  ref: x => {
    x = String(x);
    if (x.startsWith('CT-')) A.ship(x); else if (x.startsWith('DLV-')) { S.ui.deliveryId = x; go('delivery'); setTimeout(() => { const el = document.getElementById('dlv-verify'); if (el) el.scrollIntoView({ block: 'start' }); }, 30); }
    else if (x.startsWith('INC-')) A['open-inc'](x); else if (x.startsWith('ENV-')) go('environment'); else toast('Migration reference from the previous register (opening data)', 'info');
  },
  /* registry */
  'reg-tab': x => { S.ui.regTab = x; S.ui.regF = 'all'; render(); },
  'reg-f': x => { S.ui.regF = x; render(); },
  ent: key => { S.ui.modal = { t: 'ent', id: key }; render(); },
  'add-ent': () => { S.ui.forms.ent = {}; S.ui.errors.ent = {}; S.ui.modal = { t: 'addEnt' }; render(); },
  'save-ent': () => {
    const tab = S.ui.regTab; const F = ENT_FIELDS[tab]; const e = reqErr('ent', F.filter(x => x[3]).map(x => x[0]));
    S.ui.errors.ent = e; if (Object.keys(e).length) { toast('Complete the required fields', 'warn'); render(); return; }
    const f = { ...S.ui.forms.ent }; const pre = ENT[tab].prefix;
    const max = Math.max(...S.reg[tab].map(x => +x.id.split('-')[1])); const id = `${pre}-${pre === 'CHM' || pre === 'WH' ? String(max + 1).padStart(pre === 'WH' ? 2 : 3, '0') : max + 1}`;
    F.forEach(([k, , t]) => { if (t === 'date' && f[k]) f[k] = new Date(f[k] + 'T12:00').toISOString(); if (t === 'number' && f[k]) f[k] = +f[k]; });
    const rec = { id, ...f };
    if (tab === 'warehouses') { rec.classes = ['8']; rec.route = 'R1'; }
    if (tab === 'recipients') rec.permitted = [];
    S.reg[tab].push(rec); log(`Add ${ENT[tab].one} to the National Registry: ${f.name || f.plate || id}`, id, 'registry');
    S.ui.modal = { t: 'ent', id: `${tab}:${id}` }; toast(`Record added: ${id} with a unique QR code`, 'ok'); commit();
  },
  /* shipments */
  'prefill-ship': () => { S.ui.forms.ship = { ...DEMO_SHIP }; S.ui.errors.ship = {}; render(); },
  'clear-ship': () => { S.ui.forms.ship = { origin: 'Sohar Port' }; S.ui.errors.ship = {}; render(); },
  'dismiss-created': () => { S.ui.created = null; render(); },
  'create-ship': () => {
    const f = S.ui.forms.ship || {}; const e = validateShip(f); S.ui.errors.ship = e;
    if (Object.keys(e).length) { toast(`Could not create the request: ${Object.keys(e).length} fields need review`, 'warn'); render(); return; }
    const sh = createShipment(f); S.ui.created = sh.id; S.ui.forms.ship = { origin: 'Sohar Port' };
    toast(`Transport request created ${sh.id} and sent to customs`, 'ok'); commit(); window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  /* customs */
  'customs-sel': id => { S.ui.customsSel = id; render(); },
  'scan-customs': id => scanThen('customs', () => { S.ui.scanned[id] = true; S.ui.customsSel = id; log('Scanned the driver’s QR code and verified the request data', id, 'customs', 'customs'); toast('QR code read successfully', 'ok'); }),
  rescan: id => { S.ui.scanned[id] = false; A['scan-customs'](id); },
  approve: id => { approveShip(id); toast(`Approved ${id} and permit issued ${getShip(id).permit.no}`, 'ok'); S.ui.modal = { t: 'permit', id }; commit(); },
  permit: id => { S.ui.modal = { t: 'permit', id }; render(); },
  'ask-edit': id => { S.ui.forms.reason = {}; S.ui.modal = { t: 'reason', type: 'edit', id }; render(); },
  'ask-reject': id => { S.ui.forms.reason = {}; S.ui.modal = { t: 'reason', type: 'reject', id }; render(); },
  'reason-pick': x => { S.ui.forms.reason.text = x; render(); },
  'do-edit': id => { const t = (S.ui.forms.reason.text || '').trim(); if (!t) { toast('Enter the requested change', 'warn'); return; } decideShip(id, 'edit', t); S.ui.modal = null; toast(`Request ${id} to the shipment owner for changes`, 'warn'); commit(); },
  'do-reject': id => { const t = (S.ui.forms.reason.text || '').trim(); if (!t) { toast('Enter the rejection reason', 'warn'); return; } decideShip(id, 'reject', t); S.ui.modal = null; toast(`Request rejected ${id}`, 'crit'); commit(); },
  /* route & tracking */
  'route-sel': id => { S.ui.routeSel = id; render(); },
  'start-trip': id => { if (startTrip(id)) { S.ui.trackId = id; toast(`Trip started: ${id} — You can follow it live`, 'ok'); go('tracking'); } },
  'track-sel': id => { setAuto(false); S.ui.trackId = id; render(); },
  trk: op => {
    const sh = trackSel(); if (!sh || !sh.trip) return; S.ui.trackId = sh.id; const t = sh.trip;
    if (op === 'auto') { if (['arrived', 'stopped'].includes(t.state)) return; setAuto(!S.ui.auto); render(); return; }
    if (op === 'move') moveTrip(sh, 0.08);
    if (op === 'cp') { if (t.deviated) { toast('You must return to the approved route before passing a checkpoint', 'warn'); return; } if (!passCp(sh)) toast('No checkpoints remain before the destination — use "End trip"', 'info'); else toast('Verified at the electronic checkpoint', 'ok'); }
    if (op === 'delay') { delayTrip(sh); toast(`Delay alert for shipment ${sh.id}`, 'warn'); }
    if (op === 'deviate') { if (t.deviated) return; deviateTrip(sh); toast(`Critical alert: shipment ${sh.id} deviated from the approved route`, 'crit'); }
    if (op === 'rejoin') { rejoinTrip(sh); toast('The truck returned to the approved route', 'ok'); }
    if (op === 'door') { doorTrip(sh); toast('Critical alert: door opened outside the authorized location', 'crit'); }
    if (op === 'heat') { t.heat = true; tripEv(sh, 'Temperature sensor: cargo exceeded 45°C (simulated)', 'warn'); addAlert('warning', `Cargo temperature rise — ${sh.id}`, 'Tank sensor recorded a temperature above 45°C (simulated reading).', sh.id, 'temp'); log('Cargo temperature rise detected and analysed by the AI agent', sh.id, 'alert', 'driver'); toast('Alert: cargo temperature rise — analysed by AI Safety Agent', 'warn'); }
    if (op === 'gas') { t.gas = true; tripEv(sh, 'Gas sensor: concentration above the normal limit (simulated)', 'crit'); addAlert('critical', `Chemical leak indicator — ${sh.id}`, 'The tank’s gas sensor recorded a high concentration (simulated reading).', sh.id, 'leak'); log('Gas leak indicator detected and analysed by the AI agent', sh.id, 'alert', 'driver'); toast('Critical alert: gas leak indicator — analysed by AI Safety Agent', 'crit'); }
    if (op === 'stop') { t.stopU = true; tripEv(sh, 'Unusual stop outside approved stopping points', 'warn'); addAlert('warning', `Unusual stop — ${sh.id}`, 'The truck has been stopped for over 10 minutes outside approved stopping points (simulated).', sh.id, 'stop'); log('Unusual stop detected', sh.id, 'alert', 'driver'); toast('Alert: unusual stop', 'warn'); }
    if (op === 'sensors') { t.heat = false; t.gas = false; t.stopU = false; t.door = false; resolveAlerts(sh.id, ['temp', 'leak', 'stop', 'door']); tripEv(sh, 'Sensor readings are back to normal', 'ok'); log('Sensor readings returned to normal', sh.id, 'trip', 'driver'); toast('Readings back to normal', 'ok'); }
    if (op === 'end') { if (t.deviated) { toast('Return the truck to the approved route before ending the trip', 'warn'); return; } setAuto(false); endTrip(sh); toast(`Arrived: ${sh.id} — Awaiting receipt approval at the warehouse`, 'ok'); }
    commit();
  },
  /* incidents */
  'open-incident-for': id => { S.ui.incShip = id; S.ui.incidentId = null; S.ui.incScanned = false; S.ui.forms.inc = {}; go('incident'); },
  'new-inc': () => { S.ui.incidentId = null; S.ui.incScanned = false; S.ui.forms.inc = {}; render(); },
  'scan-truck': id => scanThen('truck', () => { S.ui.incShip = id; S.ui.incScanned = true; toast('Truck code read and data filled in', 'ok'); }),
  'unscan-truck': () => { S.ui.incScanned = false; render(); },
  'inc-attach': () => { const f = S.ui.forms.inc || (S.ui.forms.inc = {}); f.attach = !f.attach; render(); },
  analyze: () => {
    const f = S.ui.forms.inc || {}; if (!f.type) { toast('Select the incident type', 'warn'); return; }
    const sid = S.ui.incShip; S.ui.analyzing = true; render();
    setTimeout(() => { const id = createIncident(f, sid); S.ui.analyzing = false; S.ui.incidentId = id; S.ui.forms.inc = {}; S.ui.incScanned = false; toast(`Logged report ${id} and an alert was created — awaiting human review`, 'crit'); commit(); window.scrollTo({ top: 0, behavior: 'smooth' }); }, 1800);
  },
  escalate: id => {
    escalateInc(id, false); toast('Escalation approved and notifications sent (simulated)', 'crit'); commit();
    getInc(id).notifs.forEach((n, i) => setTimeout(() => { const inc = getInc(id); if (!inc || !inc.notifs[i]) return; inc.notifs[i].state = 'ack'; inc.notifs[i].ackTs = nowIso(); save(); if (S.ui.view === 'incident') render(); }, 900 * (i + 1)));
  },
  contain: id => { containInc(id); toast('Containment recorded and trip resumed under escort', 'ok'); commit(); },
  'close-inc': id => { closeInc(id); toast(`Closed report ${id}`, 'ok'); commit(); },
  /* warehouse */
  'wh-sel': x => { S.ui.whId = x; render(); },
  'wh-tab': x => { S.ui.whTab = x; S.ui.hlInv = null; render(); },
  'ask-receive': id => { S.ui.forms.rcv = undefined; S.ui.modal = { t: 'receive', id }; render(); },
  'do-receive': id => { const f = S.ui.forms.rcv; if (!(+f.qty > 0)) { toast('Enter a valid received quantity', 'warn'); return; } if (!(f.c1 && f.c2 && f.c3)) { toast('Complete the receipt inspection items before approval', 'warn'); return; } receiveShip(id, +f.qty, f.loc); S.ui.modal = null; S.ui.whTab = 'stock'; const sh = getShip(id); const it = invItem(sh.whId, sh.chemId); S.ui.hlInv = it && it.id; toast(`Receipt approved for ${id} and inventory updated`, 'ok'); commit(); },
  'ask-dispatch': () => { S.ui.forms.disp = undefined; S.ui.modal = { t: 'dispatch' }; render(); },
  'do-dispatch': () => { const id = S.ui.forms.disp.dlv; if (!id) return; dispatchDlv(id); S.ui.modal = null; toast(`Issue movement created for delivery order ${id}`, 'ok'); commit(); },
  /* delivery */
  'dlv-sel': id => { S.ui.deliveryId = id; S.ui.sig = null; if (S.ui.view !== 'delivery') go('delivery'); else render(); setTimeout(() => { const el = document.getElementById('dlv-verify'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40); },
  'prefill-dlv': () => { S.ui.forms.dlv = { recipientId: 'RCP-301', whId: 'WH-01', chemId: 'CHM-002', qty: '3000', date: isoDate(rel(1)), time: '10:00' }; S.ui.auth = null; render(); },
  'create-dlv': () => {
    const e = reqErr('dlv', ['recipientId', 'whId', 'chemId', 'qty', 'date', 'time']); S.ui.errors.dlv = e;
    if (Object.keys(e).length) { toast('Complete the required fields', 'warn'); render(); return; }
    const f = { ...S.ui.forms.dlv }; const checks = authCheck(f); const ok = !checks.some(c => c.st === 'fail');
    let id = null; if (ok) { id = createDelivery(f); S.ui.deliveryId = id; S.ui.sig = null; }
    S.ui.auth = { ok, checks, id }; toast(ok ? `Verified and delivery order created ${id}` : 'Recipient not authorized — delivery order not created', ok ? 'ok' : 'crit'); commit();
  },
  'scan-dlv': id => scanThen('dlv', () => { S.ui.dlvScanned[id] = true; toast('Recipient identity verified via QR', 'ok'); }),
  'sig-clear': () => { S.ui.sig = null; render(); },
  'sig-auto': () => { S.ui.sig = DEMO_SIG; render(); },
  'confirm-dlv': id => { const name = ((S.ui.forms.sign || {}).name || '').trim(); if (!name) { toast('Enter the signer’s name', 'warn'); return; } confirmDlv(id, name, S.ui.sig); S.ui.sig = null; toast(`Receipt confirmed for ${id} and inventory updated`, 'ok'); commit(); },
  /* environment */
  'adv-ask': () => { advParse(); render(); },
  'adv-chip': x => { S.ui.advQ = ADV_SAMPLES[+x]; advParse(); render(); },
  'sds-sample': () => sdsRun('SDS_Sodium_Hypochlorite.pdf'),
  'sds-use': () => { S.ui.forms.ship = { chemId: 'CHM-007', qty: '12000', impId: 'IMP-101', whId: 'WH-01', trnId: 'TRN-201', vehId: 'VH-3317', drvId: 'DRV-2041', origin: 'Sohar Port' }; go('new-shipment'); toast('Shipment form filled from the document', 'ok'); },
  'wk-gen': () => { S.ui.weekly = weeklyText(); S.ui.wkCopied = false; render(); },
  'wk-copy': async () => { const t = S.ui.weekly; try { await navigator.clipboard.writeText(t); S.ui.wkCopied = true; render(); } catch (e) { S.ui.modal = { t: 'csv', text: t }; render(); } },
  'rm-tab': x => { S.ui.rmTab = x; render(); },
  'env-tab': x => { S.ui.envTab = x; render(); },
  'env-analyze': () => { S.ui.envAnalysis = true; render(); setTimeout(() => { const el = document.getElementById('env-analysis'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40); },
  'prefill-envb': () => { S.ui.forms.envb = { disp: 'Dispersant B (fictional)', batch: 'B-1140', conc: '100% (concentrated)', planned: '850', platform: 'Response vessel', operator: 'Marine response team (hypothetical)', loc: 'Off Al Suwaiq — hypothetical exercise site', date: isoDate(rel(2)) + 'T08:00', oil: 'Medium crude oil', weather: 'Wind 11 knots, clear', sea: 'Calm — 0.7 m waves', dor: '4' }; render(); },
  'save-envb': () => {
    const e = reqErr('envb', ['disp', 'batch', 'conc', 'planned', 'platform', 'operator', 'loc', 'date', 'oil', 'weather', 'sea']); S.ui.errors.envb = e;
    if (Object.keys(e).length) { toast('Complete the required fields', 'warn'); render(); return; }
    const f = S.ui.forms.envb; const id = `ENV-OP-${String(S.seq.op++).padStart(3, '0')}`;
    const o = { completeness: 0, id, disp: f.disp, batch: f.batch, conc: f.conc, planned: +f.planned, actual: null, platform: f.platform, operator: f.operator, loc: f.loc, actualLoc: '', date: new Date(f.date).toISOString(), oil: f.oil, weather: f.weather, sea: f.sea, dor: f.dor ? +f.dor : null, eff: null, ind: null, measures: '', lab: '', status: 'Planned', simulated: true };
    o.completeness = envCompleteness(o); S.env.push(o); log(`Planned operation logged ${id} (${f.disp})`, id, 'env');
    S.ui.forms.envb = undefined; S.ui.envTab = 'after'; toast(`Pre-operation record saved ${id}`, 'ok'); commit();
  },
  'save-enva': () => {
    const e = reqErr('enva', ['op', 'actual', 'actualLoc', 'effLvl']); S.ui.errors.enva = e;
    if (Object.keys(e).length) { toast('Complete the required fields', 'warn'); render(); return; }
    const f = S.ui.forms.enva; const o = S.env.find(x => x.id === f.op); if (!o) return;
    o.actual = +f.actual; o.actualLoc = f.actualLoc; o.eff = f.eff ? Math.max(0, Math.min(100, +f.eff)) : { 'Low': 30, 'Medium': 55, 'High': 75 }[f.effLvl];
    o.measures = f.measures || ''; o.lab = f.lab === 'Available' ? 'Available' : f.lab === 'Awaiting results' ? '' : 'Not available';
    o.ind = { turb: /turbid/i.test(o.measures) ? 1 : 0, do: /oxygen/i.test(o.measures) ? 1 : 0, lab: f.lab === 'Available' ? 1 : 0 }; o.status = 'Completed'; o.completeness = envCompleteness(o);
    log(`Operation results documented ${o.id}`, o.id, 'env'); S.ui.forms.enva = undefined; S.ui.envTab = 'overview'; S.ui.envAnalysis = false; toast(`Saved results of ${o.id} and added to the comparison`, 'ok'); commit();
  },
  /* reports */
  'rep-type': x => { S.ui.repType = x; S.ui.repStatus = 'all'; render(); },
  'rep-preview': () => { S.ui.modal = { t: 'repPreview' }; render(); },
  'rep-ref-clear': () => { S.ui.reportRef = null; render(); },
  'rep-csv': () => {
    const d = repData(); const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [d.cols.map(q).join(','), ...d.rows.map(r => r.raw.map(q).join(','))].join('\n');
    const fallback = () => { S.ui.modal = { t: 'csv', text: csv }; render(); setTimeout(() => { const t = document.querySelector<HTMLTextAreaElement>('#csv-out'); if (t) t.select(); }, 30); };
    try { navigator.clipboard.writeText(csv).then(() => toast(`Copied ${d.rows.length} records as CSV — paste them into Excel or Google Sheets`, 'ok'), fallback); } catch (e) { fallback(); }
  }
};

/* ---------- events ---------- */
function onClick(e: MouseEvent) {
  if (!(e.target instanceof Element)) return;
  if (languageState.current && languageState.current !== LANG) return;
  if (S.ui.notifOpen && !e.target.closest('.bell-wrap')) { S.ui.notifOpen = false; if (!e.target.closest<HTMLButtonElement>('[data-a]')) { render(); return; } }
  const el = e.target.closest<HTMLButtonElement>('[data-a]'); if (!el) return;
  const a = el.dataset.a; if (a === 'modal-close-bg' && e.target !== el) return;
  if (el.disabled) return; const fn = A[a]; if (!fn) return;
  e.preventDefault(); fn(el.dataset.x, el.dataset.y, el);
}
const isChoice = el => el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio';
function onField(el) {
  if (el.dataset.f) { const [form, key] = el.dataset.f.split('.'); const f = S.ui.forms[form] || (S.ui.forms[form] = {}); f[key] = el.type === 'checkbox' ? el.checked : el.value; if (S.ui.errors[form]) delete S.ui.errors[form][key]; save(); if (el.dataset.r) render(); return; }
  if (el.dataset.q) { S.ui[el.dataset.q] = el.value; render(); return; }
}
function onInput(e: Event) { if (languageState.current && languageState.current !== LANG) return; const el = e.target; if (isChoice(el)) return; onField(el); }
function onChange(e: Event) {
  if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement)) return;
  if (languageState.current && languageState.current !== LANG) return;
  const el = e.target;
  if (el.dataset.ch === 'role') { S.role = el.value; setAuto(false); toast(`Switched to role: ${ROLES[el.value].name}`, 'info'); commit(); return; }
  if (el.dataset.ch === 'incship') { S.ui.incShip = el.value; render(); return; }
  if (el.dataset.ch === 'agentShip') { S.ui.agentShip = el.value; render(); return; }
  if (el.dataset.ch === 'drvId') { S.ui.drvId = el.value; S.ui.drvMsg = null; render(); return; }
  if (el instanceof HTMLInputElement && el.dataset.imgf) { (S.ui.imgFlags ||= {})[el.dataset.imgf] = el.checked; render(); return; }
  if (el instanceof HTMLInputElement && el.dataset.file === 'sds' && el.files && el.files[0]) { sdsRun(el.files[0].name); return; }
  if (el instanceof HTMLInputElement && el.dataset.file === 'agent' && el.files && el.files[0]) { const fr = new FileReader(); fr.onload = () => { agentImg = fr.result; render(); }; fr.onerror = () => toast('Could not read the image', 'warn'); fr.readAsDataURL(el.files[0]); return; }
  if (el.dataset.ch === 'repStatus') { S.ui.repStatus = el.value; render(); return; }
  if (el instanceof HTMLInputElement && el.dataset.dck) { const [id, k] = el.dataset.dck.split('.'); (S.ui.dlvChecks[id] ||= {})[k] = el.checked; render(); return; }
  if (isChoice(el)) onField(el);
}
function onKeydown(e: KeyboardEvent) { if (languageState.current && languageState.current !== LANG) return; if (e.key === 'Escape' && S.ui.notifOpen) { S.ui.notifOpen = false; render(); return; } if (e.key === 'Enter' && e.target instanceof HTMLElement && e.target.dataset && e.target.dataset.enter && A[e.target.dataset.enter]) { e.preventDefault(); A[e.target.dataset.enter](); return; } if (e.key === 'Escape' && S.ui.modal) { S.ui.modal = null; render(); } }
function onHashchange() { if (languageState.current && languageState.current !== LANG) return; const v = location.hash.slice(1); if ((VIEWS[v] || v === 'home' || v === 'roles' || v === 'track') && v !== S.ui.view) { if (navStack.length && navStack[navStack.length - 1] === v) navStack.pop(); go(v, { fromHistory: true }); } }

/* ---------- charts ---------- */
let charts = [];
const tok = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function stColor(s) { return { pending_customs: tok('--blue-ink'), needs_edit: tok('--amber'), rejected: tok('--red-ink'), approved: tok('--teal-ink'), in_transit: tok('--blue'), delayed: tok('--amber-ink'), deviated: tok('--red'), incident: tok('--red'), arrived: tok('--navy'), received: tok('--teal') }[s] || tok('--ink-3'); }
const CH = {
  monthly() {
    const now = new Date(); const labels = [], reg = [], done = []; const arch = [41, 38, 46, 44, 52], archDone = [39, 37, 43, 42, 49];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1); labels.push(AR_M[d.getMonth()]);
      const inM = x => { const t = new Date(x); return t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth(); };
      const live = S.shipments.filter(s => inM(s.createdAt)).length; const liveD = S.shipments.filter(s => s.status === 'received' && inM(s.createdAt)).length;
      reg.push((i > 0 ? arch[5 - i] : 0) + live); done.push((i > 0 ? archDone[5 - i] : 0) + liveD);
    }
    return { type: 'bar', data: { labels, datasets: [{ label: 'Registered shipments', data: reg, backgroundColor: tok('--blue'), borderRadius: 5, maxBarThickness: 28 }, { label: 'Completed shipments', data: done, backgroundColor: tok('--teal'), borderRadius: 5, maxBarThickness: 28 }] }, options: baseOpts({ y: { beginAtZero: true, ticks: { precision: 0 } } }) };
  },
  status() {
    const c = {}; S.shipments.forEach(s => c[s.status] = (c[s.status] || 0) + 1); const ks = Object.keys(c);
    return { type: 'doughnut', data: { labels: ks.map(k => ST[k][0]), datasets: [{ data: ks.map(k => c[k]), backgroundColor: ks.map(stColor), borderColor: tok('--surface'), borderWidth: 2 }] }, options: { ...baseOpts(null, 'x', { legend: { display: false } }), cutout: '62%' } };
  },
  whStock() {
    const items = S.inventory.filter(i => i.wh === S.ui.whId);
    return { type: 'bar', data: { labels: items.map(i => R.chem(i.chemId).name.split(' ').slice(0, 2).join(' ')), datasets: [{ label: 'Available (t)', data: items.map(i => (i.qty - i.reserved) / 1000), backgroundColor: tok('--blue'), borderRadius: 4, stack: 's' }, { label: 'Reserved (t)', data: items.map(i => i.reserved / 1000), backgroundColor: tok('--amber'), borderRadius: 4, stack: 's' }] }, options: baseOpts({ x: { stacked: true, beginAtZero: true }, y: { stacked: true } }, 'y') };
  },
  envScatter() {
    const g = {}; S.env.filter(o => o.eff != null && o.dor).forEach(o => (g[o.disp] ||= []).push({ x: o.dor, y: o.eff, id: o.id }));
    const cols = [tok('--blue'), tok('--teal'), tok('--amber')];
    return { type: 'scatter', data: { datasets: Object.entries(g).map(([k, pts], i) => ({ label: k, data: pts, backgroundColor: cols[i % 3], borderColor: tok('--surface'), borderWidth: 1.5, pointRadius: 8, pointHoverRadius: 10 })) }, options: baseOpts({ x: { title: { display: true, text: 'Dispersant-to-oil ratio (%) — simulated' }, min: 2, max: 8 }, y: { title: { display: true, text: 'Observed effectiveness (%)' }, min: 0, max: 100 } }, 'x', { tooltip: { callbacks: { label: ctx => `${ctx.raw.id}: Dose ${ctx.raw.x}% · effectiveness ${ctx.raw.y}%` } } }) };
  },
  envComplete() {
    return { type: 'bar', data: { labels: S.env.map(o => o.id.replace('ENV-OP-', 'OP-')), datasets: [{ label: 'Data completeness %', data: S.env.map(o => o.completeness), backgroundColor: S.env.map(o => o.completeness >= 60 ? tok('--teal') : tok('--amber')), borderRadius: 4, maxBarThickness: 30 }] }, options: baseOpts({ y: { min: 0, max: 100 } }, 'x', { legend: { display: false } }) };
  },
  report() {
    const d = repData(); const ks = Object.keys(d.counts);
    return { type: 'bar', data: { labels: ks, datasets: [{ label: 'Number of records', data: ks.map(k => d.counts[k]), backgroundColor: tok('--blue'), borderRadius: 4, maxBarThickness: 22 }] }, options: baseOpts({ x: { beginAtZero: true, ticks: { precision: 0 } } }, 'y', { legend: { display: false } }) };
  }
};
function baseOpts(scales, indexAxis = 'x', plugins = {}) {
  return { responsive: true, maintainAspectRatio: false, animation: false, indexAxis, scales: scales || undefined, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, boxHeight: 12 } }, tooltip: {}, ...plugins } };
}
function mountCharts() {
  charts.forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } }); charts = [];
  if (Chart) { Chart.defaults.color = tok('--ink-2'); Chart.defaults.borderColor = tok('--line'); }
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-chart]').forEach(cv => {
    if (!Chart) { cv.parentElement.innerHTML = '<div class="chart-fallback">Could not load the charting library — data is available in the tables</div>'; return; }
    try { const cfg = CH[cv.dataset.chart](); charts.push(new Chart(cv, cfg)); } catch (e) { console.error(e); }
  });
}
function mountSig() {
  const cv = document.querySelector<HTMLCanvasElement>('#sig'); if (!cv) return;
  const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; cv.width = Math.max(1, r.width * dpr); cv.height = Math.max(1, r.height * dpr);
  const ctx = cv.getContext('2d'); if (!ctx) return; ctx.scale(dpr, dpr); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B2A5B';
  if (S.ui.sig) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height); img.src = S.ui.sig; }
  let drawing = false, last = null, moved = false; const pt = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  cv.onpointerdown = e => { drawing = true; moved = false; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } last = pt(e); };
  cv.onpointermove = e => { if (!drawing) return; const p = pt(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; moved = true; };
  cv.onpointerup = cv.onpointercancel = () => { if (!drawing) return; drawing = false; if (moved) { S.ui.sig = cv.toDataURL('image/png'); render(); } };
}

/* ---------- boot ---------- */
function boot() {
  load();
  const h = location.hash.slice(1); if (VIEWS[h] || h === 'home' || h === 'roles' || h === 'track') S.ui.view = h;
  if (S.demo.active) { S.demo.active = false; }
  render();
}
let booted = false;
const CT_API: PrototypeRenderer = {
  onClick, onInput, onChange, onKeydown, onHashchange,
  boot(ctx) {
    if (Chart) {
      Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
      Chart.defaults.font.size = 12;
    }
    if (!booted) { booted = true; boot(); }
    startLive();
    if (ctx) {
      if (ROLES[ctx.role]) S.role = ctx.role;
      if (VIEWS[ctx.view] || ctx.view === 'home' || ctx.view === 'roles') S.ui.view = ctx.view;
      S.ui.demoMin = !!ctx.demoMin;
      if (ctx.demo != null) { if (!S.demo.active) startDemo(); goStep(ctx.demo); return; }
      if (S.demo.active) S.demo = { active: false };
      save(); render();
    }
  },
  ctx() { return { view: S.ui.view, role: S.role, demo: S.demo.active ? S.demo.step : null, demoMin: S.ui.demoMin }; },
  stop() { clearInterval(liveT); setAuto(false); clearTimeout(animT); charts.forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } }); charts = []; }
};
return CT_API;

}
