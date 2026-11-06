/**
 * Merges account_info / account_password into locale JSON files.
 * Industry Chinese labels are parsed from account-info-industry-tree.ts (source of truth for API values).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const tsPath = path.join(root, 'src/constants/account-info-industry-tree.ts');
const src = fs.readFileSync(tsPath, 'utf8');

function parseIndZh() {
  const ind = {};
  const re =
    /value:\s*'([^']*)'\s*,\s*(?:\r?\n\s*)?labelKey:\s*'account_info\.ind\.([^']+)'/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    ind[m[2]] = m[1];
  }
  return ind;
}

function parseScaleFromTs() {
  const scale = {};
  const re =
    /value:\s*'([^']*)'\s*,\s*(?:\r?\n\s*)?labelKey:\s*'account_info\.scale\.([^']+)'/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    scale[m[2]] = m[1];
  }
  return scale;
}

const indZh = parseIndZh();
const scaleZh = parseScaleFromTs();

/** English labels (same keys as indZh) */
const indEn = {
  grp_it: 'IT services',
  it_sw_hw_info: 'Computer software / hardware / information services',
  it_internet: 'Internet and related services',
  it_other: 'Other',
  grp_mfg: 'Manufacturing',
  mfg_mech_elec: 'Machinery / electronics',
  mfg_textile: 'Apparel / textiles',
  mfg_auto: 'Automotive',
  mfg_metal: 'Metal products',
  mfg_food_bev: 'Food / beverages',
  mfg_furniture: 'Furniture / home textiles',
  mfg_heavy: 'Heavy industry',
  mfg_appliance: 'Home appliances / consumer electronics',
  mfg_rubber: 'Rubber / plastics',
  mfg_daily_cos: 'Daily goods / cosmetics',
  mfg_chemical: 'Chemical raw materials',
  mfg_edu_art: 'Culture / arts / sports / recreation goods',
  mfg_tobacco: 'Tobacco / alcohol / tea',
  mfg_nonmetal: 'Non-metallic minerals',
  mfg_other: 'Other',
  grp_ws_rt: 'Wholesale / retail',
  ws_wholesale: 'Wholesale',
  ws_retail: 'Retail',
  ws_supermarket: 'Supermarkets / convenience / department stores',
  ws_import_export: 'Import / export',
  ws_other: 'Other',
  grp_life: 'Consumer services',
  life_food: 'Food service',
  life_resident: 'Residential services',
  life_lease_biz: 'Leasing and business services',
  life_hotel: 'Hotels / lodging',
  life_other: 'Other',
  grp_culture: 'Culture / sports / entertainment',
  cult_sports: 'Culture / sports',
  cult_ent_tour: 'Entertainment / tourism',
  cult_media: 'News media',
  cult_other: 'Other',
  grp_build: 'Construction / real estate',
  build_construction: 'Construction',
  build_material: 'Building materials / decoration',
  build_realestate: 'Real estate',
  build_other: 'Other',
  grp_edu: 'Education',
  edu_preschool: 'Preschool',
  edu_k12: 'Primary and secondary education',
  edu_higher: 'Higher education',
  edu_admin: 'Education administration',
  edu_training: 'Training institutions',
  edu_other: 'Other',
  grp_transport: 'Transport / logistics / warehousing',
  tr_logistics: 'Logistics / warehousing',
  tr_road_rail: 'Road / rail transport',
  tr_post: 'Postal / courier',
  tr_air: 'Air transport',
  tr_water: 'Water transport',
  tr_other: 'Other',
  grp_medical: 'Healthcare',
  med_hospital: 'Hospitals / medical institutions',
  med_device: 'Medical devices',
  med_mfg: 'Pharmaceutical manufacturing',
  med_circulation: 'Pharmaceutical distribution',
  med_other: 'Other',
  grp_gov: 'Government',
  gov_party: 'Party and government organs',
  gov_power_admin: 'State power / executive bodies',
  gov_prosecutor: 'Procuratorate / courts / public security',
  gov_civil: 'Civil affairs / HRSS / transport / health',
  gov_ndrc: 'NDRC / MIIT / commerce / statistics',
  gov_land: 'Land / planning',
  gov_tax: 'Tax / customs / commerce / EP / pricing / drugs',
  gov_cppcc: 'CPPCC / democratic parties',
  gov_local: 'Local government',
  gov_other: 'Other',
  grp_finance: 'Finance',
  fin_insurance: 'Insurance',
  fin_bank: 'Banking',
  fin_securities: 'Securities / investment / funds',
  fin_other: 'Other',
  grp_energy: 'Energy / mining',
  ene_utilities: 'Electric / gas / heat / water supply',
  ene_oil_gas: 'Oil / natural gas',
  ene_coal: 'Coal',
  ene_nonferrous: 'Non-ferrous metals',
  ene_steel: 'Steel',
  ene_other: 'Other',
  grp_agri: 'Agriculture / forestry / fisheries',
  agri_general: 'Agriculture / forestry / fisheries',
  agri_other: 'Other',
  grp_other_sector: 'Other sectors',
  os_sci_tech: 'Scientific research and technical services',
  os_org: 'Social organizations',
  os_water_env: 'Water conservancy and environmental management',
  os_intl: 'International organizations',
  os_other: 'Other'
};

const scaleEn = {
  s1_50: '1–50 people',
  s51_100: '51–100 people',
  s101_200: '101–200 people',
  s201_500: '201–500 people',
  s501_1000: '501–1,000 people',
  s1000_up: '1,000+ people'
};

const indKo = {
  grp_it: 'IT 서비스',
  it_sw_hw_info: '컴퓨터 소프트웨어/하드웨어/정보 서비스',
  it_internet: '인터넷 및 관련 서비스',
  it_other: '기타',
  grp_mfg: '제조업',
  mfg_mech_elec: '기계/전자',
  mfg_textile: '의류/섬유',
  mfg_auto: '자동차',
  mfg_metal: '금속 제품',
  mfg_food_bev: '식품/음료',
  mfg_furniture: '가구/홈텍스타일',
  mfg_heavy: '중공업',
  mfg_appliance: '가전/디지털',
  mfg_rubber: '고무/플라스틱',
  mfg_daily_cos: '생활용품/화장품',
  mfg_chemical: '화학 원료 제품',
  mfg_edu_art: '문교/공예/체육/레저 용품',
  mfg_tobacco: '담배/주류/차',
  mfg_nonmetal: '비금속 광물',
  mfg_other: '기타',
  grp_ws_rt: '도매/소매',
  ws_wholesale: '도매',
  ws_retail: '소매',
  ws_supermarket: '슈퍼마켓/편의점/백화점',
  ws_import_export: '수출입',
  ws_other: '기타',
  grp_life: '생활 서비스',
  life_food: '외식',
  life_resident: '주민 서비스',
  life_lease_biz: '임대 및 비즈니스 서비스',
  life_hotel: '호텔/숙박',
  life_other: '기타',
  grp_culture: '문화/체육/엔터테인먼트',
  cult_sports: '문화/체육',
  cult_ent_tour: '엔터테인먼트/관광',
  cult_media: '뉴스 미디어',
  cult_other: '기타',
  grp_build: '건설/부동산',
  build_construction: '건설업',
  build_material: '건재/인테리어',
  build_realestate: '부동산',
  build_other: '기타',
  grp_edu: '교육',
  edu_preschool: '유치원',
  edu_k12: '초중등 교육',
  edu_higher: '고등 교육',
  edu_admin: '교육 행정 기관',
  edu_training: '교육 기관',
  edu_other: '기타',
  grp_transport: '운송/물류/창고',
  tr_logistics: '물류/창고',
  tr_road_rail: '도로/철도 운송',
  tr_post: '우편/택배',
  tr_air: '항공 운송',
  tr_water: '수상 운송',
  tr_other: '기타',
  grp_medical: '의료',
  med_hospital: '병원/의료기관',
  med_device: '의료기기',
  med_mfg: '의약품 제조',
  med_circulation: '의약품 유통',
  med_other: '기타',
  grp_gov: '정부',
  gov_party: '당정 기관',
  gov_power_admin: '국가 권력/행정 기관',
  gov_prosecutor: '검찰/법원/공안',
  gov_civil: '민정/인사/교통/위생',
  gov_ndrc: '발개위/공신부/상무/통계',
  gov_land: '국토/계획',
  gov_tax: '세무/세관/공상/환경/물가/의약',
  gov_cppcc: '정협/민주당파',
  gov_local: '지방 정부',
  gov_other: '기타',
  grp_finance: '금융',
  fin_insurance: '보험',
  fin_bank: '은행',
  fin_securities: '증권/투자/펀드',
  fin_other: '기타',
  grp_energy: '에너지/채광',
  ene_utilities: '전력/열/가스/수도 공급',
  ene_oil_gas: '석유/천연가스',
  ene_coal: '석탄',
  ene_nonferrous: '비철금속',
  ene_steel: '철강',
  ene_other: '기타',
  grp_agri: '농림수산',
  agri_general: '농림수산',
  agri_other: '기타',
  grp_other_sector: '기타 업종',
  os_sci_tech: '과학연구 및 기술 서비스업',
  os_org: '사회단체',
  os_water_env: '수리 및 환경 관리',
  os_intl: '국제기구',
  os_other: '기타'
};

const scaleKo = {
  s1_50: '1–50명',
  s51_100: '51–100명',
  s101_200: '101–200명',
  s201_500: '201–500명',
  s501_1000: '501–1,000명',
  s1000_up: '1,000명 이상'
};

const indJa = {
  grp_it: 'ITサービス',
  it_sw_hw_info: 'コンピュータソフトウェア／ハードウェア／情報サービス',
  it_internet: 'インターネット関連サービス',
  it_other: 'その他',
  grp_mfg: '製造業',
  mfg_mech_elec: '機械／電子',
  mfg_textile: 'アパレル／繊維',
  mfg_auto: '自動車',
  mfg_metal: '金属製品',
  mfg_food_bev: '食品／飲料',
  mfg_furniture: '家具／寝装品',
  mfg_heavy: '重工業',
  mfg_appliance: '家電／デジタル',
  mfg_rubber: 'ゴム／プラスチック',
  mfg_daily_cos: '日用品／化粧品',
  mfg_chemical: '化学原料製品',
  mfg_edu_art: '文教／工芸／スポーツ／娯楽用品',
  mfg_tobacco: 'たばこ／酒類／茶',
  mfg_nonmetal: '非金属鉱物',
  mfg_other: 'その他',
  grp_ws_rt: '卸売／小売',
  ws_wholesale: '卸売',
  ws_retail: '小売',
  ws_supermarket: 'スーパー／コンビニ／百貨店',
  ws_import_export: '輸出入',
  ws_other: 'その他',
  grp_life: '生活サービス',
  life_food: '飲食',
  life_resident: '住民サービス',
  life_lease_biz: '賃貸およびビジネスサービス',
  life_hotel: 'ホテル／宿泊',
  life_other: 'その他',
  grp_culture: '文化／スポーツ／エンタメ',
  cult_sports: '文化／スポーツ',
  cult_ent_tour: '娯楽／旅行',
  cult_media: 'ニュースメディア',
  cult_other: 'その他',
  grp_build: '建設／不動産',
  build_construction: '建設業',
  build_material: '建材／内装',
  build_realestate: '不動産',
  build_other: 'その他',
  grp_edu: '教育',
  edu_preschool: '学前教育',
  edu_k12: '初中等教育',
  edu_higher: '高等教育',
  edu_admin: '教育行政機関',
  edu_training: '研修機関',
  edu_other: 'その他',
  grp_transport: '運輸／物流／倉庫',
  tr_logistics: '物流／倉庫',
  tr_road_rail: '道路／鉄道運輸',
  tr_post: '郵便／宅配',
  tr_air: '航空運輸',
  tr_water: '水上運輸',
  tr_other: 'その他',
  grp_medical: '医療',
  med_hospital: '病院／医療機関',
  med_device: '医療機器',
  med_mfg: '医薬品製造',
  med_circulation: '医薬流通',
  med_other: 'その他',
  grp_gov: '政府',
  gov_party: '党政機関',
  gov_power_admin: '国家権力／行政機関',
  gov_prosecutor: '検察／裁判所／公安',
  gov_civil: '民政／人社／交通／衛生',
  gov_ndrc: '発改委／经信委／商務／統計',
  gov_land: '国土／規画',
  gov_tax: '税関／工商／環境／物価／薬品',
  gov_cppcc: '政協／民主党派',
  gov_local: '地方政府',
  gov_other: 'その他',
  grp_finance: '金融',
  fin_insurance: '保険',
  fin_bank: '銀行',
  fin_securities: '証券／投資／ファンド',
  fin_other: 'その他',
  grp_energy: 'エネルギー／鉱業',
  ene_utilities: '電力／熱／ガス／水道',
  ene_oil_gas: '石油／天然ガス',
  ene_coal: '石炭',
  ene_nonferrous: '非鉄金属',
  ene_steel: '鉄鋼',
  ene_other: 'その他',
  grp_agri: '農林水産',
  agri_general: '農林水産',
  agri_other: 'その他',
  grp_other_sector: 'その他の業種',
  os_sci_tech: '科学研究・技術サービス業',
  os_org: '社会団体',
  os_water_env: '水利・環境管理',
  os_intl: '国際組織',
  os_other: 'その他'
};

const scaleJa = {
  s1_50: '1～50人',
  s51_100: '51～100人',
  s101_200: '101～200人',
  s201_500: '201～500人',
  s501_1000: '501～1,000人',
  s1000_up: '1,000人以上'
};

function assertKeysMatch(a, b, name) {
  const ak = Object.keys(a).sort().join(',');
  const bk = Object.keys(b).sort().join(',');
  if (ak !== bk) {
    throw new Error(`${name} key mismatch`);
  }
}

assertKeysMatch(indZh, indEn, 'indEn');
assertKeysMatch(indZh, indKo, 'indKo');
assertKeysMatch(indZh, indJa, 'indJa');
assertKeysMatch(scaleZh, scaleEn, 'scaleEn');
assertKeysMatch(scaleZh, scaleKo, 'scaleKo');
assertKeysMatch(scaleZh, scaleJa, 'scaleJa');

const accountPassword = {
  zh_CN: {
    title_change: '修改密码',
    title_set: '设置密码',
    label_old: '旧密码',
    label_new: '新密码',
    label_confirm: '确认新密码',
    placeholder_old: '请输入旧密码',
    placeholder_new: '请输入新密码',
    placeholder_confirm: '确认新密码',
    btn_save: '保存',
    err_pattern: '密码需为8~16位且包含数字与字母',
    err_mismatch: '两次输入密码不一致',
    toast_change_ok: '修改密码成功',
    toast_set_ok: '设置密码成功'
  },
  en_US: {
    title_change: 'Change password',
    title_set: 'Set password',
    label_old: 'Current password',
    label_new: 'New password',
    label_confirm: 'Confirm new password',
    placeholder_old: 'Enter current password',
    placeholder_new: 'Enter new password',
    placeholder_confirm: 'Confirm new password',
    btn_save: 'Save',
    err_pattern: 'Password must be 8–16 characters and include letters and numbers',
    err_mismatch: 'The two passwords do not match',
    toast_change_ok: 'Password updated',
    toast_set_ok: 'Password set successfully'
  },
  ko_KR: {
    title_change: '비밀번호 변경',
    title_set: '비밀번호 설정',
    label_old: '기존 비밀번호',
    label_new: '새 비밀번호',
    label_confirm: '새 비밀번호 확인',
    placeholder_old: '기존 비밀번호를 입력하세요',
    placeholder_new: '새 비밀번호를 입력하세요',
    placeholder_confirm: '새 비밀번호 확인',
    btn_save: '저장',
    err_pattern: '비밀번호는 8~16자이며 숫자와 문자를 포함해야 합니다',
    err_mismatch: '두 비밀번호가 일치하지 않습니다',
    toast_change_ok: '비밀번호가 변경되었습니다',
    toast_set_ok: '비밀번호가 설정되었습니다'
  },
  ja_JP: {
    title_change: 'パスワード変更',
    title_set: 'パスワード設定',
    label_old: '現在のパスワード',
    label_new: '新しいパスワード',
    label_confirm: '新しいパスワード（確認）',
    placeholder_old: '現在のパスワードを入力',
    placeholder_new: '新しいパスワードを入力',
    placeholder_confirm: '確認のため再入力',
    btn_save: '保存',
    err_pattern: 'パスワードは8〜16文字で、数字と英字を含む必要があります',
    err_mismatch: '入力したパスワードが一致しません',
    toast_change_ok: 'パスワードを変更しました',
    toast_set_ok: 'パスワードを設定しました'
  }
};

const accountInfoUi = {
  zh_CN: {
    page_title: '账号信息',
    field_org_name: '组织机构/公司名称',
    field_contact_name: '联系人姓名',
    field_contact_phone: '联系电话',
    field_industry: '行业',
    field_scale: '规模',
    field_website: '公司官网',
    placeholder_org: '请输入公司名称',
    placeholder_contact: '请输入联系人姓名',
    placeholder_phone: '请输入联系电话',
    placeholder_select_industry: '请选择行业',
    placeholder_select_scale: '请选择规模',
    placeholder_website: '请输入公司官网',
    btn_save: '保存',
    toast_save_ok: '保存成功'
  },
  en_US: {
    page_title: 'Account information',
    field_org_name: 'Organization / company name',
    field_contact_name: 'Contact name',
    field_contact_phone: 'Phone',
    field_industry: 'Industry',
    field_scale: 'Company size',
    field_website: 'Company website',
    placeholder_org: 'Company name',
    placeholder_contact: 'Contact name',
    placeholder_phone: 'Phone number',
    placeholder_select_industry: 'Select industry',
    placeholder_select_scale: 'Select size',
    placeholder_website: 'Company website URL',
    btn_save: 'Save',
    toast_save_ok: 'Saved'
  },
  ko_KR: {
    page_title: '계정 정보',
    field_org_name: '조직/회사명',
    field_contact_name: '담당자 이름',
    field_contact_phone: '연락처',
    field_industry: '업종',
    field_scale: '규모',
    field_website: '회사 웹사이트',
    placeholder_org: '회사명을 입력하세요',
    placeholder_contact: '담당자 이름을 입력하세요',
    placeholder_phone: '연락처를 입력하세요',
    placeholder_select_industry: '업종을 선택하세요',
    placeholder_select_scale: '규모를 선택하세요',
    placeholder_website: '회사 웹사이트를 입력하세요',
    btn_save: '저장',
    toast_save_ok: '저장되었습니다'
  },
  ja_JP: {
    page_title: 'アカウント情報',
    field_org_name: '組織／会社名',
    field_contact_name: '担当者氏名',
    field_contact_phone: '電話番号',
    field_industry: '業種',
    field_scale: '規模',
    field_website: '会社サイト',
    placeholder_org: '会社名を入力',
    placeholder_contact: '担当者名を入力',
    placeholder_phone: '電話番号を入力',
    placeholder_select_industry: '業種を選択',
    placeholder_select_scale: '規模を選択',
    placeholder_website: '会社サイトのURLを入力',
    btn_save: '保存',
    toast_save_ok: '保存しました'
  }
};

const locales = ['zh_CN', 'en_US', 'ko_KR', 'ja_JP'];

for (const locale of locales) {
  const filePath = path.join(root, 'src/intl/locales', `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  const ind =
    locale === 'zh_CN'
      ? indZh
      : locale === 'en_US'
        ? indEn
        : locale === 'ko_KR'
          ? indKo
          : indJa;

  const scale =
    locale === 'zh_CN'
      ? scaleZh
      : locale === 'en_US'
        ? scaleEn
        : locale === 'ko_KR'
          ? scaleKo
          : scaleJa;

  json.account_info = {
    ...accountInfoUi[locale],
    scale,
    ind
  };
  json.account_password = accountPassword[locale];

  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Merged account_info + account_password into locale JSON files.');
