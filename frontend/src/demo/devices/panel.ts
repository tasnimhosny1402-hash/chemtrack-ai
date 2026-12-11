import { toText } from '../ui/text';
import type { DevicePage } from './screen-model';
import type { Language } from '../contracts';
import { deviceMessages as T, PROFILE_EN } from '../i18n/device-messages';

export type DevicePanel = ReturnType<typeof createDevicePanel>;

export function createDevicePanel(lifetime: AbortSignal, publish: (page: DevicePage) => void) {
'use strict';
/* ================= ChemTrack — live truck device over USB (Web Serial) =================
   Works with the ESP32 firmware ChemTrack_MVP v2:
   page → device : "@ping" every 3 s, "@<id> <GET|POST> <path> <urlencoded args>"
   device → page : "@S <state json>" every 2 s, "@H <history json>" every 30 s, "@R <id> <code> <json>"  */
let lang = 'ar', H = null, L = T.ar;
let port = null, writer = null, reqId = 0, connectedAt = 0, lastOk = 0, lastLevel = null;
const pending = new Map();
let st = null, hist = null, cfg = null, trail = [], speeds = [];
const draft: Record<string, string> = {};
const supported = typeof navigator !== 'undefined' && 'serial' in navigator;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, s) => (H && H.ic ? H.ic(n, s) : '');
const f = (v, d) => (v === null || v === undefined || isNaN(v)) ? '--' : Number(v).toFixed(d);
const lvOf = (v, a, b, c) => v === null || v === undefined ? 0 : v >= c ? 3 : v >= b ? 2 : v >= a ? 1 : 0;
const tone = l => ['ok', 'warn', 'crit', 'crit'][l];
const toast = (m, t) => { if (H && H.toast) H.toast(esc(m), t || 'ok'); };
const isOn = () => !!writer || SIM.on;
const pad = n => String(n).padStart(2, '0');

/* ---------- serial transport ---------- */
function write(line) { return writer.write(new TextEncoder().encode(line + '\n')); }
function call(method, path, data = undefined) {
  if (SIM.on) return simCall(method, path, data).then(j => { if (j && j.ok === false) throw new Error(j.msg || L.failed); return j; });
  if (!writer) return Promise.reject(new Error(L.notConn));
  const id = ++reqId, args = data ? new URLSearchParams(data).toString() : '';
  return new Promise<{ ok?: boolean; msg?: string }>((res, rej) => {
    const t = setTimeout(() => { pending.delete(id); rej(new Error(L.noReply)); }, 10000);
    pending.set(id, { res, rej, t });
    write(`@${id} ${method} ${path}${args ? ' ' + args : ''}`).catch(e => { clearTimeout(t); pending.delete(id); rej(e); });
  }).then(j => { if (j && j.ok === false) throw new Error(j.msg || L.failed); return j; });
}
function onLine(l) {
  l = l.replace(/\r$/, '');
  try {
    if (l.startsWith('@S ')) onState(JSON.parse(l.slice(3)));
    else if (l.startsWith('@H ')) { hist = JSON.parse(l.slice(3)); refresh(); }
    else if (l.startsWith('@R ')) {
      const m = l.match(/^@R (\d+) (\d+) (.*)$/); if (!m) return;
      const p = pending.get(+m[1]); if (!p) return;
      clearTimeout(p.t); pending.delete(+m[1]); p.res(JSON.parse(m[3]));
    }
  } catch (e) { /* partial or non-JSON line */ }
}
function onState(s) {
  const first = !st; st = s; lastOk = Date.now();
  const g = s.gps;
  if (g && g.valid) { const p = trail[trail.length - 1]; if (!p || Math.abs(p[0] - g.lat) + Math.abs(p[1] - g.lng) > 0.00003) { trail.push([g.lat, g.lng]); if (trail.length > 400) trail.shift(); } }
  speeds.push(g && g.fix ? g.speed : null); if (speeds.length > 60) speeds.shift();
  if (lastLevel !== null && s.level > lastLevel) toast(`${L.lv[s.level]}: ${reasons(s)[0] || ''}`, s.level >= 2 ? 'crit' : 'warn');
  lastLevel = s.level;
  if (first || !cfg) loadCfg();
  refresh();
}
let loadingConfig = false;
async function loadCfg() {
  if (loadingConfig) return; loadingConfig = true;
  try { cfg = await call('GET', '/api/config'); refresh(); } catch (e) { /* retried on next state */ }
  loadingConfig = false;
}
async function connect() {
  if (!supported) { toast(L.noSupport, 'warn'); return; }
  if (SIM.on) simStop();
  let p;
  try {
    p = await navigator.serial.requestPort();
    await p.open({ baudRate: 115200, bufferSize: 65536 });
    try { await p.setSignals({ dataTerminalReady: false, requestToSend: false }); } catch (e) { /* not all adapters */ }
  } catch (e) {
    if (e instanceof Error && e.name !== 'NotFoundError') toast(/open|busy|access|fail/i.test(e.message || '') ? L.busy : (e.message || L.failed), 'crit');
    return;
  }
  port = p; writer = port.writable.getWriter(); connectedAt = Date.now(); st = null; cfg = null; lastLevel = null;
  toast(L.connected, 'ok'); refresh();
  write('@ping').catch(() => {});
  (async () => {
    const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    try {
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += value; let i;
        while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i)); buf = buf.slice(i + 1); }
        if (buf.length > 200000) buf = '';
      }
    } catch (e) { /* device unplugged */ }
    dropped();
  })();
}
async function disconnect() {
  const p = port; writer = null; port = null;
  try { if (p) await p.close(); } catch (e) { /* reader still locked: forget() below */ }
  try { if (p && p.forget) await p.forget(); } catch (e) { /* ignore */ }
  st = null; refresh();
}
function dropped() {
  if (!port && !writer) return;
  writer = null; port = null; pending.forEach(p => { clearTimeout(p.t); p.rej(new Error(L.lost)); }); pending.clear();
  toast(L.lost, 'crit'); refresh();
}
const pingTimer = setInterval(() => { if (writer) write('@ping').catch(() => {}); if (writer && document.getElementById('ctdev-live')) refresh(); }, 3000);
if (supported) navigator.serial.addEventListener('disconnect', e => { if (port && e.target === port) toast(L.unplugged, 'crit'); }, { signal: lifetime });

/* ---------- text helpers ---------- */
function reasons(s) {
  if (lang === 'ar' && s.reasons && s.reasons.length) return s.reasons;
  const th = s.th, r = [];
  const lt = lvOf(s.temp, th[0], th[1], th[2]), lh = lvOf(s.rh, th[3], th[4], th[5]), lg = s.gasReady ? lvOf(s.gas, th[6], th[7], th[8]) : 0;
  if (lt) r.push(`Cargo temperature ${f(s.temp, 1)} °C (warning limit ${th[0]} °C)`);
  if (s.ror >= 8.3) r.push(`Rapid temperature rise: +${f(s.ror, 1)} °C/min`);
  if (lh) r.push(`High humidity ${f(s.rh, 0)}% (warning limit ${th[3]}%)`);
  if (s.temp !== null && s.dew !== null && s.temp - s.dew < 2) r.push('Condensation risk on the cargo');
  if (lg) r.push(`Possible gas leak: ${f(s.gas, 0)} ppm ${s.gasRef} eq. (REL ${th[6]})`);
  if (!r.length && s.level) r.push('Alert active on the device');
  return r;
}
const gpsQ = h => h < 1 ? 0 : h < 2 ? 1 : h < 5 ? 2 : 3;
const cargoTxt = c => lang === 'en' && c === SIM_CARGO_AR ? SIM_CARGO_EN : c;
const profName = i => lang === 'en' ? PROFILE_EN[i] : (cfg && cfg.profiles[i] ? cfg.profiles[i].name : (st && st.profileName) || '');
const upt = s => `${Math.floor(s / 3600)} ${L.h} ${pad(Math.floor(s % 3600 / 60))} ${L.m}`;

/* ---------- schematic map projection (GPS → the platform's map of northern Oman) ---------- */
const ANCH = [[24.50, 56.62, 125, 84], [24.17, 56.89, 170, 96], [23.98, 57.10, 222, 120], [23.85, 57.44, 282, 146], [23.75, 57.63, 330, 170], [23.68, 57.88, 396, 194], [23.67, 58.19, 474, 206], [23.61, 58.54, 560, 210], [23.26, 58.92, 640, 270], [23.39, 57.42, 268, 278], [22.93, 57.53, 436, 392], [23.23, 56.51, 150, 380], [23.56, 58.21, 486, 270]];
const AF = (la, lo) => [211.3343 * lo - 45.4645 * la - 10748.3108, -21.3243 * lo - 236.5503 * la + 7052.7863];
function proj(la, lo) {
  const [x0, y0] = AF(la, lo); let sw = 0, dx = 0, dy = 0;
  for (const [a, b, x, y] of ANCH) { const [ax, ay] = AF(a, b); const d2 = (a - la) ** 2 + (b - lo) ** 2; if (d2 < 1e-9) return [x, y]; const w = 1 / d2; sw += w; dx += w * (x - ax); dy += w * (y - ay); }
  const fade = sw / (sw + 4); return [x0 + dx / sw * fade, y0 + dy / sw * fade];
}
function mapSvg(g, alert) {
  const coast = 'M0 36 L60 48 L100 62 L125 76 L180 100 L240 126 L300 154 L350 178 L410 202 L470 214 L530 218 L575 222 L620 246 L680 296 L760 380 L800 420';
  const vb = [40, 30, 640, 400]; let pos = null, out = false;
  if (g && g.valid) { pos = proj(g.lat, g.lng); if (pos[0] < vb[0] + 10 || pos[0] > vb[0] + vb[2] - 10 || pos[1] < vb[1] + 10 || pos[1] > vb[1] + vb[3] - 10) { out = true; pos = [Math.min(vb[0] + vb[2] - 14, Math.max(vb[0] + 14, pos[0])), Math.min(vb[1] + vb[3] - 14, Math.max(vb[1] + 14, pos[1]))]; } }
  const tr = trail.length > 1 ? `<polyline points="${trail.map(p => proj(p[0], p[1]).map(n => n.toFixed(1)).join(',')).join(' ')}" class="m-done" stroke-width="4"/>` : '';
  const towns = (H && H.towns) || [], routes: Record<string, { pts: number[][] }> = (H && H.routes) || {};
  return `<svg class="map" viewBox="${vb.join(' ')}" role="img" aria-label="${esc(L.mapT)}">
    <rect x="-200" y="-200" width="1200" height="900" class="m-land"/>
    <path d="M170 248 C250 222 352 236 430 284 S596 326 676 326 L640 382 C560 384 470 354 398 332 S246 300 160 300 Z" class="m-mtn"/>
    <path d="${coast} L900 420 L900 -200 L-200 -200 L-200 36 Z" class="m-sea"/>
    <path d="${coast}" class="m-coast" stroke-width="1.6" fill="none"/>
    <text x="520" y="120" class="m-sl" font-size="15" text-anchor="middle">${lang === 'ar' ? 'خليج عُمان' : 'Gulf of Oman'}</text>
    <text x="520" y="350" class="m-ml" font-size="12" text-anchor="middle">${lang === 'ar' ? 'جبال الحجر' : 'Al Hajar Mountains'}</text>
    ${Object.values(routes).map(x => `<polyline points="${x.pts.map(p => p.join(',')).join(' ')}" class="m-road" stroke-width="3"/>`).join('')}
    ${towns.map(([n, x, y]) => `<g transform="translate(${x} ${y})"><circle r="2.6" class="m-town"/><text y="-6" class="m-tl" font-size="11" text-anchor="middle">${esc(n)}</text></g>`).join('')}
    ${tr}
    ${pos ? `<g class="m-truck ${alert ? 'alert' : ''}" transform="translate(${pos[0].toFixed(1)} ${pos[1].toFixed(1)})"><circle r="18" class="m-pulse"/><circle r="12" class="m-truck-bg"/><path d="M-6.5 -3.5h7v7h-7zM1.5 -1.5h3l2.2 2.2v2.8h-5.2z" class="m-truck-ic"/></g>` : ''}
  </svg>${out ? `<div class="map-alert warn">${ic('pin', 15)} ${esc(L.outMap)}</div>` : ''}`;
}

/* ---------- pieces ---------- */
function spark(arr, tn) {
  const v = (arr || []).map((x, i) => [i, x]).filter(p => p[1] !== null && p[1] !== undefined);
  if (v.length < 2) return '<svg class="spark" viewBox="0 0 100 30" aria-hidden="true"></svg>';
  const n = arr.length - 1 || 1, mn = Math.min(...v.map(p => p[1])), mx = Math.max(...v.map(p => p[1])), r = (mx - mn) || 1;
  const P = v.map(([i, x]) => `${(i * 100 / n).toFixed(1)},${(27 - (x - mn) / r * 22).toFixed(1)}`).join(' ');
  const last = P.split(' ').pop().split(',');
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${P}" fill="none" stroke="var(${tn})" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="var(${tn})"/></svg>`;
}
const live = on => `<span class="live ${on ? '' : 'off'}"><i></i>${on ? L.live : L.off}${on && st ? ` · <bdi class="mono">${new Date(lastOk).toLocaleTimeString('en-GB')}</bdi>` : ''}</span>`;
const lvBadge = l => `<span class="badge b-${tone(l)}"><i></i>${L.lv[l]}</span>`;

function heading() {
  const btn = SIM.on ? `<button class="btn" data-dev="sim-stop">${ic('x', 16)} ${L.disconnect}</button>` : isOn() ? `<button class="btn" data-dev="disconnect">${ic('x', 16)} ${L.disconnect}</button>` : `<button class="btn btn-primary" data-dev="sim-start">${ic('signal', 16)} ${connectedAt ? L.reconnect : L.connect}</button>`;
  const indicator = st && writer && Date.now() - lastOk > 8000
    ? `<span class="live off"><i></i>${L.stale}</span>` : live(isOn() && !!st);
  return { title: L.title, description: L.desc, actions: `<span id="ctdev-pill">${indicator}</span>${btn}` };
}
function idleReadings() {
  return ({
    kind: "device-idle" as const,
    signalIcon: ({ name: 'signal', size: 18 }),
    lStepsT: toText(L.stepsT),
    lStepsRows: L.steps.map(x => ({ x: toText(x) })),
    signalIcon2: ({ name: 'signal', size: 18 }),
    connectedAt: toText(connectedAt ? L.reconnect : L.connect)
  });
}
function waitingReadings() {
  const late = Date.now() - connectedAt > 9000;
  return ({
    kind: "device-wait" as const,
    late: toText(late ? `<span class="dev-late">${ic('alert', 18)} ${L.noData}</span>` : `${ic('clock', 18)} ${L.waiting}…`)
  });
}
function liveReadings() {
  const s = st, th = s.th, g = s.gps, lvl = s.level;
  const rs = reasons(s);
  const banner = lvl
    ? `<div class="crit-banner ${lvl === 1 ? 'warn' : ''}">${ic('alert', 24)}<div style="flex:1;min-width:220px"><b>${L.lv[lvl]} — ${esc(s.truck)}</b><ul class="dev-rs">${rs.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p><b>${L.act[lvl]}</b></p>${s.acked ? `<p>${L.acked}</p>` : ''}${s.muteLeft ? `<p>${L.muted(Math.ceil(s.muteLeft / 60))}</p>` : ''}</div></div>`
    : `<div class="notice ok">${ic('check', 16)}<span><b>${L.lv[0]}</b> — ${L.allOk}${s.muteLeft ? ` · ${L.muted(Math.ceil(s.muteLeft / 60))}` : ''}</span></div>`;
  const lt = lvOf(s.temp, th[0], th[1], th[2]), lh = lvOf(s.rh, th[3], th[4], th[5]), lg = s.gasReady ? lvOf(s.gas, th[6], th[7], th[8]) : 0;
  const cls = l => l >= 2 ? 'bad' : l === 1 ? 'dev-warn' : '';
  const tile = (label, icn, val, unit, sub, tn, arr, c) => `<div class="tel ${c}"><small>${ic(icn, 13)} ${label}</small><b class="num">${val} <small>${unit}</small></b><span class="dev-sub">${sub}</span>${spark(arr, tn)}</div>`;
  const gasVal = s.gasReady && !s.calibrating ? f(s.gas, 0) : '--';
  const gasSub = s.calibrating ? L.cal : !s.gasReady ? L.warm(Math.ceil(s.warmupLeft / 60)) : `Rs/R0 ${f(s.ratio, 2)}`;
  const condRisk = s.temp !== null && s.dew !== null && s.temp - s.dew < 2;
  const lim = th[0], over = s.temp !== null && s.temp >= lim;
  const q = g.fix ? L.q[gpsQ(g.hdop)] : '';
  const gpsLine = g.valid ? `<bdi class="mono">${g.lat.toFixed(6)}°N، ${g.lng.toFixed(6)}°E</bdi>` : '';
  const feed = (s.log || []).map(e => `<li><time>${esc(e.t)}</time><span lang="ar" dir="rtl">${esc(e.m)}</span></li>`).join('') || `<li>${L.noLog}</li>`;
  return ({
    kind: "device-readings" as const,
    banner: toText(banner),
    pinIcon: ({ name: 'pin', size: 17 }),
    simOn: toText(SIM.on ? L.mapSim : L.mapT),
    sTruck: toText(s.truck),
    cargoTxtSCargo: toText(cargoTxt(s.cargo)),
    lvBadge: toText(lvBadge(lvl)),
    mapSvg: toText(mapSvg(g, lvl >= 2)),
    simOn2: toText(SIM.on ? L.simPos : L.realPos),
    sSimSection: s.sim ? ({ routeIcon: ({ name: 'route', size: 13 }), lRouteT: toText(L.routeT), sSimArrived: toText(s.sim.arrived ? L.arrived : `${Math.round(s.sim.km)} / ${Math.round(s.sim.total)} km`), divClass: "prog " + toText(lvl >= 2 ? 'crit' : lvl ? 'warn' : ''), iStyle: "width:" + toText(s.sim.km / s.sim.total * 100) + "%" }) : null,
    gValid: toText(g.valid ? `<span>${ic('pin', 13)} ${gpsLine}${!g.fix ? ` · ${L.lastFix(Math.round(g.age / 60))}` : ''}</span><a href="https://maps.google.com/?q=${g.lat},${g.lng}" target="_blank" rel="noopener">${L.gmaps}</a>` : `<span class="muted">${ic('signal', 13)} ${g.receiving ? L.noFix : L.noGps}</span>`),
    divClass: "stat " + toText(tone(lvl)),
    alertIcon: ({ name: 'alert', size: 13 }),
    lLevel: toText(L.level),
    lLvLvl: toText(L.lv[lvl]),
    divClass2: "stat " + toText(g.fix ? 'ok' : 'warn'),
    signalIcon: ({ name: 'signal', size: 13 }),
    lGps: toText(L.gps),
    spanClass: "gps " + toText(g.fix ? '' : 'off'),
    gFix: toText(g.fix ? `${L.fix} · ${q}` : g.receiving ? L.search : L.none),
    gaugeIcon: ({ name: 'gauge', size: 13 }),
    lSpeed: toText(L.speed),
    gFix2: toText(g.fix ? f(g.speed, 0) : '--'),
    lKmh: toText(L.kmh),
    pinIcon2: ({ name: 'pin', size: 13 }),
    lSats: toText(L.sats),
    gSats: toText(g.sats),
    f: toText(f(g.hdop, 1)),
    divClass3: "stat " + toText(s.wifi.sta ? 'ok' : 'warn'),
    globeIcon: ({ name: 'globe', size: 13 }),
    lNet: toText(L.net),
    sWifiSta: toText(s.wifi.sta ? L.online : L.offline),
    divClass4: "stat " + toText(s.mail.queue ? 'warn' : ''),
    sendIcon: ({ name: 'send', size: 13 }),
    lMail: toText(L.mail),
    queue: toText(L.queue(s.mail.queue)),
    simOn3: toText(SIM.on ? L.sensSim : L.sensT),
    lSensSub: toText(L.sensSub),
    live: toText(live(true)),
    tile: toText(tile(L.temp, 'flask', f(s.temp, 1), '°C', `${L.ror} ${s.ror >= 0 ? '+' : ''}${f(s.ror, 1)} °C/min`, lt >= 2 ? '--red' : '--amber', hist && hist.t, cls(lt))),
    tile2: toText(tile(L.rh, 'waves', f(s.rh, 0), '%', `${L.dew} ${f(s.dew, 1)} °C${condRisk ? ' · ' + L.cond : ''}`, '--blue', hist && hist.h, condRisk && !lh ? 'dev-warn' : cls(lh))),
    tile3: toText(tile(L.gas(esc(s.gasRef)), 'alert', gasVal, 'ppm', gasSub, lg >= 2 ? '--red' : '--navy', hist && hist.g, cls(lg))),
    tile4: toText(tile(L.speed, 'gauge', g.fix ? f(g.speed, 0) : '--', L.kmh, `${L.sats}: ${g.sats}`, '--teal', speeds, '')),
    divClass5: "lim " + toText(over ? 'bad' : ''),
    lLimT: toText(L.limT),
    lim: toText(lim),
    iStyle: "width:" + toText(Math.min(100, Math.max(0, (s.temp || 0) / (lim * 1.25) * 100))) + "%",
    uStyle: "left:" + toText(100 / 1.25) + "%",
    over: toText(over ? L.over : L.within),
    lLogT: toText(L.logT),
    feed: toText(feed),
    lInfoT: toText(L.infoT),
    lProfile: toText(L.profile),
    profNameSProfile: toText(profName(s.profile)),
    sGasRef: toText(s.gasRef),
    lUptime: toText(L.uptime),
    upt: toText(upt(s.uptime)),
    lR0: toText(L.r0),
    f2: toText(f(s.r0, 2)),
    lFrom: toText(L.from),
    sMailFrom: toText(s.mail.from),
    lNet2: toText(L.net),
    sWifiSta2: toText(s.wifi.sta ? `<bdi class="mono">${esc(s.wifi.ssid)} · ${esc(s.wifi.ip)}</bdi>` : `<bdi class="mono">${esc(s.wifi.ssid)}</bdi> — ${L.offline}`),
    lApNet: toText(L.apNet),
    sWifiApName: toText(s.wifi.apName),
    sWifiAp: toText(s.wifi.ap)
  });
}
function controlSettings() {
  if (!isOn()) return null;
  const d = k => draft[k] !== undefined ? draft[k] : '';
  const v = (k, fb) => esc(draft[k] !== undefined ? draft[k] : fb);
  const c = cfg;
  const prof = c ? c.profiles.map((p, i) => `<option value="${i}" ${String(draft.profile ?? c.profile) === String(i) ? 'selected' : ''}>${esc(lang === 'en' ? PROFILE_EN[i] : p.name)} (${esc(p.gas)})</option>`).join('') : '';
  return ({
    kind: "device-controls" as const,
    bellIcon: ({ name: 'bell', size: 17 }),
    lCtlT: toText(L.ctlT),
    lCtlSub: toText(L.ctlSub),
    sendIcon: ({ name: 'send', size: 14 }),
    lTest: toText(L.test),
    checkIcon: ({ name: 'check', size: 14 }),
    lAck: toText(L.ack),
    pauseIcon: ({ name: 'pause', size: 14 }),
    lMute: toText(L.mute),
    playIcon: ({ name: 'play', size: 14 }),
    lUnmute: toText(L.unmute),
    refreshIcon: ({ name: 'refresh', size: 14 }),
    lCalib: toText(L.calib),
    stopIcon: ({ name: 'stop', size: 14 }),
    lReboot: toText(L.reboot),
    sirenIcon: ({ name: 'siren', size: 13 }),
    lManT: toText(L.manT),
    lManLv: toText(L.manLv),
    ows: [1, 2, 3].map(i => ({ optionValue: toText(i), selected: toText(String(draft.mlv || 1) === String(i) ? 'selected' : ''), lManLvsI: toText(L.manLvs[i]) })),
    lManMsg: toText(L.manMsg),
    textareaPlaceholder: toText(L.manPh),
    dMmsg: toText(d('mmsg')),
    sirenIcon2: ({ name: 'siren', size: 16 }),
    lSend: toText(L.send),
    flaskIcon: ({ name: 'flask', size: 17 }),
    lSetT: toText(L.setT),
    c: toText(c ? `
      <div class="dev-f3">
        <div class="fld"><label class="lab" for="dv-truck">${L.truck}</label><input id="dv-truck" data-devf="truck" maxlength="22" value="${v('truck', c.truck)}"></div>
        <div class="fld"><label class="lab" for="dv-cargo">${L.cargo}</label><input id="dv-cargo" data-devf="cargo" maxlength="90" value="${v('cargo', c.cargo)}"></div>
        <div class="fld"><label class="lab" for="dv-prof">${L.profile}</label><select id="dv-prof" data-devf="profile">${prof}</select></div>
      </div>
      <div class="tbl-wrap"><table class="tbl dev-th"><thead><tr><th></th>${L.thCols.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${L.thRows.map((r, ri) => `<tr><td class="cellmain">${r}</td>${[0, 1, 2].map(j => { const k = 'th' + (ri * 3 + j); return `<td><input class="inp" type="number" step="${ri ? 1 : 0.5}" data-devf="${k}" aria-label="${r} ${L.thCols[j]}" value="${v(k, c.th[ri * 3 + j])}"></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="small muted">${L.thNote}</p>
      <div class="ctrls"><button class="btn btn-primary btn-sm" data-dev="save-limits">${ic('check', 14)} ${L.save}</button><button class="btn btn-sm" data-dev="defaults">${ic('refresh', 14)} ${L.defaults}</button></div>
      <div class="sec-title" style="margin-top:6px">${ic('send', 13)} ${L.conT}</div>
      <div class="dev-f2">${L.roles.map(([n, sub], i) => `<div class="fld"><label class="lab" for="dv-e${i}">${n} <span class="muted small">· ${sub}</span></label><input id="dv-e${i}" type="email" dir="ltr" data-devf="e${i}" value="${v('e' + i, c.email[i])}"></div>`).join('')}</div>
      <div class="ctrls"><button class="btn btn-primary btn-sm" data-dev="save-contacts">${ic('check', 14)} ${L.save}</button></div>` : `<div class="empty">${ic('clock', 16)} ${L.waiting}…</div>`)
  });
}
function devicePage(): DevicePage {
  return {
    kind: 'device', heading: heading(),
    readings: !isOn() ? idleReadings() : st ? liveReadings() : waitingReadings(),
    simulation: simulatorControls(), controls: controlSettings(),
  };
}

const root = () => document.getElementById('ctdev-root');
function refresh() {
  if (root() && !lifetime.aborted) publish(devicePage());
}
/* ---------- actions ---------- */
async function run(btn, method, path, data = undefined, after?: () => void | Promise<void>) {
  if (btn) btn.disabled = true;
  try { const j = await call(method, path, data); toast(j.msg || 'OK', 'ok'); if (after) await after(); }
  catch (e) { toast(e instanceof Error ? e.message : L.failed, 'crit'); }
  finally { if (btn && btn.isConnected) btn.disabled = false; }
}
const reload = async () => { Object.keys(draft).forEach(k => { if (k !== 'mlv' && k !== 'mmsg') delete draft[k]; }); cfg = await call('GET', '/api/config'); refresh(); };
const val = k => { const el = document.querySelector<HTMLInputElement>(`[data-devf="${k}"]`); return el ? el.value : (draft[k] ?? ''); };
const ACT = {
  connect: () => connect(),
  disconnect: () => disconnect(),
  'sim-start': () => simStart(),
  'sim-stop': () => simStop(),
  scen: b => simScenario(b.dataset.k),
  simk: b => simSpeed(+b.dataset.k),
  test: b => run(b, 'POST', '/api/test'),
  ack: b => run(b, 'POST', '/api/ack'),
  mute: b => run(b, 'POST', '/api/mute', { minutes: 30 }),
  unmute: b => run(b, 'POST', '/api/mute', { minutes: 0 }),
  cal: b => { run(b, 'POST', '/api/calibrate'); },
  reboot: b => { run(b, 'POST', '/api/reboot'); },
  alert: b => {
    const msg = val('mmsg').trim(); const lv = +val('mlv') || 1;
    if (!msg) { toast(L.needMsg, 'warn'); return; }
    run(b, 'POST', '/api/alert', { level: lv, msg }, () => { draft.mmsg = ''; const t = document.querySelector<HTMLInputElement>('#dv-mmsg'); if (t) t.value = ''; });
  },
  'save-limits': b => { const d = { truck: val('truck'), cargo: val('cargo'), profile: val('profile') }; for (let i = 0; i < 9; i++) d['th' + i] = val('th' + i); run(b, 'POST', '/api/config', d, reload); },
  defaults: b => run(b, 'POST', '/api/profile-defaults', { profile: val('profile') }, reload),
  'save-contacts': b => { const d = {}; for (let i = 0; i < 4; i++) d['e' + i] = val('e' + i); run(b, 'POST', '/api/config', d, reload); }
};
function onClick(e: MouseEvent) { if (!(e.target instanceof Element)) return; const b = e.target.closest<HTMLButtonElement>('[data-dev]'); if (!b || b.disabled || !root()) return; e.preventDefault(); const fn = ACT[b.dataset.dev]; if (fn) fn(b); }
function onInput(e: Event) { const el = e.target; if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) && el.dataset.devf) draft[el.dataset.devf] = el.value; }
function onChange(e: Event) { const el = e.target; if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) && el.dataset.devf) draft[el.dataset.devf] = el.value; }


/* ================= scientific simulation (no device needed) =================
   Mirrors the ESP32 firmware: same thresholds, debounce (3 samples up / 10 down), escalation,
   reminders, email routing and JSON shape. Physical models:
   - cargo-air temperature: first-order thermal lag toward the effective environment
   - humidity: closed compartment keeps vapour pressure e constant, so RH = e / es(T) (Magnus)
   - NH3 above 25% aqueous ammonia: source scales with temperature (Henry's law, ~+6%/°C),
     compartment dilution with first-order time constant, MQ-135 response lag ~25 s
   - MQ-135: Rs/R0 = (ppm / a)^(1/b) with a=102.2, b=-2.473 (NH3), clean air Rs/R0 = 3.6
   - GPS: real Batinah corridor, Sohar Port → Al Rusayl, haversine distance and bearing */
const SIM_ROUTE = [[24.500, 56.620], [24.360, 56.730], [24.170, 56.890], [23.980, 57.100], [23.850, 57.440], [23.750, 57.630], [23.680, 57.880], [23.630, 58.100], [23.560, 58.210]];
const SIM_PROFILES = [
  { name: 'مواد كيميائية عامة', gas: 'NH3', a: 102.2, b: -2.473, th: [30, 35, 40, 60, 70, 80, 25, 35, 300] },
  { name: 'مذيبات قابلة للاشتعال', gas: 'Toluene', a: 44.947, b: -3.445, th: [25, 30, 35, 70, 80, 90, 100, 150, 500] },
  { name: 'مواد مسترطبة', gas: 'NH3', a: 102.2, b: -2.473, th: [30, 35, 40, 50, 60, 70, 25, 35, 300] }
];
const SIM_CARGO_AR = 'أمونيا مائية 25% (UN 2672) — 18 طن', SIM_CARGO_EN = 'Aqueous ammonia 25% (UN 2672) — 18 t';
const LV_AR = ['طبيعي', 'تنبيه', 'إنذار', 'خطر'], LV_IC = ['🟢', '🟡', '🟠', '🔴'];
const ROLE_AR = ['السائق', 'المستلم', 'المصنع', 'الطوارئ'];
const REPEAT_S = [0, 1800, 600, 180];
const hav = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r; const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const brg = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r), x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r); return (Math.atan2(y, x) / r + 360) % 360; };
const SEGKM = SIM_ROUTE.slice(1).map((p, i) => hav(SIM_ROUTE[i], p)), ROUTE_KM = SEGKM.reduce((a, b) => a + b, 0);
const es = T => 0.6112 * Math.exp(17.62 * T / (243.12 + T));
const gauss = s => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clk = () => new Date().toLocaleTimeString('en-GB');
function initialSimulation() {
  const T0 = 27.4;
  return {
    on: false, ts: 0, K: 5, km: 0, v: 0, T: T0, e: 0.47 * es(T0), C: 0, Cs: 0,
    heat: false, leak: 0, wet: false, arrived: false, scen: 'normal',
    ch: { t: [0, 0, 0], h: [0, 0, 0], g: [0, 0, 0] }, level: 0, incMax: 0, acked: false, lastAlert: 0, muteUntil: 0,
    tHist: [], rHist: [], log: [], mailLast: 'لم يُرسل شيء بعد', r0: 7.84, calLeft: 0, calSum: 0, calN: 0, boot: Date.now(), tick: 0,
    cfg: { truck: 'TRK-001', cargo: SIM_CARGO_AR, profile: 0, th: SIM_PROFILES[0].th.slice(), email: ['driver@chemtrack.om', 'receiver@chemtrack.om', 'control@chemtrack.om', 'emergency@chemtrack.om'], platform: '' },
    reading: null
  };
}
let SIM = initialSimulation();

function simNew() {
  const T0 = 27.4;
  SIM = initialSimulation();
  SIM.on = true;
  // 30 min of plausible history before the demo starts (parked at Sohar Port gate, engine idling)
  const h = { step: 10, t: [], h: [], g: [] }; let T = 26.6, e = SIM.e;
  for (let i = 0; i < 180; i++) { T += (T0 - T) * 0.02 + gauss(0.05); const rh = 100 * e / es(T); h.t.push(+(T + gauss(0.05)).toFixed(1)); h.h.push(Math.round(rh + gauss(0.4))); h.g.push(i < 18 ? null : +(4.3 * (1 + gauss(0.04))).toFixed(1)); }
  hist = h;
  ['تم تشغيل الجهاز', 'اكتمل تسخين حساس الغاز (3 دقائق)', 'اتصل بالبوابة: شبكة 5G', 'بدأت الرحلة من بوابة ميناء صحار إلى منطقة الرسيل الصناعية'].forEach(m => simLog(m));
}
function simLog(m) { SIM.log.unshift({ t: clk(), m }); if (SIM.log.length > 25) SIM.log.pop(); }
function simMail(lvl, subject) {
  const mask = [0, 0b0101, 0b0111, 0b1111][lvl] || 0b1111;
  const to = ROLE_AR.filter((r, i) => mask & (1 << i) && SIM.cfg.email[i]);
  if (lvl && lvl < 3 && Date.now() < SIM.muteUntil) { simLog(`لم يُرسل إيميل (${LV_AR[lvl]}) لأن الكتم مفعّل`); return; }
  simLog(`أُرسل إيميل إلى ${to.join('، ')}: ${subject}`);
  SIM.mailLast = `أُرسل إلى ${to.length} جهات — ${clk()}`;
}
function simPos() {
  let d = SIM.km, i = 0; while (i < SEGKM.length - 1 && d > SEGKM[i]) { d -= SEGKM[i]; i++; }
  const f = Math.min(1, d / SEGKM[i]), a = SIM_ROUTE[i], b = SIM_ROUTE[i + 1];
  return { lat: a[0] + (b[0] - a[0]) * f + gauss(0.00002), lng: a[1] + (b[1] - a[1]) * f + gauss(0.00002), course: brg(a, b) };
}
function simDeb(c, cand) {
  if (cand > c[0]) { c[2] = 0; if (++c[1] >= 3) { c[0] = cand; c[1] = 0; } }
  else if (cand < c[0]) { c[1] = 0; if (++c[2] >= 10) { c[0] = cand; c[2] = 0; } }
  else { c[1] = 0; c[2] = 0; }
}
const rawL = (v, a, b, c) => v >= c ? 3 : v >= b ? 2 : v >= a ? 1 : 0;
const f1 = (v, d) => Number(v).toFixed(d);

function simStep() {
  const S = SIM, dts = 2 * S.K, P = SIM_PROFILES[S.cfg.profile], th = S.cfg.th;
  S.ts += dts; S.tick++;
  // vehicle: cruise ~80 km/h with traffic variation; the driver stops once an alarm is raised (per the alert's instruction)
  const cruise = 80 + 6 * Math.sin(S.ts / 300) + 3 * Math.sin(S.ts / 47);
  const target = S.arrived || S.level >= 2 ? 0 : cruise;
  S.v = Math.max(0, S.v + (target - S.v) * Math.min(1, dts / 25));
  S.km = Math.min(ROUTE_KM, S.km + S.v * dts / 3600);
  if (S.km >= ROUTE_KM && !S.arrived) { S.arrived = true; simLog('وصلت الشاحنة إلى بوابة منطقة الرسيل الصناعية'); }
  // temperature: thermal lag; "heat" = failed ventilation + solar load on a stopped/slow truck
  const Tenv = 27.6 + 0.8 * Math.sin(S.ts / 1800) + (S.heat ? 16 : 0);
  S.T += (Tenv - S.T) * (1 - Math.exp(-dts / (S.heat ? 300 : S.T > 29 ? 450 : 1500)));
  // humidity: vapour pressure conserved unless moisture enters (damaged seal / wash water)
  const eT = S.wet ? 0.93 * es(S.T) : 0.47 * es(27.4);
  S.e += (eT - S.e) * (1 - Math.exp(-dts / 200));
  // ammonia: Henry's-law temperature factor, compartment dilution, sensor lag
  const Ceq = (S.leak === 1 ? 52 : S.leak === 2 ? 150 : 0) * Math.exp(0.06 * (S.T - 27));
  S.C += (Ceq - S.C) * (1 - Math.exp(-dts / (S.leak ? 150 : 100)));
  S.Cs += (S.C - S.Cs) * (1 - Math.exp(-dts / 25));
  // sensor readings (DHT11 0.1 °C / 1 %RH, MQ-135 via its log-log curve)
  const temp = +(S.T + gauss(0.07)).toFixed(1);
  const rh = Math.min(99, Math.max(5, Math.round(100 * S.e / es(S.T) + gauss(0.4))));
  const g = Math.log(rh / 100) + 17.62 * temp / (243.12 + temp), dew = 243.12 * g / (17.62 - g);
  const ppmEqNH3 = 4.3 + S.Cs;
  const ratio = Math.pow(ppmEqNH3 / 102.2, 1 / -2.473) * (1 + gauss(0.012));
  const gas = P.a * Math.pow(ratio, P.b);
  const rs = ratio * S.r0, ao = 5 * 1 / (1 + rs);
  if (S.calLeft > 0) { S.calSum += rs; S.calN++; if (--S.calLeft === 0) { S.r0 = S.calSum / S.calN / 3.6; simLog(`تمت معايرة حساس الغاز (R0 = ${f1(S.r0, 2)} kΩ)`); } }
  // rate of rise over the last 60 s of device time (31 samples), expressed per minute of simulated time
  S.tHist.push(temp); if (S.tHist.length > 31) S.tHist.shift();
  const ror = S.tHist.length === 31 ? (temp - S.tHist[0]) / S.K : 0;
  S.rHist.push(ratio); if (S.rHist.length > 31) S.rHist.shift();
  const surge = ratio < 0.7 * (S.rHist.length === 31 ? S.rHist[0] : ratio) && gas > th[6] * 0.5;
  // evaluation — identical rules to the firmware
  let r = [];
  let lt = rawL(temp, th[0], th[1], th[2]); if (temp >= 49 || ror >= 8.3) lt = 3; simDeb(S.ch.t, lt);
  const ct = S.ch.t[0];
  if (ct) { r.push(`حرارة مرتفعة: ${f1(temp, 1)}°C (حد ${LV_AR[ct]} ${th[ct - 1]}°C)`); if (ror >= 8.3) r.push(`ارتفاع سريع جداً في الحرارة: +${f1(ror, 1)}°C/دقيقة (احتمال حريق أو تفاعل)`); }
  const cond = temp - dew < 2;
  let lh = rawL(rh, th[3], th[4], th[5]); if (cond && lh < 1) lh = 1; simDeb(S.ch.h, lh);
  const chh = S.ch.h[0];
  if (chh) { r.push(`رطوبة مرتفعة: ${rh}% (حد ${LV_AR[chh]})`); if (cond) r.push(`خطر تكثّف الماء على الحمولة (نقطة الندى ${f1(dew, 1)}°C)`); }
  let lg = rawL(gas, th[6], th[7], th[8]); if (surge && lg < 1) lg = 1; simDeb(S.ch.g, lg);
  const cg = S.ch.g[0];
  if (cg) { r.push(`اشتباه تسريب غاز: ${f1(gas, 0)} ppm مكافئ ${P.gas} (حد ${['', 'REL', 'STEL', 'IDLH'][cg]} = ${[0, th[6], th[7], th[8]][cg]})`); if (surge) r.push('ارتفاع مفاجئ في تركيز الغاز خلال آخر دقيقة'); }
  let lvl = Math.max(ct, chh, cg);
  if (cg >= 2 && ct >= 2) { lvl = 3; r.push('غاز + حرارة مرتفعة معاً: خطر اشتعال أو تفاعل كيميائي'); }
  // escalation, reminders and the "cleared" message
  const main = r.length ? r[0].split(':')[0] : '';
  if (lvl > S.level) {
    S.level = lvl; S.incMax = Math.max(S.incMax, lvl); S.lastAlert = S.ts; S.acked = false;
    simMail(lvl, `${LV_IC[lvl]} ${LV_AR[lvl]} | ChemTrack ${S.cfg.truck} - ${main}`);
    simLog(`بدأت حالة ${LV_AR[lvl]}: ${main}`);
  } else if (lvl === 0 && S.level) {
    simMail(S.incMax, `🟢 عاد الوضع طبيعياً | ChemTrack ${S.cfg.truck}`); simLog('عاد الوضع طبيعياً');
    S.level = 0; S.incMax = 0; S.acked = false;
  } else {
    if (lvl < S.level) S.level = lvl;
    if (S.level && !S.acked && S.ts - S.lastAlert > REPEAT_S[S.level]) { S.lastAlert = S.ts; simMail(S.level, `(تذكير) ${LV_IC[S.level]} ${LV_AR[S.level]} | ChemTrack ${S.cfg.truck} - ${main}`); }
  }
  const pos = simPos(), moving = S.v > 1;
  if (S.tick % 5 === 0) { hist.t.push(temp); hist.h.push(rh); hist.g.push(+gas.toFixed(1)); ['t', 'h', 'g'].forEach(k => { if (hist[k].length > 180) hist[k].shift(); }); }
  const sats = 10 + Math.round(1.5 * Math.sin(S.ts / 400)), hdop = +(0.85 + 0.15 * Math.abs(Math.sin(S.ts / 230))).toFixed(1);
  const LVA = ['', 'الإجراء: راقب الحمولة وتحقق منها في أقرب توقف آمن.', 'الإجراء: توقف في أقرب مكان آمن وافحص الحمولة مع ارتداء معدات الحماية، وأبلغ المصنع.', 'الإجراء: أوقف الشاحنة فوراً في مكان آمن بعيداً عن الناس، أطفئ المحرك، ابتعد بعكس اتجاه الريح، واتصل بالطوارئ 9999.'];
  return {
    truck: S.cfg.truck, cargo: S.cfg.cargo, profile: S.cfg.profile, profileName: P.name, gasRef: P.gas,
    level: S.level, levelName: LV_AR[S.level], reasons: S.level ? r : [], action: S.level ? LVA[S.level] : null,
    temp, rh, dew: +dew.toFixed(1), ror: +ror.toFixed(1), gas: +gas.toFixed(1), ratio: +ratio.toFixed(2), ao: +ao.toFixed(2), r0: S.r0,
    gasReady: true, warmupLeft: 0, calibrating: S.calLeft > 0,
    gps: { valid: true, fix: true, lat: pos.lat, lng: pos.lng, sats, hdop, speed: moving ? +(S.v + gauss(0.6)).toFixed(1) : 0, course: pos.course, age: 0, quality: '', chars: 0, receiving: true },
    th: th.slice(), wifi: { sta: true, ssid: '5G Gateway', ip: '10.0.0.24', rssi: -61, ap: '192.168.4.1', apName: 'ChemTrack-' + S.cfg.truck },
    mail: { queue: 0, last: S.mailLast, from: 'alerts@chemtrack.om' }, platform: '--',
    muteLeft: Math.max(0, Math.round((S.muteUntil - Date.now()) / 1000)), acked: S.acked, uptime: Math.round((Date.now() - S.boot) / 1000) + 5400, time: clk(),
    log: S.log.slice(), sim: { km: S.km, total: ROUTE_KM, K: S.K, scen: S.scen, arrived: S.arrived, C: S.C, v: S.v }
  };
}
function simCall(method, path, d) {
  const S = SIM, ok = msg => Promise.resolve({ ok: true, msg }), bad = msg => Promise.resolve({ ok: false, msg });
  d = d || {};
  if (path === '/api/config' && method === 'GET') return Promise.resolve({ ...S.cfg, th: S.cfg.th.slice(), email: S.cfg.email.slice(), profiles: SIM_PROFILES.map(p => ({ name: p.name, gas: p.gas, th: p.th })) });
  if (path === '/api/config') {
    const n = JSON.parse(JSON.stringify(S.cfg));
    if ('truck' in d) { if (!String(d.truck).trim()) return bad('رقم الشاحنة مطلوب'); n.truck = String(d.truck).trim(); }
    if ('cargo' in d) n.cargo = d.cargo;
    if ('profile' in d) n.profile = +d.profile;
    for (let i = 0; i < 9; i++) if (('th' + i) in d) n.th[i] = parseFloat(d['th' + i]);
    for (let g = 0; g < 3; g++) if (!(n.th[g * 3] < n.th[g * 3 + 1] && n.th[g * 3 + 1] < n.th[g * 3 + 2])) return bad('يجب أن يكون حد التنبيه أقل من الإنذار، والإنذار أقل من الخطر');
    for (let i = 0; i < 4; i++) if (('e' + i) in d) { const v = String(d['e' + i]).trim(); if (v && (v.indexOf('@') < 1 || v.indexOf('.') < 0)) return bad('إيميل غير صالح: ' + v); n.email[i] = v; }
    S.cfg = n; simLog('تم تعديل الإعدادات من لوحة التحكم'); return ok('تم حفظ الإعدادات');
  }
  if (path === '/api/profile-defaults') { const p = +d.profile; S.cfg.profile = p; S.cfg.th = SIM_PROFILES[p].th.slice(); simLog('أُعيدت الحدود الافتراضية لـ ' + SIM_PROFILES[p].name); return ok('أُعيدت الحدود العلمية الافتراضية'); }
  if (path === '/api/test') { simLog('طُلب إيميل تجريبي لكل الجهات'); simMail(3, '✅ اختبار ChemTrack ' + S.cfg.truck); return ok('أُرسل الإيميل التجريبي'); }
  if (path === '/api/alert') { const l = +d.level; simMail(l, `${LV_IC[l]} ${LV_AR[l]} | ChemTrack ${S.cfg.truck} - تنبيه يدوي`); simLog(`تنبيه يدوي (${LV_AR[l]}): ${d.msg}`); return ok('أُرسل التنبيه إلى الجهات المعنية بمستوى ' + LV_AR[l] + ''); }
  if (path === '/api/ack') { S.acked = true; simLog('أوقف المستخدم تذكير الحالة الحالية'); return ok('أُوقف التذكير المتكرر حتى يرتفع المستوى'); }
  if (path === '/api/mute') { const m = Math.min(120, +d.minutes || 0); if (!m) { S.muteUntil = 0; simLog('أُلغي كتم الإيميلات'); return ok('أُلغي الكتم'); } S.muteUntil = Date.now() + m * 60000; simLog(`كُتمت إيميلات التنبيه والإنذار ${m} دقيقة (الخطر يُرسل دائماً)`); return ok(`كُتمت الإيميلات ${m} دقيقة. حالات الخطر تُرسل دائماً`); }
  if (path === '/api/calibrate') { S.calLeft = 15; S.calSum = 0; S.calN = 0; return ok('بدأت المعايرة (30 ثانية). أبقِ الحساس في هواء نقي'); }
  if (path === '/api/reboot') { const K = S.K; simNew(); SIM.K = K; trail = []; speeds = []; return ok('أُعيد تشغيل الجهاز'); }
  return bad('أمر غير معروف');
}
let simTimer = null;
function simStart() {
  if (writer) return;
  simNew(); trail = []; speeds = []; st = null; cfg = null; lastLevel = null; connectedAt = Date.now();
  clearInterval(simTimer); simTimer = setInterval(() => { if (SIM.on) onState(simStep()); }, 2000);
  onState(simStep()); toast(L.simStarted, 'info'); refresh();
}
function simStop() { clearInterval(simTimer); simTimer = null; SIM = initialSimulation(); st = null; hist = null; cfg = null; trail = []; speeds = []; refresh(); }
function simScenario(k) {
  const S = SIM; if (!S.on) return;
  S.scen = k;
  if (k === 'normal') { S.heat = false; S.leak = 0; S.wet = false; simLog('عودة الظروف للوضع الطبيعي (تهوية الحاوية)'); }
  if (k === 'heat') { S.heat = true; simLog('تعطّل تهوية الحاوية مع حِمل حراري شمسي'); }
  if (k === 'leak') { S.leak = 1; simLog('تسرب بخار أمونيا من صمام الصهريج'); }
  if (k === 'major') { S.leak = 2; S.heat = true; simLog('تسرب حاد مع ارتفاع الحرارة'); }
  if (k === 'wet') { S.wet = true; simLog('دخول رطوبة إلى الحاوية (تلف مانع التسرب)'); }
  if (k === 'restart') { S.km = 0; S.arrived = false; trail = []; simLog('بدأت رحلة جديدة من ميناء صحار'); }
  refresh();
}
function simSpeed(k) { if (SIM.on) { SIM.K = k; refresh(); } }
function simulatorControls() {
  if (!SIM.on) return null;
  const b = (k, icn, cls) => `<button class="btn btn-sm ${cls} ${SIM.scen === k ? 'dev-on' : ''}" data-dev="scen" data-k="${k}" aria-pressed="${SIM.scen === k}">${ic(icn, 14)} ${L.scen[k]}</button>`;
  return ({
    kind: "device-simulation" as const,
    playIcon: ({ name: 'play', size: 17 }),
    lSimT: toText(L.simT),
    lSimSub: toText(L.simSub),
    b: toText(b('normal', 'check', 'btn-ok')),
    b2: toText(b('heat', 'flask', 'btn-warn')),
    b3: toText(b('wet', 'waves', '')),
    b4: toText(b('leak', 'alert', 'btn-crit-o')),
    b5: toText(b('major', 'siren', 'btn-crit')),
    b6: toText(b('restart', 'refresh', '')),
    lSimSpeed: toText(L.simSpeed),
    ows: [1, 5, 20].map(k => ({ buttonClass: "chipbtn " + toText(SIM.K === k ? 'on' : ''), buttonDataK: toText(k), k: toText(k) })),
    lSimSpeedNote: toText(L.simSpeedNote),
    lSciT: toText(L.sciT),
    lSciRows: L.sci.map(x => ({ x: toText(x) }))
  });
}

lifetime.addEventListener('abort', () => {
  window.clearInterval(pingTimer);
  window.clearInterval(simTimer);
  if (port) void disconnect();
}, { once: true });

/* ---------- integration with the platform ---------- */
return {
  label: (lg: Language) => T[lg].nav,
  title: (lg: Language) => T[lg].title,
  view(helpers) { H = helpers; lang = helpers.lang; L = T[lang]; return devicePage(); },
  onClick, onInput, onChange,
  connected: () => isOn()
};
}
