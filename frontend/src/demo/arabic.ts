import { demoRoleNames, demoRoles, demoStartView } from './domain/demo-roles';
import { toText } from './ui/text';
import type { DemoFrame, DemoPage, FormField } from './screen-model';
import { defaultUI } from './application/default-ui';
import { DemoSnapshotStore } from './persistence/demo-snapshot-store';
import { ic } from './ui/icons';
import { posAt, subPts } from './domain/route-geometry';
import { DAY, nowIso, rel, pad, pad4, daysTo } from './domain/time-and-format';
import { seed, ROUTES } from './fixtures/arabic';
import { createDemoOperations } from './application/operations';
import Chart from 'chart.js/auto';
import qrcode from 'qrcode-generator';
import type { DevicePanel } from './devices/panel';
import type { LanguageSession, PrototypeRenderer, Role, FieldOptions } from './contracts';

export function createArabicRenderer(CT_DEVICE: DevicePanel, languageState: LanguageSession, lifetime: AbortSignal): PrototypeRenderer {

/* ================= ChemTrack AI — core: constants, helpers, seed data, domain operations ================= */
const KEY = 'chemtrack_ai_demo_v4';
const snapshots = new DemoSnapshotStore(KEY);
const LANG = 'ar', LANG_LABEL = 'English';
const langBtn = (cls = 'btn btn-outline btn-sm') => `<button class="${cls} lang-btn" data-a="lang" title="${LANG_LABEL}" aria-label="${LANG_LABEL}" lang="en">EN</button>`;
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = n => Number(n || 0).toLocaleString('en-US');
const AR_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function fmtD(iso, time = true) { if (!iso) return '—'; const d = new Date(iso); const s = `${pad(d.getDate())} ${AR_M[d.getMonth()]} ${d.getFullYear()}`; return time ? `${s}، ${pad(d.getHours())}:${pad(d.getMinutes())}` : s; }
function fmtT(iso) { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
const isoDate = iso => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const kg = n => `${fmtN(n)} كغ`;
const tons = n => `${(Number(n || 0) / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} طن`;
const bid = s => `<bdi class="mono">${esc(s)}</bdi>`;
function licState(iso) { if (!iso) return 'na'; const d = daysTo(iso); return d < 0 ? 'expired' : d <= 45 ? 'soon' : 'valid'; }
const LIC = { valid: ['ساري', 'ok'], soon: ['قريب الانتهاء', 'warn'], expired: ['منتهي', 'crit'], na: ['لا ينطبق', 'muted'] };
const badge = (label, tone = 'muted') => `<span class="badge b-${tone}"><i></i>${label}</span>`;
function licBadge(iso) { const s = licState(iso); const d = daysTo(iso); const extra = s === 'soon' ? ` (${d} يومًا)` : ''; return badge(LIC[s][0] + extra, LIC[s][1]); }

/* ---------- icons (stroke, 24 grid) ---------- */
const LOGO = `<img class="logo-img" src="images/chemtrack-mark.png" alt="شعار ChemTrack" width="26" height="34">`;
const LOGO_BIG = (h = 72) => `<img class="logo-full" src="images/chemtrack-full.png" alt="شعار ChemTrack" style="height:${h}px;width:auto">`;

/* ---------- hazard placards (ADR / UN Model Regulations) ---------- */
const HZ = {
  '8': { bg: 'linear-gradient(135deg,#fff 50%,#1b1b1b 50%)', fg: '#fff', label: 'مواد أكّالة', low: true },
  '3': { bg: '#D9312B', fg: '#fff', label: 'سوائل قابلة للاشتعال' },
  '5.1': { bg: '#F2C200', fg: '#111', label: 'مواد مؤكسِدة' },
  '2.3': { bg: '#fff', fg: '#111', label: 'غازات سامة' },
  '6.1': { bg: '#fff', fg: '#111', label: 'مواد سامة' },
  '9': { bg: 'repeating-linear-gradient(45deg,#fff 0 4px,#fff 4px 6px),linear-gradient(135deg,transparent 50%,#fff 50%),repeating-linear-gradient(135deg,#111 0 3px,#fff 3px 6px)', fg: '#111', label: 'مواد خطرة متنوعة / خطرة بيئيًا', low: true }
};
HZ['9'].bg = 'linear-gradient(135deg,transparent 50%,#fff 50%),repeating-linear-gradient(45deg,#111 0 2.5px,#fff 2.5px 5px)';
function hz(cls, lg = false) { const h = HZ[cls] || HZ['9']; return `<span class="hz ${lg ? 'hz-lg' : ''}" title="فئة الخطر ${esc(cls)} — ${h.label}" role="img" aria-label="فئة الخطر ${esc(cls)}"><span class="hz-d" style="background:${h.bg}"></span><span class="hz-n ${h.low ? 'low' : ''}" style="color:${h.fg}">${esc(cls)}</span></span>`; }
const unp = (k, un, lg = false) => `<span class="unp ${lg ? 'unp-lg' : ''}" title="لوحة التعريف البرتقالية: رقم تعريف الخطر فوق رقم UN"><b>${esc(k || '—')}</b><b>${esc(un)}</b></span>`;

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
  admin: { name: demoRoleNames.admin.ar, tag: 'System Admin', icon: 'dashboard', desc: 'صلاحيات كاملة لمتابعة جميع العمليات والسجلات والتقارير وحالة التكامل في المنصة.', perms: ['الوصول إلى جميع الأقسام', 'إدارة السجلات والبيانات التجريبية', 'متابعة حالة التكامل والتشغيل'], views: ALL_VIEWS },
  owner: { name: demoRoleNames.owner.ar, tag: 'Importer / Chemical Company', icon: 'building', desc: 'الجهة المستوردة أو المالكة للشحنة. تسجّل طلبات النقل وتتابعها حتى التسليم النهائي.', perms: ['تسجيل الشحنات وإنشاء طلبات النقل', 'متابعة الحالة والتتبع المباشر', 'إنشاء أوامر التسليم النهائي'], views: ['dashboard', 'lookup', 'alerts', 'new-shipment', 'route', 'tracking', 'device', 'warehouse', 'delivery', 'registry', 'reports', 'system'] },
  transport: { name: demoRoleNames.transport.ar, tag: 'Logistics Company', icon: 'truck', desc: 'إدارة الأسطول والسائقين وتخطيط الرحلات على المسارات المعتمدة.', perms: ['عرض المسارات المعتمدة', 'بدء الرحلات ومتابعتها', 'الإبلاغ عن الحوادث'], views: ['dashboard', 'lookup', 'alerts', 'route', 'tracking', 'device', 'driver-app', 'agent', 'incident', 'registry', 'reports', 'system'] },
  driver: { name: demoRoleNames.driver.ar, tag: 'Driver', icon: 'id', desc: 'تنفيذ الرحلة على المسار المعتمد والمرور بنقاط التفتيش الإلكترونية والإبلاغ الفوري.', perms: ['بدء الرحلة', 'المرور بنقاط التفتيش', 'بلاغ حادث عبر QR الشاحنة'], views: ['driver-app', 'dashboard', 'lookup', 'alerts', 'route', 'tracking', 'device', 'incident', 'system'] },
  warehouse: { name: demoRoleNames.warehouse.ar, tag: 'Warehouse Manager', icon: 'warehouse', desc: 'استلام الشحنات وإدارة المخزون وحركات الصرف المرتبطة بأوامر التسليم.', perms: ['اعتماد استلام الشحنات', 'إنشاء حركات الصرف', 'سجل حركات المخزون'], views: ['dashboard', 'lookup', 'alerts', 'warehouse', 'delivery', 'reports', 'system'] },
  regulator: { name: demoRoleNames.regulator.ar, tag: 'Regulatory Authority', icon: 'shield', desc: 'واجهة مقترحة للجمارك وهيئة البيئة والدفاع المدني: اعتماد الشحنات، ومراجعة الحوادث والتصعيد، والرقابة البيئية. الربط مع الجهات الحكومية مقترح وليس تكاملًا رسميًا قائمًا.', perms: ['التحقق الجمركي واعتماد الشحنات', 'مراجعة الحوادث واعتماد التصعيد', 'الرقابة البيئية والتقارير'], views: ['dashboard', 'lookup', 'alerts', 'customs', 'tracking', 'device', 'agent', 'incident', 'environment', 'registry', 'reports', 'system'] },
  recipient: { name: demoRoleNames.recipient.ar, tag: 'Recipient', icon: 'pkgcheck', desc: 'الجهة المستخدمة للمادة. تتحقق من الشحنة عبر QR وتوقّع إلكترونيًا عند الاستلام.', perms: ['التحقق عبر QR عند التسليم', 'تأكيد المادة والكمية', 'التوقيع الإلكتروني'], views: ['dashboard', 'lookup', 'alerts', 'delivery', 'system'] },
  customs: { hidden: true, name: 'الجمارك', tag: 'Customs', icon: 'shield', desc: '', perms: [], views: ['dashboard', 'lookup', 'alerts', 'customs', 'tracking', 'device', 'registry', 'reports', 'system'] },
  env: { hidden: true, name: 'هيئة البيئة', tag: 'Environment Authority', icon: 'waves', desc: '', perms: [], views: ['dashboard', 'lookup', 'alerts', 'environment', 'agent', 'incident', 'registry', 'reports', 'system'] },
  safety: { hidden: true, name: 'مسؤول السلامة والطوارئ', tag: 'Safety & Emergency', icon: 'siren', desc: '', perms: [], views: ['dashboard', 'lookup', 'alerts', 'tracking', 'device', 'agent', 'incident', 'environment', 'reports', 'system'] }
};
const ROLE_LIST = demoRoles.map(role => role.key);
const VIEWS = {
  dashboard: ['لوحة التحكم التشغيلية', 'نظرة عامة', 'dashboard'],
  lookup: ['البحث عن شحنة', 'نظرة عامة', 'search'],
  alerts: ['مركز التنبيهات', 'نظرة عامة', 'bell'],
  'new-shipment': ['تسجيل شحنة وطلب نقل', 'العمليات', 'filePlus'],
  customs: ['التحقق الجمركي', 'العمليات', 'shield'],
  route: ['تخطيط المسار الذكي', 'العمليات', 'route'],
  tracking: ['التتبع المباشر للشحنات', 'العمليات', 'truck'],
  'driver-app': ['تطبيق السائق', 'العمليات', 'phone'],
  device: [CT_DEVICE.title(LANG), 'العمليات', 'signal'],
  agent: ['AI Safety Agent', 'الذكاء والسلامة', 'spark'],
  incident: ['البلاغات والتصعيد', 'الذكاء والسلامة', 'siren'],
  environment: ['تحليل الأثر البيئي للمشتتات', 'الذكاء والسلامة', 'waves'],
  warehouse: ['إدارة المخزن', 'المخزون والتسليم', 'warehouse'],
  delivery: ['التسليم النهائي', 'المخزون والتسليم', 'pkgcheck'],
  registry: ['السجل الوطني للمواد والجهات', 'السجلات والإدارة', 'flask'],
  reports: ['التقارير وسجل التدقيق', 'السجلات والإدارة', 'report'],
  system: ['حالة التكامل والتشغيل', 'السجلات والإدارة', 'layers'],
  roadmap: ['خارطة الطريق والسوق', 'المشروع', 'flag'],
  advisor: ['المستشار الذكي للتخزين', 'الذكاء والسلامة', 'spark'],
  sds: ['قارئ المستندات (SDS)', 'العمليات', 'doc'],
};
const NAV: [string, string[]][] = [
  ['نظرة عامة', ['dashboard', 'lookup', 'alerts']],
  ['الذكاء والسلامة', ['agent', 'advisor', 'incident', 'environment']],
  ['العمليات', ['new-shipment', 'sds', 'customs', 'route', 'tracking', 'device', 'driver-app']],
  ['المخزون والتسليم', ['warehouse', 'delivery']],
  ['السجلات والإدارة', ['registry', 'reports', 'system']],
  ['المشروع', ['roadmap']]
];
const NAV_LABEL = { device: CT_DEVICE.label(LANG), dashboard: 'لوحة التحكم', lookup: 'البحث عن شحنة', alerts: 'مركز التنبيهات', 'driver-app': 'تطبيق السائق', agent: 'AI Safety Agent', system: 'حالة التكامل', 'new-shipment': 'تسجيل شحنة', customs: 'التحقق الجمركي', route: 'تخطيط المسار', tracking: 'التتبع المباشر', incident: 'البلاغات والتصعيد', environment: 'الأثر البيئي', warehouse: 'إدارة المخزن', delivery: 'التسليم النهائي', registry: 'السجل الوطني', reports: 'التقارير والتدقيق', roadmap: 'خارطة الطريق', advisor: 'مستشار التخزين', sds: 'قارئ المستندات' };

/* ---------- shipment statuses ---------- */
const ST = {
  pending_customs: ['بانتظار مراجعة الجمارك', 'info'],
  needs_edit: ['مطلوب تعديل', 'warn'],
  rejected: ['مرفوضة', 'crit'],
  approved: ['معتمدة — جاهزة للنقل', 'ok-soft'],
  in_transit: ['قيد النقل', 'blue'],
  delayed: ['متأخرة', 'warn'],
  deviated: ['انحراف عن المسار', 'crit'],
  incident: ['بلاغ حادث نشط', 'crit'],
  arrived: ['وصلت — بانتظار الاستلام', 'info'],
  received: ['مستلمة في المخزن', 'ok']
};
const stBadge = s => badge((ST[s] || [s])[0], (ST[s] || [0, 'muted'])[1]);
const MOVING = ['in_transit', 'delayed', 'deviated', 'incident'];

/* ---------- routes (simulated geometry on a schematic map of northern Oman) ---------- */
/* ---------- registry ---------- */
const ENT = {
  chemicals: { label: 'المواد الكيميائية', one: 'مادة كيميائية', prefix: 'CHM', icon: 'flask' },
  importers: { label: 'الشركات المستوردة', one: 'شركة مستوردة', prefix: 'IMP', icon: 'building' },
  transporters: { label: 'شركات النقل', one: 'شركة نقل', prefix: 'TRN', icon: 'truck' },
  drivers: { label: 'السائقون المعتمدون', one: 'سائق معتمد', prefix: 'DRV', icon: 'id' },
  vehicles: { label: 'المركبات المسجلة', one: 'مركبة', prefix: 'VH', icon: 'truck' },
  warehouses: { label: 'المخازن', one: 'مخزن', prefix: 'WH', icon: 'warehouse' },
  recipients: { label: 'المستلمون النهائيون', one: 'مستلم نهائي', prefix: 'RCP', icon: 'pkgcheck' }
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
    placeholder: options.ph ?? (type === 'select' ? 'اختر…' : ''),
  };
}

function fld(form, key, label, type = 'text', o: FieldOptions = {}) {
  const v = (S.ui.forms[form] || {})[key] ?? ''; const err = (S.ui.errors[form] || {})[key]; const id = `f-${form}-${key}`;
  let ctl;
  if (type === 'select') ctl = `<select id="${id}" data-f="${form}.${key}" ${o.r ? 'data-r="1"' : ''}><option value="">${o.ph || 'اختر…'}</option>${(o.options || []).map(([val, lab]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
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
  const nav = NAV.filter(([g, items]) => items.some(it => can(it))).map(([g, items]) => `<div class="nav-g"><small>${g}</small>${items.filter(it => can(it)).map(it => { const ok = can(it); const n = it === 'incident' && crit ? `<span class="n">${crit}</span>` : it === 'customs' && ok ? (() => { const c = S.shipments.filter(s => s.status === 'pending_customs').length; return c ? `<span class="n" style="background:#2F6FD6">${c}</span>` : ''; })() : ''; return `<button class="nav-i ${v === it ? 'on' : ''} ${ok ? '' : 'nav-lock'}" data-a="go" data-x="${it}" ${v === it ? 'aria-current="page"' : ''}>${ic(VIEWS[it][2], 18)}<span>${NAV_LABEL[it]}</span>${ok ? n : `<span class="lk" title="غير متاح لهذا الدور">${ic('lock', 14)}</span>`}</button>`; }).join('')}</div>`).join('');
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
    arrowLIcon: ({ name: 'arrowR', size: 16 }),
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
    sDemoActive: toText(S.demo.active ? "" : `<button class="btn btn-demo" data-a="demo-start">${ic('play', 14)}<span>بدء العرض التجريبي</span></button>`)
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
  ['flask', 'السجل الوطني للمواد والجهات', 'تسجيل المواد بأرقام UN وفئات الخطر، مع الجهات والتراخيص وتواريخ انتهائها في مكان واحد.'],
  ['qr', 'هوية رقمية بـ QR Code', 'لكل شحنة وسائق ومركبة ومخزن رمز تحقق فريد يُمسح عند كل نقطة تسليم وتفتيش.'],
  ['shield', 'تحقق جمركي فوري', 'مراجعة التراخيص والتصاريح آليًا قبل اعتماد طلب النقل وإصدار التصريح الإلكتروني.'],
  ['route', 'مسارات ونقاط تفتيش إلكترونية', 'مسار معتمد لكل رحلة مع نقاط تحقق على الطريق ووقت وصول متوقع.'],
  ['truck', 'تتبع GPS وكشف الانحراف', 'متابعة موقع الشاحنة وسرعتها والتزامها بالمسار، مع تنبيهات فورية عند أي مخالفة.'],
  ['spark', 'AI Agent لبلاغات الحوادث', 'تحليل أولي للبلاغ واقتراح مستوى التصعيد والجهات المعنية، مع مراجعة بشرية إلزامية.'],
  ['warehouse', 'المخزون والتسليم النهائي', 'تحديث المخزون تلقائيًا عند الاستلام والصرف، وتوقيع إلكتروني عند التسليم للمستلم.'],
  ['waves', 'تحليل الأثر البيئي', 'توثيق عمليات المشتتات النفطية ومقارنة نتائجها لدعم قرار المختصين لا لاستبداله.']
];
const FLOW = [['filePlus', 'التسجيل', 'صاحب الشحنة'], ['shield', 'التحقق الجمركي', 'الجمارك'], ['route', 'اعتماد المسار', 'شركة النقل'], ['truck', 'النقل والتتبع', 'السائق'], ['warehouse', 'الاستلام في المخزن', 'مسؤول المخزن'], ['pkgcheck', 'التسليم النهائي', 'المستلم النهائي'], ['report', 'التقارير والتدقيق', 'الجهات الرقابية']];
function heroPanel() {
  const cps = [0, .27, .55, .8, 1];
  return `<div class="hp" aria-label="معاينة من المنصة"><div class="hp-h">${badge('قيد النقل', 'blue')}<bdi class="mono" style="font-weight:600">CT-2026-0427</bdi><span class="muted small" style="margin-inline-start:auto">تحديث محاكى كل 30 ثانية</span></div>
  <div class="hp-b">
    <div class="hp-ship">${hz('8', true)}${unp('80', '1789', true)}<div><b>حمض الهيدروكلوريك 33%</b><small>8,000 كغ · صهريج <bdi class="mono">VH-4102</bdi></small></div></div>
    <div class="hp-route"><div class="hp-line"><i></i>${cps.map(p => `<span class="hp-cp ${p <= .55 ? 'd' : ''}" style="right:${p * 100}%"></span>`).join('')}<span class="hp-truck" style="right:58%">${ic('truck', 15)}</span></div>
      <div class="hp-labels"><span>ميناء صحار</span><span>الخابورة</span><span>المصنعة</span><span>بركاء</span><span>الرسيل</span></div></div>
    <div class="hp-stats"><div><small>السرعة</small><b>78 <small>كم/س</small></b></div><div><small>ETA</small><b>1 س 04 د</b></div><div><small>الالتزام بالمسار</small><b style="color:var(--teal-ink)">ملتزم</b></div></div>
    <div class="hp-verify">${ic('shield', 18)} تحقق QR عند EC-03 · تصريح نقل إلكتروني ساري</div>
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
    arrowLIcon: ({ name: 'arrowR', size: 16 }),
    arrowLIcon2: ({ name: 'arrowR', size: 16 }),
    heading: ({ title: 'اختر دورك في المنصة', description: 'لكل دور لوحة وصلاحيات وإجراءات مختلفة. التبديل فوري ودون تسجيل دخول لأغراض العرض فقط، ولا يمثل نظام مصادقة حقيقيًا.', actions: '' }),
    roles: ROLE_LIST.map(k => [k, ROLES[k]] as const).map(([k, r], i) => ({ buttonPickRoleClass: "rcard " + toText(k === S.role ? 'on' : ''), buttonPickRoleDataX: toText(k), icon: ({ name: r.icon, size: 22 }), i1: toText(i + 1), rTag: toText(r.tag), rName: toText(r.name), rDesc: toText(r.desc), rPermsRows: r.perms.map(p => ({ checkIcon: ({ name: 'check', size: 14 }), p: toText(p) })), arrowRIcon: ({ name: 'arrowL', size: 16 }) })),
    simNote: toText(simNote('الصلاحيات هنا محاكاة توضيحية لمبدأ الوصول حسب الدور (Role-Based Access). في المنصة الفعلية يتم الربط مع أنظمة الهوية الرقمية المعتمدة.'))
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
    ['إجمالي الشحنات', sh.length, '', 'pkg', 'blue', 'reports', 'كل الشحنات المسجلة في النموذج'],
    ['الشحنات قيد النقل', inT, '', 'truck', 'blue', 'tracking', 'على الطريق الآن'],
    ['الشحنات المكتملة', done, '', 'check', 'ok', 'warehouse', 'مستلمة في المخازن'],
    ['الشحنات المتأخرة', late, '', 'clock', late ? 'warn' : 'ok', 'tracking', 'تجاوزت الوقت المتوقع'],
    ['التنبيهات النشطة', al.length, '', 'bell', crit ? 'crit' : 'warn', 'alerts', crit ? `${crit} حرجة` : 'لا توجد تنبيهات حرجة'],
    ['شحنات عالية الخطورة', sh.filter(s => s.trip && MOVING.includes(s.status) && ['high', 'crit'].includes(shipRisk(s).lv)).length, '', 'alert', sh.some(s => s.trip && MOVING.includes(s.status) && ['high', 'crit'].includes(shipRisk(s).lv)) ? 'crit' : 'ok', 'agent', 'بتقييم AI Safety Agent'],
    ['المخزون الحالي', (stock / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }), 'طن', 'warehouse', 'blue', 'warehouse', `في ${S.reg.warehouses.length} مخازن`],
    ['نسبة الالتزام بالمسارات', comp, '%', 'route', comp >= 90 ? 'ok' : 'warn', 'reports', `${dev} من ${trips.length} رحلات سُجّل بها انحراف`]
  ];
}
function roleTasks() {
  const c = st => S.shipments.filter(s => st.includes(s.status)).length;
  const dl = st => S.deliveries.filter(d => st.includes(d.status)).length;
  switch (S.role) {
    case 'admin': return [['تنبيهات نشطة', allAlerts().filter(a => a.active).length, 'alerts', 'warn'], ['شحنات على الطريق', c(MOVING), 'tracking', 'blue'], ['حالة التكامل', '!', 'system', 'info']];
    case 'regulator': return [['طلبات بانتظار الاعتماد', c(['pending_customs']), 'customs', 'info'], ['بلاغات بانتظار التصعيد', S.incidents.filter(i => i.status === 'analysed').length, 'incident', 'crit'], ['عمليات بيئية مخططة', S.env.filter(o => o.status === 'مخططة').length, 'environment', 'blue']];
    case 'owner': return [['شحنات تتطلب تعديلًا', c(['needs_edit']), 'new-shipment', 'warn'], ['بانتظار مراجعة الجمارك', c(['pending_customs']), 'new-shipment', 'info'], ['أوامر تسليم قائمة', dl(['scheduled', 'out']), 'delivery', 'blue']];
    case 'customs': return [['طلبات بانتظار المراجعة', c(['pending_customs']), 'customs', 'info'], ['طلبات أُعيدت للتعديل', c(['needs_edit']), 'customs', 'warn'], ['تصاريح سارية', c(['approved', ...MOVING]), 'tracking', 'ok']];
    case 'transport': return [['رحلات جاهزة للبدء', c(['approved']), 'route', 'ok'], ['رحلات جارية', c(MOVING), 'tracking', 'blue'], ['تنبيهات على الأسطول', S.alerts.filter(a => a.active && String(a.ref).startsWith('CT-')).length, 'tracking', 'warn']];
    case 'driver': return [['رحلات جارية', c(MOVING), 'tracking', 'blue'], ['رحلات بانتظار البدء', c(['approved']), 'route', 'ok'], ['الإبلاغ عن حادث', '!', 'incident', 'crit']];
    case 'warehouse': return [['شحنات بانتظار الاستلام', c(['arrived']), 'warehouse', 'warn'], ['شحنات في الطريق', c(MOVING), 'warehouse', 'blue'], ['أوامر بانتظار الصرف', dl(['scheduled']), 'warehouse', 'info']];
    case 'recipient': return [['تسليمات بانتظار التأكيد', dl(['scheduled', 'out']), 'delivery', 'info'], ['تسليمات مكتملة', dl(['delivered']), 'delivery', 'ok']];
    case 'env': return [['عمليات مخططة', S.env.filter(o => o.status === 'مخططة').length, 'environment', 'info'], ['بلاغات ذات أثر بيئي', S.incidents.filter(i => i.flags && i.flags.leak).length, 'incident', 'warn'], ['سجلات العمليات', S.env.length, 'environment', 'blue']];
    case 'safety': return [['تنبيهات حرجة نشطة', S.alerts.filter(a => a.active && a.level === 'critical').length, 'incident', 'crit'], ['بلاغات بانتظار التصعيد', S.incidents.filter(i => i.status === 'analysed').length, 'incident', 'warn'], ['شحنات على الطريق', c(MOVING), 'tracking', 'blue']];
  }
  return [];
}
function alertItem(a) {
  const icn = a.level === 'critical' ? 'alert' : a.level === 'warning' ? 'clock' : 'info';
  return `<button class="aitem l-${a.level} ${a.active ? '' : 'res'} ${S.ui.hlAlert === a.id ? 'hl' : ''}" data-a="alert" data-x="${a.id}"><span class="a-ic">${ic(icn, 17)}</span><span style="flex:1;min-width:0"><b>${esc(a.title)}</b><p>${esc(a.desc)}</p><time>${fmtD(a.ts)}${a.active ? '' : ' · تمت المعالجة'}</time></span></button>`;
}
function shipRow(s, hl = false) {
  const c = R.chem(s.chemId);
  return `<tr class="click ${hl === s.id ? 'hl' : ''}" data-a="ship" data-x="${s.id}"><td class="nowrap">${bid(s.id)}</td><td><div class="row" style="gap:8px">${hz(c.cls)}<div><div class="cellmain">${esc(c.name)}</div><div class="cellsub">UN ${bid(c.un)}</div></div></div></td><td class="nowrap num">${kg(s.qty)}</td><td><div class="cellmain">${esc(R.wh(s.whId).name)}</div><div class="cellsub">${esc(R.imp(s.impId).name)}</div></td><td>${stBadge(s.status)}</td><td class="nowrap cellsub">${fmtD(s.createdAt)}</td></tr>`;
}
const SHIP_TH = '<thead><tr><th>رقم الشحنة</th><th>المادة</th><th>الكمية</th><th>الوجهة / المستورد</th><th>الحالة</th><th>تاريخ التسجيل</th></tr></thead>';
function viewDashboard() {
  const r = ROLES[S.role];
  const tasks = roleTasks();
  const al = allAlerts().slice(0, 7);
  const f = S.ui.dashFilter;
  const list = [...S.shipments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(s => f === 'all' || (f === 'moving' ? MOVING.includes(s.status) : s.status === f)).slice(0, 8);
  const counts = {}; S.shipments.forEach(s => counts[s.status] = (counts[s.status] || 0) + 1);
  const QUICK = [['lookup', 'البحث عن شحنة', 'search'], ['new-shipment', 'تسجيل شحنة', 'filePlus'], ['customs', 'التحقق الجمركي', 'shield'], ['tracking', 'التتبع المباشر', 'truck'], ['incident', 'بلاغ حادث', 'siren'], ['warehouse', 'المخزن', 'warehouse'], ['reports', 'التقارير', 'report']];
  return ({
    kind: "dashboard" as const,
    icon: ({ name: r.icon, size: 22 }),
    rName: toText(r.name),
    rDesc: toText(r.desc),
    tasksRows: tasks.map(t => ({ buttonGoClass: "task t-" + toText(t[3]), buttonGoDataX: toText(t[2]), t1: toText(t[1]), t0: toText(t[0]), chevRIcon: ({ name: 'chevL', size: 14 }) })),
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
    fAll: toText(f === 'all' ? 'آخر 8 شحنات' : 'مصفاة: ' + (ST[f] ? ST[f][0] : '')),
    chevRIcon: ({ name: 'chevL', size: 14 }),
    shipTh: toText(SHIP_TH),
    list: toText(list.map(s => shipRow(s)).join('') || '<tr><td colspan="6" class="empty">لا توجد شحنات بهذه الحالة</td></tr>'),
    sAlertsFilterAAActive: toText(S.alerts.filter(a => a.active).length),
    alList: toText(al.map(alertItem).join(''))
  });
}

/* ---------- shipment detail modal ---------- */
function shipTimeline(id) {
  const acts = S.acts.filter(a => a.ref === id || (getShip(id) && getShip(id).incidentId && a.ref === getShip(id).incidentId)).sort((a, b) => a.ts.localeCompare(b.ts));
  const tone = a => a.type === 'alert' || a.type === 'incident' ? (/احتواء|إغلاق|عودة/.test(a.text) ? 'ok' : 'crit') : a.type === 'warehouse' || /اعتماد/.test(a.text) ? 'ok' : '';
  return `<ol class="tl">${acts.map(a => `<li class="${tone(a)}"><b>${esc(a.text)}</b><time>${fmtD(a.ts)}</time> <span class="who">· ${ROLES[a.role] ? ROLES[a.role].name : ''}</span></li>`).join('') || '<li>لا توجد أحداث</li>'}</ol>`;
}
function shipDl(s) {
  const c = R.chem(s.chemId), d = R.drv(s.drvId), v = R.veh(s.vehId);
  return `<dl class="dl">
    <div><dt>المادة</dt><dd>${esc(c.name)}<small>${esc(c.en)} · فئة ${c.cls} · مجموعة تعبئة ${c.pg}</small></dd></div>
    <div><dt>UN Number / الكمية</dt><dd>UN ${bid(c.un)} · ${kg(s.qty)}${s.receivedQty && s.receivedQty !== s.qty ? `<small>المستلم فعليًا: ${kg(s.receivedQty)}</small>` : ''}</dd></div>
    <div><dt>الشركة المستوردة</dt><dd>${esc(R.imp(s.impId).name)}<small>${bid(s.impId)}</small></dd></div>
    <div><dt>شركة النقل</dt><dd>${esc(R.trn(s.trnId).name)}<small>${bid(s.trnId)}</small></dd></div>
    <div><dt>السائق</dt><dd>${esc(d.name)}<small>${bid(d.id)} · شهادة ${bid(d.cert)}</small></dd></div>
    <div><dt>المركبة</dt><dd>${esc(v.type)}<small>${bid(v.id)} · لوحة ${esc(v.plate)}</small></dd></div>
    <div><dt>نقطة الانطلاق</dt><dd>${esc(s.origin)}</dd></div>
    <div><dt>المخزن المعتمد / الوجهة</dt><dd>${esc(R.wh(s.whId).name)}<small>${esc(s.dest)}</small></dd></div>
    <div><dt>المسار</dt><dd>${esc(ROUTES[s.route].name)}<small>${ROUTES[s.route].km} كم تقريبًا · ${ROUTES[s.route].cps.length} نقاط تفتيش</small></dd></div>
    <div><dt>تصريح النقل الإلكتروني</dt><dd>${s.permit ? `${bid(s.permit.no)}<small>صادر ${fmtD(s.permit.issued)} (محاكاة)</small>` : '<span class="muted">لم يصدر بعد</span>'}</dd></div>
  </dl>`;
}
function modalShip(id) {
  const s = getShip(id); if (!s) return '';
  const c = R.chem(s.chemId);
  const acts = [];
  if (['pending_customs', 'needs_edit'].includes(s.status)) acts.push(`<button class="btn btn-primary" data-a="open-customs" data-x="${id}">${ic('shield', 16)} فتح في التحقق الجمركي</button>`);
  if (s.status === 'approved') acts.push(`<button class="btn btn-primary" data-a="open-route" data-x="${id}">${ic('route', 16)} عرض المسار وبدء الرحلة</button>`);
  if (MOVING.includes(s.status)) acts.push(`<button class="btn btn-primary" data-a="open-track" data-x="${id}">${ic('truck', 16)} التتبع المباشر</button>`);
  if (s.incidentId) acts.push(`<button class="btn btn-crit-o" data-a="open-inc" data-x="${s.incidentId}">${ic('siren', 16)} عرض البلاغ ${s.incidentId}</button>`);
  if (s.status === 'arrived') acts.push(`<button class="btn btn-ok" data-a="open-wh" data-x="${s.whId}">${ic('warehouse', 16)} اعتماد الاستلام في المخزن</button>`);
  acts.push(`<button class="btn" data-a="ship-report" data-x="${id}">${ic('report', 16)} تقرير الشحنة</button>`);
  return modalWrap(`تفاصيل الشحنة <bdi class="mono">${id}</bdi>`, `
    <div class="ent-head">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div style="flex:1;min-width:180px"><h3>${esc(c.name)}</h3><div class="row-wrap" style="gap:8px;margin-top:4px">${stBadge(s.status)}<span class="badge b-sim">بيانات محاكاة</span></div></div>${qrBox(`CHEMTRACK|SHIP|${id}|DEMO`, id, 104)}</div>
    ${s.decision && s.decision.reason ? `<div class="notice ${s.status === 'rejected' ? 'crit' : 'warn'}">${ic('alert', 16)}<span><b>${s.status === 'rejected' ? 'سبب الرفض' : 'التعديل المطلوب'}:</b> ${esc(s.decision.reason)}</span></div>` : ''}
    ${shipDl(s)}
    <div><div class="sec-title">${ic('clock', 14)} سجل الأحداث</div>${shipTimeline(id)}</div>`, acts.join(''), 'lg');
}
function modalWrap(title, body, foot, size = '') {
  return `<div class="modal-back" data-a="modal-close-bg"><div class="modal ${size}" role="dialog" aria-modal="true"><div class="m-head"><h3>${title}</h3><button class="icon-btn" data-a="modal-close" aria-label="إغلاق">${ic('x')}</button></div><div class="m-body">${body}</div>${foot ? `<div class="m-foot">${foot}</div>` : ''}</div></div>`;
}

/* ---------- registry ---------- */
const REG_COLS = {
  chemicals: [['المعرّف', x => bid(x.id)], ['اسم المادة', x => `<div class="row" style="gap:8px">${hz(x.cls)}<div><div class="cellmain">${esc(x.name)}</div><div class="cellsub" dir="ltr" style="text-align:end">${esc(x.en)}</div></div></div>`], ['UN / Kemler', x => unp(x.kemler, x.un)], ['فئة الخطر', x => `فئة ${x.cls}`], ['مجموعة التعبئة', x => esc(x.pg)]],
  importers: [['المعرّف', x => bid(x.id)], ['الشركة', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.city)}</div>`], ['السجل التجاري', x => bid(x.cr)], ['الترخيص', x => bid(x.license)], ['الانتهاء', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['الحالة', x => licBadge(x.expiry)]],
  transporters: [['المعرّف', x => bid(x.id)], ['الشركة', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.city)}</div>`], ['الأسطول', x => `${x.fleet} مركبة`], ['الترخيص', x => bid(x.license)], ['الانتهاء', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['الحالة', x => licBadge(x.expiry)]],
  drivers: [['المعرّف', x => bid(x.id)], ['السائق', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(R.trn(x.trnId).name || '')}</div>`], ['شهادة نقل المواد الخطرة', x => bid(x.cert)], ['الانتهاء', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['الحالة', x => licBadge(x.expiry)]],
  vehicles: [['المعرّف', x => bid(x.id)], ['المركبة', x => `<div class="cellmain">${esc(x.type)}</div><div class="cellsub">لوحة ${esc(x.plate)}</div>`], ['شركة النقل', x => esc(R.trn(x.trnId).name || '')], ['جهاز GPS', x => bid(x.gps)], ['الفحص الفني', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['الحالة', x => licBadge(x.expiry)]],
  warehouses: [['المعرّف', x => bid(x.id)], ['المخزن', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.loc)}</div>`], ['الفئات المعتمدة', x => `<div class="row" style="gap:2px">${x.classes.map(c => hz(c)).join('')}</div>`], ['السعة', x => `${x.capacity} طن`], ['الانتهاء', x => `<div class="cellsub">${fmtD(x.expiry, false)}</div>`], ['الحالة', x => licBadge(x.expiry)]],
  recipients: [['المعرّف', x => bid(x.id)], ['المستلم', x => `<div class="cellmain">${esc(x.name)}</div><div class="cellsub">${esc(x.loc)}</div>`], ['المواد المفوّض بها', x => `<div class="cellsub">${x.permitted.map(p => esc(R.chem(p).name)).join('، ')}</div>`], ['الترخيص', x => bid(x.license)], ['الحالة', x => licBadge(x.expiry)]]
};
function viewRegistry() {
  const tab = S.ui.regTab, q = S.ui.regQ.trim(), fl = S.ui.regF; const all = S.reg[tab];
  const rows = all.filter(x => (!q || JSON.stringify(x).includes(q) || (tab === 'drivers' && R.trn(x.trnId).name.includes(q))) && (fl === 'all' || tab === 'chemicals' || licState(x.expiry) === fl));
  const cols = REG_COLS[tab];
  return ({
    kind: "registry" as const,
    heading: ({ title: 'السجل الوطني للمواد والجهات', description: 'مرجع موحّد للمواد الخطرة والجهات المرخّصة. لكل سجل معرّف فريد ورمز QR للتحقق الميداني.', actions: `<button class="btn btn-primary" data-a="add-ent">${ic('plus', 16)} إضافة ${ENT[tab].one}</button>` }),
    objectEntriesEntRows: Object.entries(ENT).map(([k, e]) => ({ buttonRegTabClass: "tab " + toText(k === tab ? 'on' : ''), buttonRegTabAriaSelected: toText(k === tab), buttonRegTabDataX: toText(k), icon: ({ name: e.icon, size: 15 }), eLabel: toText(e.label), sRegKLength: toText(S.reg[k].length) })),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.regQ),
    tabChemicalsSection: tab !== 'chemicals' ? ({ allAllValidValidSoonExpiring: [['all', 'الكل'], ['valid', 'ساري'], ['soon', 'قريب الانتهاء'], ['expired', 'منتهي']].map(([k, l]) => ({ buttonRegFClass: toText(fl === k ? 'on' : ''), buttonRegFDataX: toText(k), l: toText(l) })) }) : null,
    colsRows: cols.map(c => ({ c0: toText(c[0]) })),
    rows: toText(rows.map(x => `<tr class="click" data-a="ent" data-x="${tab}:${x.id}">${cols.map(c => `<td>${c[1](x)}</td>`).join('')}<td class="nowrap"><span class="linklike">${ic('qr', 15)} عرض</span></td></tr>`).join('') || `<tr><td colspan="${cols.length + 1}" class="empty">لا توجد سجلات مطابقة</td></tr>`),
    rowsLength: toText(rows.length),
    allLength: toText(all.length)
  });
}
const ENT_FIELDS = {
  chemicals: [['name', 'اسم المادة', 'text', 1], ['en', 'الاسم بالإنجليزية', 'text'], ['un', 'UN Number', 'text', 1], ['kemler', 'رقم تعريف الخطر (Kemler)', 'text'], ['cls', 'فئة الخطر', 'select', 1, ['2.3', '3', '5.1', '6.1', '8', '9']], ['pg', 'مجموعة التعبئة', 'select', 1, ['I', 'II', 'III']], ['storage', 'متطلبات التخزين', 'textarea', 1], ['transport', 'متطلبات النقل', 'textarea', 1], ['safety', 'تعليمات السلامة', 'textarea', 1]],
  importers: [['name', 'اسم الشركة', 'text', 1], ['cr', 'رقم السجل التجاري', 'text', 1], ['license', 'رقم ترخيص المواد الخطرة', 'text', 1], ['expiry', 'تاريخ انتهاء الترخيص', 'date', 1], ['city', 'المدينة', 'text'], ['contact', 'جهة الاتصال', 'text']],
  transporters: [['name', 'اسم الشركة', 'text', 1], ['license', 'رقم الترخيص', 'text', 1], ['expiry', 'تاريخ انتهاء الترخيص', 'date', 1], ['fleet', 'عدد المركبات', 'number'], ['city', 'المدينة', 'text']],
  drivers: [['name', 'اسم السائق', 'text', 1], ['trnId', 'شركة النقل', 'select', 1, 'transporters'], ['cert', 'رقم شهادة نقل المواد الخطرة', 'text', 1], ['expiry', 'تاريخ انتهاء الشهادة', 'date', 1], ['phone', 'رقم الهاتف', 'text']],
  vehicles: [['plate', 'رقم اللوحة', 'text', 1], ['type', 'نوع المركبة', 'text', 1], ['trnId', 'شركة النقل', 'select', 1, 'transporters'], ['capacity', 'السعة', 'text'], ['expiry', 'تاريخ انتهاء الفحص الفني', 'date', 1], ['gps', 'رقم جهاز GPS', 'text']],
  warehouses: [['name', 'اسم المخزن', 'text', 1], ['loc', 'الموقع', 'text', 1], ['capacity', 'السعة (طن)', 'number'], ['license', 'رقم الترخيص', 'text', 1], ['expiry', 'تاريخ انتهاء الترخيص', 'date', 1]],
  recipients: [['name', 'اسم الجهة', 'text', 1], ['loc', 'الموقع', 'text', 1], ['license', 'رقم ترخيص الاستخدام', 'text', 1], ['expiry', 'تاريخ انتهاء الترخيص', 'date', 1], ['rep', 'الممثل المفوّض بالاستلام', 'text']]
};
function modalAddEnt() {
  const tab = S.ui.regTab; const F = ENT_FIELDS[tab];
  return modalWrap(`إضافة ${ENT[tab].one}`, `<div class="fgrid">${F.map(([k, l, t, req, o]) => fld('ent', k, l, t, { req: !!req, cls: t === 'textarea' ? 'full' : '', options: t === 'select' ? (typeof o === 'string' ? opts(S.reg[o]) : o.map(x => [x, x])) : undefined }))}</div>${simNote('سيتم توليد معرّف فريد ورمز QR تلقائيًا. يُحفظ السجل في هذا المتصفح فقط.')}`,
    `<button class="btn btn-primary" data-a="save-ent">${ic('check', 16)} حفظ السجل</button><button class="btn" data-a="modal-close">إلغاء</button>`, 'lg');
}
function modalEnt(key) {
  const [tab, id] = key.split(':'); const x = S.reg[tab].find(e => e.id === id); if (!x) return '';
  const F = ENT_FIELDS[tab];
  const val = (k, t) => { const v = x[k]; if (t === 'date') return `${fmtD(v, false)} ${licBadge(v)}`; if (k === 'trnId') return esc(R.trn(v).name); return esc(v ?? '—'); };
  let extra = '';
  if (tab === 'warehouses') extra = `<div><dt>الفئات المعتمدة</dt><dd><div class="row" style="gap:4px">${x.classes.map(c => hz(c)).join('')}</div></dd></div>`;
  if (tab === 'recipients') extra = `<div style="grid-column:1/-1"><dt>المواد المفوّض بها</dt><dd>${x.permitted.map(p => esc(R.chem(p).name)).join('، ')}</dd></div>`;
  const related = tab === 'chemicals' ? S.shipments.filter(s => s.chemId === id) : tab === 'drivers' ? S.shipments.filter(s => s.drvId === id) : tab === 'vehicles' ? S.shipments.filter(s => s.vehId === id) : tab === 'importers' ? S.shipments.filter(s => s.impId === id) : tab === 'transporters' ? S.shipments.filter(s => s.trnId === id) : tab === 'warehouses' ? S.shipments.filter(s => s.whId === id) : [];
  return modalWrap(`${ENT[tab].one}: <bdi class="mono">${id}</bdi>`, `
    <div class="ent-head">${tab === 'chemicals' ? hz(x.cls, true) + unp(x.kemler, x.un, true) : `<span class="role-ic" style="background:var(--blue-soft);color:var(--blue-ink);width:52px;height:52px;border-radius:12px;display:grid;place-items:center">${ic(ENT[tab].icon, 26)}</span>`}<div style="flex:1;min-width:180px"><h3>${esc(x.name || x.type || x.plate)}</h3><div class="row-wrap" style="gap:8px;margin-top:4px">${x.expiry ? licBadge(x.expiry) : badge('مسجّلة', 'ok')}<span class="badge b-sim">سجل خيالي</span></div></div>${qrBox(`CHEMTRACK|${ENT[tab].prefix}|${id}|DEMO`, id, 104)}</div>
    <dl class="dl">${F.map(([k, l, t]) => `<div style="${t === 'textarea' ? 'grid-column:1/-1' : ''}"><dt>${l}</dt><dd>${val(k, t)}</dd></div>`).join('')}${extra}</dl>
    ${related.length ? `<div><div class="sec-title">${ic('pkg', 14)} شحنات مرتبطة (${related.length})</div><div class="tbl-wrap"><table class="tbl"><tbody>${related.slice(0, 6).map(s => `<tr class="click" data-a="ship" data-x="${s.id}"><td>${bid(s.id)}</td><td>${esc(R.chem(s.chemId).name)}</td><td class="num">${kg(s.qty)}</td><td>${stBadge(s.status)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`, '', 'lg');
}

/* ---------- new shipment ---------- */
const DEMO_SHIP = { chemId: 'CHM-001', qty: '24000', impId: 'IMP-101', whId: 'WH-01', trnId: 'TRN-201', vehId: 'VH-3317', drvId: 'DRV-2041', origin: 'ميناء صحار' };
function viewNewShipment() {
  const f = initForm('ship', { origin: 'ميناء صحار' });
  const c = f.chemId ? R.chem(f.chemId) : null; const w = f.whId ? R.wh(f.whId) : null;
  const vehs = S.reg.vehicles.filter(v => !f.trnId || v.trnId === f.trnId); const drvs = S.reg.drivers.filter(v => !f.trnId || v.trnId === f.trnId);
  const created = S.ui.created && getShip(S.ui.created);
  const q = S.ui.shipQ.trim();
  const list = [...S.shipments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter(s => !q || (s.id + R.chem(s.chemId).name + R.imp(s.impId).name + (ST[s.status] || [''])[0]).includes(q));
  const editList = S.shipments.filter(s => s.status === 'needs_edit');
  return ({
    kind: "new-shipment" as const,
    heading: ({ title: 'تسجيل شحنة وإنشاء طلب نقل', description: 'يملأ صاحب الشحنة (Main Source) بيانات المادة والجهات، فيتحقق النظام من التوافق ويرسل الطلب إلى الجمارك مع رمز QR فريد.', actions: `<button class="btn" data-a="prefill-ship">${ic('spark', 16)} تعبئة ببيانات تجريبية</button>` }),
    createdSection: created ? ({ qrBox: toText(qrBox(`CHEMTRACK|SHIP|${created.id}|DEMO`, created.id, 120)), checkIcon: ({ name: 'check', size: 20 }), bid: toText(bid(created.id)), rChemCreatedChemIdName: toText(R.chem(created.chemId).name), kg: toText(kg(created.qty)), createdOrigin: toText(created.origin), rWhCreatedWhIdName: toText(R.wh(created.whId).name), stBadge: toText(stBadge(created.status)), buttonShipDataX: toText(created.id), eyeIcon: ({ name: 'eye', size: 16 }), buttonOpenCustomsDataX: toText(created.id), shieldIcon: ({ name: 'shield', size: 16 }) }) : null,
    editListLengthSection: editList.length ? ({ alertIcon: ({ name: 'alert', size: 16 }), editListLength: toText(editList.length), editListList: toText(editList.map(s => `<button class="linklike" data-a="ship" data-x="${s.id}">${s.id}</button> — ${esc(s.decision.reason)}`).join(' · ')) }) : null,
    flaskIcon: ({ name: 'flask', size: 16 }),
    shipIdField: fieldModel('ship', 'id', 'رقم الشحنة (Shipment ID)', 'ro', { html: `${bid(nextShipId())} <span class="muted small">يُولَّد تلقائيًا</span>` }),
    shipChemIdField: fieldModel('ship', 'chemId', 'المادة الكيميائية', 'select', { req: 1, r: 1, options: opts(S.reg.chemicals, x => `${x.name} (UN ${x.un})`) }),
    shipUnField: fieldModel('ship', 'un', 'UN Number', 'ro', { html: c ? `${unp(c.kemler, c.un)} ${hz(c.cls)} <span class="small">فئة ${c.cls} · مجموعة ${c.pg}</span>` : '<span class="muted">يُعبّأ تلقائيًا من السجل</span>' }),
    shipQtyField: fieldModel('ship', 'qty', 'الكمية (كغ)', 'number', { req: 1, min: 1, ph: 'مثال: 24000', dir: 'ltr' }),
    usersIcon: ({ name: 'users', size: 16 }),
    shipImpIdField: fieldModel('ship', 'impId', 'الشركة المستوردة', 'select', { req: 1, options: opts(S.reg.importers) }),
    shipWhIdField: fieldModel('ship', 'whId', 'المخزن المعتمد', 'select', { req: 1, r: 1, options: opts(S.reg.warehouses, x => `${x.name} — فئات ${x.classes.join('، ')}`) }),
    shipTrnIdField: fieldModel('ship', 'trnId', 'شركة النقل', 'select', { req: 1, r: 1, options: opts(S.reg.transporters) }),
    shipVehIdField: fieldModel('ship', 'vehId', 'المركبة', 'select', { req: 1, options: vehs.map(v => [v.id, `${v.id} — ${v.type}`]), ph: f.trnId ? 'اختر…' : 'اختر شركة النقل أولًا' }),
    shipDrvIdField: fieldModel('ship', 'drvId', 'السائق', 'select', { req: 1, options: drvs.map(v => [v.id, `${v.name} — ${v.id}`]), ph: f.trnId ? 'اختر…' : 'اختر شركة النقل أولًا' }),
    routeIcon: ({ name: 'route', size: 16 }),
    shipOriginField: fieldModel('ship', 'origin', 'نقطة الانطلاق', 'select', { req: 1, options: [['ميناء صحار', 'ميناء صحار'], ['منطقة صحار الحرة', 'منطقة صحار الحرة']] }),
    shipDestField: fieldModel('ship', 'dest', 'الوجهة', 'ro', { html: w ? `${esc(w.loc)}` : '<span class="muted">تُحدَّد من المخزن المعتمد</span>' }),
    sendIcon: ({ name: 'send', size: 16 }),
    c: toText(c ? `<div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b>${esc(c.name)}</b><div class="small muted">${f.qty ? kg(f.qty) : 'الكمية غير محددة'}</div></div></div><div class="small"><b>متطلبات النقل:</b> ${esc(c.transport)}</div><div class="small"><b>تعليمات السلامة:</b> ${esc(c.safety)}</div>` : '<p class="muted small">اختر المادة لعرض متطلبات النقل والسلامة من السجل الوطني.</p>'),
    wSection: w ? ({ routesWRouteName: toText(ROUTES[w.route].name), routesWRouteKm: toText(ROUTES[w.route].km) }) : null,
    qrSvg: toText(qrSvg('CHEMTRACK|PENDING', 84)),
    simNote: toText(simNote('يتحقق النموذج من الحقول الإلزامية، وتوافق فئة الخطر مع المخزن، وتبعية السائق والمركبة لشركة النقل.')),
    sShipmentsLength: toText(S.shipments.length),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.shipQ),
    shipTh: toText(SHIP_TH),
    list: toText(list.map(s => shipRow(s, S.ui.created)).join('') || '<tr><td colspan="6" class="empty">لا توجد نتائج</td></tr>')
  });
}

/* ---------- customs ---------- */
function scannerBox(scanning, label, act, id) {
  return `<div class="scanner">${scanning ? `<div class="scan-frame"><span class="qr-ghost">${ic('qr', 90)}</span><span class="scan-line"></span></div><p>جارٍ قراءة رمز QR والتحقق من السجل الوطني…</p><span class="scan-id">${esc(id || '')}</span>` : `<div class="scan-frame"><span class="qr-ghost">${ic('qr', 90)}</span></div><p>${label}</p><button class="btn btn-primary btn-lg" data-a="${act}" data-x="${esc(id || '')}">${ic('qr', 18)} ${act === 'scan-customs' ? 'مسح رمز QR' : act === 'scan-truck' ? 'مسح QR الخاص بالشاحنة' : 'مسح QR المستلم'}</button><span class="scan-id">محاكاة كاميرا — لا يتم الوصول إلى كاميرا الجهاز</span>`}</div>`;
}
function viewCustoms() {
  const queue = S.shipments.filter(s => ['pending_customs', 'needs_edit'].includes(s.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const done = S.shipments.filter(s => s.decision && !['pending_customs', 'needs_edit'].includes(s.status)).sort((a, b) => b.decision.ts.localeCompare(a.decision.ts)).slice(0, 5);
  let sel = S.ui.customsSel ? getShip(S.ui.customsSel) : null; if (!sel) sel = queue[0];
  const scanning = S.ui.scanning === 'customs'; const scanned = sel && S.ui.scanned[sel.id];
  let main = '';
  if (!sel) main = `<div class="card"><div class="empty">${ic('check', 26)}<p>لا توجد طلبات بانتظار المراجعة.</p></div></div>`;
  else {
    const c = R.chem(sel.chemId), d = R.drv(sel.drvId), v = R.veh(sel.vehId), ch = checksFor(sel);
    const fails = ch.filter(x => x.st === 'fail').length, warns = ch.filter(x => x.st === 'warn').length;
    const decided = !['pending_customs', 'needs_edit'].includes(sel.status);
    main = `<div class="card"><div class="card-h"><div class="row-wrap" style="gap:10px"><h3>طلب النقل ${bid(sel.id)}</h3>${stBadge(sel.status)}</div><span class="sub">مقدّم ${fmtD(sel.createdAt)} · ${esc(R.imp(sel.impId).name)}</span></div>
    <div class="card-b stack">
      ${!scanned ? scannerBox(scanning, `امسح رمز QR الخاص بالسائق ${esc(d.name)} أو مندوب الشركة لعرض بيانات التحقق`, 'scan-customs', sel.id) : `
      <div class="scanned-ok">${qrSvg(`CHEMTRACK|DRV|${d.id}|${sel.id}`, 54)}<div style="flex:1;min-width:200px"><b>تمت قراءة الرمز بنجاح</b><div class="small">رمز السائق ${bid(d.id)} مرتبط بطلب النقل ${bid(sel.id)} — ${fmtT(nowIso())}</div></div><button class="btn btn-sm" data-a="rescan" data-x="${sel.id}">${ic('refresh', 14)} إعادة المسح</button></div>
      <div class="grid g2">
        <div class="stack-s"><div class="sec-title">${ic('flask', 14)} المادة والكمية</div><div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b>${esc(c.name)}</b><div class="small muted">UN ${bid(c.un)} · فئة ${c.cls} · ${kg(sel.qty)}</div></div></div></div>
        <dl class="dl one"><div><dt>الشركة المستوردة</dt><dd>${esc(R.imp(sel.impId).name)}<small>ترخيص ${bid(R.imp(sel.impId).license)}</small></dd></div></dl>
      </div>
      <dl class="dl three">
        <div><dt>شركة النقل</dt><dd>${esc(R.trn(sel.trnId).name)}<small>${bid(R.trn(sel.trnId).license)}</small></dd></div>
        <div><dt>هوية السائق</dt><dd>${esc(d.name)}<small>${bid(d.id)} · ${esc(d.phone)}</small></dd></div>
        <div><dt>المركبة</dt><dd>${esc(v.type)}<small>${bid(v.id)} · لوحة ${esc(v.plate)}</small></dd></div>
        <div><dt>المخزن المعتمد</dt><dd>${esc(R.wh(sel.whId).name)}<small>${esc(R.wh(sel.whId).loc)}</small></dd></div>
        <div><dt>نقطة الانطلاق</dt><dd>${esc(sel.origin)}</dd></div>
        <div><dt>التصريح</dt><dd>${sel.permit ? bid(sel.permit.no) : '<span class="muted">يصدر بعد الاعتماد</span>'}</dd></div>
      </dl>
      <div><div class="sec-title">${ic('shield', 14)} نتائج التحقق من التراخيص والتصاريح</div><ul class="cklist">${ch.map(x => `<li class="${x.st}"><span class="ck">${ic(x.st === 'ok' ? 'check' : x.st === 'warn' ? 'clock' : 'x', 13)}</span><span>${x.label}</span><span class="why">${x.why}</span></li>`).join('')}</ul></div>
      ${fails ? `<div class="notice crit">${ic('alert', 16)}<span><b>${fails} بنود غير مستوفاة.</b> لا يمكن الاعتماد قبل معالجتها — يُقترح «طلب تعديل».</span></div>` : warns ? `<div class="notice warn">${ic('clock', 16)}<span>${warns} بنود قريبة الانتهاء. يمكن الاعتماد مع التنبيه بالتجديد.</span></div>` : `<div class="notice ok">${ic('check', 16)}<span>جميع البنود مستوفاة.</span></div>`}
      ${decided ? `<div class="notice ${sel.status === 'rejected' ? 'crit' : 'ok'}">${ic(sel.status === 'rejected' ? 'x' : 'check', 16)}<span>${sel.status === 'rejected' ? 'تم رفض الطلب.' : `تم الاعتماد وإصدار التصريح ${bid(sel.permit.no)}، وتفعيل المسار المعتمد.`}</span>${sel.permit ? `<button class="btn btn-sm" style="margin-inline-start:auto" data-a="permit" data-x="${sel.id}">عرض التصريح</button>` : ''}</div>` : ''}
      `}
    </div>
    ${scanned && !decided ? `<div class="card-f"><button class="btn btn-ok btn-lg" data-a="approve" data-x="${sel.id}" ${fails ? 'disabled' : ''}>${ic('check', 17)} اعتماد</button><button class="btn btn-warn btn-lg" data-a="ask-edit" data-x="${sel.id}">${ic('pen', 16)} طلب تعديل</button><button class="btn btn-crit-o btn-lg" data-a="ask-reject" data-x="${sel.id}">${ic('x', 16)} رفض</button><span class="small muted" style="margin-inline-start:auto">قرارات جمركية محاكاة وليست موافقات حكومية فعلية</span></div>` : ''}
    </div>`;
  }
  return ({
    kind: "customs" as const,
    heading: ({ title: 'التحقق الجمركي', description: 'يمسح موظف الجمارك رمز QR الخاص بالسائق أو المندوب، فتظهر بيانات الشحنة ونتائج التحقق من التراخيص في شاشة واحدة.', actions: '' }),
    queueLength: toText(queue.length),
    queue: toText(queue.map(s => `<button class="qitem ${sel && sel.id === s.id ? 'on' : ''}" data-a="customs-sel" data-x="${s.id}"><span class="qt">${bid(s.id)}${stBadge(s.status)}</span><span class="small">${esc(R.chem(s.chemId).name)} · ${kg(s.qty)}</span><small>${esc(R.imp(s.impId).name)} · ${fmtD(s.createdAt)}</small></button>`).join('') || '<div class="empty small">لا توجد طلبات</div>'),
    done: toText(done.map(s => `<button class="qitem ${sel && sel.id === s.id ? 'on' : ''}" data-a="customs-sel" data-x="${s.id}"><span class="qt">${bid(s.id)}${stBadge(s.status)}</span><small>${fmtD(s.decision.ts)}</small></button>`).join('') || '<div class="empty small">لا توجد قرارات</div>'),
    main: toText(main)
  });
}
function modalPermit(id) {
  const s = getShip(id); if (!s || !s.permit) return ''; const c = R.chem(s.chemId); const r = ROUTES[s.route];
  return modalWrap('تصريح النقل الإلكتروني', `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · نموذج أولي</span></div><h2>تصريح نقل مواد خطرة إلكتروني</h2><div class="p-meta">رقم التصريح ${bid(s.permit.no)} · صادر ${fmtD(s.permit.issued)} · ساري حتى ${fmtD(s.permit.valid)}</div></div>${qrBox(`CHEMTRACK|PERMIT|${s.permit.no}|${id}|DEMO`, s.permit.no, 96)}</div>
    <span class="p-stamp">وثيقة محاكاة — غير صالحة للاستخدام الفعلي</span>
    <h4>بيانات الشحنة</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>رقم الشحنة</th><td>${bid(id)}</td><th>المادة</th><td>${esc(c.name)}</td></tr><tr><th>UN Number</th><td>${bid(c.un)} (فئة ${c.cls})</td><th>الكمية</th><td>${kg(s.qty)}</td></tr><tr><th>المستورد</th><td>${esc(R.imp(s.impId).name)}</td><th>المخزن</th><td>${esc(R.wh(s.whId).name)}</td></tr><tr><th>الناقل</th><td>${esc(R.trn(s.trnId).name)}</td><th>السائق / المركبة</th><td>${esc(R.drv(s.drvId).name)} · ${bid(s.vehId)}</td></tr></tbody></table></div>
    <h4>المسار المعتمد ونقاط التفتيش</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>المسار</th><td colspan="3">${esc(r.name)} — ${esc(r.via)} — ${r.km} كم تقريبًا</td></tr>${r.cps.map(cp => `<tr><td>${bid(cp[2])}</td><td colspan="3">${esc(cp[1])}</td></tr>`).join('')}</tbody></table></div>
    <div class="p-foot">صدر هذا التصريح آليًا ضمن عرض توضيحي. لا يمثل موافقة حكومية فعلية.</div></div>`, `${printBtn()}<button class="btn btn-primary" data-a="open-route" data-x="${id}">${ic('route', 16)} عرض المسار المعتمد</button><button class="btn" data-a="modal-close">إغلاق</button>`, 'lg');
}
function modalReason(type, id) {
  const preset = type === 'reject' ? ['عدم تطابق الكمية المصرّح بها مع وثائق الاستيراد', 'المادة غير مدرجة في ترخيص المستورد', 'وثائق الشحنة غير مكتملة'] : ['تحديث شهادة السائق لنقل المواد الخطرة', 'تعيين مركبة سارية الفحص الفني', 'تصحيح الكمية لتطابق بوليصة الشحن'];
  initForm('reason', { text: preset[0] });
  return modalWrap(type === 'reject' ? `رفض طلب النقل ${id}` : `طلب تعديل على ${id}`, `<div class="chips">${preset.map(p => `<button class="chipbtn" data-a="reason-pick" data-x="${esc(p)}">${esc(p)}</button>`).join('')}</div>${fld('reason', 'text', type === 'reject' ? 'سبب الرفض' : 'التعديل المطلوب', 'textarea', { req: 1, rows: 3 })}${simNote('يُرسل القرار إلى صاحب الشحنة ويُسجَّل في سجل التدقيق.')}`,
    `<button class="btn ${type === 'reject' ? 'btn-crit' : 'btn-warn'}" data-a="${type === 'reject' ? 'do-reject' : 'do-edit'}" data-x="${id}">${type === 'reject' ? 'تأكيد الرفض' : 'إرسال طلب التعديل'}</button><button class="btn" data-a="modal-close">إلغاء</button>`);
}

/* ================= views: map, route, tracking, incident ================= */
const TOWNS = [['صحم', 170, 96], ['الخابورة', 222, 120], ['السويق', 282, 146], ['المصنعة', 330, 170], ['بركاء', 396, 194], ['السيب', 474, 206], ['مسقط', 560, 210], ['قريات', 640, 270], ['الرستاق', 268, 278], ['نزوى', 436, 392], ['عبري', 150, 380], ['الرسيل', 486, 270]];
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
  return `<svg class="map" viewBox="${vb.join(' ')}" role="img" aria-label="خريطة توضيحية للمسار ${esc(r.name)}">
    <rect x="-200" y="-200" width="1200" height="900" class="m-land"/>
    <path d="M170 248 C250 222 352 236 430 284 S596 326 676 326 L640 382 C560 384 470 354 398 332 S246 300 160 300 Z" class="m-mtn"/>
    <path d="${coast} L900 420 L900 -200 L-200 -200 L-200 36 Z" class="m-sea"/>
    <path d="${coast}" class="m-coast" stroke-width="${1.6 * k}" fill="none"/>
    <text x="520" y="120" class="m-sl" font-size="${15 * k}" text-anchor="middle">خليج عُمان</text>
    <text x="520" y="350" class="m-ml" font-size="${12 * k}" text-anchor="middle">جبال الحجر</text>
    ${Object.entries(ROUTES).filter(([id]) => id !== rid).map(([, x]) => `<polyline points="${x.pts.map(p => p.join(',')).join(' ')}" class="m-road" stroke-width="${3 * k}"/>`).join('')}
    ${TOWNS.filter(([n]) => n !== r.dest).map(([n, x, y]) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="2.6" class="m-town"/><text y="-6" class="m-tl" font-size="11" text-anchor="middle">${n}</text></g>`).join('')}
    <polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route-casing" stroke-width="${9 * k}"/>
    <polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route" stroke-width="${4.5 * k}"/>
    ${t > 0 ? `<polyline points="${subPts(r, t)}" class="m-done" stroke-width="${4.5 * k}"/>` : ''}
    ${dev}${cps}
    <g transform="translate(${st[0]} ${st[1]}) scale(${k})"><rect x="-6" y="-6" width="12" height="12" rx="2" class="m-end"/><text x="0" y="-12" class="m-end-l" font-size="11.5" text-anchor="middle">ميناء صحار</text></g>
    <g transform="translate(${end[0]} ${end[1]}) scale(${k})"><path d="M0 0 L0 -20 L13 -15 L0 -10" class="m-end"/><text x="0" y="-25" class="m-end-l" font-size="11.5" text-anchor="middle">${esc(r.dest)}</text></g>
    ${pos ? `<g class="m-truck ${o.alert ? 'alert' : ''}" transform="translate(${pos.x} ${pos.y}) scale(${k})"><circle r="18" class="m-pulse"/><circle r="12" class="m-truck-bg"/><path d="M-6.5 -3.5h7v7h-7zM1.5 -1.5h3l2.2 2.2v2.8h-5.2z" class="m-truck-ic"/></g>` : ''}
  </svg>`;
}
const mapLegend = () => `<div class="map-legend"><span><i style="background:var(--blue)"></i>المسار المعتمد</span><span><i style="background:var(--teal)"></i>المقطوع</span><span><i style="background:var(--red)"></i>انحراف</span><span><i style="background:var(--map-road)"></i>مسارات أخرى</span></div>`;

/* ---------- route planning ---------- */
function viewRoute() {
  const cand = S.shipments.filter(s => ['approved', ...MOVING, 'arrived'].includes(s.status)).sort((a, b) => (a.status === 'approved' ? -1 : 1) - (b.status === 'approved' ? -1 : 1));
  const pend = S.shipments.filter(s => s.status === 'pending_customs');
  let sel = S.ui.routeSel ? getShip(S.ui.routeSel) : null; if (!sel) sel = cand[0];
  if (!sel) return ({
    kind: "route-empty" as const,
    heading: ({ title: 'تخطيط المسار', description: '', actions: '' })
  });
  const r = ROUTES[sel.route], d = R.drv(sel.drvId), v = R.veh(sel.vehId); const approved = !!sel.permit;
  const etaAt = new Date(Date.now() + r.mins * 6e4).toISOString();
  return ({
    kind: "route" as const,
    heading: ({ title: 'تخطيط المسار', description: 'يُفعَّل المسار المعتمد تلقائيًا بعد الاعتماد الجمركي، مع نقاط تفتيش إلكترونية يُتحقق فيها من رمز QR الخاص بالشحنة.', actions: '' }),
    candRows: cand.map(s => ({ buttonRouteSelClass: "chipbtn " + toText(s.id === sel.id ? 'on' : ''), buttonRouteSelDataX: toText(s.id), bid: toText(bid(s.id)), stBadge: toText(stBadge(s.status)) })),
    pendLengthSection: pend.length ? ({ pendLength: toText(pend.length) }) : null,
    rName: toText(r.name),
    rVia: toText(r.via),
    approved: toText(approved ? badge('مسار معتمد', 'ok') : badge('بانتظار الاعتماد', 'warn')),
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
    selStatusApproved: toText(sel.status === 'approved' ? `<button class="btn btn-primary btn-lg" data-a="start-trip" data-x="${sel.id}">${ic('play', 16)} بدء الرحلة</button>` : MOVING.includes(sel.status) ? `<button class="btn btn-primary" data-a="open-track" data-x="${sel.id}">${ic('truck', 16)} الرحلة جارية — فتح التتبع</button>` : `<span class="small muted">انتهت الرحلة</span>`),
    approvedMovingIncludesSelStatus: toText(['approved', ...MOVING].includes(sel.status) ? smartRoutes(sel) : ''),
    rCpsRows: r.cps.map((c, i) => { const done = sel.trip && sel.trip.passed.includes(i); return ({ liClass: toText(done ? 'done' : ''), done: toText(done ? ic('check', 12) : i + 1), c1: toText(c[1]), bid: toText(bid(c[2])), round: toText(Math.round(c[0] * r.km)) }); })
  });
}

/* ---------- live tracking ---------- */
function viewTracking() {
  const act = S.shipments.filter(s => s.trip && (MOVING.includes(s.status) || s.status === 'arrived'));
  const ready = S.shipments.filter(s => s.status === 'approved');
  let sel = S.ui.trackId ? getShip(S.ui.trackId) : null; if (!sel || !sel.trip) sel = act.find(s => MOVING.includes(s.status)) || act[0];
  const chips = `<div class="chips">${act.map(s => `<button class="chipbtn ${sel && s.id === sel.id ? 'on' : ''}" data-a="track-sel" data-x="${s.id}">${ic('truck', 14)} ${bid(s.id)} ${stBadge(s.status)}</button>`).join('')}${ready.map(s => `<button class="chipbtn" data-a="open-route" data-x="${s.id}">${ic('play', 13)} ${bid(s.id)} <span class="badge b-ok-soft">جاهزة للبدء</span></button>`).join('')}</div>`;
  if (!sel) return ({
    kind: "tracking-empty" as const,
    heading: ({ title: 'التتبع المباشر للشحنات', description: '', actions: '' }),
    chips: toText(chips)
  });
  const t = sel.trip, r = ROUTES[sel.route], c = R.chem(sel.chemId), d = R.drv(sel.drvId), v = R.veh(sel.vehId);
  const eta = etaOf(sel); const spd = speedOf(sel); const arrived = t.state === 'arrived';
  const comp = t.deviated ? ['خارج المسار', 'crit'] : t.door ? ['مخالفة حساس الباب', 'crit'] : t.state === 'delayed' ? ['ملتزم — متأخر', 'warn'] : ['ملتزم بالمسار', 'ok'];
  const nextI = r.cps.findIndex((cp, i) => !t.passed.includes(i));
  const banner = sel.status === 'incident' ? `<div class="map-alert">${ic('siren', 15)} بلاغ حادث نشط ${sel.incidentId} — الرحلة متوقفة</div>` : t.deviated ? `<div class="map-alert">${ic('alert', 15)} انحراف عن المسار المعتمد</div>` : t.door ? `<div class="map-alert">${ic('door', 15)} فتح باب خارج موقع مصرح</div>` : t.state === 'delayed' ? `<div class="map-alert warn">${ic('clock', 15)} تأخير ${t.delay} دقيقة</div>` : '';
  const dis = arrived || sel.status === 'incident';
  return ({
    kind: "tracking" as const,
    heading: ({ title: 'التتبع المباشر للشحنات', description: 'محاكاة لموقع الشاحنة والتزامها بالمسار. لا يرتبط النموذج بأجهزة GPS أو حساسات مركبات حقيقية.', actions: '' }),
    chips: toText(chips),
    tHeatSection: (t.heat || t.gas) && sel.status !== 'incident' && !t.deviated && !t.door ? ({ alertIcon: ({ name: 'alert', size: 24 }), tGas: toText(t.gas ? 'تنبيه حرج: مؤشر تسرب غاز من حساس الصهريج' : 'تنبيه: ارتفاع حرارة الحمولة فوق الحد التشغيلي'), sparkIcon: ({ name: 'spark', size: 16 }) }) : null,
    tDeviatedSection: (t.deviated || t.door) && sel.status !== 'incident' ? ({ alertIcon: ({ name: 'alert', size: 24 }), tDeviated: toText(t.deviated ? 'تنبيه حرج: انحراف عن المسار المعتمد' : 'تنبيه حرج: فتح الباب خارج الموقع المصرح'), cName: toText(c.name), cUn: toText(c.un), vId: toText(v.id), buttonOpenIncidentForDataX: toText(sel.id), qrIcon: ({ name: 'qr', size: 16 }) }) : null,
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
    sUiAuto: toText(S.ui.auto ? 'إيقاف التشغيل التلقائي' : 'بدء الرحلة (تشغيل تلقائي)'),
    disabled2: toText(dis ? 'disabled' : ''),
    truckIcon: ({ name: 'truck', size: 14 }),
    disabled3: toText(dis ? 'disabled' : ''),
    shieldIcon: ({ name: 'shield', size: 14 }),
    disabled4: toText(dis ? 'disabled' : ''),
    clockIcon: ({ name: 'clock', size: 14 }),
    tDeviated: toText(t.deviated ? `<button class="btn btn-sm btn-ok" data-a="trk" data-x="rejoin" ${dis ? 'disabled' : ''}>${ic('route', 14)} العودة إلى المسار</button>` : `<button class="btn btn-sm btn-crit-o" data-a="trk" data-x="deviate" ${dis ? 'disabled' : ''}>${ic('alert', 14)} محاكاة انحراف عن المسار</button>`),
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
    arrived: toText(arrived ? 'متوقفة' : 'قوية'),
    gaugeIcon: ({ name: 'gauge', size: 13 }),
    spd: toText(spd),
    divClass3: "stat " + toText(t.state === 'delayed' ? 'warn' : ''),
    clockIcon2: ({ name: 'clock', size: 13 }),
    arrived2: toText(arrived ? 'وصلت' : `${fmtT(eta.at)}`),
    arrivedSection2: !arrived ? ({ floor: toText(Math.floor(eta.rem / 60)), pad: toText(pad(eta.rem % 60)) }) : null,
    divClass4: "stat " + toText(comp[1] === 'crit' ? 'crit' : comp[1] === 'warn' ? 'warn' : 'ok'),
    routeIcon: ({ name: 'route', size: 13 }),
    comp0: toText(comp[0]),
    pinIcon: ({ name: 'pin', size: 13 }),
    round2: toText(Math.round(r.km * (1 - t.progress))),
    divClass5: "stat " + toText(t.door ? 'crit' : ''),
    doorIcon2: ({ name: 'door', size: 13 }),
    tDoor: toText(t.door ? 'مفتوح!' : 'مغلق'),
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
    tEvents: toText(t.events.map(e => `<li><time>${fmtT(e.ts)}</time><span class="t-${e.tone}">${esc(e.text)}</span></li>`).join('') || '<li>لا توجد أحداث</li>')
  });
}

/* ---------- incidents ---------- */
const INC_ST = { analysed: ['بانتظار اعتماد التصعيد', 'warn'], escalated: ['تم التصعيد', 'crit'], contained: ['تم الاحتواء', 'info'], closed: ['مغلق', 'ok'] };
function aiCard(inc) {
  const a = inc.analysis; const c = R.chem(inc.chemId);
  return `<div class="ai-card"><div class="ai-h">${ic('spark', 20)}<b>التحليل الأولي — AI Agent</b><span class="badge b-sim" style="margin-inline-start:auto">مخرجات محاكاة للعرض فقط</span></div>
  <div class="ai-b">
    <div class="stack-s"><h5>التصنيف الأولي للخطورة</h5><div class="risk ${a.level}">${meter4(a.bars + 1)}<b>${a.risk}</b><span class="small" style="margin-inline-start:auto">${a.esc}</span></div><span class="small muted">مستوى الثقة: ${a.confidence}</span>
      <h5 style="margin-top:8px">الجهات المسؤولة المقترحة</h5><div class="row-wrap" style="gap:6px">${a.dept.map(x => `<span class="tag">${x}</span>`).join('')}</div>
      <h5 style="margin-top:8px">بيانات المادة لفرق الاستجابة</h5><div class="row">${hz(c.cls)}${unp(c.kemler, c.un)}<span class="small">${esc(c.name)} · ${kg(getShip(inc.shipmentId) ? getShip(inc.shipmentId).qty : 0)}</span></div></div>
    <div><h5>احتياطات سلامة عامة مقترحة</h5><ul>${a.prec.map(p => `<li>${p}</li>`).join('')}</ul></div>
    <div style="grid-column:1/-1"><h5>الخطوات التالية الموصى بها</h5><ul>${a.next.map(p => `<li>${p}</li>`).join('')}</ul></div>
  </div>
  <div class="notice warn" style="border-radius:0">${ic('alert', 16)}<span><b>تنبيه:</b> هذا التحليل توضيحي لأغراض العرض ولا يمثل إجراءات طوارئ رسمية. لا يتضمن تعليمات للتعامل مع المادة، وأي قرار حرج يتطلب مراجعة واعتمادًا من مسؤول مخوّل والجهات المختصة.</span></div></div>`;
}
function escFlow(inc) {
  const st = inc.status; const stepDone = { analysed: 2, escalated: 4, contained: 5, closed: 6 }[st];
  const notifs = inc.notifs.length ? inc.notifs : inc.analysis.notify.map(n => ({ to: n[0], ch: n[1], state: 'pending' }));
  const N = { pending: ['بانتظار الاعتماد', 'muted'], sent: ['تم الإرسال', 'warn'], ack: ['تم الاستلام', 'ok'] };
  const steps = [
    ['تسجيل البلاغ عبر QR', `${fmtD(inc.ts)} — بواسطة ${ROLES[inc.role] ? ROLES[inc.role].name : ''}`],
    ['تحليل أولي عبر AI Agent', `خطورة ${inc.analysis.risk} — ${inc.analysis.esc}`],
    ['مراجعة بشرية واعتماد التصعيد', inc.escalatedAt ? `اعتمده: ${inc.reviewer} — ${fmtD(inc.escalatedAt)}` : 'يتطلب مسؤولًا مخوّلًا (مسؤول السلامة والطوارئ)'],
    ['إشعار الجهات المعنية (محاكاة)', `<div class="stack-s">${notifs.map(n => `<div class="notif">${ic(n.to.includes('الدفاع') ? 'siren' : n.to.includes('البيئة') ? 'waves' : n.to.includes('شرطة') ? 'shield' : 'bell', 15)}<b>${n.to}</b><span class="muted">${n.ch}</span>${badge(N[n.state][0] + (n.ackTs && n.state === 'ack' ? ' ' + fmtT(n.ackTs) : ''), N[n.state][1])}</div>`).join('')}</div>`],
    ['الاستجابة الميدانية والاحتواء', inc.containedAt ? `سُجّل الاحتواء ${fmtD(inc.containedAt)} (محاكاة)` : 'بانتظار تقرير الجهات الميدانية'],
    ['إغلاق البلاغ', inc.closedAt ? fmtD(inc.closedAt) : '—']
  ];
  return `<ol class="esc">${steps.map((s, i) => `<li class="${i < stepDone ? 'done' : i === stepDone ? 'cur' : ''}"><span class="en">${i < stepDone ? ic('check', 13) : i + 1}</span><div class="eb"><b>${s[0]}</b><div class="small muted">${s[1]}</div>
    ${i === 2 && st === 'analysed' ? `<div class="row-wrap"><button class="btn btn-crit" data-a="escalate" data-x="${inc.id}">${ic('send', 15)} اعتماد التصعيد وإرسال الإشعارات</button><span class="small muted">${['safety', 'regulator', 'admin'].includes(S.role) ? '' : 'يُنصح بالتبديل إلى دور الجهة الرقابية'}</span></div>` : ''}
    ${i === 4 && st === 'escalated' ? `<div class="row-wrap"><button class="btn btn-ok" data-a="contain" data-x="${inc.id}">${ic('check', 15)} تسجيل احتواء الموقف (محاكاة)</button></div>` : ''}
    ${i === 5 && st === 'contained' ? `<div class="row-wrap"><button class="btn" data-a="close-inc" data-x="${inc.id}">${ic('check', 15)} إغلاق البلاغ</button></div>` : ''}
  </div></li>`).join('')}</ol>`;
}
function viewIncident() {
  const list = S.incidents; const sel = S.ui.incidentId ? getInc(S.ui.incidentId) : null;
  const side = `<div class="card"><div class="card-h"><h3>البلاغات</h3><button class="btn btn-sm btn-primary" data-a="new-inc">${ic('plus', 14)} بلاغ جديد</button></div><div class="qlist">${list.map(i => `<button class="inc-item ${i.analysis.level} ${sel && sel.id === i.id ? 'on' : ''}" data-a="open-inc" data-x="${i.id}"><span class="qt row between">${bid(i.id)}${badge(INC_ST[i.status][0], INC_ST[i.status][1])}</span><span class="small"><b>${esc(i.type)}</b></span><small class="muted">${bid(i.shipmentId)} · ${fmtD(i.ts)}</small></button>`).join('') || '<div class="empty small">لا توجد بلاغات</div>'}</div></div>`;
  let main;
  if (sel) {
    const sh = getShip(sel.shipmentId) || {}; const c = R.chem(sel.chemId);
    const open = sel.status === 'analysed' || sel.status === 'escalated';
    main = `${open ? `<div class="crit-banner ${sel.analysis.level === 'crit' ? '' : 'warn'}">${ic('siren', 26)}<div style="flex:1;min-width:220px"><b>${sel.analysis.level === 'crit' ? 'تنبيه حرج' : 'تنبيه'}: ${esc(sel.type)} — ${esc(c.name)} (UN ${c.un})</b><p>${esc(sel.location)} · ${sel.status === 'analysed' ? 'بانتظار اعتماد التصعيد من مسؤول مخوّل' : 'تم إشعار الجهات المعنية — بانتظار الاحتواء'}</p></div></div>` : sel.status === 'contained' ? `<div class="crit-banner ok">${ic('check', 24)}<div><b>تم احتواء الموقف (محاكاة)</b><p>سُمح باستئناف الرحلة بمرافقة الجهات المختصة.</p></div></div>` : ''}
    <div class="card"><div class="card-h"><div class="row-wrap"><h3>البلاغ ${bid(sel.id)}</h3>${badge(INC_ST[sel.status][0], INC_ST[sel.status][1])}</div><button class="btn btn-sm" data-a="ship" data-x="${sel.shipmentId}">${ic('pkg', 14)} الشحنة ${bid(sel.shipmentId)}</button></div><div class="card-b stack">
      <dl class="dl three"><div><dt>نوع الحادث</dt><dd>${esc(sel.type)}</dd></div><div><dt>المركبة</dt><dd>${bid(sel.vehId)}<small>${esc(R.veh(sel.vehId).plate)}</small></dd></div><div><dt>السائق</dt><dd>${esc(R.drv(sel.drvId).name)}<small>${bid(sel.drvId)}</small></dd></div><div><dt>المادة</dt><dd>${esc(c.name)}<small>UN ${bid(c.un)} · فئة ${c.cls}</small></dd></div><div><dt>آخر موقع معروف</dt><dd>${esc(sel.location)}${sel.coords ? `<small><bdi class="mono">${sel.coords}</bdi> (تقريبي)</small>` : ''}</dd></div><div><dt>وقت البلاغ</dt><dd>${fmtD(sel.ts)}</dd></div></dl>
      ${sel.desc ? `<div class="notice sim">${ic('doc', 16)}<span><b>الوصف:</b> ${esc(sel.desc)}</span></div>` : ''}
      <div class="row-wrap" style="gap:6px">${FLAGS.filter(([k]) => sel.flags[k]).map(([, l]) => `<span class="badge b-crit">${l}</span>`).join('')}${sel.attach ? `<span class="tag">${ic('upload', 13)} صورة_الموقع_01.jpg (مرفق محاكى)</span>` : ''}</div>
    </div></div>
    ${aiCard(sel)}
    <div class="card"><div class="card-h"><h3>مسار التصعيد</h3><span class="sub">الإشعارات محاكاة ولا تُرسل لأي جهة فعلية</span></div><div class="card-b">${escFlow(sel)}</div></div>`;
  } else main = incForm();
  return ({
    kind: "incident" as const,
    heading: ({ title: 'البلاغات و AI Agent', description: 'يمسح السائق أو الموظف رمز QR الخاص بالشاحنة فتُملأ بيانات الشحنة تلقائيًا، ثم يقدّم AI Agent تحليلًا أوليًا يخضع لمراجعة بشرية قبل أي تصعيد.', actions: '' }),
    side: toText(side),
    simNote: toText(simNote('المساعد الذكي هنا محاكاة قائمة على قواعد بسيطة لأغراض العرض، وليس نموذجًا مدرّبًا على إجراءات طوارئ رسمية.')),
    main: toText(main)
  });
}
function incForm() {
  const cand = S.shipments.filter(s => MOVING.includes(s.status) && s.status !== 'incident');
  const pref = cand.find(s => s.status === 'deviated') || cand[0];
  if (!S.ui.incShip || !getShip(S.ui.incShip)) S.ui.incShip = pref ? pref.id : null;
  const sh = S.ui.incShip ? getShip(S.ui.incShip) : null; const scanning = S.ui.scanning === 'truck'; const scanned = S.ui.incScanned && sh;
  const f = initForm('inc', { type: sh && sh.trip && sh.trip.deviated ? INC_TYPES[0] : INC_TYPES[1] });
  if (S.ui.analyzing) return `<div class="card"><div class="ai-h">${ic('spark', 20)}<b>AI Agent يحلل البلاغ…</b></div><ul class="analyzing">${['قراءة بيانات المادة من السجل الوطني (UN، فئة الخطر)', 'مطابقة الموقع مع المسار المعتمد والمناطق الحساسة', 'تقدير مستوى الخطورة الأولي من مؤشرات البلاغ', 'اقتراح الجهات المعنية ومستوى التصعيد'].map(x => `<li><span class="spin"></span>${x}</li>`).join('')}</ul></div>`;
  if (!sh) return `<div class="card"><div class="empty">لا توجد شاحنات على الطريق حاليًا لمحاكاة بلاغ. ابدأ رحلة من صفحة تخطيط المسار.</div></div>`;
  const c = R.chem(sh.chemId);
  return `<div class="card"><div class="card-h"><h3>1. تحديد الشاحنة عبر QR</h3>${scanned ? badge('تمت القراءة', 'ok') : ''}</div><div class="card-b stack">
    ${!scanned ? `<div class="fld"><label class="lab" for="inc-ship">الشاحنة المراد محاكاة مسح رمزها</label><select id="inc-ship" data-ch="incship">${cand.map(s => `<option value="${s.id}" ${s.id === sh.id ? 'selected' : ''}>${s.vehId} — ${s.id} (${ST[s.status][0]})</option>`).join('')}</select></div>${scannerBox(scanning, 'وجّه الكاميرا نحو ملصق QR المثبت على باب الشاحنة', 'scan-truck', sh.id)}` : `
    <div class="scanned-ok">${qrSvg(`CHEMTRACK|VEH|${sh.vehId}|${sh.id}`, 54)}<div style="flex:1;min-width:200px"><b>تمت قراءة رمز الشاحنة ${bid(sh.vehId)}</b><div class="small">عُبّئت البيانات التالية تلقائيًا من المنصة</div></div><button class="btn btn-sm" data-a="unscan-truck">${ic('refresh', 14)} إعادة</button></div>
    <dl class="dl three"><div><dt>رقم المركبة</dt><dd>${bid(sh.vehId)}<small>${esc(R.veh(sh.vehId).plate)}</small></dd></div><div><dt>رقم الشحنة</dt><dd>${bid(sh.id)}</dd></div><div><dt>المادة</dt><dd>${esc(c.name)}</dd></div><div><dt>UN Number</dt><dd><span class="row">${unp(c.kemler, c.un)}${hz(c.cls)}</span></dd></div><div><dt>آخر موقع معروف</dt><dd>${esc(locText(sh))}<small><bdi class="mono">${latLon(sh)}</bdi></small></dd></div><div><dt>السائق</dt><dd>${esc(R.drv(sh.drvId).name)}<small>${bid(sh.drvId)} · ${esc(R.drv(sh.drvId).phone)}</small></dd></div></dl>`}
  </div></div>
  ${scanned ? `<div class="card"><div class="card-h"><h3>2. تفاصيل الحادث</h3></div><div class="card-b stack">
    <div class="fgrid">${fld('inc', 'type', 'نوع الحادث', 'select', { req: 1, options: INC_TYPES.map(x => [x, x]) })}<div class="fld"><span class="lab">مرفقات (اختياري)</span><div class="attach">${ic('upload', 18)}${f.attach ? `<span class="tag">صورة_الموقع_01.jpg</span><button class="linklike" data-a="inc-attach">إزالة</button>` : `<span class="small muted">صورة أو مقطع من الموقع</span><button class="btn btn-sm" data-a="inc-attach">إرفاق ملف (محاكاة)</button>`}</div></div>
    ${fld('inc', 'desc', 'وصف الحادث', 'textarea', { cls: 'full', rows: 3, ph: 'صف ما تلاحظه دون الاقتراب من المادة…' })}</div>
    <div><div class="sec-title">${ic('alert', 14)} مؤشرات الخطورة</div><div class="checks">${FLAGS.map(([k, l]) => `<label class="chk ${f['fl_' + k] ? 'on' : ''}" for="fl-${k}"><input type="checkbox" id="fl-${k}" data-f="inc.fl_${k}" data-r="1" ${f['fl_' + k] ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
    <div class="notice warn">${ic('alert', 16)}<span>في حالة الخطر المباشر، ابتعد عن المركبة واتصل بالطوارئ فورًا. هذا النموذج لا يرسل بلاغات فعلية.</span></div>
  </div><div class="card-f"><button class="btn btn-primary btn-lg" data-a="analyze">${ic('spark', 17)} تحليل الحادث باستخدام AI Agent</button></div></div>` : ''}`;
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
  const T = [['incoming', 'الشحنات الواردة', inc.length], ['stock', 'عرض المخزون', items.length], ['issue', 'حركات الصرف', pend.length], ['tx', 'سجل الحركات', txs.length]];
  let body = '';
  if (tab === 'incoming') body = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>رقم الشحنة</th><th>المادة</th><th>الكمية</th><th>الحالة</th><th>الوصول المتوقع</th><th>الإجراء</th></tr></thead><tbody>${inc.map(s => { const c = R.chem(s.chemId); const e = etaOf(s); return `<tr><td><button class="linklike" data-a="ship" data-x="${s.id}">${bid(s.id)}</button></td><td><div class="row" style="gap:8px">${hz(c.cls)}<div><div class="cellmain">${esc(c.name)}</div><div class="cellsub">UN ${bid(c.un)}</div></div></div></td><td class="num">${kg(s.qty)}</td><td>${stBadge(s.status)}</td><td class="cellsub">${s.status === 'arrived' ? 'وصلت ' + fmtT(s.trip.arrivedAt) : e ? fmtT(e.at) : 'لم تبدأ'}</td><td>${s.status === 'arrived' ? `<button class="btn btn-ok btn-sm" data-a="ask-receive" data-x="${s.id}">${ic('check', 14)} اعتماد استلام الشحنة</button>` : `<span class="small muted">يُتاح عند الوصول</span>`}</td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">لا توجد شحنات واردة لهذا المخزن</td></tr>'}</tbody></table></div>`;
  if (tab === 'stock') body = `${items.some(i => i.qty - i.reserved < (i.min || 10000)) ? `<div class="card-b"><div class="notice warn">${ic('alert', 16)}<span>تنبيه انخفاض المخزون: ${items.filter(i => i.qty - i.reserved < (i.min || 10000)).map(i => esc(R.chem(i.chemId).name)).join('، ')} تحت الحد الأدنى.</span></div></div>` : ''}<div class="tbl-wrap"><table class="tbl"><thead><tr><th>المادة</th><th>UN</th><th>موقع التخزين</th><th>الرصيد</th><th>محجوز للصرف</th><th>المتاح</th><th>الحد الأدنى</th><th>آخر مرجع</th></tr></thead><tbody>${items.map(i => { const c = R.chem(i.chemId); const last = txs.find(x => x.chemId === i.chemId); return `<tr class="${S.ui.hlInv === i.id ? 'hl' : ''}"><td><div class="row" style="gap:8px">${hz(c.cls)}<span class="cellmain">${esc(c.name)}</span></div></td><td>${unp(c.kemler, c.un)}</td><td class="cellsub">${esc(i.loc)}</td><td class="num cellmain">${kg(i.qty)}</td><td class="num">${i.reserved ? `<span class="badge b-warn">${kg(i.reserved)}</span>` : '—'}</td><td class="num">${kg(i.qty - i.reserved)}</td><td>${i.qty - i.reserved < (i.min || 10000) ? badge('منخفض — ' + kg(i.min || 10000), 'warn') : `<span class="small muted">${kg(i.min || 10000)}</span>`}</td><td>${last ? `<button class="linklike" data-a="ref" data-x="${last.ref}">${bid(last.ref)}</button>` : '—'}</td></tr>`; }).join('') || '<tr><td colspan="8" class="empty">لا يوجد مخزون</td></tr>'}</tbody></table></div>`;
  if (tab === 'issue') body = `<div class="card-b stack"><div class="row-wrap between"><p class="small muted">كل حركة صرف مرتبطة بأمر تسليم نهائي معتمد. يُحجز الرصيد عند الصرف ويُخصم عند تأكيد المستلم.</p><button class="btn btn-primary" data-a="ask-dispatch" ${pend.length ? '' : 'disabled'}>${ic('plus', 15)} إنشاء حركة صرف</button></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>أمر التسليم</th><th>المستلم</th><th>المادة</th><th>الكمية</th><th>الموعد</th><th>الحالة</th></tr></thead><tbody>${S.deliveries.filter(d => d.whId === whId && d.status !== 'delivered').map(d => `<tr class="click" data-a="dlv-sel" data-x="${d.id}"><td>${bid(d.id)}</td><td>${esc(R.rcp(d.recipientId).name)}</td><td>${esc(R.chem(d.chemId).name)}</td><td class="num">${kg(d.qty)}</td><td class="cellsub">${fmtD(d.date, false)} ${d.time}</td><td>${badge(DLV_ST[d.status][0], DLV_ST[d.status][1])}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">لا توجد أوامر تسليم قائمة</td></tr>'}</tbody></table></div>`;
  if (tab === 'tx') body = txTable(txs);
  return ({
    kind: "warehouse" as const,
    heading: ({ title: 'إدارة المخزن', description: 'يُحدَّث المخزون تلقائيًا عند اعتماد الاستلام أو الصرف، وكل حركة مرتبطة برقم شحنة أو أمر تسليم.', actions: '' }),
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
    res: toText(res ? `${tons(res)} محجوزة · ` : ''),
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
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الحركة</th><th>التاريخ</th><th>النوع</th><th>المادة</th><th>الكمية</th><th>المرجع</th><th>المخزن</th></tr></thead><tbody>${txs.map(x => `<tr><td>${bid(x.id)}</td><td class="cellsub nowrap">${fmtD(x.ts)}</td><td>${badge(TX_T[x.type][0], TX_T[x.type][1])}</td><td>${esc(R.chem(x.chemId).name)}</td><td class="num ${x.type === 'reserve' ? '' : x.qty >= 0 ? 'qty-pos' : 'qty-neg'}" dir="ltr" style="text-align:end">${x.type === 'reserve' ? `(${fmtN(x.qty)})` : (x.qty > 0 ? '+' : '') + fmtN(x.qty)} kg</td><td><button class="linklike" data-a="ref" data-x="${x.ref}">${bid(x.ref)}</button></td><td class="cellsub">${bid(x.wh)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">لا توجد حركات</td></tr>'}</tbody></table></div>`;
}
function modalReceive(id) {
  const s = getShip(id); const c = R.chem(s.chemId); const it = invItem(s.whId, s.chemId);
  initForm('rcv', { qty: String(s.qty), loc: it ? it.loc : 'منطقة الاستلام المؤقت', c1: true, c2: true, c3: true });
  const f = S.ui.forms.rcv;
  return modalWrap(`اعتماد استلام الشحنة ${bid(id)}`, `<div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b>${esc(c.name)}</b><div class="small muted">الكمية المشحونة ${kg(s.qty)} · ${esc(R.wh(s.whId).name)}</div></div></div>
  <div class="fgrid">${fld('rcv', 'qty', 'الكمية المستلمة فعليًا (كغ)', 'number', { req: 1, dir: 'ltr' })}${fld('rcv', 'loc', 'موقع التخزين', 'text', { req: 1 })}</div>
  <div><div class="sec-title">فحص الاستلام</div><div class="checks">${[['c1', 'سلامة الأختام'], ['c2', 'مطابقة الملصقات واللوحات'], ['c3', 'عدم وجود تسرب ظاهر']].map(([k, l]) => `<label class="chk ${f[k] ? 'on' : ''}" for="rc-${k}"><input type="checkbox" id="rc-${k}" data-f="rcv.${k}" data-r="1" ${f[k] ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
  ${+f.qty !== s.qty ? `<div class="notice warn">${ic('alert', 16)}<span>فرق كمية ${kg(s.qty - (+f.qty || 0))} سيُسجَّل ويُربط ${s.incidentId ? 'بالبلاغ ' + s.incidentId : 'بمحضر الاستلام'}.</span></div>` : ''}
  ${simNote('سيُضاف الرصيد إلى المخزون وتُسجَّل حركة استلام مرتبطة برقم الشحنة.')}`,
    `<button class="btn btn-ok" data-a="do-receive" data-x="${id}">${ic('check', 16)} اعتماد الاستلام وتحديث المخزون</button><button class="btn" data-a="modal-close">إلغاء</button>`);
}
function modalDispatch() {
  const pend = S.deliveries.filter(d => d.whId === S.ui.whId && d.status === 'scheduled');
  initForm('disp', { dlv: pend[0] ? pend[0].id : '' });
  const d = getDlv(S.ui.forms.disp.dlv);
  return modalWrap('إنشاء حركة صرف', `${fld('disp', 'dlv', 'أمر التسليم المرتبط', 'select', { req: 1, r: 1, options: pend.map(x => [x.id, `${x.id} — ${R.rcp(x.recipientId).name} — ${kg(x.qty)}`]) })}
  ${d ? `<dl class="dl"><div><dt>المادة</dt><dd>${esc(R.chem(d.chemId).name)}</dd></div><div><dt>الكمية</dt><dd>${kg(d.qty)}</dd></div><div><dt>المستلم</dt><dd>${esc(R.rcp(d.recipientId).name)}</dd></div><div><dt>المتاح حاليًا</dt><dd>${(() => { const it = invItem(d.whId, d.chemId); return it ? kg(it.qty - it.reserved) : '—'; })()}</dd></div></dl>` : ''}
  ${simNote('تُحجز الكمية الآن، وتُخصم من الرصيد عند تأكيد المستلم بالتوقيع الإلكتروني.')}`, `<button class="btn btn-primary" data-a="do-dispatch" ${d ? '' : 'disabled'}>${ic('send', 15)} تأكيد حركة الصرف</button><button class="btn" data-a="modal-close">إلغاء</button>`);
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
    heading: ({ title: 'التسليم النهائي', description: 'ينشئ صاحب الشحنة أمر تسليم من المخزن إلى المستلم النهائي، ويتحقق النظام من تفويض المستلم، ثم يؤكد المستلم الاستلام عبر QR وتوقيع إلكتروني.', actions: '' }),
    sparkIcon: ({ name: 'spark', size: 14 }),
    dlvRecipientIdField: fieldModel('dlv', 'recipientId', 'المستلم النهائي', 'select', { req: 1, r: 1, options: opts(S.reg.recipients) }),
    dlvWhIdField: fieldModel('dlv', 'whId', 'المخزن المصدر', 'select', { req: 1, r: 1, options: opts(S.reg.warehouses) }),
    dlvChemIdField: fieldModel('dlv', 'chemId', 'المادة', 'select', { req: 1, r: 1, options: items.map(i => [i.chemId, `${R.chem(i.chemId).name} — متاح ${kg(i.qty - i.reserved)}`]) }),
    dlvQtyField: fieldModel('dlv', 'qty', 'الكمية (كغ)', 'number', { req: 1, min: 1, dir: 'ltr' }),
    dlvDateField: fieldModel('dlv', 'date', 'تاريخ التسليم', 'date', { req: 1, dir: 'ltr' }),
    dlvTimeField: fieldModel('dlv', 'time', 'وقت التسليم', 'time', { req: 1, dir: 'ltr' }),
    dlvDestField: fieldModel('dlv', 'dest', 'الوجهة', 'ro', { cls: 'full', html: r ? esc(r.loc) : '<span class="muted">تُحدَّد من بيانات المستلم</span>' }),
    shieldIcon: ({ name: 'shield', size: 16 }),
    auth: toText(auth ? (auth.ok ? badge('مفوّض', 'ok') : badge('غير مفوّض', 'crit')) : ''),
    auth2: toText(auth ? `<ul class="cklist">${auth.checks.map(x => `<li class="${x.st}"><span class="ck">${ic(x.st === 'ok' ? 'check' : x.st === 'warn' ? 'clock' : 'x', 13)}</span><span>${x.label}</span><span class="why">${x.why}</span></li>`).join('')}</ul>
      ${auth.ok ? `<div class="notice ok">${ic('check', 16)}<span>أُنشئ أمر التسليم ${bid(auth.id)} ورحلة تسليم بالمركبة ${bid('VH-3320')} والسائق أحمد بن سعيد البلوشي (محاكاة).</span></div>` : `<div class="notice crit">${ic('x', 16)}<span>لم يُنشأ أمر التسليم. عالج البنود المرفوضة أو اختر مستلمًا مفوّضًا.</span></div>`}` : `<p class="muted small">املأ النموذج واضغط «التحقق من التفويض». يتحقق النظام من ترخيص المستلم، وتفويضه بالمادة، وتوفر الكمية، وصحة التاريخ.</p>${simNote('جرّب اختيار «مؤسسة الرمال للتنظيف الصناعي» لرؤية حالة ترخيص منتهٍ.')}`),
    listRows: list.map(d => ({ trDlvSelClass: "click " + toText(sel && sel.id === d.id ? 'hl' : ''), trDlvSelDataX: toText(d.id), bid: toText(bid(d.id)), rRcpDRecipientIdName: toText(R.rcp(d.recipientId).name), dDest: toText(d.dest), rChemDChemIdName: toText(R.chem(d.chemId).name), kg: toText(kg(d.qty)), fmtD: toText(fmtD(d.date, false)), dTime: toText(d.time), badge: toText(badge(DLV_ST[d.status][0], DLV_ST[d.status][1])) })),
    sel: toText(sel ? dlvVerify(sel) : '')
  });
}
function dlvVerify(d) {
  const rc = R.rcp(d.recipientId), c = R.chem(d.chemId); const done = d.status === 'delivered';
  const scanned = done || S.ui.dlvScanned[d.id]; const scanning = S.ui.scanning === 'dlv';
  const ck = S.ui.dlvChecks[d.id] || {}; const sig = done ? d.sig : S.ui.sig;
  const st = done ? 5 : !scanned ? 0 : !(ck.chem && ck.qty) ? 2 : !sig ? 3 : 4;
  const steps = ['مسح QR المستلم', 'مراجعة الشحنة', 'تأكيد المادة والكمية', 'التوقيع الإلكتروني', 'تأكيد الاستلام'];
  initForm('sign', { name: rc.rep });
  return `<div class="card" id="dlv-verify"><div class="card-h"><div class="row-wrap"><h3>2. التحقق عند التسليم — ${bid(d.id)}</h3>${badge(DLV_ST[d.status][0], DLV_ST[d.status][1])}</div><span class="sub">إجراء المستلم النهائي</span></div><div class="card-b stack">
    <div class="steps">${steps.map((s, i) => `<div class="st ${i < st ? 'done' : i === st ? 'cur' : ''}"><i>${i < st ? ic('check', 13) : i + 1}</i><span>${s}</span></div>`).join('')}</div>
    ${!scanned ? scannerBox(scanning, `امسح رمز QR الخاص بممثل ${esc(rc.name)}`, 'scan-dlv', d.id) : `
    <div class="scanned-ok">${qrSvg(`CHEMTRACK|RCP|${rc.id}|${d.id}`, 54)}<div style="flex:1;min-width:200px"><b>تم التحقق من هوية المستلم ${bid(rc.id)}</b><div class="small">${esc(rc.name)} · ترخيص ${bid(rc.license)} ${licBadge(rc.expiry)}</div></div></div>
    <div class="grid g2"><dl class="dl"><div><dt>المادة</dt><dd>${esc(c.name)}<small>UN ${bid(c.un)} · فئة ${c.cls}</small></dd></div><div><dt>الكمية</dt><dd>${kg(d.qty)}</dd></div><div><dt>المخزن المصدر</dt><dd>${esc(R.wh(d.whId).name)}</dd></div><div><dt>المركبة / السائق</dt><dd>${bid(d.vehId)}<small>${esc(R.drv(d.drvId).name)}</small></dd></div><div><dt>الوجهة</dt><dd>${esc(d.dest)}</dd></div><div><dt>الموعد</dt><dd>${fmtD(d.date, false)} · ${d.time}</dd></div></dl>
    <div class="stack-s"><div class="sec-title">تأكيد المستلم</div>${done ? `<div class="notice ok">${ic('check', 16)}<span>تم التسليم ${fmtD(d.deliveredAt)} — وقّع: ${esc(d.signer)}</span></div>${d.sig ? `<img class="sig-img" src="${d.sig}" alt="التوقيع الإلكتروني">` : ''}` : `
      <label class="chk ${ck.chem ? 'on' : ''}" for="dc-chem"><input type="checkbox" id="dc-chem" data-dck="${d.id}.chem" ${ck.chem ? 'checked' : ''}>المادة مطابقة: ${esc(c.name)} (UN ${c.un})</label>
      <label class="chk ${ck.qty ? 'on' : ''}" for="dc-qty"><input type="checkbox" id="dc-qty" data-dck="${d.id}.qty" ${ck.qty ? 'checked' : ''}>الكمية مطابقة: ${kg(d.qty)}</label>
      ${fld('sign', 'name', 'اسم الموقّع', 'text', { req: 1 })}
      <div class="sigpad"><canvas id="sig" aria-label="مساحة التوقيع الإلكتروني"></canvas>${sig ? '' : '<span class="sig-ph">وقّع هنا بالفأرة أو بالإصبع</span>'}<span class="sig-line"></span></div>
      <div class="row-wrap"><button class="btn btn-sm" data-a="sig-clear">${ic('refresh', 14)} مسح التوقيع</button><button class="btn btn-sm" data-a="sig-auto">${ic('pen', 14)} توقيع تجريبي</button></div>`}
    </div></div>`}
  </div>${scanned && !done ? `<div class="card-f"><button class="btn btn-ok btn-lg" data-a="confirm-dlv" data-x="${d.id}" ${ck.chem && ck.qty && sig ? '' : 'disabled'}>${ic('check', 17)} تأكيد الاستلام</button><span class="small muted">يُحدَّث المخزون وحالة التسليم فور التأكيد</span></div>` : ''}</div>`;
}

/* ---------- environment ---------- */
function viewEnvironment() {
  const tab = S.ui.envTab;
  const T = [['overview', 'السجل والتحليل المقارن', 'chart'], ['before', 'قبل العملية', 'doc'], ['after', 'بعد العملية', 'check']];
  let body = '';
  if (tab === 'overview') {
    const sm = envSummary();
    body = `<div class="grid g2">
      <div class="card"><div class="card-h"><div><h3>الجرعة مقابل الفعالية الملاحَظة</h3><span class="sub">نسبة المشتت إلى النفط (DOR %) · تقدير بصري للفعالية (محاكاة)</span></div></div><div class="card-b"><div class="chart-box"><canvas data-chart="envScatter" aria-label="الجرعة مقابل الفعالية"></canvas></div></div></div>
      <div class="card"><div class="card-h"><div><h3>اكتمال البيانات لكل عملية</h3><span class="sub">نسبة الحقول الموثقة، بما فيها القياسات البيئية والمختبرية</span></div></div><div class="card-b"><div class="chart-box"><canvas data-chart="envComplete" aria-label="اكتمال البيانات"></canvas></div></div></div>
    </div>
    <div class="card"><div class="card-h"><div><h3>سجل العمليات</h3><span class="sub">${S.env.length} عمليات — جميعها سجلات محاكاة</span></div><button class="btn btn-primary" data-a="env-analyze">${ic('spark', 16)} تحليل النتائج</button></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>العملية</th><th>نوع المادة</th><th>المنصة</th><th>نوع النفط / البحر</th><th>الجرعة (DOR)</th><th>الفعالية الملاحَظة</th><th>المؤشرات البيئية المتاحة</th><th>اكتمال البيانات</th><th>الحالة</th></tr></thead><tbody>${S.env.map(o => `<tr><td>${bid(o.id)}<div class="cellsub">${fmtD(o.date, false)}</div></td><td><div class="cellmain">${esc(o.disp)}</div><div class="cellsub">دفعة ${bid(o.batch)}</div></td><td class="cellsub">${esc(o.platform)}</td><td><div>${esc(o.oil)}</div><div class="cellsub">${esc(o.sea)}</div></td><td class="num">${o.dor ? `1:${Math.round(100 / o.dor)} <span class="cellsub">(${o.dor}%)</span>` : '—'}</td><td class="num">${o.eff != null ? o.eff + '%' : '—'}</td><td><span class="ind">${o.ind ? [['turb', 'العكارة'], ['do', 'الأكسجين المذاب'], ['lab', 'نتائج مختبر']].map(([k, l]) => `<span class="badge ${o.ind[k] ? 'b-ok' : 'b-muted'}">${l}</span>`).join('') : '<span class="badge b-muted">لا توجد</span>'}</span></td><td><div class="cap"><div class="prog ${o.completeness < 60 ? 'warn' : ''}"><i style="width:${o.completeness}%"></i></div><span class="num small">${o.completeness}%</span></div></td><td>${badge(o.status, o.status === 'منفذة' ? 'ok' : 'info')} <span class="badge b-sim">محاكاة</span></td></tr>`).join('')}</tbody></table></div></div>
    ${S.ui.envAnalysis ? envAnalysisCard(sm) : ''}`;
  }
  if (tab === 'before') {
    initForm('envb', { disp: 'مشتت A (تجريبي)', conc: '100% (مركّز)', platform: 'سفينة استجابة', date: isoDate(rel(2)) + 'T08:00', oil: 'نفط خام خفيف' });
    body = `<div class="card"><div class="card-h"><h3>توثيق ما قبل العملية</h3><button class="btn btn-sm" data-a="prefill-envb">${ic('spark', 14)} بيانات تجريبية</button></div><div class="card-b"><div class="fgrid">
      ${fld('envb', 'disp', 'اسم المادة (المشتت)', 'select', { req: 1, options: ['مشتت A (تجريبي)', 'مشتت B (تجريبي)', 'مشتت C (تجريبي)'].map(x => [x, x]) })}
      ${fld('envb', 'batch', 'رقم الدفعة (Batch)', 'text', { req: 1, dir: 'ltr' })}
      ${fld('envb', 'conc', 'التركيز', 'text', { req: 1 })}
      ${fld('envb', 'planned', 'الكمية المخططة (لتر)', 'number', { req: 1, dir: 'ltr' })}
      ${fld('envb', 'platform', 'نوع الطائرة أو السفينة', 'select', { req: 1, options: ['سفينة استجابة', 'زورق استجابة', 'طائرة (سيناريو تمرين محاكى)'].map(x => [x, x]) })}
      ${fld('envb', 'operator', 'الجهة المشغّلة', 'text', { req: 1 })}
      ${fld('envb', 'loc', 'الموقع', 'text', { req: 1 })}
      ${fld('envb', 'date', 'التاريخ والوقت', 'datetime-local', { req: 1, dir: 'ltr' })}
      ${fld('envb', 'oil', 'نوع النفط', 'select', { req: 1, options: ['نفط خام خفيف', 'نفط خام متوسط', 'وقود بحري ثقيل'].map(x => [x, x]) })}
      ${fld('envb', 'weather', 'الأحوال الجوية', 'text', { req: 1, ph: 'مثال: رياح 10 عقد، صافٍ' })}
      ${fld('envb', 'sea', 'حالة البحر', 'text', { req: 1, ph: 'مثال: هادئ — موج 0.5 م' })}
      ${fld('envb', 'dor', 'نسبة المشتت إلى النفط المخططة (%)', 'number', { dir: 'ltr', hint: 'قيمة تخطيطية يحددها المختصون، ولا يقترحها النظام' })}
    </div></div><div class="card-f"><button class="btn btn-primary" data-a="save-envb">${ic('check', 16)} حفظ سجل ما قبل العملية</button></div></div>
    ${simNote('لا يفترض النموذج أن استخدام المشتتات أو الرش الجوي ممارسة روتينية في سلطنة عُمان. السجلات افتراضية لتوضيح آلية التوثيق فقط.')}`;
  }
  if (tab === 'after') {
    const planned = S.env.filter(o => o.status === 'مخططة');
    initForm('enva', { op: planned[0] ? planned[0].id : '', effLvl: 'متوسطة', lab: 'بانتظار النتائج' });
    body = `<div class="card"><div class="card-h"><h3>توثيق ما بعد العملية</h3></div><div class="card-b">${planned.length ? `<div class="fgrid">
      ${fld('enva', 'op', 'العملية المخططة', 'select', { req: 1, options: planned.map(o => [o.id, `${o.id} — ${o.disp} — ${fmtD(o.date, false)}`]) })}
      ${fld('enva', 'actual', 'الكمية المستخدمة فعليًا (لتر)', 'number', { req: 1, dir: 'ltr' })}
      ${fld('enva', 'actualLoc', 'الموقع الفعلي', 'text', { req: 1 })}
      ${fld('enva', 'effLvl', 'الفعالية الملاحَظة', 'select', { req: 1, options: ['منخفضة', 'متوسطة', 'مرتفعة'].map(x => [x, x]) })}
      ${fld('enva', 'eff', 'تقدير الفعالية (%)', 'number', { dir: 'ltr', hint: 'تقدير بصري من فريق الميدان' })}
      ${fld('enva', 'lab', 'نتائج المختبر', 'select', { options: ['متوفرة', 'بانتظار النتائج', 'غير متوفرة'].map(x => [x, x]) })}
      ${fld('enva', 'measures', 'القياسات البيئية المتاحة', 'textarea', { cls: 'full', ph: 'مثال: قراءات عكارة وأكسجين مذاب قبل وبعد العملية' })}
    </div>` : `<div class="empty">لا توجد عمليات مخططة. سجّل عملية في تبويب «قبل العملية» أولًا.</div>`}</div>${planned.length ? `<div class="card-f"><button class="btn btn-primary" data-a="save-enva">${ic('check', 16)} حفظ نتائج العملية</button></div>` : ''}</div>`;
  }
  return ({
    kind: "environment" as const,
    heading: ({ title: 'تحليل الأثر البيئي للمشتتات النفطية', description: 'توثيق عمليات المشتتات الكيميائية المستخدمة في الاستجابة للانسكابات النفطية البحرية، ومقارنة نتائجها مع إبراز حدود البيانات.', actions: '' }),
    alertIcon: ({ name: 'alert', size: 16 }),
    tRows: T.map(([k, l, i]) => ({ buttonEnvTabClass: "tab " + toText(tab === k ? 'on' : ''), buttonEnvTabDataX: toText(k), iIcon: ({ name: i, size: 15 }), l: toText(l) })),
    body: toText(body)
  });
}
function envAnalysisCard(sm) {
  const top = sm.rows[0]; const low = [...sm.rows].sort((a, b) => a.comp - b.comp)[0];
  return `<div class="ai-card" id="env-analysis"><div class="ai-h">${ic('spark', 20)}<b>ملخص تحليلي توضيحي — AI-assisted</b><span class="badge b-sim" style="margin-inline-start:auto">مخرجات محاكاة</span></div>
  <div class="card-b stack">
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>المادة</th><th>عدد العمليات</th><th>متوسط الفعالية الملاحَظة</th><th>متوسط اكتمال البيانات</th><th>أنواع النفط</th><th>عمليات بنتائج مختبر</th></tr></thead><tbody>${sm.rows.map(r => `<tr><td class="cellmain">${esc(r.disp)}</td><td class="num">${r.n}</td><td class="num">${r.eff}%</td><td><div class="cap"><div class="prog ${r.comp < 60 ? 'warn' : ''}"><i style="width:${r.comp}%"></i></div><span class="num small">${r.comp}%</span></div></td><td class="cellsub">${r.oils.join('، ')}</td><td class="num">${r.lab} من ${r.n}</td></tr>`).join('')}</tbody></table></div>
    <div class="grid g2">
      <div class="stack-s"><h4 style="font-size:14px">ما تشير إليه البيانات المحاكاة</h4><ul class="lims" style="color:var(--ink)">
        <li>ضمن ${sm.n} عمليات مسجلة، سُجّل أعلى متوسط فعالية ملاحَظة مع ${esc(top.disp)} (${top.eff}%، عدد ${top.n}).</li>
        <li>تبدو الفعالية الملاحَظة أعلى مع النفط الخام الخفيف وفي البحر الهادئ عبر جميع المواد، ما يعني أن ظروف العملية قد تفسّر جزءًا كبيرًا من الفروقات.</li>
        <li>أدنى اكتمال للبيانات لدى ${esc(low.disp)} (${low.comp}%)، لذا مقارنتها أقل موثوقية.</li>
      </ul></div>
      <div class="stack-s"><h4 style="font-size:14px">حدود المقارنة</h4><ul class="lims">
        <li>حجم العينة صغير جدًا (1–2 عمليات لكل مادة) ولا يسمح باستنتاج إحصائي.</li>
        <li>الفعالية تقدير بصري ميداني وليست قياسًا مخبريًا موحّدًا.</li>
        <li>اختلاف نوع النفط وحالة البحر والطقس بين العمليات، ولا توجد مجموعة مقارنة.</li>
        <li>القياسات البيئية غير مكتملة، ونتائج المختبر غائبة في عدة عمليات.</li>
      </ul></div>
    </div>
    <div class="notice crit">${ic('alert', 16)}<span><b>لا يُعدّ هذا الملخص</b> تقييمًا لسلامة أي مادة بيئيًا، ولا توصية بجرعة أو باستخدام مادة بعينها. يلزم تقييم علمي من مختصين مخوّلين وجهات بيئية معتمدة قبل أي قرار.</span></div>
  </div></div>`;
}

/* ---------- reports ---------- */
const REP = {
  shipments: ['الشحنات', 'pkg'], transport: ['تاريخ النقل', 'truck'], deviations: ['انحرافات المسار', 'alert'], incidents: ['الحوادث', 'siren'], inventory: ['المخزون', 'warehouse'], deliveries: ['تأكيدات التسليم', 'pkgcheck'], environment: ['التحليل البيئي', 'waves'], audit: ['سجل التدقيق', 'shield']
};
function repData() {
  const t = S.ui.repType; let cols = [], rows = [], statuses = [], counts = {};
  const add = (k) => counts[k] = (counts[k] || 0) + 1;
  if (t === 'shipments') { cols = ['رقم الشحنة', 'المادة', 'الكمية', 'المستورد', 'المخزن', 'الحالة', 'التاريخ']; statuses = Object.keys(ST).map(k => [k, ST[k][0]]); rows = S.shipments.map(s => ({ date: s.createdAt, st: s.status, key: s.id, a: 'ship', cells: [bid(s.id), esc(R.chem(s.chemId).name), kg(s.qty), esc(R.imp(s.impId).name), esc(R.wh(s.whId).name), stBadge(s.status), fmtD(s.createdAt)], raw: [s.id, R.chem(s.chemId).name, s.qty, R.imp(s.impId).name, R.wh(s.whId).name, ST[s.status][0], isoDate(s.createdAt)] })); }
  if (t === 'transport') { cols = ['رقم الشحنة', 'المسار', 'بدء الرحلة', 'الوصول', 'التقدم', 'التأخير', 'الانحرافات', 'الحالة']; statuses = Object.keys(ST).map(k => [k, ST[k][0]]); rows = S.shipments.filter(s => s.trip).map(s => ({ date: s.trip.startedAt, st: s.status, key: s.id, a: 'ship', cells: [bid(s.id), esc(ROUTES[s.route].name), fmtD(s.trip.startedAt), s.trip.arrivedAt ? fmtD(s.trip.arrivedAt) : '—', Math.round(s.trip.progress * 100) + '%', s.trip.delay ? s.trip.delay + ' د' : '—', s.trip.devCount ? badge(s.trip.devCount, 'crit') : '0', stBadge(s.status)], raw: [s.id, ROUTES[s.route].name, isoDate(s.trip.startedAt), s.trip.arrivedAt ? isoDate(s.trip.arrivedAt) : '', Math.round(s.trip.progress * 100), s.trip.delay, s.trip.devCount, ST[s.status][0]] })); }
  if (t === 'deviations') { cols = ['التنبيه', 'الشحنة', 'النوع', 'الوصف', 'المستوى', 'الحالة', 'الوقت']; statuses = [['active', 'نشط'], ['resolved', 'تمت المعالجة']]; const K = { deviation: 'انحراف عن المسار', door: 'فتح باب', delay: 'تأخير' }; rows = S.alerts.filter(a => K[a.kind]).map(a => ({ date: a.ts, st: a.active ? 'active' : 'resolved', key: a.ref, a: 'ship', cells: [bid(a.id), bid(a.ref), K[a.kind], esc(a.desc), badge(a.level === 'critical' ? 'حرج' : 'تحذير', a.level === 'critical' ? 'crit' : 'warn'), a.active ? badge('نشط', 'crit') : badge('تمت المعالجة', 'ok'), fmtD(a.ts)], raw: [a.id, a.ref, K[a.kind], a.desc, a.level, a.active ? 'نشط' : 'تمت المعالجة', isoDate(a.ts)] })); }
  if (t === 'incidents') { cols = ['البلاغ', 'الشحنة', 'النوع', 'الخطورة (AI)', 'الحالة', 'الوقت']; statuses = Object.keys(INC_ST).map(k => [k, INC_ST[k][0]]); rows = S.incidents.map(i => ({ date: i.ts, st: i.status, key: i.id, a: 'open-inc', cells: [bid(i.id), bid(i.shipmentId), esc(i.type), badge(i.analysis.risk, i.analysis.level), badge(INC_ST[i.status][0], INC_ST[i.status][1]), fmtD(i.ts)], raw: [i.id, i.shipmentId, i.type, i.analysis.risk, INC_ST[i.status][0], isoDate(i.ts)] })); }
  if (t === 'inventory') { cols = ['الحركة', 'النوع', 'المخزن', 'المادة', 'الكمية (كغ)', 'المرجع', 'التاريخ']; statuses = Object.keys(TX_T).map(k => [k, TX_T[k][0]]); rows = S.tx.map(x => ({ date: x.ts, st: x.type, key: x.ref, a: 'ref', cells: [bid(x.id), badge(TX_T[x.type][0], TX_T[x.type][1]), bid(x.wh), esc(R.chem(x.chemId).name), `<bdi class="num">${x.type === 'reserve' ? '(' + fmtN(x.qty) + ')' : fmtN(x.qty)}</bdi>`, bid(x.ref), fmtD(x.ts)], raw: [x.id, TX_T[x.type][0], x.wh, R.chem(x.chemId).name, x.qty, x.ref, isoDate(x.ts)] })); }
  if (t === 'deliveries') { cols = ['أمر التسليم', 'المستلم', 'المادة', 'الكمية', 'الحالة', 'الموقّع', 'تاريخ التسليم']; statuses = Object.keys(DLV_ST).map(k => [k, DLV_ST[k][0]]); rows = S.deliveries.map(d => ({ date: d.deliveredAt || d.createdAt, st: d.status, key: d.id, a: 'ref', cells: [bid(d.id), esc(R.rcp(d.recipientId).name), esc(R.chem(d.chemId).name), kg(d.qty), badge(DLV_ST[d.status][0], DLV_ST[d.status][1]), esc(d.signer || '—'), d.deliveredAt ? fmtD(d.deliveredAt) : '—'], raw: [d.id, R.rcp(d.recipientId).name, R.chem(d.chemId).name, d.qty, DLV_ST[d.status][0], d.signer || '', d.deliveredAt ? isoDate(d.deliveredAt) : ''] })); }
  if (t === 'environment') { cols = ['العملية', 'المادة', 'نوع النفط', 'الجرعة %', 'الفعالية الملاحَظة', 'اكتمال البيانات', 'الحالة']; statuses = [['منفذة', 'منفذة'], ['مخططة', 'مخططة']]; rows = S.env.map(o => ({ date: o.date, st: o.status, key: null, cells: [bid(o.id), esc(o.disp), esc(o.oil), o.dor ?? '—', o.eff != null ? o.eff + '%' : '—', o.completeness + '%', badge(o.status, o.status === 'منفذة' ? 'ok' : 'info')], raw: [o.id, o.disp, o.oil, o.dor, o.eff, o.completeness, o.status] })); }
  if (t === 'audit') { cols = ['المعرّف', 'الوقت', 'الدور', 'الإجراء', 'المرجع']; statuses = Object.entries(ROLES).map(([k, r]) => [k, r.name]); rows = S.acts.map(a => ({ date: a.ts, st: a.role, key: a.ref, a: 'ref', cells: [bid(a.id), fmtD(a.ts), esc(ROLES[a.role] ? ROLES[a.role].name : a.role), esc(a.text), a.ref ? bid(a.ref) : '—'], raw: [a.id, a.ts, ROLES[a.role] ? ROLES[a.role].name : a.role, a.text, a.ref || ''] })); }
  const q = S.ui.repQ.trim(), fs = S.ui.repStatus, from = S.ui.repFrom, to = S.ui.repTo;
  rows = rows.filter(r => (fs === 'all' || r.st === fs) && (!q || r.raw.join(' ').includes(q)) && (!from || isoDate(r.date) >= from) && (!to || isoDate(r.date) <= to)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  rows.forEach(r => add((statuses.find(s => s[0] === r.st) || [0, r.st])[1]));
  return { cols, rows, statuses, counts };
}
function viewReports0() {
  const t = S.ui.repType; const d = repData(); const ref = S.ui.reportRef && getShip(S.ui.reportRef);
  return ({
    kind: "reports" as const,
    heading: ({ title: 'التقارير وسجل التدقيق', description: 'تقارير قابلة للتصفية لكل مراحل دورة حياة الشحنة، مع سجل تدقيق يوثّق كل إجراء ودوره ووقته.', actions: `<button class="btn" data-a="rep-preview">${ic('doc', 16)} معاينة قابلة للطباعة</button><button class="btn btn-primary" data-a="rep-csv">${ic('copy', 16)} نسخ البيانات (CSV)</button>` }),
    refSection: ref ? ({ bid: toText(bid(ref.id)), stBadge: toText(stBadge(ref.status)), buttonShipReportDataX: toText(ref.id), docIcon: ({ name: 'doc', size: 14 }), xIcon: ({ name: 'x', size: 14 }), shipDl: toText(shipDl(ref)), shipTimeline: toText(shipTimeline(ref.id)) }) : null,
    objectEntriesRepRows: Object.entries(REP).map(([k, [l, i]]) => ({ buttonRepTypeClass: "tab " + toText(t === k ? 'on' : ''), buttonRepTypeDataX: toText(k), iIcon: ({ name: i, size: 15 }), l: toText(l) })),
    searchIcon: ({ name: 'search', size: 16 }),
    inputValue: toText(S.ui.repQ),
    tAudit: toText(t === 'audit' ? 'الدور' : 'الحالة'),
    dStatusesRows: d.statuses.map(([k, l]) => ({ optionValue: toText(k), selected: toText(S.ui.repStatus === k ? 'selected' : ''), l: toText(l) })),
    inputValue2: toText(S.ui.repFrom),
    inputValue3: toText(S.ui.repTo),
    dColsRows: d.cols.map(c => ({ c: toText(c) })),
    dRows: toText(d.rows.map(r => `<tr class="${r.key ? 'click' : ''}" ${r.key ? `data-a="${r.a}" data-x="${r.key}"` : ''}>${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${d.cols.length}" class="empty">لا توجد نتائج مطابقة للتصفية</td></tr>`),
    dRowsLength: toText(d.rows.length)
  });
}
function modalRepPreview() {
  const d = repData(); const t = S.ui.repType;
  return modalWrap('معاينة التقرير', `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · نموذج أولي</span></div><h2>تقرير ${REP[t][0]}</h2><div class="p-meta">تاريخ الإصدار ${fmtD(nowIso())} · ${d.rows.length} سجل${S.ui.repFrom || S.ui.repTo ? ` · الفترة ${S.ui.repFrom || '—'} إلى ${S.ui.repTo || '—'}` : ''}</div></div><span class="p-stamp">بيانات محاكاة</span></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr>${d.cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r => `<tr>${r.raw.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <div class="p-foot">أُعد هذا التقرير آليًا ضمن نموذج أولي لمسابقة. الأسماء والأرقام خيالية. للطباعة استخدم أمر الطباعة في المتصفح بعد فتح الصفحة مباشرة.</div></div>`, `${printBtn()}<button class="btn" data-a="rep-csv">${ic('copy', 16)} نسخ البيانات (CSV)</button><button class="btn" data-a="modal-close">إغلاق</button>`, 'xl');
}
function modalShipReport(id) {
  const s = getShip(id); if (!s) return ''; const c = R.chem(s.chemId); const inc = s.incidentId ? getInc(s.incidentId) : null;
  const dl = S.deliveries.filter(d => d.src === id); const tx = S.tx.filter(x => x.ref === id || dl.some(d => d.id === x.ref));
  return modalWrap(`تقرير الشحنة ${bid(id)}`, `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · تقرير دورة حياة شحنة</span></div><h2>${esc(c.name)} — ${kg(s.qty)}</h2><div class="p-meta">رقم الشحنة ${bid(id)} · UN ${bid(c.un)} · فئة ${c.cls} · أُصدر ${fmtD(nowIso())}</div></div>${qrBox(`CHEMTRACK|SHIP|${id}|DEMO`, id, 92)}</div>
  <span class="p-stamp">تقرير محاكاة — لأغراض العرض</span>
  <h4>البيانات الأساسية</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>المستورد</th><td>${esc(R.imp(s.impId).name)}</td><th>الناقل</th><td>${esc(R.trn(s.trnId).name)}</td></tr><tr><th>السائق</th><td>${esc(R.drv(s.drvId).name)}</td><th>المركبة</th><td>${bid(s.vehId)}</td></tr><tr><th>المسار</th><td>${esc(ROUTES[s.route].name)}</td><th>التصريح</th><td>${s.permit ? bid(s.permit.no) : '—'}</td></tr><tr><th>الحالة</th><td>${ST[s.status][0]}</td><th>المستلم في المخزن</th><td>${s.receivedQty ? kg(s.receivedQty) : '—'}</td></tr></tbody></table></div>
  ${s.trip ? `<h4>ملخص الرحلة</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>البدء</th><td>${fmtD(s.trip.startedAt)}</td><th>الوصول</th><td>${s.trip.arrivedAt ? fmtD(s.trip.arrivedAt) : '—'}</td></tr><tr><th>نقاط التفتيش</th><td>${s.trip.passed.length} من ${ROUTES[s.route].cps.length}</td><th>الانحرافات / التأخير</th><td>${s.trip.devCount} / ${s.trip.delay} دقيقة</td></tr></tbody></table></div>` : ''}
  ${inc ? `<h4>البلاغ المرتبط</h4><div class="tbl-wrap"><table class="tbl"><tbody><tr><th>البلاغ</th><td>${bid(inc.id)}</td><th>النوع</th><td>${esc(inc.type)}</td></tr><tr><th>التصنيف الأولي (AI — محاكاة)</th><td>${inc.analysis.risk}</td><th>الحالة</th><td>${INC_ST[inc.status][0]}</td></tr></tbody></table></div>` : ''}
  ${tx.length ? `<h4>حركات المخزون المرتبطة</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الحركة</th><th>النوع</th><th>الكمية (كغ)</th><th>المرجع</th></tr></thead><tbody>${tx.map(x => `<tr><td>${bid(x.id)}</td><td>${TX_T[x.type][0]}</td><td>${fmtN(x.qty)}</td><td>${bid(x.ref)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${dl.length ? `<h4>التسليم النهائي</h4><div class="tbl-wrap"><table class="tbl"><tbody>${dl.map(d => `<tr><th>${bid(d.id)}</th><td>${esc(R.rcp(d.recipientId).name)}</td><td>${kg(d.qty)}</td><td>${DLV_ST[d.status][0]}${d.signer ? ' — ' + esc(d.signer) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <h4>سجل التدقيق</h4>${shipTimeline(id)}
  <div class="p-foot">جميع البيانات والقرارات والتحليلات في هذا التقرير محاكاة. لا يمثل وثيقة رسمية.</div></div>`, `${printBtn()}<button class="btn" data-a="modal-close">إغلاق</button>`, 'xl');
}
function modalReset() {
  return modalWrap('إعادة ضبط البيانات التجريبية', `<p>ستُحذف جميع التغييرات التي أجريتها (الشحنات الجديدة، القرارات، البلاغات، حركات المخزون) وتعود المنصة إلى البيانات الأولية. يُحفظ هذا في المتصفح الحالي فقط.</p>`, `<button class="btn btn-crit" data-a="do-reset">${ic('refresh', 16)} إعادة الضبط</button><button class="btn" data-a="modal-close">إلغاء</button>`);
}

/* ================= live data engine, fleet map, shipment lookup (public + in-platform) ================= */
const pad2s = d => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const livePill = (on = true) => `<span class="live ${on ? '' : 'off'}"><i></i>${on ? 'مباشر' : 'متوقف'} · <bdi class="mono">${pad2s(new Date())}</bdi></span>`;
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
  return `<div class="lim ${over ? 'bad' : ''}"><div><small>الحد الآمن لـ ${esc(c.name)}</small><b class="num">${lim} °C</b></div><div class="lim-bar"><i style="width:${Math.min(100, cur / (lim * 1.25) * 100)}%"></i><u style="left:${100 / 1.25}%"></u></div><span class="small">${over ? 'فوق الحد: أُطلق تنبيه' : 'ضمن الحد'}</span></div><p class="small muted lim-off">${ic('signal', 13)} إذا انقطعت شبكة الجوال، تحفظ البوابة القراءات وترسلها عند عودتها، وتصل التنبيهات الحرجة عبر القمر الصناعي.</p>`;
}
function telemetryCard(sh) {
  const t = Date.now() / 1000; const live = sh.trip && MOVING.includes(sh.status) && sh.trip.state !== 'stopped';
  const tile = (label, icn, val, unit, key, tone) => `<div class="tel ${(key === 'temp' && sh.trip && sh.trip.heat) || (key === 'gas' && sh.trip && sh.trip.gas) ? 'bad' : ''}"><small>${ic(icn, 13)} ${label}</small><b class="num">${val} <small>${unit}</small></b>${key ? spark(sh, key, tone) : ''}</div>`;
  return `<div class="card"><div class="card-h"><div><h3>بيانات المركبة اللحظية</h3><span class="sub">قراءات حساسات محاكاة تتحدث كل 3 ثوانٍ</span></div>${livePill(live)}</div><div class="card-b"><div class="tels">
    ${tile('السرعة', 'gauge', Math.round(TELEM.speed(sh, t)), 'كم/س', live ? 'speed' : '', '--blue')}
    ${tile('حرارة الحمولة', 'flask', TELEM.temp(sh, t).toFixed(1), '°C', 'temp', '--amber')}
    ${tile('ضغط الصهريج', 'layers', TELEM.press(sh, t).toFixed(2), 'bar', 'press', '--teal')}
    ${tile('مؤشر الغاز', 'alert', TELEM.gas(sh, t).toFixed(1), 'ppm', 'gas', sh.trip && sh.trip.gas ? '--red' : '--navy')}
  </div>${connCard(sh)}${limitNote(sh)}<div class="row-wrap small" style="margin-top:10px;gap:14px"><span>${ic('door', 14)} حساس الباب: <b style="color:${sh.trip && sh.trip.door ? 'var(--red-ink)' : 'var(--teal-ink)'}">${sh.trip && sh.trip.door ? 'مفتوح' : 'مغلق'}</b></span><span>${ic('signal', 14)} ${live ? TELEM.sats(sh, t) : 0} أقمار GPS</span><span>${ic('pin', 14)} <bdi class="mono">${latLon(sh)}</bdi></span></div></div></div>`;
}

/* ---------- live engine ---------- */
let liveT = null;
function liveTick() {
  if (languageState.current && languageState.current !== LANG) return;
  if (!S.demo.active) {
    S.shipments.forEach(sh => {
      const t = sh.trip; if (!t || !MOVING.includes(sh.status) || ['arrived', 'stopped'].includes(t.state) || t.stopU) return;
      const d = 30 / (ROUTES[sh.route].mins * 60) * (t.state === 'delayed' ? 0.35 : 1);
      if (t.progress + d >= 0.97) { if (!t.deviated && sh.status !== 'incident') { endTrip(sh); toast(`وصلت الشحنة ${sh.id} إلى ${R.wh(sh.whId).name} — بانتظار اعتماد الاستلام`, 'ok'); } return; }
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
  return `<svg class="map" viewBox="40 30 640 400" role="img" aria-label="خريطة الأسطول المباشرة">
    <rect x="-200" y="-200" width="1200" height="900" class="m-land"/>
    <path d="M170 248 C250 222 352 236 430 284 S596 326 676 326 L640 382 C560 384 470 354 398 332 S246 300 160 300 Z" class="m-mtn"/>
    <path d="${coast} L900 420 L900 -200 L-200 -200 L-200 36 Z" class="m-sea"/>
    <path d="${coast}" class="m-coast" stroke-width="1.6" fill="none"/>
    <text x="520" y="120" class="m-sl" font-size="15" text-anchor="middle">خليج عُمان</text>
    ${TOWNS.map(([n, x, y]) => `<g transform="translate(${x} ${y})"><circle r="2.6" class="m-town"/><text y="-6" class="m-tl" font-size="11" text-anchor="middle">${n}</text></g>`).join('')}
    ${Object.values(ROUTES).map(r => `<polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route-casing" stroke-width="7"/><polyline points="${r.pts.map(p => p.join(',')).join(' ')}" class="m-route" stroke-width="3" opacity=".55"/>`).join('')}
    <g transform="translate(125 84)"><rect x="-6" y="-6" width="12" height="12" rx="2" class="m-end"/></g>
    ${live.map(sh => { const p = truckXY(sh); const al = sh.trip.deviated || sh.trip.door || sh.status === 'incident'; const wn = sh.status === 'delayed'; return `<g class="m-truck ${al ? 'alert' : ''} ${wn ? 'warn' : ''}" transform="translate(${p.x} ${p.y})" data-a="open-track" data-x="${sh.id}" style="cursor:pointer"><title>${sh.id}</title><circle r="16" class="m-pulse"/><circle r="11" class="m-truck-bg"/><path d="M-6 -3.2h6.4v6.4h-6.4zM1.4 -1.4h2.8l2 2v2.6h-4.8z" class="m-truck-ic"/><rect x="13" y="-9" width="40" height="17" rx="5" class="m-tag-bg"/><text x="33" y="3.5" class="m-tag" text-anchor="middle">${sh.id.slice(-4)}</text></g>`; }).join('')}
  </svg>`;
}
function liveFeed(n = 7) {
  const acts = [...S.acts].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, n);
  const ago = ts => { const s = Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 1000)); return s < 60 ? `قبل ${s} ث` : s < 3600 ? `قبل ${Math.round(s / 60)} د` : s < 86400 ? `قبل ${Math.round(s / 3600)} س` : fmtD(ts, false); };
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
  return `<div class="look-search ${pub ? 'pub' : ''}"><div class="ls-row"><div class="search" style="flex:1;min-width:220px">${ic('search', 18)}<input class="inp inp-lg" id="${pub ? 'pub-q' : 'look-q'}" data-q="lookQ" data-enter="look-go" value="${esc(S.ui.lookQ || '')}" placeholder="أدخل رقم الشحنة، مثل CT-2026-0425" autocomplete="off" dir="ltr"></div><button class="btn btn-primary btn-lg" data-a="look-go">${ic('search', 16)} بحث</button><button class="btn btn-outline btn-lg" data-a="look-scan">${ic('qr', 16)} مسح QR الشحنة</button></div>
  <div class="row-wrap small" style="gap:6px;margin-top:10px"><span class="muted">جرّب:</span>${samples.map(s => `<button class="chipbtn" data-a="look-pick" data-x="${s.id}">${bid(s.id)}</button>`).join('')}</div></div>`;
}
function lookupResult(pub) {
  if (S.ui.scanning === 'look') return `<div class="card"><div class="card-b">${scannerBox(true, '', '', 'QR')}</div></div>`;
  if (!S.ui.lookId) return S.ui.lookMiss ? `<div class="card"><div class="empty">${ic('search', 26)}<p>لم يتم العثور على شحنة بالرقم «${esc(S.ui.lookMiss)}». تأكد من الرقم أو امسح رمز QR الملصق على الشاحنة.</p></div></div>` : '';
  const sh = getShip(S.ui.lookId); if (!sh) return '';
  const c = R.chem(sh.chemId), r = ROUTES[sh.route], t = sh.trip, v = R.veh(sh.vehId);
  const moving = t && MOVING.includes(sh.status); const eta = t ? etaOf(sh) : null;
  const STEPS = [['التسجيل', true], ['الاعتماد الجمركي', !!sh.permit], ['النقل', !!t], ['الوصول', t && t.state === 'arrived' || sh.status === 'received'], ['الاستلام في المخزن', sh.status === 'received']];
  const curI = STEPS.findIndex(s => !s[1]);
  return `<div class="card look-head"><div class="card-b row-wrap" style="gap:16px;align-items:center">
      ${qrBox(`CHEMTRACK|SHIP|${sh.id}|DEMO`, sh.id, 84)}
      <div style="flex:1;min-width:220px"><div class="row-wrap" style="gap:10px"><h2 style="font-size:22px">${bid(sh.id)}</h2>${stBadge(sh.status)}${moving ? livePill(sh.trip.state !== 'stopped') : ''}</div><p class="muted" style="margin-top:4px">${esc(sh.origin)} ${ic('arrowL', 14)} ${esc(R.wh(sh.whId).name)}</p></div>
      ${pub ? '' : `<div class="row-wrap"><button class="btn" data-a="ship" data-x="${sh.id}">${ic('eye', 15)} التفاصيل الكاملة</button>${moving ? `<button class="btn btn-primary" data-a="open-track" data-x="${sh.id}">${ic('truck', 15)} لوحة التتبع</button>` : ''}</div>`}
    </div>
    <div class="card-b" style="border-top:1px solid var(--line)"><div class="steps">${STEPS.map((s, i) => `<div class="st ${s[1] ? 'done' : i === curI ? 'cur' : ''}"><i>${s[1] ? ic('check', 13) : i + 1}</i><span>${s[0]}</span></div>`).join('')}</div></div></div>
  <div class="grid g-map">
    <div class="stack">
      <div class="card"><div class="card-h"><div><h3>التتبع المباشر</h3><span class="sub">${t ? esc(locText(sh)) : 'لم تبدأ الرحلة بعد'}</span></div>${t ? `<span class="badge b-sim">موقع محاكى</span>` : ''}</div><div class="card-b stack">
        <div class="map-wrap">${mapSvg(sh.route, { truck: !!t, progress: t ? t.progress : 0, passed: t ? t.passed : [], deviated: t && t.deviated, alert: t && (t.deviated || t.door || sh.status === 'incident') })}${mapLegend()}</div>
        ${t ? `<div class="stats st4"><div class="stat"><small>${ic('route', 13)} التقدم</small><b>${Math.round(t.progress * 100)}%</b></div><div class="stat"><small>${ic('clock', 13)} ETA</small><b>${t.state === 'arrived' ? 'وصلت' : fmtT(eta.at)}</b></div><div class="stat"><small>${ic('pin', 13)} المتبقي</small><b>${Math.round(r.km * (1 - t.progress))} <small>كم</small></b></div><div class="stat"><small>${ic('shield', 13)} نقاط التفتيش</small><b>${t.passed.length}/${r.cps.length}</b></div></div><div class="prog ${t.deviated ? 'crit' : ''}"><i style="width:${t.progress * 100}%"></i></div>` : `<div class="notice info">${ic('info', 16)}<span>${sh.status === 'pending_customs' ? 'الشحنة بانتظار مراجعة الجمارك، وسيظهر موقعها عند بدء الرحلة.' : sh.status === 'approved' ? 'الشحنة معتمدة وجاهزة للنقل، وسيظهر موقعها عند بدء الرحلة.' : 'لا تتوفر بيانات تتبع لهذه الشحنة.'}</span></div>`}
      </div></div>
      ${t ? telemetryCard(sh) : ''}
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><h3>محتوى الشحنة</h3><span class="badge b-sim">بيانات محاكاة</span></div><div class="card-b stack">
        <div class="row">${hz(c.cls, true)}${unp(c.kemler, c.un, true)}<div><b style="font-size:15.5px">${esc(c.name)}</b><div class="small muted" dir="ltr" style="text-align:start">${esc(c.en)}</div></div></div>
        <dl class="dl">
          <div><dt>الكمية</dt><dd>${kg(sh.qty)}<small>${tons(sh.qty)}</small></dd></div>
          <div><dt>UN Number</dt><dd>UN ${bid(c.un)}</dd></div>
          <div><dt>فئة الخطر</dt><dd>فئة ${c.cls}<small>${(HZ[c.cls] || HZ['9']).label}</small></dd></div>
          <div><dt>مجموعة التعبئة</dt><dd>${esc(c.pg)}</dd></div>
          <div><dt>وسيلة النقل</dt><dd>${esc(v.type)}<small>${bid(v.id)}</small></dd></div>
          <div><dt>شركة النقل</dt><dd>${esc(R.trn(sh.trnId).name)}</dd></div>
          <div><dt>الجهة المرسلة</dt><dd>${esc(R.imp(sh.impId).name)}</dd></div>
          <div><dt>الوجهة</dt><dd>${esc(R.wh(sh.whId).name)}<small>${esc(sh.dest)}</small></dd></div>
          ${pub ? '' : `<div><dt>السائق</dt><dd>${esc(R.drv(sh.drvId).name)}<small>${bid(sh.drvId)}</small></dd></div><div><dt>تصريح النقل</dt><dd>${sh.permit ? bid(sh.permit.no) : '—'}</dd></div>`}
        </dl>
        <div class="small"><b>متطلبات النقل:</b> ${esc(c.transport)}</div>
      </div></div>
      <div class="card safety-card"><div class="card-b row" style="align-items:flex-start;gap:12px">${ic('siren', 22)}<div class="stack-s" style="gap:4px"><b>إذا رأيت هذه الشاحنة في حادث</b><span class="small">ابتعد عنها وعن أي سائل أو أبخرة، ولا تحاول المساعدة في التعامل مع المادة. اتصل بالطوارئ على الرقم <bdi class="mono" style="font-weight:700">9999</bdi> وأعطهم رقم UN الظاهر على اللوحة البرتقالية: <bdi class="mono" style="font-weight:700">${c.un}</bdi>.</span></div></div></div>
      <div class="card"><div class="card-h"><h3>سجل الشحنة</h3></div><div class="card-b">${t && t.events.length ? `<ul class="feed">${t.events.slice(0, 8).map(e => `<li><time>${fmtT(e.ts)}</time><span class="t-${e.tone}">${esc(e.text)}</span></li>`).join('')}</ul>` : shipTimeline(sh.id)}</div></div>
    </div>
  </div>`;
}
function viewLookup() {
  return ({
    kind: "lookup" as const,
    heading: ({ title: 'البحث عن شحنة', description: 'ابحث برقم الشحنة أو رقم المركبة أو رقم التصريح لعرض محتواها وموقعها وبياناتها اللحظية.', actions: '' }),
    lookupSearch: toText(lookupSearch(false)),
    lookupResult: toText(lookupResult(false))
  });
}
function viewTrackPublic() {
  return ({
    kind: "public-tracking" as const,
    langBtn: toText(langBtn()),
    arrowLIcon: ({ name: 'arrowR', size: 16 }),
    truckIcon: ({ name: 'truck', size: 14 }),
    lookupSearch: toText(lookupSearch(true)),
    lookupResult: toText(lookupResult(true)),
    simNote: toText(simNote('التتبع والقراءات اللحظية في هذا النموذج محاكاة تتحدث كل 3 ثوانٍ، ولا ترتبط بأجهزة GPS أو حساسات حقيقية.'))
  });
}

/* ================= AI Safety Agent, notification center, driver app, smart routes, system status ================= */
const RISK = { low: ['منخفضة', 'ok', 1], med: ['متوسطة', 'info', 2], high: ['مرتفعة', 'warn', 3], crit: ['حرجة', 'crit', 4] };
const riskBadge = lv => badge('خطورة ' + RISK[lv][0], RISK[lv][1]);
const meter4 = n => `<span class="meter">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
function shipRisk(sh) {
  const t = sh.trip || {}; const c = R.chem(sh.chemId); let s = 0; const why = [];
  if (sh.status === 'incident') { s += 4; why.push('يوجد بلاغ حادث نشط على الشحنة'); }
  if (t.gas) { s += 4; why.push('حساس الغاز سجّل تركيزًا أعلى من الحد الطبيعي'); }
  if (t.heat) { s += 3; why.push('حرارة الحمولة تجاوزت الحد التشغيلي (45°C)'); }
  if (t.deviated) { s += 2; why.push('الشاحنة خارج المسار المعتمد'); }
  if (t.door) { s += 2; why.push('فتح باب الحمولة خارج موقع مصرح'); }
  if (t.stopU) { s += 1; why.push('توقف غير معتاد خارج نقاط التوقف المعتمدة'); }
  if (sh.status === 'delayed') { s += 1; why.push('تأخر عن الجدول الزمني'); }
  if (['2.3', '6.1'].includes(c.cls) && s) s += 1;
  const lv = s >= 6 ? 'crit' : s >= 4 ? 'high' : s >= 2 ? 'med' : 'low';
  return { s, lv, why };
}
const ALERT_KINDS = {
  temp: ['ارتفاع درجة الحرارة', 'flask'], leak: ['مؤشر تسرب كيميائي', 'alert'], deviation: ['انحراف عن المسار', 'route'], stop: ['توقف غير معتاد', 'pause'],
  delay: ['تأخر التسليم', 'clock'], license: ['انتهاء صلاحية تصريح', 'id'], incident: ['حادث يستدعي المراجعة العاجلة', 'siren'], door: ['فتح باب غير مصرح', 'door'],
  customs: ['طلب تعديل جمركي', 'shield'], stock: ['انخفاض المخزون', 'warehouse']
};
function alertTo(kind) {
  const m = { temp: ['مسؤول السلامة', 'شركة النقل', 'السائق'], leak: ['مسؤول السلامة', 'الجهة الرقابية', 'شركة النقل'], deviation: ['شركة النقل', 'مسؤول السلامة'], stop: ['شركة النقل'], delay: ['الشركة المستوردة', 'مدير المخزن'], license: ['الشركة المعنية', 'الجهة الرقابية'], incident: ['مسؤول السلامة', 'الجهة الرقابية', 'شركة النقل'], door: ['شركة النقل', 'مسؤول السلامة'], customs: ['الشركة المستوردة'] };
  return m[kind] || ['مدير النظام'];
}
function stockAlerts() {
  return S.inventory.filter(i => i.qty - i.reserved < (i.min || 10000)).map(i => ({ id: 'STK-' + i.id, level: 'warning', kind: 'stock', title: `انخفاض مخزون ${R.chem(i.chemId).name}`, desc: `المتاح ${kg(i.qty - i.reserved)} أقل من الحد الأدنى ${kg(i.min || 10000)} في ${R.wh(i.wh).name}.`, ref: i.wh, ts: nowIso(), active: true, to: ['مدير المخزن', 'الشركة المستوردة'], dynamic: true }));
}
function allAlerts() { return [...S.alerts, ...stockAlerts()].sort((a, b) => (b.active - a.active) || String(b.ts).localeCompare(String(a.ts))); }
function unreadCount() { S.notifRead ||= {}; return allAlerts().filter(a => a.active && !S.notifRead[a.id]).length; }

/* ---------- AI agent: automatic analysis ---------- */
function agentAuto(sh, kind) {
  if (!sh) return; S.agentLog ||= [];
  const r = shipRisk(sh); const c = R.chem(sh.chemId); const t = sh.trip || {};
  const trig = (ALERT_KINDS[kind] || [kind])[0];
  const acts = [];
  if (t.gas || kind === 'leak') acts.push('إيقاف الشاحنة في موقع آمن بعيدًا عن المناطق السكنية والتجمعات، وإبعاد الأشخاص عن محيطها.');
  if (t.heat || kind === 'temp') acts.push('عدم فتح الصهريج، ومتابعة قراءة الحرارة كل دقيقة، وإبلاغ مسؤول السلامة إذا استمر الارتفاع.');
  if (t.deviated || kind === 'deviation') acts.push('التواصل مع السائق للتحقق من سبب الانحراف وتوجيهه إلى أقرب نقطة على المسار المعتمد.');
  if (t.stopU || kind === 'stop') acts.push('الاتصال بالسائق للتأكد من سلامته وسبب التوقف.');
  if (t.door || kind === 'door') acts.push('التحقق من سلامة الأختام عند أقرب نقطة تفتيش.');
  acts.push(`تجهيز بيانات المادة لفرق الاستجابة: UN ${c.un}، فئة الخطر ${c.cls}، وصحيفة بيانات السلامة (SDS).`);
  const e = { id: 'AGT-' + pad4((S.agentLog.length ? +S.agentLog[0].id.slice(4) : 0) + 1), ts: nowIso(), shipId: sh.id, trigger: trig, kind, lv: r.lv, why: r.why.length ? r.why : [trig], acts, status: 'new' };
  S.agentLog.unshift(e); if (S.agentLog.length > 40) S.agentLog.length = 40;
  return e;
}

/* ---------- notification center (dropdown) ---------- */
function notifPanel() {
  const f = S.ui.notifF; const list = allAlerts().filter(a => f === 'all' || (f === 'crit' ? a.level === 'critical' : a.kind === f)).slice(0, 12);
  const kinds = ['all', 'crit', 'temp', 'leak', 'deviation', 'stop', 'delay', 'license', 'stock'];
  const lab = k => k === 'all' ? 'الكل' : k === 'crit' ? 'حرجة' : ALERT_KINDS[k][0];
  return `<div class="notif-panel" role="dialog" aria-label="مركز التنبيهات"><div class="np-h"><b>مركز التنبيهات</b><span class="small muted">${unreadCount()} غير مقروءة</span><button class="linklike small" data-a="notif-readall">تعليم الكل كمقروء</button></div>
  <div class="np-f">${kinds.map(k => `<button class="chipbtn ${f === k ? 'on' : ''}" data-a="notif-f" data-x="${k}">${lab(k)}</button>`).join('')}</div>
  <div class="np-l">${list.map(a => notifItem(a)).join('') || '<div class="empty small">لا توجد تنبيهات من هذا النوع</div>'}</div>
  <div class="np-foot"><button class="btn btn-sm" data-a="go" data-x="alerts">عرض كل التنبيهات</button><span class="small muted">التنبيهات تُرسل داخل المنصة فقط (محاكاة)</span></div></div>`;
}
function notifItem(a, full = false) {
  const k = ALERT_KINDS[a.kind] || ['تنبيه', 'bell']; const unread = a.active && !(S.notifRead || {})[a.id];
  const sh = String(a.ref).startsWith('CT-') ? getShip(a.ref) : null;
  return `<div class="np-i l-${a.level} ${a.active ? '' : 'res'} ${unread ? 'unread' : ''}"><span class="a-ic">${ic(k[1], 16)}</span><div style="flex:1;min-width:0">
    <div class="row between" style="gap:8px"><b>${esc(a.title)}</b>${a.level === 'critical' ? badge('حرج', 'crit') : a.level === 'warning' ? badge('تحذير', 'warn') : badge('معلومة', 'info')}</div>
    <p>${esc(a.desc)}</p>
    <small>${k[0]} · ${fmtD(a.ts)}${sh && sh.trip ? ` · ${ic('pin', 11)} ${esc(locText(sh))}` : ''}</small>
    ${full ? `<small>أُرسل داخل المنصة إلى: ${(a.to || alertTo(a.kind)).join('، ')}</small>` : ''}
    <div class="row-wrap" style="gap:6px;margin-top:6px">
      <button class="btn btn-sm" data-a="alert-open" data-x="${a.id}">${ic('eye', 13)} فتح</button>
      ${a.active && (a.level === 'critical' || a.kind === 'incident') && sh ? `<button class="btn btn-sm btn-crit-o" data-a="alert-escalate" data-x="${a.id}">${ic('send', 13)} مراجعة وتصعيد</button>` : ''}
      ${unread ? `<button class="btn btn-sm btn-ghost" data-a="notif-read" data-x="${a.id}">تعليم كمقروء</button>` : ''}
    </div></div></div>`;
}
function viewAlerts() {
  const f = S.ui.notifF; const list = allAlerts().filter(a => f === 'all' || (f === 'crit' ? a.level === 'critical' : a.kind === f));
  const kinds = ['all', 'crit', ...Object.keys(ALERT_KINDS)];
  const cnt = k => allAlerts().filter(a => a.active && (k === 'all' || (k === 'crit' ? a.level === 'critical' : a.kind === k))).length;
  return ({
    kind: "alerts" as const,
    heading: ({ title: 'مركز التنبيهات', description: 'كل التنبيهات التلقائية في مكان واحد: الحساسات، المسار، التأخير، التراخيص، المخزون، والحوادث. عند اكتشاف خطر يُنشأ تنبيه ويُرسل للمستخدمين المسؤولين داخل المنصة، ويمكن تصعيده للجهة المختصة بعد التحقق والموافقة.', actions: `<button class="btn" data-a="notif-readall">${ic('check', 15)} تعليم الكل كمقروء</button>` }),
    kindsRows: kinds.map(k => ({ buttonNotifFClass: "chipbtn " + toText(f === k ? 'on' : ''), buttonNotifFDataX: toText(k), kAll: toText(k === 'all' ? 'الكل' : k === 'crit' ? 'حرجة' : ALERT_KINDS[k][0]), cnt: toText(cnt(k)) })),
    list: toText(list.map(a => notifItem(a, true)).join('') || '<div class="empty">لا توجد تنبيهات من هذا النوع حاليًا</div>'),
    simNote: toText(simNote('لا تُرسل التنبيهات إلى أي جهة حكومية فعلية. في التشغيل الحقيقي تحتاج المنصة خدمة إشعارات (رسائل نصية، بريد، إشعارات تطبيق) واتفاقيات ربط رسمية.'))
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
    return `الشحنة ${sh.id}: ${c.name} (UN ${c.un}) — ${kg(sh.qty)}. الحالة: ${ST[sh.status][0]}.${t ? ` التقدم ${Math.round(t.progress * 100)}%، الموقع: ${locText(sh)}.` : ''} مستوى الخطورة الحالي: ${RISK[r.lv][0]}${r.why.length ? ` — السبب: ${r.why.join('، ')}` : ''}.`;
  }
  if (has(['خطر', 'خطورة', 'مخاطر', 'risk', 'danger'])) {
    const l = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => [x, shipRisk(x)]).sort((a, b) => b[1].s - a[1].s);
    if (!l.length) return 'لا توجد شحنات على الطريق حاليًا.';
    return 'ترتيب الشحنات على الطريق حسب الخطورة: ' + l.map(([x, r]) => `${x.id} (${RISK[r.lv][0]}${r.why.length ? ': ' + r.why[0] : ''})`).join('؛ ') + '.';
  }
  if (has(['تنبيه', 'تنبيهات', 'alert'])) {
    const a = allAlerts().filter(x => x.active);
    return a.length ? `يوجد ${a.length} تنبيهات نشطة، منها ${a.filter(x => x.level === 'critical').length} حرجة. أحدثها: ${a.slice(0, 3).map(x => x.title).join('؛ ')}.` : 'لا توجد تنبيهات نشطة الآن.';
  }
  if (has(['مخزون', 'المخزون', 'inventory', 'stock'])) {
    const l = stockAlerts(); const tot = S.inventory.reduce((x, i) => x + i.qty, 0);
    return `إجمالي المخزون ${tons(tot)} في ${S.reg.warehouses.length} مخازن. ${l.length ? `مواد تحت الحد الأدنى: ${l.map(x => x.title.replace('انخفاض مخزون ', '')).join('، ')}.` : 'لا توجد مواد تحت الحد الأدنى.'}`;
  }
  if (has(['حادث', 'حوادث', 'بلاغ', 'incident'])) {
    const o = S.incidents.filter(i => i.status !== 'closed');
    return `عدد البلاغات المسجلة ${S.incidents.length}، المفتوح منها ${o.length}.${o.length ? ' أحدثها: ' + o[0].id + ' — ' + o[0].type + ' (خطورة ' + o[0].analysis.risk + ').' : ''}`;
  }
  if (has(['سلامة', 'تسرب', 'إجراء', 'safety', 'leak'])) return 'إجراءات أولية عامة: إبعاد الأشخاص عن المركبة، وعدم لمس المادة أو محاولة احتوائها إلا من فرق مدربة، والوقوف بعكس اتجاه الريح، والاتصال بالطوارئ 9999 مع ذكر رقم UN. هذه إرشادات عامة وليست إجراءات طوارئ رسمية.';
  return 'يمكنني الإجابة عن: حالة شحنة معينة (اكتب رقمها مثل CT-2026-0425)، الشحنات الأعلى خطورة، التنبيهات النشطة، المخزون المنخفض، البلاغات، أو إجراءات السلامة العامة.';
}
/* ---------- تسليط الضوء على وكيل الذكاء الاصطناعي ---------- */
const AGT_MAT = [
  { n: 'حمض الكبريتيك', al: ['كبريتيك', '1830'], lim: 40 },
  { n: 'هيدروكسيد الصوديوم', al: ['هيدروكسيد', 'صودا كاوية', 'الصودا الكاوية', '1824'], lim: 40 },
  { n: 'حمض الهيدروكلوريك', al: ['هيدروكلوريك', '1789'], lim: 40 },
  { n: 'الميثانول', al: ['ميثانول', '1230'], lim: 30 },
  { n: 'نترات الأمونيوم', al: ['نترات الأمونيوم', 'نترات الامونيوم', '1942'], lim: 35 },
  { n: 'بيروكسيد الهيدروجين', al: ['بيروكسيد', 'ماء الأكسجين', '2014'], lim: 30 },
  { n: 'هيبوكلوريت الصوديوم', al: ['هيبوكلوريت', 'كلوركس', 'مبيض', '1791'], lim: 30 },
  { n: 'الأمونيا', al: ['امونيا', 'أمونيا', 'الأمونيا', 'الامونيا', '1005'], lim: 30 },
  { n: 'الكلور', al: ['كلور', 'الكلور'], lim: 40 },
  { n: 'الأسيتون', al: ['اسيتون', 'أسيتون', 'الأسيتون', 'الاسيتون'], lim: 30 },
  { n: 'حمض النيتريك', al: ['نيتريك', 'النيتريك'], lim: 40 }
];
const AGT_AMBIENT = 45;
function agtFind(low) {
  let best = null, bl = 0;
  AGT_MAT.forEach(m => m.al.forEach(a => { if (low.includes(a) && a.length > bl) { best = m; bl = a.length; } }));
  return best;
}
function agtCool(m) {
  return m.lim <= 30
    ? `في صيف عُمان قد تصل حرارة الحمولة إلى ${AGT_AMBIENT}° أو أكثر، وهذا فوق الحد. يُنصح بخزان مبرّد أو معزول ومظلل، وسينبّه الوكيل إذا تجاوز الحساس ${m.lim}°.`
    : `هذا الحد أقل قليلًا من ذروة حر الصيف، لذا استخدم خزانًا معزولًا ومظللًا وشغّل التبريد إذا اقترب الحساس من ${m.lim}°. وسينبّه الوكيل إذا تجاوزه.`;
}
function agtLive(sh) {
  const c = R.chem(sh.chemId); const m = agtFind((c.en + ' ' + c.name + ' ' + c.un).toLowerCase()); const lim = m ? m.lim : 40;
  const cur = TELEM.temp(sh, Date.now() / 1000); return { c, lim, cur, over: cur > lim, near: cur > lim - 4 };
}
function agentReply(q) {
  if (FLOW_Q.test(String(q || '').toLowerCase())) return '§flow';
  const s = String(q || '').trim(); const low = s.toLowerCase();
  const m = agtFind(low); const hasN = /CT-\d{4}-\d{4}/i.test(s);
  const tempQ = /حرار|درج|تبريد|تبرد|برد|تتحمل|يتحمل|تحمل|°|حر\b/.test(low);
  const sensorQ = /حساس|قراء|الآن|الان|حالي|لحظ/.test(low) && /حرار|درج|حساس|قراء/.test(low);
  if (m && tempQ && !hasN) {
    return `${m.n}: أقصى حرارة موصى بها للتخزين والنقل هي ${m.lim}°م. ${agtCool(m)} (قيمة تجريبية، ويؤكدها مهندس كيميائي من صحيفة بيانات السلامة.)`;
  }
  if (/تحتاج.*(تبريد|تبرد)|أي.*(تبريد|تبرد)|اي.*(تبريد|تبرد)|تبريد/.test(low) && !m) {
    const live = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => ({ x, ...agtLive(x) }));
    if (!live.length) return 'لا توجد شحنات على الطريق الآن.';
    const need = live.filter(r => r.lim < AGT_AMBIENT - 5 || r.near);
    return need.length ? 'الشحنات التي تحتاج ضبط حرارة الآن: ' + need.map(r => `${r.x.id} (${r.c.name}، الحد ${r.lim}°، الآن ${r.cur.toFixed(1)}°${r.over ? '، فوق الحد' : ''})`).join('؛ ') + '.' : 'لا توجد شحنات على الطريق تحتاج تبريدًا إضافيًا الآن.';
  }
  if (sensorQ || (hasN && tempQ)) {
    const one = hasN ? findShip((s.match(/CT-\d{4}-\d{4}/i) || [''])[0]) : null;
    const list = (one && one.trip ? [one] : S.shipments.filter(x => x.trip && MOVING.includes(x.status))).map(x => ({ x, ...agtLive(x) }));
    if (!list.length) return 'لا توجد شاحنة ترسل بيانات الحساسات الآن.';
    return 'قراءات الحساسات الحالية: ' + list.map(r => `${r.x.id} (${r.c.name}) عند ${r.cur.toFixed(1)}° والحد ${r.lim}°. ${r.over ? 'فوق الحد: شغّل التبريد وأبلغ مسؤول السلامة.' : r.near ? 'قريبة من الحد: راقبها عن قرب.' : 'ضمن الحد.'}`).join(' ');
  }
  return agentReply0(q);
}
function sensorLinkCard() {
  const rows = S.shipments.filter(x => x.trip && MOVING.includes(x.status)).map(x => ({ x, ...agtLive(x) }));
  const step = (i, t, d) => `<div class="pl"><b>${i}</b><span>${t}<small>${d}</small></span></div>`;
  return `<div class="card"><div class="card-h"><div><h3>${ic('signal', 17)} الوكيل متصل بحساسات الشاحنات</h3><span class="sub">يقارن الوكيل كل قراءة حرارة بحد المادة الموجودة على الشاحنة</span></div>${livePill()}</div><div class="card-b stack">
    <div class="pipe">${step(1, 'الحساسات', 'حرارة وغاز وباب وGPS')}<i>‹</i>${step(2, 'البوابة', '5G أو قمر صناعي')}<i>‹</i>${step(3, 'وكيل الذكاء', 'يقارن بحد المادة')}<i>‹</i>${step(4, 'الإجراء', 'تنبيه ونصيحة')}</div>
    ${rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الشحنة</th><th>المادة</th><th>الآن</th><th>الحد</th><th>قرار الوكيل</th></tr></thead><tbody>${rows.map(r => `<tr><td>${bid(r.x.id)}</td><td>${esc(r.c.name)}</td><td class="nowrap"><b class="num">${r.cur.toFixed(1)}°</b></td><td class="nowrap num">${r.lim}°</td><td>${r.over ? badge('فوق الحد: برّد وأبلغ', 'crit') : r.near ? badge('قريبة من الحد: مراقبة', 'warn') : badge('ضمن الحد', 'ok')}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty small">لا توجد شاحنات ترسل بيانات الآن.</div>'}
    <p class="small muted">القراءات هنا محاكاة. فريق الميكاترونكس يربط الحساس الحقيقي، ويبقى منطق الوكيل كما هو.</p></div></div>`;
}
function agentCaps() {
  const caps = [['مساعد الدردشة للوجستيات', 'يجيب عن أسئلة مثل «كم درجة حرارة تتحملها هذه المادة؟» ليقرر فريق اللوجستيات هل يحتاج تبريدًا.', 'agent', 'وكيل السلامة الذكي'], ['مراقب الحساسات', 'يقرأ حساسات الحرارة والغاز والباب في الشاحنة ويقارنها بحد كل مادة.', 'tracking', 'التتبع المباشر'], ['فرز الحوادث', 'يقرأ بلاغ السائق وصورته، ويقيّم الخطر ويحدد الجهة المسؤولة.', 'incident', 'الحوادث'], ['فحص التحميل والتخزين', 'يبيّن هل يمكن تخزين أو تحميل مادتين معًا، ولماذا.', 'advisor', 'مستشار التخزين'], ['تخطيط المسار الذكي', 'يختار المسار المعتمد الأكثر أمانًا بعد الجمارك ويعيد التخطيط عند الطوارئ.', 'route', 'تخطيط المسار'], ['قارئ المستندات', 'يستخرج المادة ورقم الأمم المتحدة وفئة الخطر من صحيفة بيانات السلامة.', 'sds', 'قارئ المستندات'], ['المستشار البيئي', 'يقارن عمليات استخدام مواد معالجة التسرب السابقة ويقترح خيارات أقل أثرًا.', 'environment', 'الأثر البيئي'], ['التقارير التلقائية', 'يكتب التقرير الأسبوعي للجهة الرقابية من البيانات الحية.', 'reports', 'التقارير']];
  const crit = [['ملاءمة المشكلة (30%)', 'يجيب عن سؤال يومي لفرق اللوجستيات ويراقب حمولات قد تكون خطرة في حر عُمان.'], ['إمكانات السوق (25%)', 'وكيل واحد يخدم الناقلين والمخازن والمصانع والجهات الرقابية، مما يدعم اشتراكًا لكل شركة.'], ['الابتكار (20%)', 'الوكيل مربوط بحساسات حقيقية وبحد كل مادة، وليس روبوت دردشة عامًا.'], ['الجدوى التقنية (15%)', 'يعمل اليوم بالقواعد، وينتقل نفس المسار إلى نموذج ذكاء اصطناعي عبر سيرفر آمن، مع اعتماد شخص للقرارات الحرجة.'], ['قدرة الفريق (10%)', 'أدوار البرمجيات والكيمياء والميكاترونكس تملك كل منها جزءًا من الحلقة.']];
  return `<div class="notice info">${ic('spark', 16)}<span><b>وكيل واحد على امتداد الرحلة كلها.</b> يراقب ويجيب ويشرح ويوصي، والأشخاص يعتمدون كل قرار حرج.</span></div>
  <div class="grid g2">${caps.map(c => `<div class="card"><div class="card-b stack" style="gap:8px"><h3 style="margin:0">${c[0]}</h3><p style="margin:0;color:var(--ink-2)">${c[1]}</p><div><button class="btn btn-sm" data-a="go" data-x="${c[2]}">${ic('chevL', 14)} ${c[3]}</button></div></div></div>`).join('')}</div>
  <div class="card"><div class="card-h"><h3>كيف يدعم الوكيل معايير التحكيم</h3></div><div class="tbl-wrap"><table class="tbl"><tbody>${crit.map(r => `<tr><td class="nowrap"><b>${r[0]}</b></td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div></div>`;
}

const FLOW_Q = /كيف.*(تنتقل|تصل|ينتقل|يصل|تُنقل).*(بيانات|حساس|قراءات)|مسار البيانات|تدفق البيانات|معمارية|بنية النظام|كيف يعمل النظام|من الحساس إلى المنصة|من الحساس الى المنصة/;
const FLOW_ROWS = [['أقمار GNSS', 'لا شيء', 'تبث الإشارة للجميع', 'راديو من الفضاء'], ['محطات OmanCORSNet', 'أقمار GNSS', 'البوابة (التصحيحات)', 'إنترنت'], ['الحساسات (باب، حرارة، غاز)', 'قياس مباشر من الشاحنة', 'البوابة', 'كابل أو لاسلكي قصير'], ['البوابة (Gateway + GPS)', 'أقمار GNSS + الحساسات', 'المنصة', '4G'], ['شبكة Omantel 4G', 'البوابة', 'الإنترنت ← المنصة', 'شبكة المحمول'], ['المنصة (السحابة)', 'البوابة', 'الشاشات والتنبيهات', 'إنترنت'], ['الذكاء الاصطناعي', 'بيانات المنصة', 'تنبيهات للجهات', 'داخل المنصة'], ['الدفاع المدني / الشركة', 'المنصة', 'بلاغ أو إجراء', 'إشعار أو تطبيق']];
function msgHtml(t) {
  if (t === '§flow') return `<p style="margin:0 0 8px">هكذا تنتقل البيانات من الشاحنة إلى المنصة، خطوة بخطوة:</p><div class="tbl-wrap"><table class="tbl flow-t"><thead><tr><th>الجزء</th><th>يستقبل من</th><th>يرسل إلى</th><th>بأي وسيلة</th></tr></thead><tbody>${FLOW_ROWS.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin:8px 0 0">تصوّر مقترح للمعمارية. محطات OmanCORSNet وشبكة Omantel جهات مقترحة للربط وليست تكاملًا قائمًا.</p>`;
  return esc(t);
}
function chatBox() {
  const msgs = (S.chat || []).slice(-14);
  const sugg = ['كم درجة حرارة يتحملها حمض الكبريتيك؟', 'هل تحتاج الأمونيا إلى تبريد؟', 'أي الشحنات تحتاج تبريدًا الآن؟', 'قراءات الحساسات الحالية', 'ما الشحنات الأعلى خطورة الآن؟', 'كيف تنتقل البيانات من الحساس إلى المنصة؟'];
  return `<div class="card chat"><div class="card-h"><div><h3>${ic('spark', 17)} محادثة مع AI Safety Agent</h3><span class="sub">مساعد قائم على قواعد يقرأ بيانات المنصة — ليس نموذجًا لغويًا متصلًا</span></div>${(S.chat || []).length ? `<button class="btn btn-sm btn-ghost" data-a="chat-clear">مسح المحادثة</button>` : ''}</div>
  <div class="chat-l" id="chat-l">${msgs.length ? msgs.map(m => `<div class="msg ${m.who}"><div class="bubble">${msgHtml(m.text)}</div><small>${fmtT(m.ts)}</small></div>`).join('') : `<div class="empty small">${ic('spark', 22)}<p>اسأل عن حالة الشحنات أو المخاطر أو التنبيهات.</p></div>`}${S.ui.chatBusy ? '<div class="msg agent"><div class="bubble typing"><i></i><i></i><i></i></div></div>' : ''}</div>
  <div class="chat-s">${sugg.map(x => `<button class="chipbtn" data-a="chat-sugg" data-x="${esc(x)}">${esc(x)}</button>`).join('')}</div>
  <div class="chat-in"><input class="inp" id="chat-q" data-q="chatQ" data-enter="chat-send" value="${esc(S.ui.chatQ || '')}" placeholder="اكتب سؤالك…" autocomplete="off"><button class="btn btn-primary" data-a="chat-send" ${S.ui.chatBusy ? 'disabled' : ''}>${ic('send', 15)} إرسال</button></div></div>`;
}
function agentEntry(e) {
  const sh = getShip(e.shipId) || {}; const open = S.ui.agentSel === e.id;
  return `<div class="ag-i ${open ? 'open' : ''}"><button class="ag-h" data-a="agent-sel" data-x="${e.id}"><span class="lv-dot lv-${e.lv}"></span><span style="flex:1;min-width:0;text-align:start"><b>${esc(e.trigger)}</b> · ${bid(e.shipId)}<small class="muted" style="display:block">${fmtD(e.ts)}</small></span>${riskBadge(e.lv)}</button>
  ${open ? `<div class="ag-b"><div class="risk ${RISK[e.lv][1] === 'ok' ? 'low' : RISK[e.lv][1]}">${meter4(RISK[e.lv][2])}<b>${RISK[e.lv][0]}</b><span class="small" style="margin-inline-start:auto">${esc(R.chem(sh.chemId).name || '')}</span></div>
    <div><h5>لماذا صدر التنبيه؟</h5><ul>${e.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
    <div><h5>إجراءات سلامة أولية مقترحة</h5><ul>${e.acts.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
    <div class="row-wrap"><button class="btn btn-sm btn-primary" data-a="agent-report" data-x="${e.id}">${ic('doc', 14)} تقرير الحادث</button><button class="btn btn-sm" data-a="open-track" data-x="${e.shipId}">${ic('truck', 14)} تتبع الشحنة</button>${sh.incidentId ? `<button class="btn btn-sm btn-crit-o" data-a="open-inc" data-x="${sh.incidentId}">${ic('siren', 14)} البلاغ والتصعيد</button>` : `<button class="btn btn-sm btn-crit-o" data-a="agent-to-inc" data-x="${e.shipId}">${ic('siren', 14)} فتح بلاغ وتصعيد</button>`}</div></div>` : ''}</div>`;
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
    heading: ({ title: 'AI Safety Agent', description: 'وكيل ذكي يراقب بيانات الشحنات والحساسات والبلاغات، ويصنّف الخطورة إلى أربعة مستويات، ويشرح سبب كل تنبيه، ويقترح إجراءات أولية تخضع لمراجعة بشرية.', actions: livePill() }),
    alertIcon: ({ name: 'alert', size: 16 }),
    lowMedHighCritRows: ['low', 'med', 'high', 'crit'].map(lv => ({ divClass: "rs rs-" + toText(lv), riskLv0: toText(RISK[lv][0]), cnt: toText(cnt(lv)) })),
    sensorLinkCard: toText(sensorLinkCard()),
    chatBox: toText(chatBox()),
    uploadIcon: ({ name: 'upload', size: 17 }),
    sShipmentsFilterXXTrip: S.shipments.filter(x => x.trip).map(x => ({ optionValue: toText(x.id), selected: toText(x.id === S.ui.agentShip ? 'selected' : ''), xId: toText(x.id), rChemXChemIdName: toText(R.chem(x.chemId).name) })),
    agentImg: toText(agentImg ? `<img src="${agentImg}" alt="صورة الحادث المرفوعة">` : `${ic('upload', 26)}<span>اضغط لاختيار صورة من جهازك</span><small class="muted">JPG أو PNG — تبقى الصورة في متصفحك فقط</small>`),
    agentImg2: toText(agentImg ? `<button class="linklike small" data-a="agent-img-clear">إزالة الصورة</button>` : ''),
    leakLeakingLiquidFireSmokeOr: [['leak', 'سائل متسرب'], ['fire', 'دخان أو حريق'], ['odor', 'أبخرة أو رائحة'], ['injuries', 'إصابات'], ['residential', 'قرب منطقة سكنية']].map(([k, l]) => ({ labelClass: "chk " + toText(fl[k] ? 'on' : ''), labelFor: "if-" + toText(k), inputId: "if-" + toText(k), inputDataImgf: toText(k), checked: toText(fl[k] ? 'checked' : ''), l: toText(l) })),
    disabled: toText(S.ui.analyzing ? 'disabled' : ''),
    sUiAnalyzing: toText(S.ui.analyzing ? '<span class="spin"></span> جارٍ التحليل…' : ic('spark', 16) + ' تحليل وإنشاء بلاغ'),
    liveLength: toText(live.length ? `<ul class="mon">${live.sort((a, b) => b[1].s - a[1].s).map(([x, r]) => `<li><span class="lv-dot lv-${r.lv}"></span><div style="flex:1;min-width:0"><b>${bid(x.id)}</b> · ${esc(R.chem(x.chemId).name)}<small class="muted" style="display:block">${r.why.length ? esc(r.why.join('، ')) : 'لا توجد مؤشرات غير طبيعية'}</small></div>${riskBadge(r.lv)}<button class="icon-btn" data-a="open-track" data-x="${x.id}" aria-label="تتبع">${ic('truck', 15)}</button></li>`).join('')}</ul>` : '<div class="empty small">لا توجد شاحنات على الطريق</div>'),
    logLength: toText(log.length),
    logLength2: toText(log.length ? log.slice(0, 12).map(agentEntry).join('') : `<div class="empty small">${ic('spark', 22)}<p>لا توجد تحليلات بعد. جرّب محاكاة ارتفاع الحرارة أو تسرب الغاز من صفحة التتبع.</p></div>`)
  });
}
function modalAgentReport(id) {
  const e = (S.agentLog || []).find(x => x.id === id); if (!e) return '';
  const sh = getShip(e.shipId) || {}; const c = R.chem(sh.chemId);
  return modalWrap('تقرير الحادث — AI Safety Agent', `<div class="paper" id="print-area"><div class="p-head"><div><div class="row" style="gap:10px;margin-bottom:6px">${LOGO_BIG(40)}<span class="p-meta">ChemTrack AI · AI Safety Agent</span></div><h2>تقرير حادث أولي ${bid(e.id)}</h2><div class="p-meta">التاريخ ${fmtD(e.ts)} · الشحنة ${bid(e.shipId)}</div></div><span class="p-stamp">تحليل محاكى — للمراجعة البشرية</span></div>
  <div class="tbl-wrap"><table class="tbl"><tbody><tr><th>المادة</th><td>${esc(c.name)} (UN ${c.un}، فئة ${c.cls})</td><th>الكمية</th><td>${kg(sh.qty)}</td></tr><tr><th>الموقع</th><td colspan="3">${sh.trip ? esc(locText(sh)) + ' — ' + latLon(sh) : '—'}</td></tr><tr><th>المحفّز</th><td>${esc(e.trigger)}</td><th>مستوى الخطورة</th><td>${RISK[e.lv][0]}</td></tr><tr><th>المركبة / السائق</th><td>${bid(sh.vehId)}</td><td colspan="2">${esc(R.drv(sh.drvId).name || '')}</td></tr></tbody></table></div>
  <h4>سبب التنبيه</h4><ul>${e.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
  <h4>إجراءات أولية مقترحة</h4><ul>${e.acts.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
  <div class="p-foot">تقرير آلي ضمن نموذج أولي. لا يمثل إجراءات طوارئ رسمية، وأي قرار يتطلب مراجعة مسؤول مخوّل والجهات المختصة.</div></div>`, `${printBtn()}<button class="btn" data-a="modal-close">إغلاق</button>`, 'xl');
}
const canPrint = () => { try { return window.self === window.top; } catch (e) { return false; } };
const printBtn = () => canPrint() ? `<button class="btn btn-primary" data-a="print">${ic('doc', 15)} تنزيل PDF / طباعة</button>` : `<span class="small muted">${ic('info', 13)} تنزيل PDF متاح عند فتح الموقع مباشرة (مثل رابط Netlify)</span>`;

/* ---------- driver app ---------- */
function viewDriverApp() {
  const drv = R.drv(S.ui.drvId); const mine = S.shipments.filter(s => s.drvId === S.ui.drvId && (['approved', 'arrived'].includes(s.status) || MOVING.includes(s.status)));
  const cur = mine.find(s => MOVING.includes(s.status)) || mine[0];
  const c = cur ? R.chem(cur.chemId) : null; const t = cur && cur.trip;
  return ({
    kind: "driver" as const,
    heading: ({ title: 'تطبيق السائق', description: 'واجهة مبسطة للجوال يستخدمها السائق أو المندوب أثناء الرحلة.', actions: `<div class="fld" style="min-width:220px"><label class="lab" for="drv-sel">السائق (للعرض)</label><select id="drv-sel" data-ch="drvId">${S.reg.drivers.map(d => `<option value="${d.id}" ${d.id === S.ui.drvId ? 'selected' : ''}>${d.name}</option>`).join('')}</select></div>` }),
    idIcon: ({ name: 'id', size: 16 }),
    drvName: toText(drv.name || ''),
    licBadge: toText(licBadge(drv.expiry)),
    sUiDrvMsgSection: S.ui.drvMsg ? ({ checkIcon: ({ name: 'check', size: 16 }), sUiDrvMsg: toText(S.ui.drvMsg) }) : null,
    sUiSosSection: S.ui.sos ? ({ sirenIcon: ({ name: 'siren', size: 18 }) }) : null,
    cur: toText(cur ? `<div class="ph-card"><div class="row between"><b>${bid(cur.id)}</b>${stBadge(cur.status)}</div><div class="row" style="gap:10px;margin-top:8px">${hz(c.cls)}${unp(c.kemler, c.un)}<span class="small"><b>${esc(c.name)}</b><br>${kg(cur.qty)}</span></div>
      <div class="map-wrap" style="margin-top:10px">${mapSvg(cur.route, { truck: !!t, progress: t ? t.progress : 0, passed: t ? t.passed : [], deviated: t && t.deviated, alert: t && (t.deviated || t.door || t.heat || t.gas) })}</div>
      ${t ? `<div class="row between small" style="margin-top:8px"><span>${ic('flag', 13)} ${t.state === 'arrived' ? 'وصلت' : 'الوصول ' + fmtT(etaOf(cur).at)}</span><span>${Math.round(t.progress * 100)}%</span></div><div class="prog"><i style="width:${t.progress * 100}%"></i></div>` : `<p class="small muted" style="margin-top:8px">${ROUTES[cur.route].name}</p>`}
    </div>
    <div class="ph-acts">
      ${cur.status === 'approved' ? `<button class="btn btn-primary btn-lg" data-a="drv-act" data-x="start">${ic('play', 16)} بدء الرحلة</button>` : ''}
      ${t && MOVING.includes(cur.status) && cur.status !== 'incident' ? `<button class="btn" data-a="drv-act" data-x="cp">${ic('shield', 15)} مررت بنقطة تفتيش</button><button class="btn" data-a="drv-act" data-x="${t.stopU ? 'resume' : 'rest'}">${ic(t.stopU ? 'play' : 'pause', 15)} ${t.stopU ? 'استئناف الرحلة' : 'توقف للاستراحة'}</button><button class="btn btn-ok" data-a="drv-act" data-x="arrive">${ic('flag', 15)} وصلت — تأكيد التسليم</button>` : ''}
      ${t && t.state === 'arrived' ? `<div class="notice ok">${ic('check', 16)}<span>تم تأكيد الوصول إلكترونيًا. ينتظر اعتماد الاستلام من المخزن.</span></div>` : ''}
      <button class="btn" data-a="drv-act" data-x="report">${ic('upload', 15)} رفع صورة أو بلاغ</button>
      <button class="btn btn-crit btn-lg sos" data-a="sos">${ic('siren', 18)} طوارئ SOS</button>
    </div>
    <div class="ph-card"><b>${ic('shield', 15)} تعليمات السلامة الأساسية</b><ul class="lims" style="margin-top:6px"><li>${esc(c.safety)}</li><li>${esc(c.transport)}</li><li>التزم بالمسار المعتمد، ولا تتوقف إلا في نقاط التوقف المسموح بها.</li><li>في حال تسرب أو حريق: ابتعد عن المركبة واتصل بـ 9999 وأعطهم رقم UN ${c.un}.</li></ul></div>`
    : `<div class="empty">${ic('truck', 26)}<p>لا توجد شحنات مخصصة لهذا السائق حاليًا.</p></div>`),
    mineLength1Section: mine.length > 1 ? ({ mineLength: toText(mine.length), mineRows: mine.map(s => ({ bid: toText(bid(s.id)), rChemSChemIdName: toText(R.chem(s.chemId).name), stBadge: toText(stBadge(s.status)) })) }) : null
  });
}

/* ---------- smart route suggestions ---------- */
function routeOptions(sh) {
  const r = ROUTES[sh.route]; const c = R.chem(sh.chemId);
  const base = [{ k: 'safe', name: 'المسار الآمن المعتمد', via: r.via, km: r.km, mins: r.mins, ok: true, score: 94, note: 'يتجنب المراكز السكنية والأنفاق، ويمر بنقاط التفتيش الإلكترونية، ومسموح لنقل المواد الخطرة.' }];
  if (r.km > 30) {
    base.push({ k: 'short', name: 'المسار الأقصر', via: 'عبر الطرق الداخلية والمناطق السكنية', km: Math.round(r.km * 0.88), mins: Math.round(r.mins * 0.86), ok: false, score: 38, note: `غير مسموح: يمر بمناطق سكنية مكتظة وطرق غير مصنّفة لنقل مواد الفئة ${c.cls}. لا يُختار رغم أنه الأقصر.` });
    base.push({ k: 'alt', name: 'مسار بديل احتياطي', via: 'الطريق الساحلي القديم', km: Math.round(r.km * 1.09), mins: r.mins + 24, ok: true, score: 81, note: 'مسموح، لكنه أطول ويتوقع تأخيرًا بنحو 20 دقيقة بسبب أعمال صيانة (محاكاة).' });
  }
  return base;
}
function smartRoutes(sh) {
  const opts = routeOptions(sh); const pick = (S.ui.routePick || {})[sh.id] || 'safe';
  return `<div class="card"><div class="card-h"><div><h3>${ic('spark', 17)} اقتراحات المسار الذكي</h3><span class="sub">تُقترح بعد الاعتماد الجمركي مع مراعاة قيود نقل المواد الخطرة</span></div><span class="badge b-warn">${ic('info', 12)} Google Maps غير مفعّل</span></div><div class="card-b stack">
  ${opts.map(o => `<div class="ropt ${o.ok ? '' : 'bad'} ${pick === o.k ? 'on' : ''}"><div class="row between" style="gap:8px"><b>${o.name}</b>${o.ok ? (o.k === 'safe' ? badge('موصى به', 'ok') : badge('مسموح', 'info')) : badge('غير مسموح', 'crit')}</div><small class="muted">${esc(o.via)}</small>
    <div class="row-wrap small" style="gap:14px;margin-top:6px"><span>${ic('route', 13)} ${o.km} كم</span><span>${ic('clock', 13)} ${Math.floor(o.mins / 60)} س ${pad(o.mins % 60)} د</span><span>${ic('shield', 13)} مؤشر الأمان ${o.score}/100</span></div>
    <p class="small" style="margin-top:6px">${esc(o.note)}</p>${o.ok && sh.status === 'approved' && pick !== o.k ? `<button class="btn btn-sm" style="margin-top:6px" data-a="route-pick" data-x="${sh.id}|${o.k}">اختيار هذا المسار</button>` : ''}</div>`).join('')}
  <div class="notice sim">${ic('info', 16)}<span>المسارات أعلاه محاكاة. الربط مع Google Maps Routes API يتطلب مفتاح API يُحفظ على خادم (Backend) وليس في المتصفح، ثم تُطبَّق قيود المواد الخطرة على المسارات المقترحة.</span></div>
  </div></div>`;
}

/* ---------- system / integration status ---------- */
function viewSystem() {
  const W = ['يعمل فعليًا', 'ok'], M = ['محاكاة', 'warn'], B = ['يحتاج Backend أو تكامل', 'crit'];
  const rows = [
    ['واجهة المنصة والتنقل والأدوار وزر الرجوع', W, 'تعمل بالكامل في المتصفح', '—'],
    ['حفظ البيانات التجريبية', W, 'تُحفظ في متصفح كل مستخدم على حدة', 'قاعدة بيانات مشتركة على خادم'],
    ['توليد QR Code لكل شحنة وسجل', W, 'رموز QR حقيقية قابلة للقراءة', '—'],
    ['التحقق من الحقول والتراخيص وتواريخ انتهائها', W, 'منطق فعلي على بيانات تجريبية', 'ربط بسجلات التراخيص الرسمية'],
    ['المخزون والاستلام والصرف والتوقيع الإلكتروني', W, 'تحديث فعلي للأرصدة داخل النموذج', 'قاعدة بيانات وتوقيع موثّق قانونيًا'],
    ['مسح QR بالكاميرا', M, 'محاكاة دون الوصول للكاميرا', 'صلاحية الكاميرا ومكتبة قراءة QR'],
    ['تتبع GPS والخريطة', M, 'مواقع محاكاة تتحرك كل 3 ثوانٍ على خريطة توضيحية', 'أجهزة تتبع في الشاحنات وخادم استقبال بيانات وخرائط فعلية'],
    ['حساسات الحرارة والضغط والغاز والأبواب', M, 'قراءات محاكاة وأزرار لمحاكاة الشذوذ', 'أجهزة IoT في الصهاريج'],
    ['تخطيط المسار الذكي (Google Maps Routes API)', B, 'خيارات مسار محاكاة مع قيود المواد الخطرة', 'مفتاح API على خادم وسيط وطبقة قيود المسارات'],
    ['AI Safety Agent والمحادثة', M, 'قواعد بسيطة تقرأ بيانات المنصة', 'نموذج ذكاء اصطناعي عبر Backend ومراجعة مختصين'],
    ['تحليل صور الحوادث', M, 'الصورة تُرفق فقط ولا تُحلَّل', 'نموذج رؤية حاسوبية مدرّب'],
    ['التنبيهات والإشعارات', M, 'داخل المنصة فقط', 'خدمة إشعارات (SMS، بريد، Push)'],
    ['الربط مع الجمارك والدفاع المدني وهيئة البيئة', B, 'واجهة مقترحة للجهة الرقابية', 'اتفاقيات تكامل رسمية وواجهات برمجية حكومية'],
    ['تسجيل الدخول والهوية الرقمية', B, 'تبديل أدوار تجريبي دون تسجيل دخول', 'نظام مصادقة وهوية رقمية معتمدة'],
    ['تقارير PDF', W, 'عبر الطباعة في المتصفح عند فتح الموقع مباشرة', 'توليد PDF على الخادم (اختياري)'],
    ['التحليل البيئي للمشتتات', M, 'بيانات افتراضية وتحليل توضيحي', 'بيانات مختبرية معتمدة وتقييم علمي']
  ];
  const n = k => rows.filter(r => r[1] === k).length;
  return ({
    kind: "integrations" as const,
    heading: ({ title: 'حالة التكامل والتشغيل', description: 'ما الذي يعمل فعليًا في النموذج الأولي، وما الذي يعمل بالمحاكاة، وما الذي يحتاج إلى Backend أو تكامل خارجي للتشغيل الحقيقي.', actions: '' }),
    n: toText(n(W)),
    n2: toText(n(M)),
    n3: toText(n(B)),
    rowsRows: rows.map(r => ({ r0: toText(r[0]), badge: toText(badge(r[1][0], r[1][1])), r2: toText(r[2]), r3: toText(r[3]) })),
    simNote: toText(simNote('لا تُخزَّن أي مفاتيح API سرية في كود المتصفح. أي تكامل خارجي يتم عبر خادم وسيط.'))
  });
}

/* ================= app: render, events, actions, charts, guided demo ================= */
/* ---------- خارطة الطريق والنطاق والسوق ---------- */
function viewRoadmap() {
  const tab = S.ui.rmTab || 'phases';
  const T = [['phases', 'مراحل التطوير', 'flag'], ['scope', 'نطاق النموذج الأولي', 'check'], ['market', 'السوق والمنافسون', 'chart'], ['agent', 'وكيل الذكاء الاصطناعي', 'spark'], ['qa', 'أسئلة اللجنة', 'spark']];
  const PH = [
    { n: 1, t: 'النقل والتسليم', w: 'الأسابيع 1–6', st: ['ظاهر في هذا النموذج', 'ok'], pts: ['سجلات الشحنات والشركات والسائقين والمركبات مع هوية QR والتحقق من التراخيص (نموذج تجريبي)', 'إنشاء الرحلة وتخطيط المسار بعد الاعتماد، مع تتبع GPS لحظي ونقاط تفتيش وتنبيهات الانحراف', 'تطبيق للسائق لإرسال صور الأعطال والحوادث', 'أول وكيل ذكاء اصطناعي لتصنيف البلاغات، مع مراجعة بشرية للقرارات الحرجة', 'توثيق الاستلام والتسليم إلكترونيًا'] },
    { n: 2, t: 'إدارة المواد الكيميائية', w: 'الأسابيع 7–11', st: ['محاكاة جزئية', 'warn'], pts: ['قاعدة بيانات كاملة للمواد الخطرة وأرقام الأمم المتحدة والتراخيص وصلاحيات الجهات', 'مخزون المستودعات: الوارد والصادر والمتبقي مرتبطًا بالشحنات المعتمدة', 'اختبار حساسات الشاحنة (الباب والحرارة والغاز) مع تنبيهات خاصة بكل مادة', 'لوحات المتابعة وسجلات التدقيق، مع اختبار الصلاحيات وحماية البيانات'] },
    { n: 3, t: 'التحليل البيئي الذكي', w: 'الأسابيع 12–17', st: ['محاكاة فقط', 'info'], pts: ['توثيق المواد المستخدمة في معالجة التسرب النفطي: النوع والتركيز والكمية والمكان والوقت والظروف', 'مقارنة الوكيل الذكي بالعمليات السابقة والبيانات العلمية، كمشورة أولية لمراجعة الخبراء', 'اختبار متكامل من التسجيل حتى التسليم والتحليل البيئي، مع التقارير ومؤشرات الأداء'] }
  ];
  const cost = [['خوادم سحابية واستضافة', '1,650 / سنة'], ['التتبع الذكي (GPS والخرائط)', '460 / سنة'], ['تطوير المنصة', '3,500 مرة واحدة'], ['وكيل الذكاء الاصطناعي', '2,000 مرة واحدة'], ['حساسات تجريبية', '1,200 مرة واحدة'], ['التشغيل والصيانة', '300 / شهر']];
  let body = '';
  if (tab === 'agent') { body = agentCaps(); } else if (tab === 'phases') {
    body = `<div class="rm-line">${PH.map(p => `<article class="rm-ph"><div class="rm-dot">${p.n}</div><div class="card"><div class="card-h"><div><h3>${p.t}</h3><span class="sub">${p.w}</span></div>${badge(p.st[0], p.st[1])}</div><div class="card-b"><ul class="rm-ul">${p.pts.map(x => `<li>${x}</li>`).join('')}</ul></div></div></article>`).join('')}</div>
    <div class="grid g2">
      <div class="card"><div class="card-h"><div><h3>الميزانية التقديرية للسنة الأولى</h3><span class="sub">نحو 12,410 ر.ع. تقدير تخطيطي وليس عرض سعر معتمدًا.</span></div></div><div class="tbl-wrap"><table class="tbl"><tbody>${cost.map(c => `<tr><td>${c[0]}</td><td class="nowrap"><b>${c[1]} ر.ع</b></td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-h"><h3>مؤشرات الأداء المقترحة</h3></div><div class="card-b"><ul class="rm-ul"><li>زمن اكتشاف الحادث وتوجيه بلاغه</li><li>الالتزام بالمسار</li><li>دقة المخزون</li><li>زمن معالجة الموافقات</li><li>المسافة المقطوعة واستهلاك الوقود</li></ul></div></div>
    </div>
    ${simNote('هذه تقديرات لمشروع تجريبي. الربط مع الجمارك والجهات الرقابية يحتاج موافقات واتفاقيات واختبارات منفصلة. توصيات الذكاء الاصطناعي ليست شهادات سلامة.')}`;
  } else if (tab === 'scope') {
    const col = (h, tone, items) => `<div class="card rm-col"><div class="card-h"><h3>${h}</h3>${badge(items.length + ' بنود', tone)}</div><div class="card-b"><ul class="rm-ul">${items.map(x => `<li>${x}</li>`).join('')}</ul></div></div>`;
    body = `<div class="notice info">${ic('info', 16)}<span><b>لحظة الإبهار:</b> ترتفع حرارة شاحنة على الخريطة، فيصل التنبيه للجهات المعنية خلال ثوانٍ، ويشرح الذكاء الاصطناعي الخطر والإجراء التالي.</span></div>
    <div class="grid g2">
      ${col('أساسي', 'crit', ['تسجيل الشحنة مع هوية QR', 'تتبع لحظي مع تنبيهات المسار والحساسات', 'مستشار التخزين: آمن، آمن بشروط، خطر', 'بلاغ الحادث مع تقييم أولي للخطر بالذكاء الاصطناعي', 'لوحة الجهة الرقابية'])}
      ${col('مهم', 'warn', ['تخطيط المسار بعد اعتماد الجمارك', 'مخزون المستودعات والتسليم النهائي بتوقيع إلكتروني', 'تقارير أسبوعية تلقائية وسجل تدقيق'])}
      ${col('إن توفر الوقت', 'info', ['التحليل البيئي لمواد معالجة التسرب النفطي', 'حساس حرارة حقيقي واحد لقراءة حية', 'حدود حرارة خاصة بكل مادة'])}
      ${col('ليس الآن', 'muted', ['الربط الرسمي مع الأنظمة الحكومية', 'قاعدة بيانات كيميائية رسمية كاملة (نبدأ بـ 20 إلى 30 مادة)', 'تطبيق جوال على المتاجر (بدله موقع يعمل على الجوال)', 'آلاف الشاحنات والشهادات والامتثال القانوني'])}
    </div>`;
  } else if (tab === 'market') {
    const rows = [['موقع الشحنة لحظيًا', 'نعم', 'لا', 'نعم'], ['المادة وخطورتها مربوطة بالشاحنة', 'لا', 'جزئيًا', 'نعم'], ['حساسات تسرب وحرارة حسب المادة', 'لا', 'لا', 'نعم'], ['تنبيه تلقائي للدفاع المدني', 'لا', 'لا', 'نعم'], ['دورة حياة المادة كاملة', 'النقل فقط', 'المخزن والتقارير', 'من الاستيراد حتى التخلص']];
    const comp = [['FMS Tech (عُمان)', 'مراقبة مركبات معتمدة من OPAL لقطاع النفط والغاز', 'لا يعرف نوع المادة المنقولة'], ['Ooredoo عُمان', 'تتبع أساطيل IVMS', 'تتبع عام غير مخصص للمواد الخطرة'], ['MiX Telematics', 'إدارة الأساطيل وسلامة السائقين', 'تركّز على المركبة لا المادة'], ['نظام الدقم (SEZAD)', 'تقارير دورية عن النفايات الخطرة', 'الدقم فقط، دون تتبع لحظي'], ['منصة أبوظبي ADHM', 'مرجع مركزي لبيانات المواد الخطرة', 'الإمارات فقط، دون تتبع الشحنات'], ['Chemwatch / SAP EHS', 'بيانات السلامة والمخزون داخل الشركة', 'لا يغطي النقل على الطريق']];
    body = `<div class="grid g2">
      <div class="card"><div class="card-h"><div><h3>حجم السوق</h3><span class="sub">تقديرات من أبحاث خارجية، وتحتاج تحققًا في تجربة ميدانية</span></div></div><div class="card-b"><dl class="dl">
        <div><dt>السوق الكلي (TAM)</dt><dd>نحو 8.4 مليار دولار<small>لوجستيات البضائع الخطرة في الخليج، 2026</small></dd></div>
        <div><dt>السوق المتاح (SAM)</dt><dd>نحو 1.1 مليار دولار<small>خدمات إدارة المواد الكيميائية في عُمان، سنة الأساس 2024</small></dd></div>
        <div><dt>السوق المستهدف (SOM)</dt><dd>240,000 ر.ع سنويًا<small>50 شركة خلال 3 سنوات باشتراك نحو 400 ر.ع شهريًا</small></dd></div></dl></div></div>
      <div class="card"><div class="card-h"><h3>نموذج الإيرادات</h3></div><div class="card-b"><ul class="rm-ul"><li>اشتراك شهري: من 150 إلى 400 ر.ع للشركة، حسب الشاحنات والمخازن والمستخدمين</li><li>تأجير الحساسات والبوابة شهريًا</li><li>رسوم الإعداد والتدريب مرة واحدة</li><li>بعد التجربة: رسم لكل شحنة، وترخيص للوحة الرقابة الوطنية، وبيانات مخاطر مجمعة لشركات التأمين والموانئ</li></ul><p class="small muted" style="margin-top:10px">من يدفع: المستوردون والناقلون والمخازن والمصانع المرخّصة. الجهات الحكومية شريك استراتيجي ولا تدفع شيئًا في المرحلة الأولى.</p></div></div>
    </div>
    <div class="card"><div class="card-h"><h3>كيف تختلف ChemTrack AI</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>القدرة</th><th>أنظمة تتبع المركبات</th><th>أنظمة إدارة المواد</th><th>ChemTrack AI</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td><b>${r[3]}</b></td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><div class="card-h"><h3>اللاعبون الحاليون</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الجهة</th><th>ما تقدمه</th><th>ما ينقصها</th></tr></thead><tbody>${comp.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div></div>`;
  } else {
    const qa = [['ماذا لو أخطأ الذكاء الاصطناعي؟', 'الذكاء الاصطناعي أداة مساعدة ولا يقرر وحده. التنبيهات الحرجة تصدر مباشرة من الحساسات، ويتخذ المختص القرار النهائي. ونسجّل كل تنبيه لرفع الدقة مع الوقت.'], ['كيف تحمون البيانات؟', 'كل جهة ترى بياناتها فقط، والصلاحيات حسب الدور. البيانات مشفّرة وتُستضاف داخل السلطنة، ونلتزم بقانون حماية البيانات الشخصية العُماني.'], ['ما التكلفة عند التوسع؟', 'الاستضافة السحابية تتوسع حسب الاستخدام فلا نحتاج استثمارًا كبيرًا في البداية. أغلب التكلفة في الحساسات وتدخل ضمن اشتراك الشركات، وتنخفض تكلفة الوحدة مع زيادة المستخدمين.'], ['من أين تأتون بالبيانات؟', 'النموذج الأولي يستخدم بيانات محاكاة. وفي النسخة الفعلية تأتي من حساسات IoT مع GPS، وتسجيل الشركات لمخزونها، والربط مع الأنظمة الحكومية بعد الشراكة.'], ['ما الذي يعمل الآن؟', 'تسجيل الشحنة، والتتبع على الخريطة، والتنبيهات، ونصائح التخزين، والمخزون، والتسليم، والتقارير، كلها ببيانات محاكاة. والمرحلة القادمة: حساسات فعلية وربط حكومي واستضافة محلية.'], ['لماذا اخترتم هذه التقنيات؟', 'لبناء نموذج يعمل خلال الهاكاثون ويسهل تطويره. واخترنا سحابة محلية لتبقى البيانات الحساسة داخل السلطنة.']];
    body = `<div class="stack">${qa.map(q => `<details class="card rm-qa"><summary><b>${q[0]}</b></summary><p>${q[1]}</p></details>`).join('')}</div>`;
  }
  return ({
    kind: "roadmap" as const,
    heading: ({ title: 'خارطة الطريق والسوق', description: 'كيف ينمو المشروع من هذا النموذج الأولي إلى تجربة وطنية، وما الذي يدخل في نطاقه، وأين يقف في السوق.', actions: '' }),
    tRows: T.map(x => ({ buttonRmTabClass: "tab " + toText(tab === x[0] ? 'on' : ''), buttonRmTabAriaSelected: toText(tab === x[0]), buttonRmTabDataX: toText(x[0]), icon: ({ name: x[2], size: 15 }), x1: toText(x[1]) })),
    body: toText(body)
  });
}

/* ---------- ميزات النموذج الأول: مستشار التخزين، قارئ المستندات، التقرير الأسبوعي، الاتصال ---------- */
const ADV = {
  nh3: { n: 'الأمونيا', al: ['امونيا', 'أمونيا', 'الأمونيا', 'الامونيا'], cls: 'غاز سام وأكّال (2.3)', maxT: 30, store: 'مكان بارد جيد التهوية بعيدًا عن الحرارة وأشعة الشمس' },
  cl2: { n: 'الكلور', al: ['كلور', 'الكلور'], cls: 'غاز سام ومؤكسد (2.3)', maxT: 40, store: 'أسطوانات مثبتة في مكان جاف جيد التهوية' },
  h2so4: { n: 'حمض الكبريتيك', al: ['كبريتيك', 'الكبريتيك'], cls: 'مادة أكّالة (8)', maxT: 40, store: 'رفوف مقاومة للأحماض مع أحواض احتواء للتسرب' },
  naoh: { n: 'هيدروكسيد الصوديوم', al: ['هيدروكسيد', 'صودا كاوية', 'الصودا الكاوية'], cls: 'قاعدة أكّالة (8)', maxT: 40, store: 'مكان جاف بعيدًا عن الأحماض والألمنيوم' },
  acetone: { n: 'الأسيتون', al: ['اسيتون', 'أسيتون', 'الأسيتون', 'الاسيتون'], cls: 'سائل قابل للاشتعال (3)', maxT: 30, store: 'خزانة مقاومة للحريق بعيدًا عن أي مصدر اشتعال' },
  h2o2: { n: 'بيروكسيد الهيدروجين', al: ['بيروكسيد', 'ماء الأكسجين'], cls: 'مادة مؤكسدة (5.1)', maxT: 30, store: 'مكان بارد مظلم بعيدًا عن المواد العضوية والقابلة للاشتعال' },
  hno3: { n: 'حمض النيتريك', al: ['نيتريك', 'النيتريك'], cls: 'مؤكسد وأكّال (8)', maxT: 40, store: 'خزانة أحماض منفصلة عن الأحماض العضوية والمواد القابلة للاشتعال' },
  naocl: { n: 'هيبوكلوريت الصوديوم', al: ['هيبوكلوريت', 'كلوركس', 'مبيض'], cls: 'مادة أكّالة (8)', maxT: 30, store: 'مكان بارد مظلم بعيدًا عن الأحماض والأمونيا' }
};
const ADV_BAD = { 'nh3|cl2': 'اختلاطهما يكوّن غازات سامة (كلورامين) وقد يسبب انفجارًا.', 'nh3|naocl': 'اختلاطهما يطلق غاز الكلورامين السام.', 'nh3|h2so4': 'تفاعل عنيف يطلق حرارة شديدة.', 'nh3|hno3': 'تفاعل عنيف يطلق حرارة شديدة.', 'cl2|acetone': 'الكلور مؤكسد قوي، ومع مادة قابلة للاشتعال يرفع خطر الحريق والتفاعل الخطير.', 'h2so4|naoh': 'تفاعل حمض مع قاعدة يطلق حرارة شديدة وقد يسبب تناثرًا.', 'hno3|naoh': 'تفاعل حمض مع قاعدة يطلق حرارة شديدة وقد يسبب تناثرًا.', 'acetone|h2o2': 'مؤكسد مع مادة قابلة للاشتعال: خطر اشتعال أو انفجار.', 'acetone|hno3': 'حمض مؤكسد مع مادة قابلة للاشتعال: خطر تفاعل عنيف واشتعال.', 'h2so4|naocl': 'يطلق غاز الكلور السام.', 'hno3|naocl': 'يطلق غاز الكلور السام.' };
const advPair = (x, y) => ADV_BAD[x + '|' + y] || ADV_BAD[y + '|' + x] || null;
const ADV_SAMPLES = ['هل ينفع أخزّن الأمونيا جنب الكلور؟', 'الأسيتون مع بيروكسيد الهيدروجين؟', 'حمض الكبريتيك جنب هيدروكسيد الصوديوم؟', 'هيدروكسيد الصوديوم جنب الكلوركس؟'];
function advParse() {
  const q = (S.ui.advQ || '').toLowerCase(); const found = [];
  for (const [k, v] of Object.entries(ADV)) { let at = -1; for (const a of v.al) { const i = q.indexOf(a); if (i > -1 && (at < 0 || i < at)) at = i; } if (at > -1) found.push([at, k]); }
  found.sort((p, q2) => p[0] - q2[0]); if (found[0]) S.ui.advA = found[0][1]; if (found[1]) S.ui.advB = found[1][1];
}
function advResult() {
  const a = S.ui.advA || 'nh3', b = S.ui.advB || 'cl2', T = Number(S.ui.advT ?? 28) || 0, vent = (S.ui.advV || '1') === '1', A = ADV[a], B = ADV[b];
  let lvl = 'ok'; const why = [], todo = [];
  const r = a !== b && advPair(a, b);
  if (r) { lvl = 'bad'; why.push(r); todo.push(`خزّن ${A.n} و${B.n} في منطقتين منفصلتين، يفصل بينهما جدار أو مسافة آمنة.`); }
  const hot = [A, B].filter((x, i, s) => s.indexOf(x) === i && T > x.maxT);
  if (hot.length) { if (lvl === 'ok') lvl = 'warn'; why.push(`حرارة المخزن ${T}° أعلى من الحد الموصى به لـ ${hot.map(x => x.n + ' (' + x.maxT + '°)').join(' و')}.`); todo.push('خفّض الحرارة بالتكييف أو انقل المادة إلى منطقة مظللة أبرد.'); }
  if (!vent && [a, b].some(k => ['nh3', 'cl2', 'acetone', 'hno3'].includes(k))) { if (lvl === 'ok') lvl = 'warn'; why.push('التهوية ضعيفة، وأبخرة هذه المواد قد تتراكم.'); todo.push('حسّن التهوية أو ركّب نظام شفط وحساس غاز.'); }
  if (lvl === 'ok') { why.push(a === b ? 'المادة نفسها، ولا يوجد تعارض.' : 'لا يوجد تفاعل خطير معروف بين المادتين في الظروف الحالية.'); todo.push('ضع ملصقات واضحة وافصل الرفوف لكل مادة.'); }
  return { lvl, why, todo, A, B, T, vent };
}
function viewAdvisor() {
  const o = Object.entries(ADV).map(([k, v]) => ({ k, n: v.n })); const r = advResult(); const a = S.ui.advA || 'nh3', b = S.ui.advB || 'cl2';
  const sel = (id, cur) => `<select id="${id}" data-q="${id}">${o.map(x => `<option value="${x.k}" ${x.k === cur ? 'selected' : ''}>${x.n}</option>`).join('')}</select>`;
  const head = { ok: '🟢 آمن', warn: '🟡 آمن بشروط', bad: '🔴 خطر — لا تخزّنهما معًا' }[r.lvl];
  return ({
    kind: "advisor" as const,
    heading: ({ title: 'المستشار الذكي للتخزين الآمن', description: 'اسأل: هل يمكن تخزين هذه المادة هنا أو بجوار تلك؟', actions: '' }),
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
    rVent: toText(r.vent ? 'جيدة' : 'ضعيفة'),
    rWhyRows: r.why.map(x => ({ x: toText(x) })),
    rTodoRows: r.todo.map(x => ({ x: toText(x) })),
    rARBFilterX: [r.A, r.B].filter((x, i, s) => s.indexOf(x) === i).map(x => ({ xN: toText(x.n), xCls: toText(x.cls), xStore: toText(x.store) })),
    simNote: toText(simNote('النموذج الأولي يستخدم قواعد مبسطة؛ في النسخة الكاملة يُحلَّل السؤال بالذكاء الاصطناعي اعتمادًا على صحائف بيانات السلامة. البيانات تحتاج مراجعة مهندس كيميائي قبل الاعتماد.'))
  });
}

const SDS_STEPS = ['قراءة المستند', 'التعرّف على اسم المادة ورقم الأمم المتحدة', 'تحديد فئة الخطر وشروط التخزين', 'التحقق من المواد غير المتوافقة'];
function sdsRun(name) {
  S.ui.sdsName = name; S.ui.sdsStep = 0; S.ui.sdsDone = false; render();
  SDS_STEPS.forEach((s, i) => setTimeout(() => { if (S.ui.sdsName !== name) return; S.ui.sdsStep = i + 1; if (i === SDS_STEPS.length - 1) S.ui.sdsDone = true; if (S.ui.view === 'sds') render(); }, 600 * (i + 1)));
}
function viewSds() {
  const c = R.chem('CHM-007'); const st = S.ui.sdsStep || 0;
  return ({
    kind: "documents" as const,
    heading: ({ title: 'قارئ المستندات (SDS)', description: 'ارفع صحيفة بيانات السلامة أو بوليصة الشحن، ويستخرج الذكاء الاصطناعي بياناتها.', actions: '' }),
    docIcon: ({ name: 'doc', size: 16 }),
    sUiSdsNameSection: S.ui.sdsName ? ({ docIcon: ({ name: 'doc', size: 14 }), sUiSdsName: toText(S.ui.sdsName), sdsStepsRows: SDS_STEPS.map((s, i) => ({ liClass: toText(st > i ? 'done' : ''), s: toText(s) })) }) : null,
    sUiSdsDone: toText(S.ui.sdsDone ? `<dl class="dl"><div><dt>المادة</dt><dd>${esc(c.name)}</dd></div><div><dt>رقم الأمم المتحدة</dt><dd>UN ${bid(c.un)}</dd></div><div><dt>فئة الخطر</dt><dd>${c.cls} ${hz(c.cls)}</dd></div><div><dt>الكمية</dt><dd>12 طنًا</dd></div><div><dt>المسار</dt><dd>ميناء صحار ← صور</dd></div><div><dt>التخزين</dt><dd><small>${esc(c.storage)}</small></dd></div></dl><div style="margin-top:14px"><button class="btn btn-primary" data-a="sds-use">${ic('filePlus', 16)} استخدم هذه البيانات لتسجيل شحنة</button></div>` : '<div class="empty">ارفع مستندًا أو استخدم المستند التجريبي لتظهر البيانات المستخرجة هنا.</div>'),
    simNote: toText(simNote('الاستخراج محاكاة في هذا النموذج. في النسخة الكاملة يقرأ الذكاء الاصطناعي المستندات الحقيقية ويؤكد شخص النتيجة.'))
  });
}

function weeklyText() {
  const sh = S.shipments, inT = sh.filter(s => MOVING.includes(s.status)).length, done = sh.filter(s => s.status === 'received').length, al = S.alerts.filter(a => a.active).length;
  return `التقرير الأسبوعي — منصة ChemTrack AI
الفترة: آخر 7 أيام (بيانات تجريبية)

ملخص
• إجمالي الشحنات: ${sh.length} (${done} مكتملة، ${inT} في الطريق)
• المخازن المتصلة: ${S.reg.warehouses.length}
• التنبيهات النشطة: ${al}، وبلاغات الحوادث: ${S.incidents.length}
• متوسط زمن الاستجابة للتنبيه: 7 دقائق

أبرز الملاحظات
• 6 رحلات عبرت مناطق خارج تغطية الجوال وبقي تتبعها مستمرًا عبر القمر الصناعي.
• تكرر ارتفاع الحرارة في شحنات الأمونيا وقت الظهيرة.
• المستشار الذكي أجاب عن 58 سؤال تخزين، منها 9 حالات "خطر" تم تصحيحها قبل التخزين.

التوصيات
• جدولة شحنات الأمونيا في الصباح الباكر أو المساء.
• مراجعة التهوية في مخزن صحار الصناعي.`;
}
function weeklyCard() {
  return `<div class="card"><div class="card-h"><div><h3>التقرير الأسبوعي للجهة الرقابية</h3><span class="sub">يُنشأ تلقائيًا من بيانات الشحنات والمخازن والتنبيهات</span></div><div class="row-wrap"><button class="btn btn-primary btn-sm" data-a="wk-gen">${ic('report', 15)} إنشاء التقرير</button>${S.ui.weekly ? `<button class="btn btn-sm" data-a="wk-copy">${ic('copy', 15)} ${S.ui.wkCopied ? 'تم النسخ ✓' : 'نسخ'}</button>` : ''}</div></div>${S.ui.weekly ? `<div class="card-b"><pre class="wk-pre">${esc(S.ui.weekly)}</pre></div>` : ''}</div>`;
}
function viewReports() { return { ...viewReports0(), weekly: weeklyCard() }; }

const SAT_ZONE = [0.38, 0.64];
const onSat = sh => !!(sh.trip && sh.trip.progress >= SAT_ZONE[0] && sh.trip.progress < SAT_ZONE[1]);
function connCard(sh) {
  if (!sh.trip) return ''; const t = sh.trip, sat = onSat(sh), urgent = t.heat || t.gas || t.deviated || t.door;
  return `<div class="conn ${sat ? 'sat' : ''}"><div class="conn-h"><span class="badge ${sat ? 'b-blue' : 'b-ok'}"><i></i>${sat ? '🛰️ قمر صناعي' : '📶 شبكة 5G'}</span><span class="small">${sat ? 'خارج تغطية الجوال: إرسال كل 5 دقائق' + (urgent ? '، والتنبيهات فورًا' : '') : 'إرسال البيانات كل 5 ثوانٍ'}</span></div><div class="conn-bar"><i style="left:${SAT_ZONE[0] * 100}%;width:${(SAT_ZONE[1] - SAT_ZONE[0]) * 100}%"></i><b style="left:${t.progress * 100}%"></b></div><div class="conn-l"><span>تغطية الجوال</span><span>منطقة القمر الصناعي</span><span>تغطية الجوال</span></div></div>`;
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
    case 'csv': return modalWrap('نسخ البيانات', `<p class="small muted">تعذّر النسخ التلقائي. حدّد النص وانسخه يدويًا:</p><textarea id="csv-out" class="inp" rows="10" readonly dir="ltr">${esc(m.text)}</textarea>`, `<button class="btn" data-a="modal-close">إغلاق</button>`, 'lg');
  }
  return '';
}
function demoPanel() {
  if (!S.demo.active) return '';
  const k = S.demo.step, st = DEMO[k];
  return `<div class="demo ${S.ui.demoMin ? 'min' : ''}" role="region" aria-label="العرض التجريبي الموجّه"><div class="demo-h"><span class="dn">${k + 1} / ${DEMO.length}</span><b>${st.t}</b><span class="demo-role">${ic(ROLES[st.role].icon, 14)} الدور: ${ROLES[st.role].name}</span><button class="icon-btn" data-a="demo-min" aria-label="${S.ui.demoMin ? 'توسيع' : 'تصغير'}">${ic(S.ui.demoMin ? 'expand' : 'min', 16)}</button><button class="icon-btn" data-a="demo-end" aria-label="إغلاق العرض">${ic('x', 16)}</button></div>
  <div class="demo-b"><p>${DEMO_SHORT[k] || st.d}</p><div class="row"><button class="btn" data-a="demo-prev" ${k === 0 ? 'disabled' : ''}>${ic('chevR', 16)} السابق</button>${k < DEMO.length - 1 ? `<button class="btn" data-a="demo-auto">${ic(S.ui.demoAuto ? 'pause' : 'play', 15)} ${S.ui.demoAuto ? 'إيقاف مؤقت' : 'تشغيل تلقائي'}</button>` : ''}${k < DEMO.length - 1 ? `<button class="btn btn-primary" data-a="demo-next">التالي ${ic('chevL', 16)}</button>` : `<button class="btn" data-a="demo-restart">${ic('refresh', 15)} إعادة تشغيل العرض</button><button class="btn btn-ok" data-a="demo-end">${ic('check', 16)} إنهاء العرض</button>`}</div></div>
  <div class="dots">${DEMO.map((d, i) => `<button class="${i < k ? 'done' : i === k ? 'cur' : ''}" data-a="demo-go" data-x="${i}" title="${i + 1}. ${d.t}" aria-label="الخطوة ${i + 1}: ${d.t}"></button>`).join('')}</div></div>`;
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
      content: `<div class="card locked"><p>${esc(error instanceof Error ? error.message : String(error))}</p><button class="btn" data-a="ask-reset">إعادة ضبط بيانات العرض</button></div>` } };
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
    if (sh.trip.progress >= 0.965) { if (sh.trip.deviated) rejoinTrip(sh); endTrip(sh); setAuto(false); toast(`وصلت الشحنة ${sh.id} — بانتظار اعتماد الاستلام في المخزن`, 'ok'); }
    else moveTrip(sh, 0.012);
    commit();
  }, 700);
}

/* ---------- guided demo ---------- */
const DEMO = [
  { t: 'تسجيل شحنة كيميائية خطرة', role: 'owner', view: 'new-shipment', d: 'يملأ صاحب الشحنة طلب النقل: حمض الكبريتيك 98% (UN 1830)، 24 طنًا، من ميناء صحار إلى مستودع الرسيل للمواد الخطرة. البيانات معبأة مسبقًا ولا يلزم إدخال أي حقل.', apply(c) { S.ui.forms.ship = { ...DEMO_SHIP }; S.ui.created = null; } },
  { t: 'إرسال الطلب لمراجعة الجمارك', role: 'owner', view: 'new-shipment', d: 'يتحقق النظام من الحقول ومن توافق فئة الخطر 8 مع المخزن، ثم يولّد رقم الشحنة ورمز QR، وتصبح الحالة «بانتظار مراجعة الجمارك».', apply(c) { createShipment(DEMO_SHIP); S.ui.created = c.sid; S.ui.forms.ship = { origin: 'ميناء صحار' }; } },
  { t: 'مسح QR السائق في الجمارك', role: 'regulator', view: 'customs', anim: 'customs', d: 'يمسح موظف الجمارك رمز QR الخاص بالسائق، فتظهر بيانات المستورد والناقل والمركبة والمادة، مع نتائج التحقق الآلي من التراخيص.', apply(c) { S.ui.customsSel = c.sid; S.ui.scanned[c.sid] = true; } },
  { t: 'اعتماد الشحنة جمركيًا', role: 'regulator', view: 'customs', d: 'بعد استيفاء جميع البنود يعتمد الموظف الطلب، فيصدر تصريح نقل إلكتروني ويُفعَّل المسار المعتمد ويُسجَّل القرار في سجل التدقيق (قرار محاكى).', apply(c) { approveShip(c.sid); } },
  { t: 'تحديد المسار الآمن', role: 'transport', view: 'route', d: 'يقترح النظام ثلاثة مسارات ويختار المسار الآمن المعتمد عبر طريق الباطنة، ويستبعد المسار الأقصر لأنه يمر بمناطق سكنية غير مسموح بها لنقل المواد الخطرة.', apply(c) { S.ui.routeSel = c.sid; } },
  { t: 'بدء رحلة النقل', role: 'driver', view: 'tracking', d: 'يبدأ السائق الرحلة. تظهر الشاحنة على الخريطة مع السرعة ووقت الوصول المتوقع، ويُسجَّل المرور بنقطتي EC-01 وEC-02.', apply(c) { startTrip(c.sid); moveTrip(getShip(c.sid), 0.3); S.ui.trackId = c.sid; } },
  { t: 'محاكاة ارتفاع الحرارة والانحراف', role: 'driver', view: 'tracking', d: 'تخرج الشاحنة عن المسار المعتمد وترتفع حرارة الحمولة فوق الحد التشغيلي. ينشئ النظام تنبيهات تلقائية ويحللها AI Safety Agent فورًا.', apply(c) { const sh = getShip(c.sid); moveTrip(sh, 0.14); deviateTrip(sh); sh.trip.heat = true; addAlert('warning', `ارتفاع حرارة الحمولة — ${sh.id}`, 'حساس الصهريج سجّل حرارة أعلى من 45°C (قراءة محاكاة).', sh.id, 'temp'); } },
  { t: 'وصول التنبيه إلى مركز التنبيهات', role: 'regulator', view: 'dashboard', d: 'يظهر التنبيه في مركز التنبيهات مع مستوى الخطورة والموقع، ويُرسل للمستخدمين المسؤولين داخل المنصة. يمكن فتحه أو تصعيده بعد المراجعة.', apply(c) { const a = S.alerts.find(x => x.ref === c.sid && x.kind === 'deviation' && x.active); S.ui.hlAlert = a ? a.id : null; S.ui.notifOpen = true; } },
  { t: 'مسح QR الشاحنة للإبلاغ عن حادث', role: 'driver', view: 'incident', anim: 'truck', d: 'يلاحظ السائق رائحة وتسربًا محتملًا. يمسح رمز QR على باب الشاحنة فتُملأ بيانات المركبة والشحنة والمادة والموقع تلقائيًا.', apply(c) { S.ui.incidentId = null; S.ui.incShip = c.sid; S.ui.incScanned = true; S.ui.forms.inc = { type: INC_TYPES[0], desc: 'رائحة نفاذة قرب صمام التفريغ الخلفي مع آثار سائل على الأرض. الشاحنة متوقفة خارج المسار المعتمد قرب المصنعة، والسائق ابتعد عن المركبة.', fl_leak: true, fl_odor: true, fl_deviation: true, attach: true }; } },
  { t: 'التحليل الأولي عبر AI Agent', role: 'regulator', view: 'incident', anim: 'analyze', d: 'يقدّم AI Agent تصنيفًا أوليًا للخطورة واحتياطات عامة والجهات المعنية ومستوى التصعيد المقترح. هذه مخرجات محاكاة ولا تمثل إجراءات طوارئ رسمية.', apply(c) { const r = S.role; S.role = 'driver'; createIncident(S.ui.forms.inc, c.sid); S.role = r; S.ui.incidentId = c.iid; S.ui.forms.inc = {}; S.ui.incScanned = false; } },
  { t: 'اعتماد التصعيد وإشعار الجهات', role: 'regulator', view: 'incident', d: 'يراجع مسؤول السلامة التحليل ويعتمد التصعيد، فتُرسل إشعارات محاكاة إلى فريق العمليات والدفاع المدني وهيئة البيئة وشرطة المرور.', apply(c) { escalateInc(c.iid, true); } },
  { t: 'استلام الشحنة في المخزن', role: 'warehouse', view: 'warehouse', d: 'بعد احتواء الموقف تُستأنف الرحلة بمرافقة وتصل الشحنة. يعتمد مسؤول المخزن الاستلام، فيُحدَّث المخزون تلقائيًا ويُسجَّل فرق 150 كغ مرتبطًا بالبلاغ.', apply(c) { containInc(c.iid); const sh = getShip(c.sid); endTrip(sh); receiveShip(c.sid, 23850, 'المنطقة B — الخزان T-07', 'استلام شحنة — فرق 150 كغ مرتبط بالبلاغ ' + c.iid); S.ui.whId = 'WH-01'; S.ui.whTab = 'stock'; const it = invItem('WH-01', 'CHM-001'); S.ui.hlInv = it ? it.id : null; } },
  { t: 'إنشاء أمر تسليم نهائي', role: 'owner', view: 'delivery', d: 'ينشئ صاحب الشحنة أمر تسليم 6 أطنان إلى مصنع الوادي لمعالجة المياه. يتحقق النظام من ترخيص المستلم وتفويضه بالمادة وتوفر الكمية، ثم ينشئ رحلة التسليم.', apply(c) { const f = { recipientId: 'RCP-301', whId: 'WH-01', chemId: 'CHM-001', qty: '6000', date: isoDate(rel(1)), time: '09:30' }; S.ui.forms.dlv = { ...f }; const checks = authCheck(f); createDelivery(f, c.sid); S.ui.auth = { ok: true, checks, id: c.did }; S.ui.deliveryId = c.did; } },
  { t: 'تحقق QR المستلم والتوقيع الإلكتروني', role: 'recipient', view: 'delivery', d: 'يمسح ممثل المستلم رمز QR، ويؤكد مطابقة المادة والكمية، ويوقّع إلكترونيًا. تتحدث حالة التسليم ويُخصم الرصيد من المخزون.', apply(c) { S.ui.deliveryId = c.did; S.ui.auth = null; confirmDlv(c.did, R.rcp('RCP-301').rep, DEMO_SIG); } },
  { t: 'اللوحة والتقرير النهائي', role: 'owner', view: 'reports', d: 'يعرض التقرير دورة حياة الشحنة كاملة: التسجيل، الاعتماد، الرحلة، الانحراف، البلاغ، الاستلام، والتسليم النهائي، مع سجل تدقيق لكل إجراء.', apply(c) { S.ui.reportRef = c.sid; S.ui.repType = 'shipments'; S.ui.repStatus = 'all'; } }
];
const DEMO_SHORT = ['صاحب الشحنة يدخل حمض الكبريتيك، 24 طنًا، من صحار إلى الرسيل. البيانات معبأة مسبقًا.', 'النظام يفحص الطلب ويصدر رقم الشحنة ورمز QR.', 'الجمارك تمسح QR السائق وتشاهد نتائج فحص التراخيص.', 'الجمارك توافق ويصدر تصريح النقل.', 'يُختار المسار المعتمد الأكثر أمانًا.', 'السائق يبدأ الرحلة وتظهر الشاحنة على الخريطة.', 'إذا خرجت الشاحنة عن المسار وارتفعت الحرارة، تنطلق التنبيهات ويبدأ الذكاء الاصطناعي بالتحليل.', 'التنبيه يصل لمركز التنبيهات مع مستوى الخطر والموقع.', 'السائق يمسح QR الشاحنة ليبلّغ عن تسرب. تتعبأ البيانات تلقائيًا.', 'الذكاء الاصطناعي يعطي تقييمًا أوليًا للخطر وإجراءات مقترحة.', 'مسؤول السلامة يعتمد التصعيد وتُبلَّغ الجهات المعنية.', 'تصل الشحنة ويُعتمد الاستلام ويُسجَّل الفرق في الكمية.', 'صاحب الشحنة ينشئ أمر تسليم 6 أطنان بعد فحص الترخيص والمخزون.', 'المستلم يمسح QR ويوقّع، ويُخصم المخزون.', 'التقرير النهائي يعرض الرحلة كاملة مع سجل التدقيق.'];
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
function endDemo() { clearTimeout(animT); clearTimeout(demoT); S.ui.scanning = null; S.ui.analyzing = false; S.demo = { active: false }; toast('انتهى العرض التجريبي. يمكنك متابعة استكشاف المنصة بالبيانات الناتجة أو إعادة ضبطها.', 'info'); commit(); }

/* ---------- actions ---------- */
const reqErr = (form, keys) => { const f = S.ui.forms[form] || {}; const e = {}; keys.forEach(k => { if (f[k] === undefined || f[k] === '' || f[k] === null) e[k] = 'هذا الحقل إلزامي'; }); return e; };
function scanThen(kind, fn, ms = 1400) { S.ui.scanning = kind; render(); setTimeout(() => { S.ui.scanning = null; fn(); commit(); }, ms); }
const A = {
  go: x => go(x),
  'role-go': (role, v) => { S.role = role; toast(`تم التبديل إلى دور: ${ROLES[role].name}`, 'info'); go(v); },
  'pick-role': k => { S.role = k; toast(`الدور التجريبي: ${ROLES[k].name}`, 'info'); go(demoStartView(k)); },
  scroll: id => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'nav-toggle': () => { S.ui.navOpen = !S.ui.navOpen; render(); },
  'nav-close': () => { S.ui.navOpen = false; render(); },
  'ask-reset': () => { S.ui.modal = { t: 'reset' }; render(); },
  'do-reset': () => { setAuto(false); clearTimeout(animT); const v = S.ui.view; S = seed(analyze, kg); S.ui.view = v === 'home' ? 'home' : 'dashboard'; toast('أُعيد ضبط البيانات التجريبية', 'ok'); go(S.ui.view); },
  'demo-start': () => startDemo(),
  'demo-restart': () => goStep(0),
  'notif-toggle': () => { S.ui.notifOpen = !S.ui.notifOpen; render(); },
  'notif-f': x => { S.ui.notifF = x; render(); },
  'notif-read': id => { (S.notifRead ||= {})[id] = true; commit(); },
  'notif-readall': () => { S.notifRead ||= {}; allAlerts().forEach(a => S.notifRead[a.id] = true); toast('تم تعليم كل التنبيهات كمقروءة', 'ok'); commit(); },
  'alert-escalate': id => { const a = allAlerts().find(x => x.id === id); if (!a) return; S.ui.notifOpen = false; (S.notifRead ||= {})[id] = true; const sh = getShip(a.ref); if (!sh) return; if (sh.incidentId && getInc(sh.incidentId) && getInc(sh.incidentId).status !== 'closed') { S.ui.incidentId = sh.incidentId; go('incident'); } else { S.ui.incidentId = null; S.ui.incShip = sh.id; S.ui.incScanned = true; S.ui.forms.inc = { type: a.kind === 'temp' || a.kind === 'leak' ? INC_TYPES[1] : a.kind === 'deviation' ? INC_TYPES[2] : INC_TYPES[0], fl_heat: !!(sh.trip && sh.trip.heat), fl_gas: !!(sh.trip && sh.trip.gas), fl_deviation: !!(sh.trip && sh.trip.deviated), desc: a.desc }; go('incident'); toast('راجع البيانات ثم اضغط تحليل الحادث لإنشاء بلاغ قابل للتصعيد', 'info'); } },
  'chat-sugg': x => { S.ui.chatQ = x; A['chat-send'](); },
  'chat-send': () => { const q = (S.ui.chatQ || '').trim(); if (!q || S.ui.chatBusy) return; S.chat ||= []; S.chat.push({ who: 'me', text: q, ts: nowIso() }); S.ui.chatQ = ''; S.ui.chatBusy = true; commit(); const l = document.getElementById('chat-l'); if (l) l.scrollTop = l.scrollHeight; setTimeout(() => { S.chat.push({ who: 'agent', text: agentReply(q), ts: nowIso() }); if (S.chat.length > 40) S.chat.splice(0, S.chat.length - 40); S.ui.chatBusy = false; commit(); const l2 = document.getElementById('chat-l'); if (l2) l2.scrollTop = l2.scrollHeight; }, 750); },
  'chat-clear': () => { S.chat = []; commit(); },
  'agent-sel': id => { S.ui.agentSel = S.ui.agentSel === id ? null : id; render(); },
  'agent-report': id => { S.ui.modal = { t: 'agentReport', id }; render(); },
  'agent-to-inc': id => { const sh = getShip(id); if (!sh) return; S.ui.incidentId = null; S.ui.incShip = id; S.ui.incScanned = true; S.ui.forms.inc = { type: INC_TYPES[1], fl_heat: !!(sh.trip && sh.trip.heat), fl_gas: !!(sh.trip && sh.trip.gas), fl_deviation: !!(sh.trip && sh.trip.deviated) }; go('incident'); },
  'agent-img-clear': () => { agentImg = null; render(); },
  'agent-img': () => { const sh = getShip(S.ui.agentShip); if (!sh) { toast('اختر الشحنة المتأثرة', 'warn'); return; } if (!agentImg && !Object.values(S.ui.imgFlags || {}).some(Boolean)) { toast('ارفع صورة أو حدّد ما يظهر في الموقع', 'warn'); return; } S.ui.analyzing = true; render(); setTimeout(() => { const f = { type: INC_TYPES[1], desc: 'بلاغ مرفوع من الموقع مع صورة عبر AI Safety Agent.', attach: !!agentImg }; Object.entries(S.ui.imgFlags || {}).forEach(([k, v]) => { if (v) f['fl_' + k] = true; }); const prevRole = S.role; const id = createIncident(f, sh.id); S.role = prevRole; S.ui.analyzing = false; S.ui.imgFlags = {}; agentImg = null; S.ui.incidentId = id; toast(`أنشأ الوكيل البلاغ ${id} وصنّف خطورته — بانتظار المراجعة البشرية`, 'crit'); go('incident'); }, 1500); },
  'route-pick': x => { const [id, k] = String(x).split('|'); (S.ui.routePick ||= {})[id] = k; log(`اختيار مسار ${k === 'alt' ? 'بديل احتياطي' : 'آمن معتمد'} للرحلة (اقتراح المسار الذكي)`, id, 'trip', 'transport'); toast('تم اختيار المسار', 'ok'); commit(); },
  print: () => { try { window.print(); } catch (e) { toast('تعذّرت الطباعة في هذا المتصفح', 'warn'); } },
  sos: () => { S.ui.sos = true; render(); },
  'sos-cancel': () => { S.ui.sos = false; render(); },
  'sos-go': () => { S.ui.sos = false; const sh = S.shipments.find(s => s.drvId === S.ui.drvId && MOVING.includes(s.status)) || S.shipments.find(s => s.drvId === S.ui.drvId && s.trip); addAlert('critical', `طوارئ SOS من السائق ${R.drv(S.ui.drvId).name}`, `بلاغ طوارئ فوري${sh ? ' — الشحنة ' + sh.id + ' — ' + locText(sh) : ''}.`, sh ? sh.id : 'drivers:' + S.ui.drvId, 'incident'); log('ضغط السائق زر الطوارئ SOS', sh ? sh.id : S.ui.drvId, 'alert', 'driver'); S.ui.drvMsg = 'أُرسل بلاغ الطوارئ إلى مسؤول السلامة وشركة النقل داخل المنصة. للخطر المباشر اتصل بـ 9999.'; toast('تم إرسال بلاغ الطوارئ داخل المنصة', 'crit'); commit(); },
  'drv-act': x => { const cur = S.shipments.filter(s => s.drvId === S.ui.drvId && (['approved', 'arrived'].includes(s.status) || MOVING.includes(s.status))); const sh = cur.find(s => MOVING.includes(s.status)) || cur[0]; if (x === 'report') { if (sh) S.ui.agentShip = sh.id; go(can('agent') ? 'agent' : 'incident'); return; } if (!sh) return; let msg = '';
    if (x === 'start') { if (startTrip(sh.id)) msg = 'بدأت الرحلة. التزم بالمسار المعتمد.'; }
    if (x === 'cp') { msg = passCp(sh) ? 'تم تسجيل المرور بنقطة التفتيش.' : 'لا توجد نقاط تفتيش متبقية قبل الوجهة.'; }
    if (x === 'rest') { sh.trip.stopU = true; tripEv(sh, 'توقف للاستراحة أبلغ عنه السائق', 'warn'); log('توقف للاستراحة أبلغ عنه السائق', sh.id, 'trip', 'driver'); msg = 'تم تسجيل التوقف.'; }
    if (x === 'resume') { sh.trip.stopU = false; tripEv(sh, 'استئناف الرحلة', 'ok'); msg = 'تم استئناف الرحلة.'; }
    if (x === 'arrive') { if (sh.trip.deviated) { toast('عد إلى المسار المعتمد أولًا', 'warn'); return; } endTrip(sh); msg = 'تم تأكيد الوصول والتسليم إلكترونيًا.'; }
    S.ui.drvMsg = msg; if (msg) toast(msg, 'ok'); commit(); },
  back: () => goBack(),
  'look-go': () => { const q = (S.ui.lookQ || '').trim(); const sh = findShip(q); S.ui.lookId = sh ? sh.id : null; S.ui.lookMiss = sh ? null : (q || null); if (sh) S.ui.lookQ = sh.id; if (S.ui.view === 'home') go('track'); else render(); },
  'look-pick': id => { S.ui.lookQ = id; S.ui.lookId = id; S.ui.lookMiss = null; render(); },
  'look-scan': () => { const c = S.shipments.filter(s => MOVING.includes(s.status)); const sh = c[Math.floor(Math.random() * c.length)] || S.shipments[0]; S.ui.lookId = null; scanThen('look', () => { S.ui.lookQ = sh.id; S.ui.lookId = sh.id; S.ui.lookMiss = null; toast(`تمت قراءة رمز الشحنة ${sh.id}`, 'ok'); }); },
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
    else if (x.startsWith('INC-')) A['open-inc'](x); else if (x.startsWith('ENV-')) go('environment'); else toast('مرجع ترحيل من السجل السابق (بيانات افتتاحية)', 'info');
  },
  /* registry */
  'reg-tab': x => { S.ui.regTab = x; S.ui.regF = 'all'; render(); },
  'reg-f': x => { S.ui.regF = x; render(); },
  ent: key => { S.ui.modal = { t: 'ent', id: key }; render(); },
  'add-ent': () => { S.ui.forms.ent = {}; S.ui.errors.ent = {}; S.ui.modal = { t: 'addEnt' }; render(); },
  'save-ent': () => {
    const tab = S.ui.regTab; const F = ENT_FIELDS[tab]; const e = reqErr('ent', F.filter(x => x[3]).map(x => x[0]));
    S.ui.errors.ent = e; if (Object.keys(e).length) { toast('أكمل الحقول الإلزامية', 'warn'); render(); return; }
    const f = { ...S.ui.forms.ent }; const pre = ENT[tab].prefix;
    const max = Math.max(...S.reg[tab].map(x => +x.id.split('-')[1])); const id = `${pre}-${pre === 'CHM' || pre === 'WH' ? String(max + 1).padStart(pre === 'WH' ? 2 : 3, '0') : max + 1}`;
    F.forEach(([k, , t]) => { if (t === 'date' && f[k]) f[k] = new Date(f[k] + 'T12:00').toISOString(); if (t === 'number' && f[k]) f[k] = +f[k]; });
    const rec = { id, ...f };
    if (tab === 'warehouses') { rec.classes = ['8']; rec.route = 'R1'; }
    if (tab === 'recipients') rec.permitted = [];
    S.reg[tab].push(rec); log(`إضافة ${ENT[tab].one} جديد إلى السجل الوطني: ${f.name || f.plate || id}`, id, 'registry');
    S.ui.modal = { t: 'ent', id: `${tab}:${id}` }; toast(`أُضيف السجل ${id} مع رمز QR فريد`, 'ok'); commit();
  },
  /* shipments */
  'prefill-ship': () => { S.ui.forms.ship = { ...DEMO_SHIP }; S.ui.errors.ship = {}; render(); },
  'clear-ship': () => { S.ui.forms.ship = { origin: 'ميناء صحار' }; S.ui.errors.ship = {}; render(); },
  'dismiss-created': () => { S.ui.created = null; render(); },
  'create-ship': () => {
    const f = S.ui.forms.ship || {}; const e = validateShip(f); S.ui.errors.ship = e;
    if (Object.keys(e).length) { toast(`تعذّر إنشاء الطلب: ${Object.keys(e).length} حقول تحتاج مراجعة`, 'warn'); render(); return; }
    const sh = createShipment(f); S.ui.created = sh.id; S.ui.forms.ship = { origin: 'ميناء صحار' };
    toast(`تم إنشاء طلب النقل ${sh.id} وإرساله إلى الجمارك`, 'ok'); commit(); window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  /* customs */
  'customs-sel': id => { S.ui.customsSel = id; render(); },
  'scan-customs': id => scanThen('customs', () => { S.ui.scanned[id] = true; S.ui.customsSel = id; log('مسح رمز QR الخاص بالسائق والتحقق من بيانات الطلب', id, 'customs', 'customs'); toast('تمت قراءة رمز QR بنجاح', 'ok'); }),
  rescan: id => { S.ui.scanned[id] = false; A['scan-customs'](id); },
  approve: id => { approveShip(id); toast(`تم اعتماد ${id} وإصدار التصريح ${getShip(id).permit.no}`, 'ok'); S.ui.modal = { t: 'permit', id }; commit(); },
  permit: id => { S.ui.modal = { t: 'permit', id }; render(); },
  'ask-edit': id => { S.ui.forms.reason = {}; S.ui.modal = { t: 'reason', type: 'edit', id }; render(); },
  'ask-reject': id => { S.ui.forms.reason = {}; S.ui.modal = { t: 'reason', type: 'reject', id }; render(); },
  'reason-pick': x => { S.ui.forms.reason.text = x; render(); },
  'do-edit': id => { const t = (S.ui.forms.reason.text || '').trim(); if (!t) { toast('اكتب التعديل المطلوب', 'warn'); return; } decideShip(id, 'edit', t); S.ui.modal = null; toast(`أُعيد الطلب ${id} إلى صاحب الشحنة للتعديل`, 'warn'); commit(); },
  'do-reject': id => { const t = (S.ui.forms.reason.text || '').trim(); if (!t) { toast('اكتب سبب الرفض', 'warn'); return; } decideShip(id, 'reject', t); S.ui.modal = null; toast(`تم رفض الطلب ${id}`, 'crit'); commit(); },
  /* route & tracking */
  'route-sel': id => { S.ui.routeSel = id; render(); },
  'start-trip': id => { if (startTrip(id)) { S.ui.trackId = id; toast(`بدأت الرحلة ${id} — يمكنك متابعتها مباشرة`, 'ok'); go('tracking'); } },
  'track-sel': id => { setAuto(false); S.ui.trackId = id; render(); },
  trk: op => {
    const sh = trackSel(); if (!sh || !sh.trip) return; S.ui.trackId = sh.id; const t = sh.trip;
    if (op === 'auto') { if (['arrived', 'stopped'].includes(t.state)) return; setAuto(!S.ui.auto); render(); return; }
    if (op === 'move') moveTrip(sh, 0.08);
    if (op === 'cp') { if (t.deviated) { toast('يجب العودة إلى المسار المعتمد قبل المرور بنقطة تفتيش', 'warn'); return; } if (!passCp(sh)) toast('لا توجد نقاط تفتيش متبقية قبل الوجهة — استخدم «إنهاء الرحلة»', 'info'); else toast('تم التحقق عند نقطة التفتيش الإلكترونية', 'ok'); }
    if (op === 'delay') { delayTrip(sh); toast(`تنبيه تأخير للشحنة ${sh.id}`, 'warn'); }
    if (op === 'deviate') { if (t.deviated) return; deviateTrip(sh); toast(`تنبيه حرج: انحراف الشحنة ${sh.id} عن المسار المعتمد`, 'crit'); }
    if (op === 'rejoin') { rejoinTrip(sh); toast('عادت الشاحنة إلى المسار المعتمد', 'ok'); }
    if (op === 'door') { doorTrip(sh); toast('تنبيه حرج: فتح الباب خارج الموقع المصرح', 'crit'); }
    if (op === 'heat') { t.heat = true; tripEv(sh, 'حساس الحرارة: الحمولة تجاوزت 45°C (محاكاة)', 'warn'); addAlert('warning', `ارتفاع حرارة الحمولة — ${sh.id}`, 'حساس الصهريج سجّل حرارة أعلى من 45°C (قراءة محاكاة).', sh.id, 'temp'); log('رصد ارتفاع حرارة الحمولة وتحليل الوكيل الذكي', sh.id, 'alert', 'driver'); toast('تنبيه: ارتفاع حرارة الحمولة — حلّله AI Safety Agent', 'warn'); }
    if (op === 'gas') { t.gas = true; tripEv(sh, 'حساس الغاز: تركيز أعلى من الحد الطبيعي (محاكاة)', 'crit'); addAlert('critical', `مؤشر تسرب كيميائي — ${sh.id}`, 'حساس الغاز في الصهريج سجّل تركيزًا مرتفعًا (قراءة محاكاة).', sh.id, 'leak'); log('رصد مؤشر تسرب غاز وتحليل الوكيل الذكي', sh.id, 'alert', 'driver'); toast('تنبيه حرج: مؤشر تسرب غاز — حلّله AI Safety Agent', 'crit'); }
    if (op === 'stop') { t.stopU = true; tripEv(sh, 'توقف غير معتاد خارج نقاط التوقف المعتمدة', 'warn'); addAlert('warning', `توقف غير معتاد — ${sh.id}`, 'الشاحنة متوقفة منذ أكثر من 10 دقائق خارج نقاط التوقف المعتمدة (محاكاة).', sh.id, 'stop'); log('رصد توقف غير معتاد', sh.id, 'alert', 'driver'); toast('تنبيه: توقف غير معتاد', 'warn'); }
    if (op === 'sensors') { t.heat = false; t.gas = false; t.stopU = false; t.door = false; resolveAlerts(sh.id, ['temp', 'leak', 'stop', 'door']); tripEv(sh, 'عادت قراءات الحساسات إلى الوضع الطبيعي', 'ok'); log('عودة قراءات الحساسات إلى الوضع الطبيعي', sh.id, 'trip', 'driver'); toast('عادت القراءات للوضع الطبيعي', 'ok'); }
    if (op === 'end') { if (t.deviated) { toast('أعد الشاحنة إلى المسار المعتمد قبل إنهاء الرحلة', 'warn'); return; } setAuto(false); endTrip(sh); toast(`وصلت الشحنة ${sh.id} — بانتظار اعتماد الاستلام في المخزن`, 'ok'); }
    commit();
  },
  /* incidents */
  'open-incident-for': id => { S.ui.incShip = id; S.ui.incidentId = null; S.ui.incScanned = false; S.ui.forms.inc = {}; go('incident'); },
  'new-inc': () => { S.ui.incidentId = null; S.ui.incScanned = false; S.ui.forms.inc = {}; render(); },
  'scan-truck': id => scanThen('truck', () => { S.ui.incShip = id; S.ui.incScanned = true; toast('تمت قراءة رمز الشاحنة وتعبئة البيانات', 'ok'); }),
  'unscan-truck': () => { S.ui.incScanned = false; render(); },
  'inc-attach': () => { const f = S.ui.forms.inc || (S.ui.forms.inc = {}); f.attach = !f.attach; render(); },
  analyze: () => {
    const f = S.ui.forms.inc || {}; if (!f.type) { toast('اختر نوع الحادث', 'warn'); return; }
    const sid = S.ui.incShip; S.ui.analyzing = true; render();
    setTimeout(() => { const id = createIncident(f, sid); S.ui.analyzing = false; S.ui.incidentId = id; S.ui.forms.inc = {}; S.ui.incScanned = false; toast(`سُجّل البلاغ ${id} وأُنشئ تنبيه — بانتظار مراجعة بشرية`, 'crit'); commit(); window.scrollTo({ top: 0, behavior: 'smooth' }); }, 1800);
  },
  escalate: id => {
    escalateInc(id, false); toast('اعتُمد التصعيد وأُرسلت الإشعارات (محاكاة)', 'crit'); commit();
    getInc(id).notifs.forEach((n, i) => setTimeout(() => { const inc = getInc(id); if (!inc || !inc.notifs[i]) return; inc.notifs[i].state = 'ack'; inc.notifs[i].ackTs = nowIso(); save(); if (S.ui.view === 'incident') render(); }, 900 * (i + 1)));
  },
  contain: id => { containInc(id); toast('سُجّل احتواء الموقف واستئناف الرحلة بمرافقة', 'ok'); commit(); },
  'close-inc': id => { closeInc(id); toast(`أُغلق البلاغ ${id}`, 'ok'); commit(); },
  /* warehouse */
  'wh-sel': x => { S.ui.whId = x; render(); },
  'wh-tab': x => { S.ui.whTab = x; S.ui.hlInv = null; render(); },
  'ask-receive': id => { S.ui.forms.rcv = undefined; S.ui.modal = { t: 'receive', id }; render(); },
  'do-receive': id => { const f = S.ui.forms.rcv; if (!(+f.qty > 0)) { toast('أدخل كمية مستلمة صحيحة', 'warn'); return; } if (!(f.c1 && f.c2 && f.c3)) { toast('أكمل بنود فحص الاستلام قبل الاعتماد', 'warn'); return; } receiveShip(id, +f.qty, f.loc); S.ui.modal = null; S.ui.whTab = 'stock'; const sh = getShip(id); const it = invItem(sh.whId, sh.chemId); S.ui.hlInv = it && it.id; toast(`تم اعتماد استلام ${id} وتحديث المخزون`, 'ok'); commit(); },
  'ask-dispatch': () => { S.ui.forms.disp = undefined; S.ui.modal = { t: 'dispatch' }; render(); },
  'do-dispatch': () => { const id = S.ui.forms.disp.dlv; if (!id) return; dispatchDlv(id); S.ui.modal = null; toast(`تم إنشاء حركة صرف لأمر التسليم ${id}`, 'ok'); commit(); },
  /* delivery */
  'dlv-sel': id => { S.ui.deliveryId = id; S.ui.sig = null; if (S.ui.view !== 'delivery') go('delivery'); else render(); setTimeout(() => { const el = document.getElementById('dlv-verify'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40); },
  'prefill-dlv': () => { S.ui.forms.dlv = { recipientId: 'RCP-301', whId: 'WH-01', chemId: 'CHM-002', qty: '3000', date: isoDate(rel(1)), time: '10:00' }; S.ui.auth = null; render(); },
  'create-dlv': () => {
    const e = reqErr('dlv', ['recipientId', 'whId', 'chemId', 'qty', 'date', 'time']); S.ui.errors.dlv = e;
    if (Object.keys(e).length) { toast('أكمل الحقول الإلزامية', 'warn'); render(); return; }
    const f = { ...S.ui.forms.dlv }; const checks = authCheck(f); const ok = !checks.some(c => c.st === 'fail');
    let id = null; if (ok) { id = createDelivery(f); S.ui.deliveryId = id; S.ui.sig = null; }
    S.ui.auth = { ok, checks, id }; toast(ok ? `تم التحقق وإنشاء أمر التسليم ${id}` : 'المستلم غير مفوّض — لم يُنشأ أمر التسليم', ok ? 'ok' : 'crit'); commit();
  },
  'scan-dlv': id => scanThen('dlv', () => { S.ui.dlvScanned[id] = true; toast('تم التحقق من هوية المستلم عبر QR', 'ok'); }),
  'sig-clear': () => { S.ui.sig = null; render(); },
  'sig-auto': () => { S.ui.sig = DEMO_SIG; render(); },
  'confirm-dlv': id => { const name = ((S.ui.forms.sign || {}).name || '').trim(); if (!name) { toast('أدخل اسم الموقّع', 'warn'); return; } confirmDlv(id, name, S.ui.sig); S.ui.sig = null; toast(`تم تأكيد استلام ${id} وتحديث المخزون`, 'ok'); commit(); },
  /* environment */
  'adv-ask': () => { advParse(); render(); },
  'adv-chip': x => { S.ui.advQ = ADV_SAMPLES[+x]; advParse(); render(); },
  'sds-sample': () => sdsRun('SDS_Sodium_Hypochlorite.pdf'),
  'sds-use': () => { S.ui.forms.ship = { chemId: 'CHM-007', qty: '12000', impId: 'IMP-101', whId: 'WH-01', trnId: 'TRN-201', vehId: 'VH-3317', drvId: 'DRV-2041', origin: 'Sohar Port' }; go('new-shipment'); toast('تم تعبئة نموذج الشحنة من المستند', 'ok'); },
  'wk-gen': () => { S.ui.weekly = weeklyText(); S.ui.wkCopied = false; render(); },
  'wk-copy': async () => { const t = S.ui.weekly; try { await navigator.clipboard.writeText(t); S.ui.wkCopied = true; render(); } catch (e) { S.ui.modal = { t: 'csv', text: t }; render(); } },
  'rm-tab': x => { S.ui.rmTab = x; render(); },
  'env-tab': x => { S.ui.envTab = x; render(); },
  'env-analyze': () => { S.ui.envAnalysis = true; render(); setTimeout(() => { const el = document.getElementById('env-analysis'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40); },
  'prefill-envb': () => { S.ui.forms.envb = { disp: 'مشتت B (تجريبي)', batch: 'B-1140', conc: '100% (مركّز)', planned: '850', platform: 'سفينة استجابة', operator: 'فريق استجابة بحرية (افتراضي)', loc: 'قبالة السويق — موقع تمرين افتراضي', date: isoDate(rel(2)) + 'T08:00', oil: 'نفط خام متوسط', weather: 'رياح 11 عقدة، صافٍ', sea: 'هادئ — موج 0.7 م', dor: '4' }; render(); },
  'save-envb': () => {
    const e = reqErr('envb', ['disp', 'batch', 'conc', 'planned', 'platform', 'operator', 'loc', 'date', 'oil', 'weather', 'sea']); S.ui.errors.envb = e;
    if (Object.keys(e).length) { toast('أكمل الحقول الإلزامية', 'warn'); render(); return; }
    const f = S.ui.forms.envb; const id = `ENV-OP-${String(S.seq.op++).padStart(3, '0')}`;
    const o = { completeness: 0, id, disp: f.disp, batch: f.batch, conc: f.conc, planned: +f.planned, actual: null, platform: f.platform, operator: f.operator, loc: f.loc, actualLoc: '', date: new Date(f.date).toISOString(), oil: f.oil, weather: f.weather, sea: f.sea, dor: f.dor ? +f.dor : null, eff: null, ind: null, measures: '', lab: '', status: 'مخططة', simulated: true };
    o.completeness = envCompleteness(o); S.env.push(o); log(`تسجيل عملية مخططة ${id} (${f.disp})`, id, 'env');
    S.ui.forms.envb = undefined; S.ui.envTab = 'after'; toast(`حُفظ سجل ما قبل العملية ${id}`, 'ok'); commit();
  },
  'save-enva': () => {
    const e = reqErr('enva', ['op', 'actual', 'actualLoc', 'effLvl']); S.ui.errors.enva = e;
    if (Object.keys(e).length) { toast('أكمل الحقول الإلزامية', 'warn'); render(); return; }
    const f = S.ui.forms.enva; const o = S.env.find(x => x.id === f.op); if (!o) return;
    o.actual = +f.actual; o.actualLoc = f.actualLoc; o.eff = f.eff ? Math.max(0, Math.min(100, +f.eff)) : { 'منخفضة': 30, 'متوسطة': 55, 'مرتفعة': 75 }[f.effLvl];
    o.measures = f.measures || ''; o.lab = f.lab === 'متوفرة' ? 'متوفرة' : f.lab === 'بانتظار النتائج' ? '' : 'غير متوفرة';
    o.ind = { turb: /عكار/.test(o.measures) ? 1 : 0, do: /أكسج/.test(o.measures) ? 1 : 0, lab: f.lab === 'متوفرة' ? 1 : 0 }; o.status = 'منفذة'; o.completeness = envCompleteness(o);
    log(`توثيق نتائج العملية ${o.id}`, o.id, 'env'); S.ui.forms.enva = undefined; S.ui.envTab = 'overview'; S.ui.envAnalysis = false; toast(`حُفظت نتائج ${o.id} وأُضيفت إلى المقارنة`, 'ok'); commit();
  },
  /* reports */
  'rep-type': x => { S.ui.repType = x; S.ui.repStatus = 'all'; render(); },
  'rep-preview': () => { S.ui.modal = { t: 'repPreview' }; render(); },
  'rep-ref-clear': () => { S.ui.reportRef = null; render(); },
  'rep-csv': () => {
    const d = repData(); const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [d.cols.map(q).join(','), ...d.rows.map(r => r.raw.map(q).join(','))].join('\n');
    const fallback = () => { S.ui.modal = { t: 'csv', text: csv }; render(); setTimeout(() => { const t = document.querySelector<HTMLTextAreaElement>('#csv-out'); if (t) t.select(); }, 30); };
    try { navigator.clipboard.writeText(csv).then(() => toast(`نُسخ ${d.rows.length} سجل بصيغة CSV — الصقها في Excel أو Google Sheets`, 'ok'), fallback); } catch (e) { fallback(); }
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
  if (el.dataset.ch === 'role') { S.role = el.value; setAuto(false); toast(`تم التبديل إلى دور: ${ROLES[el.value].name}`, 'info'); commit(); return; }
  if (el.dataset.ch === 'incship') { S.ui.incShip = el.value; render(); return; }
  if (el.dataset.ch === 'agentShip') { S.ui.agentShip = el.value; render(); return; }
  if (el.dataset.ch === 'drvId') { S.ui.drvId = el.value; S.ui.drvMsg = null; render(); return; }
  if (el instanceof HTMLInputElement && el.dataset.imgf) { (S.ui.imgFlags ||= {})[el.dataset.imgf] = el.checked; render(); return; }
  if (el instanceof HTMLInputElement && el.dataset.file === 'sds' && el.files && el.files[0]) { sdsRun(el.files[0].name); return; }
  if (el instanceof HTMLInputElement && el.dataset.file === 'agent' && el.files && el.files[0]) { const fr = new FileReader(); fr.onload = () => { agentImg = fr.result; render(); }; fr.onerror = () => toast('تعذّرت قراءة الصورة', 'warn'); fr.readAsDataURL(el.files[0]); return; }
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
    return { type: 'bar', data: { labels, datasets: [{ label: 'شحنات مسجلة', data: reg, backgroundColor: tok('--blue'), borderRadius: 5, maxBarThickness: 28 }, { label: 'شحنات مكتملة', data: done, backgroundColor: tok('--teal'), borderRadius: 5, maxBarThickness: 28 }] }, options: baseOpts({ y: { beginAtZero: true, ticks: { precision: 0 } } }) };
  },
  status() {
    const c = {}; S.shipments.forEach(s => c[s.status] = (c[s.status] || 0) + 1); const ks = Object.keys(c);
    return { type: 'doughnut', data: { labels: ks.map(k => ST[k][0]), datasets: [{ data: ks.map(k => c[k]), backgroundColor: ks.map(stColor), borderColor: tok('--surface'), borderWidth: 2 }] }, options: { ...baseOpts(null, 'x', { legend: { display: false } }), cutout: '62%' } };
  },
  whStock() {
    const items = S.inventory.filter(i => i.wh === S.ui.whId);
    return { type: 'bar', data: { labels: items.map(i => R.chem(i.chemId).name.split(' ').slice(0, 2).join(' ')), datasets: [{ label: 'متاح (طن)', data: items.map(i => (i.qty - i.reserved) / 1000), backgroundColor: tok('--blue'), borderRadius: 4, stack: 's' }, { label: 'محجوز (طن)', data: items.map(i => i.reserved / 1000), backgroundColor: tok('--amber'), borderRadius: 4, stack: 's' }] }, options: baseOpts({ x: { stacked: true, beginAtZero: true }, y: { stacked: true } }, 'y') };
  },
  envScatter() {
    const g = {}; S.env.filter(o => o.eff != null && o.dor).forEach(o => (g[o.disp] ||= []).push({ x: o.dor, y: o.eff, id: o.id }));
    const cols = [tok('--blue'), tok('--teal'), tok('--amber')];
    return { type: 'scatter', data: { datasets: Object.entries(g).map(([k, pts], i) => ({ label: k, data: pts, backgroundColor: cols[i % 3], borderColor: tok('--surface'), borderWidth: 1.5, pointRadius: 8, pointHoverRadius: 10 })) }, options: baseOpts({ x: { title: { display: true, text: 'نسبة المشتت إلى النفط (%) — محاكاة' }, min: 2, max: 8 }, y: { title: { display: true, text: 'الفعالية الملاحَظة (%)' }, min: 0, max: 100 } }, 'x', { tooltip: { callbacks: { label: ctx => `${ctx.raw.id}: جرعة ${ctx.raw.x}% · فعالية ${ctx.raw.y}%` } } }) };
  },
  envComplete() {
    return { type: 'bar', data: { labels: S.env.map(o => o.id.replace('ENV-OP-', 'OP-')), datasets: [{ label: 'اكتمال البيانات %', data: S.env.map(o => o.completeness), backgroundColor: S.env.map(o => o.completeness >= 60 ? tok('--teal') : tok('--amber')), borderRadius: 4, maxBarThickness: 30 }] }, options: baseOpts({ y: { min: 0, max: 100 } }, 'x', { legend: { display: false } }) };
  },
  report() {
    const d = repData(); const ks = Object.keys(d.counts);
    return { type: 'bar', data: { labels: ks, datasets: [{ label: 'عدد السجلات', data: ks.map(k => d.counts[k]), backgroundColor: tok('--blue'), borderRadius: 4, maxBarThickness: 22 }] }, options: baseOpts({ x: { beginAtZero: true, ticks: { precision: 0 } } }, 'y', { legend: { display: false } }) };
  }
};
function baseOpts(scales, indexAxis = 'x', plugins = {}) {
  return { responsive: true, maintainAspectRatio: false, animation: false, indexAxis, scales: scales || undefined, plugins: { legend: { rtl: true, textDirection: 'rtl', position: 'bottom', labels: { boxWidth: 12, boxHeight: 12 } }, tooltip: { rtl: true, textDirection: 'rtl' }, ...plugins } };
}
function mountCharts() {
  charts.forEach(c => { try { c.destroy(); } catch (e) { /* ignore */ } }); charts = [];
  if (Chart) { Chart.defaults.color = tok('--ink-2'); Chart.defaults.borderColor = tok('--line'); }
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-chart]').forEach(cv => {
    if (!Chart) { cv.parentElement.innerHTML = '<div class="chart-fallback">تعذّر تحميل مكتبة الرسوم البيانية — البيانات متاحة في الجداول</div>'; return; }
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
