import { emptyDemoData, type Route } from '../domain/demo-data';
import { defaultUI } from '../application/default-ui';
import { pad4, rel } from '../domain/time-and-format';
import type { ShipmentSeed } from '../contracts';

export const ROUTES: Record<string, Route> = {
  R1: {
    name: 'ميناء صحار ← منطقة الرسيل الصناعية', km: 196, mins: 150, via: 'طريق الباطنة السريع', dest: 'الرسيل',
    pts: [[125, 84], [150, 96], [178, 110], [206, 122], [236, 136], [268, 150], [300, 164], [332, 178], [366, 192], [400, 206], [430, 222], [450, 238], [462, 256]],
    cps: [[0, 'بوابة ميناء صحار', 'EC-01'], [0.27, 'نقطة الخابورة', 'EC-02'], [0.55, 'نقطة المصنعة', 'EC-03'], [0.8, 'نقطة بركاء', 'EC-04'], [1, 'بوابة منطقة الرسيل الصناعية', 'EC-05']],
    a: [24.50, 56.62], b: [23.56, 58.21]
  },
  R2: {
    name: 'ميناء صحار ← منطقة نزوى الصناعية', km: 248, mins: 205, via: 'الخابورة — الرستاق — نزوى', dest: 'نزوى',
    pts: [[125, 84], [178, 110], [236, 136], [262, 170], [284, 214], [296, 262], [330, 300], [372, 334], [404, 360], [418, 378]],
    cps: [[0, 'بوابة ميناء صحار', 'EC-01'], [0.24, 'نقطة الخابورة', 'EC-21'], [0.55, 'نقطة الرستاق', 'EC-22'], [0.8, 'نقطة الجبل الأخضر — المدخل الغربي', 'EC-23'], [1, 'بوابة منطقة نزوى الصناعية', 'EC-24']],
    a: [24.50, 56.62], b: [22.93, 57.53]
  },
  R3: {
    name: 'ميناء صحار ← منطقة صحار الصناعية', km: 14, mins: 25, via: 'طريق الميناء — المنطقة الصناعية', dest: 'صحار الصناعية',
    pts: [[125, 84], [134, 92], [144, 102], [154, 114]], vb: [88, 58, 104, 65],
    cps: [[0, 'بوابة ميناء صحار', 'EC-01'], [1, 'بوابة منطقة صحار الصناعية', 'EC-31']],
    a: [24.50, 56.62], b: [24.36, 56.70]
  }
};
export function seed(analyze: (incident, chemical) => { risk: string; esc: string; notify: string[][] }, kg: (value: number) => string) {
  const reg = {
    chemicals: [
      { id: 'CHM-001', name: 'حمض الكبريتيك 98%', en: 'Sulfuric acid', un: '1830', kemler: '80', cls: '8', pg: 'II', storage: 'خزانات مقاومة للأحماض في منطقة جافة ومهواة، مع أحواض احتواء ثانوية وفصل عن القواعد والمواد العضوية.', transport: 'صهريج مبطن معتمد للفئة 8، مع لوحات برتقالية 80/1830 وملصقات الخطر على الجوانب والخلف.', safety: 'معدات الوقاية الشخصية المحددة في صحيفة بيانات السلامة (SDS)، ومنع خلطه بالماء أو القواعد خارج الإجراءات المعتمدة.' },
      { id: 'CHM-002', name: 'هيدروكسيد الصوديوم (محلول)', en: 'Sodium hydroxide solution', un: '1824', kemler: '80', cls: '8', pg: 'II', storage: 'خزانات فولاذية أو بلاستيكية معتمدة، بعيدًا عن الأحماض والمعادن الخفيفة مثل الألومنيوم.', transport: 'صهريج معتمد للفئة 8 مع فحص دوري لصمامات التفريغ.', safety: 'حماية العينين والجلد، وتوفير محطات غسيل للعيون في مواقع التفريغ.' },
      { id: 'CHM-003', name: 'حمض الهيدروكلوريك 33%', en: 'Hydrochloric acid', un: '1789', kemler: '80', cls: '8', pg: 'II', storage: 'خزانات مبطنة مقاومة للتآكل مع تهوية مناسبة لطرد الأبخرة.', transport: 'صهريج مبطن مقاوم للتآكل، وإحكام إغلاق الفتحات أثناء النقل.', safety: 'تجنب استنشاق الأبخرة، والعمل في أماكن جيدة التهوية بمعدات الحماية المحددة.' },
      { id: 'CHM-004', name: 'الميثانول', en: 'Methanol', un: '1230', kemler: '336', cls: '3', pg: 'II', storage: 'مخزن معتمد للسوائل القابلة للاشتعال بعيدًا عن مصادر الاشتعال، مع تأريض الخزانات.', transport: 'صهريج مؤرَّض للفئة 3، ومنع التدخين ومصادر الشرر حول المركبة.', safety: 'إبعاد مصادر الاشتعال، وإحالة أي تعرض إلى الجهات الطبية المختصة.' },
      { id: 'CHM-005', name: 'نترات الأمونيوم', en: 'Ammonium nitrate', un: '1942', kemler: '50', cls: '5.1', pg: 'III', storage: 'عنابر جافة غير قابلة للاحتراق، بعيدًا عن الوقود والمواد العضوية، مع حدود صارمة للكميات.', transport: 'شاحنة مقفلة نظيفة خالية من بقايا المواد العضوية، ومسار معتمد يتجنب المناطق المكتظة.', safety: 'منع تلوثها بالمواد القابلة للاحتراق، والإبلاغ الفوري عن أي حريق قريب.' },
      { id: 'CHM-006', name: 'بيروكسيد الهيدروجين 35%', en: 'Hydrogen peroxide solution', un: '2014', kemler: '58', cls: '5.1', pg: 'II', storage: 'حاويات مهواة مخصصة في مكان بارد، بعيدًا عن المواد العضوية والمعادن.', transport: 'حاويات بفتحات تنفيس معتمدة، وحماية من الحرارة المباشرة.', safety: 'تجنب ملامسة المواد القابلة للاحتراق، واستخدام معدات الوقاية المحددة في SDS.' },
      { id: 'CHM-007', name: 'هيبوكلوريت الصوديوم 12%', en: 'Sodium hypochlorite solution', un: '1791', kemler: '80', cls: '8', pg: 'III', storage: 'حاويات معتمدة في مكان مظلل، بعيدًا عن الأحماض لتجنب انبعاث الغازات.', transport: 'فصلها عن الأحماض أثناء النقل وتثبيت حاويات IBC.', safety: 'منع خلطها مع الأحماض أو الأمونيا، والعمل في مكان جيد التهوية.' },
      { id: 'CHM-008', name: 'مشتت نفطي DSP-A (منتج تجريبي)', en: 'Oil spill dispersant (fictional)', un: '3082', kemler: '90', cls: '9', pg: 'III', storage: 'حاويات مغلقة في مخزن مظلل مع احتواء ثانوي.', transport: 'نقل مُعلَّم كمادة خطرة بيئيًا، وتثبيت الحاويات لمنع الانسكاب.', safety: 'يُستخدم فقط ضمن خطط استجابة معتمدة وبموافقة الجهات البيئية المختصة.' }
    ],
    importers: [
      { id: 'IMP-101', name: 'شركة الخليج للكيماويات الصناعية ش.م.م', cr: 'CR-1187420', license: 'HZ-IMP-5531', expiry: rel(420), city: 'صحار', contact: 'إدارة الامتثال والسلامة' },
      { id: 'IMP-102', name: 'مجموعة النخيل للمواد الصناعية', cr: 'CR-1092317', license: 'HZ-IMP-4810', expiry: rel(38), city: 'مسقط', contact: 'قسم المشتريات' },
      { id: 'IMP-103', name: 'شركة ساحل عُمان لمعالجة المياه', cr: 'CR-1240556', license: 'HZ-IMP-6027', expiry: rel(210), city: 'صور', contact: 'مدير العمليات' }
    ],
    transporters: [
      { id: 'TRN-201', name: 'شركة الأمان للنقل المتخصص', license: 'HZ-TRN-3107', expiry: rel(300), fleet: 24, city: 'صحار' },
      { id: 'TRN-202', name: 'النجم الأزرق للخدمات اللوجستية', license: 'HZ-TRN-2854', expiry: rel(25), fleet: 15, city: 'بركاء' },
      { id: 'TRN-203', name: 'شركة الواحة لنقل الصهاريج', license: 'HZ-TRN-1990', expiry: rel(-12), fleet: 9, city: 'نزوى' }
    ],
    drivers: [
      { id: 'DRV-2041', name: 'سالم بن خلفان الحارثي', trnId: 'TRN-201', cert: 'ADR-OM-77120', expiry: rel(180), phone: '+968 9•••• 412' },
      { id: 'DRV-2042', name: 'أحمد بن سعيد البلوشي', trnId: 'TRN-201', cert: 'ADR-OM-77188', expiry: rel(400), phone: '+968 9•••• 087' },
      { id: 'DRV-2055', name: 'محمد بن راشد الكندي', trnId: 'TRN-202', cert: 'ADR-OM-80311', expiry: rel(20), phone: '+968 9•••• 653' },
      { id: 'DRV-2060', name: 'يوسف بن ناصر العامري', trnId: 'TRN-203', cert: 'ADR-OM-69904', expiry: rel(-40), phone: '+968 9•••• 230' }
    ],
    vehicles: [
      { id: 'VH-3317', plate: '48213 ر ص', type: 'صهريج فولاذي مبطن 30 م³', trnId: 'TRN-201', capacity: '30,000 كغ', expiry: rel(150), gps: 'GPS-SIM-3317' },
      { id: 'VH-3320', plate: '51907 ر ص', type: 'صهريج ألمنيوم 25 م³', trnId: 'TRN-201', capacity: '25,000 كغ', expiry: rel(90), gps: 'GPS-SIM-3320' },
      { id: 'VH-4102', plate: '22874 ع م', type: 'صهريج مبطن 28 م³', trnId: 'TRN-202', capacity: '28,000 كغ', expiry: rel(60), gps: 'GPS-SIM-4102' },
      { id: 'VH-5009', plate: '30551 س ب', type: 'شاحنة مقفلة للبضائع الخطرة المعبأة', trnId: 'TRN-203', capacity: '18,000 كغ', expiry: rel(-5), gps: 'GPS-SIM-5009' }
    ],
    warehouses: [
      { id: 'WH-01', name: 'مستودع الرسيل للمواد الخطرة', loc: 'منطقة الرسيل الصناعية — مسقط', classes: ['3', '5.1', '8', '9'], capacity: 400, license: 'HZ-WH-1101', expiry: rel(500), route: 'R1' },
      { id: 'WH-02', name: 'مستودع صحار الصناعي', loc: 'منطقة صحار الصناعية', classes: ['2.3', '3', '8'], capacity: 250, license: 'HZ-WH-1145', expiry: rel(260), route: 'R3' },
      { id: 'WH-03', name: 'مستودع نزوى الصناعي', loc: 'منطقة نزوى الصناعية', classes: ['5.1', '8'], capacity: 180, license: 'HZ-WH-1162', expiry: rel(75), route: 'R2' }
    ],
    recipients: [
      { id: 'RCP-301', name: 'مصنع الوادي لمعالجة المياه', loc: 'منطقة الرسيل الصناعية — مسقط', permitted: ['CHM-001', 'CHM-002', 'CHM-007'], license: 'HZ-USE-7712', expiry: rel(330), rep: 'م. خالد بن حمد المعمري' },
      { id: 'RCP-302', name: 'شركة البريمي للصناعات البلاستيكية', loc: 'البريمي', permitted: ['CHM-002', 'CHM-004'], license: 'HZ-USE-7650', expiry: rel(140), rep: 'م. ليلى بنت سالم الشكيلي' },
      { id: 'RCP-303', name: 'مختبرات الساحل للتحاليل البيئية', loc: 'مسقط', permitted: ['CHM-003', 'CHM-006'], license: 'HZ-USE-7801', expiry: rel(60), rep: 'د. هدى بنت علي الرواحي' },
      { id: 'RCP-304', name: 'مؤسسة الرمال للتنظيف الصناعي', loc: 'بركاء', permitted: ['CHM-003', 'CHM-007'], license: 'HZ-USE-7533', expiry: rel(-20), rep: 'سعيد بن مبارك الهاشمي' }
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
    ['CT-2026-0422', 'CHM-007', 9000, 'IMP-103', 'WH-01', 'TRN-202', 'VH-4102', 'DRV-2055', 'rejected', -5, { reason: 'عدم تطابق الكمية المصرّح بها مع وثائق الاستيراد' }],
    ['CT-2026-0423', 'CHM-006', 10000, 'IMP-102', 'WH-03', 'TRN-203', 'VH-5009', 'DRV-2060', 'needs_edit', -4, { reason: 'ترخيص شركة النقل منتهٍ — يلزم تعيين ناقل معتمد ومركبة سارية الفحص' }],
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
    const sh = { id, chemId, qty, impId, whId, trnId, vehId, drvId, origin: 'ميناء صحار', dest: wh.loc, route, status, createdAt: created, permit: null, trip: null, decision: null, incidentId: null, receivedQty: null };
    A(created, 'owner', 'shipment', 'تسجيل شحنة جديدة وإنشاء طلب نقل', id);
    if (['approved', 'in_transit', 'delayed', 'received'].includes(status)) {
      const ap = rel(d - 1, (x.h || 0) + 2);
      sh.decision = { type: 'approved', ts: ap }; sh.permit = { no: `EP-2026-${pad4(permitN++)}`, issued: ap, valid: rel(d + 2) };
      A(ap, 'customs', 'customs', `اعتماد جمركي وإصدار تصريح النقل الإلكتروني ${sh.permit.no}`, id);
    }
    if (status === 'received') {
      const st = rel(d, -6), ar = rel(d, -3);
      sh.trip = { progress: 1, state: 'arrived', startedAt: st, arrivedAt: ar, delay: 0, deviated: false, door: false, devCount: x.dev || 0, passed: allIdx(route), events: [] };
      sh.receivedQty = qty;
      A(st, 'driver', 'trip', 'بدء الرحلة على المسار المعتمد', id);
      if (x.dev) A(rel(d, -5), 'driver', 'alert', 'انحراف مؤقت عن المسار المعتمد (إغلاق طريق للصيانة) — تمت العودة للمسار', id);
      A(ar, 'driver', 'trip', 'وصول الشحنة إلى المخزن', id);
      A(rel(d, -2), 'warehouse', 'warehouse', `اعتماد استلام الشحنة وإضافة ${kg(qty)} إلى المخزون`, id);
    }
    if (status === 'rejected' || status === 'needs_edit') {
      sh.decision = { type: status === 'rejected' ? 'rejected' : 'edit', ts: rel(d - 1, 3), reason: x.reason };
      A(sh.decision.ts, 'customs', 'customs', (status === 'rejected' ? 'رفض طلب النقل: ' : 'طلب تعديل: ') + x.reason, id);
    }
    if (status === 'in_transit' || status === 'delayed') {
      const st = rel(0, x.h);
      const r = ROUTES[route]; const passed = r.cps.map((c, i) => c[0] <= x.p && c[0] < 1 ? i : -1).filter(i => i >= 0);
      sh.trip = { progress: x.p, state: status === 'delayed' ? 'delayed' : 'moving', startedAt: st, delay: x.delay || 0, deviated: false, door: false, devCount: 0, passed, events: [{ ts: st, text: 'بدء الرحلة والمرور عبر بوابة ميناء صحار (EC-01)', tone: 'ok' }] };
      A(st, 'driver', 'trip', 'بدء الرحلة على المسار المعتمد', id);
      if (status === 'delayed') { sh.trip.events.unshift({ ts: rel(0, -1), text: 'تأخير 35 دقيقة بسبب ازدحام قرب الخابورة (محاكاة)', tone: 'warn' }); A(rel(0, -1), 'transport', 'alert', 'تسجيل تأخير 35 دقيقة عن الجدول', id); }
    }
    S0.shipments.push(sh);
  });
  S0.seq.permit = permitN + 30;

  /* inventory consistent with receipts and deliveries */
  const inv = (id, wh, chemId, qty, loc, min = 10000) => S0.inventory.push({ id, wh, chemId, qty, reserved: 0, loc, min });
  inv('INV-01', 'WH-01', 'CHM-002', 41500, 'المنطقة A — الخزان T-02');
  inv('INV-02', 'WH-01', 'CHM-003', 9800, 'المنطقة A — الخزان T-05');
  inv('INV-03', 'WH-01', 'CHM-001', 17200, 'المنطقة B — الخزان T-07');
  inv('INV-04', 'WH-01', 'CHM-007', 6400, 'المنطقة C — حاويات IBC', 8000);
  inv('INV-05', 'WH-02', 'CHM-004', 15300, 'مخزن السوائل القابلة للاشتعال F-1');
  inv('INV-06', 'WH-03', 'CHM-005', 22000, 'عنبر المؤكسدات O-2');
  const T = (ts, wh, chemId, qty, type, ref, note) => S0.tx.push({ id: 'TX-' + pad4(++S0.seq.tx), ts, wh, chemId, qty, type, ref, note });
  T(rel(-30), 'WH-01', 'CHM-002', 15500, 'opening', 'MIG-2026-01', 'رصيد مُرحّل من السجل السابق');
  T(rel(-30), 'WH-01', 'CHM-007', 6400, 'opening', 'MIG-2026-01', 'رصيد مُرحّل من السجل السابق');
  T(rel(-9, -2), 'WH-01', 'CHM-002', 30000, 'receipt', 'CT-2026-0418', 'استلام شحنة');
  T(rel(-8, -2), 'WH-02', 'CHM-004', 18000, 'receipt', 'CT-2026-0419', 'استلام شحنة');
  T(rel(-7, -2), 'WH-01', 'CHM-003', 12000, 'receipt', 'CT-2026-0420', 'استلام شحنة');
  T(rel(-6, -2), 'WH-03', 'CHM-005', 22000, 'receipt', 'CT-2026-0421', 'استلام شحنة');
  T(rel(-5), 'WH-01', 'CHM-003', -2200, 'delivery', 'DLV-2026-0089', 'تسليم مؤكد للمستلم');
  T(rel(-3, -2), 'WH-01', 'CHM-001', 20000, 'receipt', 'CT-2026-0424', 'استلام شحنة');
  T(rel(-2), 'WH-01', 'CHM-001', -2800, 'delivery', 'DLV-2026-0090', 'تسليم مؤكد للمستلم');
  T(rel(-2, 2), 'WH-01', 'CHM-002', -4000, 'delivery', 'DLV-2026-0091', 'تسليم مؤكد للمستلم');
  T(rel(-1), 'WH-02', 'CHM-004', -2700, 'delivery', 'DLV-2026-0092', 'تسليم مؤكد للمستلم');

  const D = (id, rcp, wh, chemId, qty, d, status) => S0.deliveries.push({ id, recipientId: rcp, whId: wh, chemId, qty, date: rel(d), time: '09:30', dest: reg.recipients.find(r => r.id === rcp).loc, status, createdAt: rel(d - 1), deliveredAt: status === 'delivered' ? rel(d, 1) : null, signer: status === 'delivered' ? reg.recipients.find(r => r.id === rcp).rep : null, sig: null, trnId: 'TRN-201', vehId: 'VH-3320', drvId: 'DRV-2042', dispatched: status === 'delivered' });
  D('DLV-2026-0089', 'RCP-303', 'WH-01', 'CHM-003', 2200, -5, 'delivered');
  D('DLV-2026-0090', 'RCP-301', 'WH-01', 'CHM-001', 2800, -2, 'delivered');
  D('DLV-2026-0091', 'RCP-301', 'WH-01', 'CHM-002', 4000, -2, 'delivered');
  D('DLV-2026-0092', 'RCP-302', 'WH-02', 'CHM-004', 2700, -1, 'delivered');
  D('DLV-2026-0093', 'RCP-303', 'WH-01', 'CHM-003', 1500, 1, 'scheduled');
  S0.deliveries.forEach(d => { A(d.createdAt, 'owner', 'delivery', `إنشاء أمر تسليم نهائي (${kg(d.qty)})`, d.id); if (d.status === 'delivered') A(d.deliveredAt, 'recipient', 'delivery', 'تأكيد الاستلام بالتوقيع الإلكتروني بعد التحقق عبر QR', d.id); });

  /* past incident */
  const inc = { analysis: null as ReturnType<typeof analyze> | null, id: 'INC-2026-0107', shipmentId: 'CT-2026-0420', vehId: 'VH-3317', drvId: 'DRV-2041', chemId: 'CHM-003', location: 'بين EC-02 (الخابورة) وEC-03 (المصنعة) — تحويلة مؤقتة', type: 'انحراف عن المسار', desc: 'انحراف مؤقت عن المسار المعتمد لمسافة 2.1 كم بسبب إغلاق جزئي للطريق لأعمال صيانة. لا توجد مؤشرات تسرب.', flags: { deviation: true }, attach: false, ts: rel(-7, -5), status: 'closed', notifs: [], role: 'driver' };
  inc.analysis = analyze(inc, reg.chemicals.find(c => c.id === 'CHM-003'));
  inc.notifs = inc.analysis.notify.map((n, i) => ({ to: n[0], ch: n[1], ts: rel(-7, -5, 3), state: 'ack', ackTs: rel(-7, -5, 5 + i) }));
  S0.incidents.push(inc); S0.seq.inc = 108;
  S0.shipments.find(s => s.id === 'CT-2026-0420').incidentId = inc.id;
  A(rel(-7, -5, 2), 'driver', 'incident', 'تسجيل بلاغ INC-2026-0107 وتحليله أوليًا عبر AI Agent', 'CT-2026-0420');
  A(rel(-7, -4), 'safety', 'incident', 'إغلاق البلاغ INC-2026-0107 بعد العودة إلى المسار', 'CT-2026-0420');

  const AL = (id, level, title, desc, ref, kind, ts, active, incidentId?: string) => S0.alerts.push({ id, level, title, desc, ref, kind, ts, active, incidentId });
  AL('ALT-0019', 'warning', 'تأخر الشحنة CT-2026-0427', 'تأخير 35 دقيقة عن الجدول قرب الخابورة (محاكاة).', 'CT-2026-0427', 'delay', rel(0, -1), true);
  AL('ALT-0018', 'warning', 'طلب تعديل على الشحنة CT-2026-0423', 'ترخيص شركة النقل منتهٍ — بانتظار تحديث صاحب الشحنة.', 'CT-2026-0423', 'customs', rel(-4, 3), true);
  AL('ALT-0017', 'info', 'اقتراب انتهاء ترخيص ناقل', 'ترخيص «النجم الأزرق للخدمات اللوجستية» ينتهي خلال 25 يومًا.', 'transporters:TRN-202', 'license', rel(-1, 2), true);
  AL('ALT-0016', 'info', 'اقتراب انتهاء شهادة سائق', 'شهادة السائق محمد بن راشد الكندي لنقل المواد الخطرة تنتهي خلال 20 يومًا.', 'drivers:DRV-2055', 'license', rel(-2), true);
  AL('ALT-0014', 'critical', 'انحراف عن المسار — CT-2026-0420', 'انحراف مؤقت بين الخابورة والمصنعة. أُغلق البلاغ بعد العودة للمسار.', 'CT-2026-0420', 'deviation', rel(-7, -5), false, 'INC-2026-0107');

  /* environmental (simulated) operations */
  const E = (id, disp, batch, platform, oil, weather, sea, dor, eff, ind, completeness, d, planned, actual) => S0.env.push({ id, disp, batch, conc: '100% (مركّز)', planned, actual, platform, operator: 'فريق استجابة بحرية (افتراضي)', loc: 'قبالة الساحل — موقع تمرين افتراضي', actualLoc: 'ضمن نطاق ±0.5 ميل بحري من الموقع المخطط', date: rel(d), oil, weather, sea, dor, eff, ind, measures: ind.turb ? 'قراءات عكارة ميدانية قبل وبعد العملية (محاكاة)' : '', lab: ind.lab ? 'متوفرة — عينات مياه سطحية (محاكاة)' : 'غير متوفرة', completeness, status: 'منفذة', simulated: true });
  E('ENV-OP-001', 'مشتت A (تجريبي)', 'A-2291', 'سفينة استجابة', 'نفط خام خفيف', 'رياح 10 عقد، صافٍ', 'هادئ — موج 0.5 م', 5.0, 72, { turb: 1, do: 1, lab: 1 }, 92, -160, 1200, 1150);
  E('ENV-OP-002', 'مشتت B (تجريبي)', 'B-1107', 'سفينة استجابة', 'نفط خام متوسط', 'رياح 14 عقدة', 'متوسط — موج 1.2 م', 4.0, 64, { turb: 1, do: 0, lab: 1 }, 78, -130, 900, 880);
  E('ENV-OP-003', 'مشتت A (تجريبي)', 'A-2304', 'زورق استجابة', 'وقود بحري ثقيل', 'رياح 8 عقد', 'هادئ — موج 0.4 م', 6.7, 41, { turb: 1, do: 1, lab: 0 }, 70, -95, 1500, 1420);
  E('ENV-OP-004', 'مشتت C (تجريبي)', 'C-0412', 'سفينة استجابة', 'نفط خام خفيف', 'رياح 18 عقدة', 'مضطرب — موج 2 م', 3.3, 58, { turb: 0, do: 0, lab: 0 }, 45, -70, 800, 760);
  E('ENV-OP-005', 'مشتت B (تجريبي)', 'B-1121', 'سفينة استجابة', 'نفط خام خفيف', 'رياح 12 عقدة', 'هادئ — موج 0.6 م', 5.0, 76, { turb: 1, do: 1, lab: 1 }, 95, -40, 1000, 990);
  E('ENV-OP-006', 'مشتت C (تجريبي)', 'C-0419', 'طائرة (سيناريو تمرين محاكى)', 'نفط خام متوسط', 'رياح 9 عقد', 'هادئ — موج 0.5 م', 4.0, 61, { turb: 1, do: 0, lab: 0 }, 60, -15, 700, 690);
  A(rel(-15, 2), 'env', 'env', 'توثيق نتائج العملية ENV-OP-006 (سجل محاكاة)', 'ENV-OP-006');

  S0.acts.sort((a, b) => b.ts.localeCompare(a.ts));
  S0.ui = defaultUI();
  return S0;
}
