-- Fictional registration directory from the bilingual prototype. Local Compose opt-in only.

INSERT INTO materials (id,name_en,name_ar,un_number,hazard_class,packing_group) VALUES
    ('CHM-001', 'Sulfuric acid 98%', 'حمض الكبريتيك 98%', '1830', '8', 'II'),
    ('CHM-002', 'Sodium hydroxide (solution)', 'هيدروكسيد الصوديوم (محلول)', '1824', '8', 'II'),
    ('CHM-003', 'Hydrochloric acid 33%', 'حمض الهيدروكلوريك 33%', '1789', '8', 'II'),
    ('CHM-004', 'Methanol', 'الميثانول', '1230', '3', 'II'),
    ('CHM-005', 'Ammonium nitrate', 'نترات الأمونيوم', '1942', '5.1', 'III'),
    ('CHM-006', 'Hydrogen peroxide 35%', 'بيروكسيد الهيدروجين 35%', '2014', '5.1', 'II'),
    ('CHM-007', 'Sodium hypochlorite 12%', 'هيبوكلوريت الصوديوم 12%', '1791', '8', 'III'),
    ('CHM-008', 'Oil dispersant DSP-A (fictional product)', 'مشتت نفطي DSP-A (منتج تجريبي)', '3082', '9', 'III')
ON CONFLICT (id) DO NOTHING;

INSERT INTO warehouses (id,name_en,name_ar,location_en,location_ar,classes,license,expires_on) VALUES
    ('WH-01', 'Al Rusayl Hazardous Materials Warehouse', 'مستودع الرسيل للمواد الخطرة', 'Al Rusayl Industrial Estate — Muscat', 'منطقة الرسيل الصناعية — مسقط', ARRAY['3','5.1','8','9'], 'HZ-WH-1101', CURRENT_DATE + (500)),
    ('WH-02', 'Sohar Industrial Warehouse', 'مستودع صحار الصناعي', 'Sohar Industrial Estate', 'منطقة صحار الصناعية', ARRAY['2.3','3','8'], 'HZ-WH-1145', CURRENT_DATE + (260)),
    ('WH-03', 'Nizwa Industrial Warehouse', 'مستودع نزوى الصناعي', 'Nizwa Industrial Estate', 'منطقة نزوى الصناعية', ARRAY['5.1','8'], 'HZ-WH-1162', CURRENT_DATE + (75))
ON CONFLICT (id) DO NOTHING;

INSERT INTO carriers (id,name_en,name_ar,license,expires_on) VALUES
    ('TRN-201', 'Al Aman Specialized Transport Co.', 'شركة الأمان للنقل المتخصص', 'HZ-TRN-3107', CURRENT_DATE + (300)),
    ('TRN-202', 'Blue Star Logistics Services', 'النجم الأزرق للخدمات اللوجستية', 'HZ-TRN-2854', CURRENT_DATE + (25)),
    ('TRN-203', 'Al Waha Tanker Transport Co.', 'شركة الواحة لنقل الصهاريج', 'HZ-TRN-1990', CURRENT_DATE + (-12))
ON CONFLICT (id) DO NOTHING;

INSERT INTO vehicles (id,name_en,name_ar,carrier_id,capacity_kg,expires_on) VALUES
    ('VH-3317', '48213 R S', '48213 ر ص', 'TRN-201', 30000, CURRENT_DATE + (150)),
    ('VH-3320', '51907 R S', '51907 ر ص', 'TRN-201', 25000, CURRENT_DATE + (90)),
    ('VH-4102', '22874 A M', '22874 ع م', 'TRN-202', 28000, CURRENT_DATE + (60)),
    ('VH-5009', '30551 S B', '30551 س ب', 'TRN-203', 18000, CURRENT_DATE + (-5))
ON CONFLICT (id) DO NOTHING;

INSERT INTO drivers (id,name_en,name_ar,carrier_id,certificate,expires_on) VALUES
    ('DRV-2041', 'Salim bin Khalfan Al Harthi', 'سالم بن خلفان الحارثي', 'TRN-201', 'ADR-OM-77120', CURRENT_DATE + (180)),
    ('DRV-2042', 'Ahmed bin Saeed Al Balushi', 'أحمد بن سعيد البلوشي', 'TRN-201', 'ADR-OM-77188', CURRENT_DATE + (400)),
    ('DRV-2055', 'Mohammed bin Rashid Al Kindi', 'محمد بن راشد الكندي', 'TRN-202', 'ADR-OM-80311', CURRENT_DATE + (20)),
    ('DRV-2060', 'Yousef bin Nasser Al Amri', 'يوسف بن ناصر العامري', 'TRN-203', 'ADR-OM-69904', CURRENT_DATE + (-40))
ON CONFLICT (id) DO NOTHING;

-- Local training sheets from the bilingual prototype material directory.
INSERT INTO material_safety_sheets (material_id, revision, version, publisher, training, sections) VALUES
    ('CHM-001', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Acid-resistant tanks in a dry, ventilated area, with secondary containment basins and separation from bases and organic materials.",
    "body_ar": "خزانات مقاومة للأحماض في منطقة جافة ومهواة، مع أحواض احتواء ثانوية وفصل عن القواعد والمواد العضوية."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Lined tanker approved for class 8, with orange plates 80/1830 and hazard labels on the sides and rear.",
    "body_ar": "صهريج مبطن معتمد للفئة 8، مع لوحات برتقالية 80/1830 وملصقات الخطر على الجوانب والخلف."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Personal protective equipment as specified in the Safety Data Sheet (SDS); do not mix with water or bases outside approved procedures.",
    "body_ar": "معدات الوقاية الشخصية المحددة في صحيفة بيانات السلامة (SDS)، ومنع خلطه بالماء أو القواعد خارج الإجراءات المعتمدة."
  }
]$sheet$::jsonb),
    ('CHM-002', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Approved steel or plastic tanks, away from acids and light metals such as aluminium.",
    "body_ar": "خزانات فولاذية أو بلاستيكية معتمدة، بعيدًا عن الأحماض والمعادن الخفيفة مثل الألومنيوم."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Tanker approved for class 8 with periodic inspection of discharge valves.",
    "body_ar": "صهريج معتمد للفئة 8 مع فحص دوري لصمامات التفريغ."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Eye and skin protection, and eyewash stations at unloading points.",
    "body_ar": "حماية العينين والجلد، وتوفير محطات غسيل للعيون في مواقع التفريغ."
  }
]$sheet$::jsonb),
    ('CHM-003', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Lined corrosion-resistant tanks with adequate ventilation to remove vapours.",
    "body_ar": "خزانات مبطنة مقاومة للتآكل مع تهوية مناسبة لطرد الأبخرة."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Corrosion-resistant lined tanker, with openings tightly sealed during transport.",
    "body_ar": "صهريج مبطن مقاوم للتآكل، وإحكام إغلاق الفتحات أثناء النقل."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Avoid inhaling vapours; work in well-ventilated areas with the specified protective equipment.",
    "body_ar": "تجنب استنشاق الأبخرة، والعمل في أماكن جيدة التهوية بمعدات الحماية المحددة."
  }
]$sheet$::jsonb),
    ('CHM-004', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Approved store for flammable liquids away from ignition sources, with tank grounding.",
    "body_ar": "مخزن معتمد للسوائل القابلة للاشتعال بعيدًا عن مصادر الاشتعال، مع تأريض الخزانات."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Grounded tanker for class 3; no smoking or spark sources around the vehicle.",
    "body_ar": "صهريج مؤرَّض للفئة 3، ومنع التدخين ومصادر الشرر حول المركبة."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Remove ignition sources, and refer any exposure to the competent medical authorities.",
    "body_ar": "إبعاد مصادر الاشتعال، وإحالة أي تعرض إلى الجهات الطبية المختصة."
  }
]$sheet$::jsonb),
    ('CHM-005', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Dry, non-combustible stores, away from fuels and organic materials, with strict quantity limits.",
    "body_ar": "عنابر جافة غير قابلة للاحتراق، بعيدًا عن الوقود والمواد العضوية، مع حدود صارمة للكميات."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Clean closed truck free of organic residues, on an approved route that avoids crowded areas.",
    "body_ar": "شاحنة مقفلة نظيفة خالية من بقايا المواد العضوية، ومسار معتمد يتجنب المناطق المكتظة."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Prevent contamination with combustible materials, and report any nearby fire immediately.",
    "body_ar": "منع تلوثها بالمواد القابلة للاحتراق، والإبلاغ الفوري عن أي حريق قريب."
  }
]$sheet$::jsonb),
    ('CHM-006', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Dedicated vented containers in a cool place, away from organic materials and metals.",
    "body_ar": "حاويات مهواة مخصصة في مكان بارد، بعيدًا عن المواد العضوية والمعادن."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Containers with approved vents, protected from direct heat.",
    "body_ar": "حاويات بفتحات تنفيس معتمدة، وحماية من الحرارة المباشرة."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Avoid contact with combustible materials, and use the protective equipment specified in SDS.",
    "body_ar": "تجنب ملامسة المواد القابلة للاحتراق، واستخدام معدات الوقاية المحددة في SDS."
  }
]$sheet$::jsonb),
    ('CHM-007', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Approved containers in a shaded place, away from acids to avoid gas release.",
    "body_ar": "حاويات معتمدة في مكان مظلل، بعيدًا عن الأحماض لتجنب انبعاث الغازات."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Keep separate from acids during transport and secure the IBC.",
    "body_ar": "فصلها عن الأحماض أثناء النقل وتثبيت حاويات IBC."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Do not mix with acids or ammonia; work in a well-ventilated place.",
    "body_ar": "منع خلطها مع الأحماض أو الأمونيا، والعمل في مكان جيد التهوية."
  }
]$sheet$::jsonb),
    ('CHM-008', 1, '1.0', 'ChemTrack', true, $sheet$[
  {
    "title_en": "Storage",
    "title_ar": "التخزين",
    "body_en": "Closed containers in a shaded store with secondary containment.",
    "body_ar": "حاويات مغلقة في مخزن مظلل مع احتواء ثانوي."
  },
  {
    "title_en": "Transport",
    "title_ar": "النقل",
    "body_en": "Transported labelled as environmentally hazardous; secure containers to prevent spills.",
    "body_ar": "نقل مُعلَّم كمادة خطرة بيئيًا، وتثبيت الحاويات لمنع الانسكاب."
  },
  {
    "title_en": "Safety",
    "title_ar": "السلامة",
    "body_en": "Used only within approved response plans and with the approval of the competent environmental authorities.",
    "body_ar": "يُستخدم فقط ضمن خطط استجابة معتمدة وبموافقة الجهات البيئية المختصة."
  }
]$sheet$::jsonb)
ON CONFLICT (material_id, revision) DO NOTHING;
