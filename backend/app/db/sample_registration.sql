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
