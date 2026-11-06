/** Industry / scale option values match backend (Chinese strings). Labels use i18n keys. */

export interface AccountIndustryChildMeta {
  value: string;
  labelKey: string;
}

export interface AccountIndustryGroupMeta {
  value: string;
  labelKey: string;
  children?: AccountIndustryChildMeta[];
}

export const ACCOUNT_INDUSTRY_TREE: AccountIndustryGroupMeta[] = [
  {
    value: 'IT服务',
    labelKey: 'account_info.ind.grp_it',
    children: [
      {
        value: '计算机软件/硬件/信息服务',
        labelKey: 'account_info.ind.it_sw_hw_info'
      },
      {
        value: '互联网和相关服务',
        labelKey: 'account_info.ind.it_internet'
      },
      { value: '其他', labelKey: 'account_info.ind.it_other' }
    ]
  },
  {
    value: '制造业',
    labelKey: 'account_info.ind.grp_mfg',
    children: [
      { value: '机械/电子', labelKey: 'account_info.ind.mfg_mech_elec' },
      { value: '服装/纺织', labelKey: 'account_info.ind.mfg_textile' },
      { value: '汽车', labelKey: 'account_info.ind.mfg_auto' },
      { value: '金属制品', labelKey: 'account_info.ind.mfg_metal' },
      { value: '食品/饮料', labelKey: 'account_info.ind.mfg_food_bev' },
      { value: '家具/家纺', labelKey: 'account_info.ind.mfg_furniture' },
      { value: '重工制造', labelKey: 'account_info.ind.mfg_heavy' },
      { value: '家电/数码', labelKey: 'account_info.ind.mfg_appliance' },
      { value: '橡胶/塑料', labelKey: 'account_info.ind.mfg_rubber' },
      { value: '日用品/化妆品', labelKey: 'account_info.ind.mfg_daily_cos' },
      { value: '化学原料制品', labelKey: 'account_info.ind.mfg_chemical' },
      {
        value: '文教/工美/体育/娱乐用品',
        labelKey: 'account_info.ind.mfg_edu_art'
      },
      { value: '烟酒/茶', labelKey: 'account_info.ind.mfg_tobacco' },
      { value: '非金属矿物', labelKey: 'account_info.ind.mfg_nonmetal' },
      { value: '其他', labelKey: 'account_info.ind.mfg_other' }
    ]
  },
  {
    value: '批发/零售',
    labelKey: 'account_info.ind.grp_ws_rt',
    children: [
      { value: '批发', labelKey: 'account_info.ind.ws_wholesale' },
      { value: '零售', labelKey: 'account_info.ind.ws_retail' },
      {
        value: '超市/便利店/百货商场',
        labelKey: 'account_info.ind.ws_supermarket'
      },
      { value: '进出口', labelKey: 'account_info.ind.ws_import_export' },
      { value: '其他', labelKey: 'account_info.ind.ws_other' }
    ]
  },
  {
    value: '生活服务',
    labelKey: 'account_info.ind.grp_life',
    children: [
      { value: '餐饮', labelKey: 'account_info.ind.life_food' },
      { value: '居民服务', labelKey: 'account_info.ind.life_resident' },
      {
        value: '租赁和商务服务',
        labelKey: 'account_info.ind.life_lease_biz'
      },
      { value: '酒店/住宿', labelKey: 'account_info.ind.life_hotel' },
      { value: '其他', labelKey: 'account_info.ind.life_other' }
    ]
  },
  {
    value: '文化/体育/娱乐业',
    labelKey: 'account_info.ind.grp_culture',
    children: [
      { value: '文化/体育', labelKey: 'account_info.ind.cult_sports' },
      { value: '娱乐/旅游', labelKey: 'account_info.ind.cult_ent_tour' },
      { value: '新闻传媒', labelKey: 'account_info.ind.cult_media' },
      { value: '其他', labelKey: 'account_info.ind.cult_other' }
    ]
  },
  {
    value: '建筑/房地产',
    labelKey: 'account_info.ind.grp_build',
    children: [
      { value: '建筑业', labelKey: 'account_info.ind.build_construction' },
      { value: '建材装修', labelKey: 'account_info.ind.build_material' },
      { value: '房地产', labelKey: 'account_info.ind.build_realestate' },
      { value: '其他', labelKey: 'account_info.ind.build_other' }
    ]
  },
  {
    value: '教育',
    labelKey: 'account_info.ind.grp_edu',
    children: [
      { value: '学前教育', labelKey: 'account_info.ind.edu_preschool' },
      { value: '初中等教育', labelKey: 'account_info.ind.edu_k12' },
      { value: '高等教育', labelKey: 'account_info.ind.edu_higher' },
      {
        value: '教育行政单位',
        labelKey: 'account_info.ind.edu_admin'
      },
      { value: '培训机构', labelKey: 'account_info.ind.edu_training' },
      { value: '其他', labelKey: 'account_info.ind.edu_other' }
    ]
  },
  {
    value: '运输/物流/仓储',
    labelKey: 'account_info.ind.grp_transport',
    children: [
      { value: '物流/仓储', labelKey: 'account_info.ind.tr_logistics' },
      {
        value: '道路/铁路运输',
        labelKey: 'account_info.ind.tr_road_rail'
      },
      { value: '邮政/快递', labelKey: 'account_info.ind.tr_post' },
      { value: '航空运输', labelKey: 'account_info.ind.tr_air' },
      { value: '水上运输', labelKey: 'account_info.ind.tr_water' },
      { value: '其他', labelKey: 'account_info.ind.tr_other' }
    ]
  },
  {
    value: '医疗',
    labelKey: 'account_info.ind.grp_medical',
    children: [
      {
        value: '医院/医疗机构',
        labelKey: 'account_info.ind.med_hospital'
      },
      { value: '医疗器械', labelKey: 'account_info.ind.med_device' },
      { value: '医药制造', labelKey: 'account_info.ind.med_mfg' },
      { value: '医药流通', labelKey: 'account_info.ind.med_circulation' },
      { value: '其他', labelKey: 'account_info.ind.med_other' }
    ]
  },
  {
    value: '政府',
    labelKey: 'account_info.ind.grp_gov',
    children: [
      { value: '党政机关', labelKey: 'account_info.ind.gov_party' },
      {
        value: '国家权力/行政机构',
        labelKey: 'account_info.ind.gov_power_admin'
      },
      {
        value: '检察院/法院/公安',
        labelKey: 'account_info.ind.gov_prosecutor'
      },
      {
        value: '民政/人社/交通/卫生',
        labelKey: 'account_info.ind.gov_civil'
      },
      {
        value: '发改委/经信委/商务局/统计局',
        labelKey: 'account_info.ind.gov_ndrc'
      },
      { value: '国土/规划', labelKey: 'account_info.ind.gov_land' },
      {
        value: '税务/海关/工商/环保/物价/药品',
        labelKey: 'account_info.ind.gov_tax'
      },
      {
        value: '政协/民主党派',
        labelKey: 'account_info.ind.gov_cppcc'
      },
      { value: '地方政府', labelKey: 'account_info.ind.gov_local' },
      { value: '其他', labelKey: 'account_info.ind.gov_other' }
    ]
  },
  {
    value: '金融',
    labelKey: 'account_info.ind.grp_finance',
    children: [
      { value: '保险', labelKey: 'account_info.ind.fin_insurance' },
      { value: '银行', labelKey: 'account_info.ind.fin_bank' },
      {
        value: '证券/投资/基金',
        labelKey: 'account_info.ind.fin_securities'
      },
      { value: '其他', labelKey: 'account_info.ind.fin_other' }
    ]
  },
  {
    value: '能源/采矿',
    labelKey: 'account_info.ind.grp_energy',
    children: [
      {
        value: '电力/热力/燃气/水供应业',
        labelKey: 'account_info.ind.ene_utilities'
      },
      { value: '石油/天然气', labelKey: 'account_info.ind.ene_oil_gas' },
      { value: '煤炭', labelKey: 'account_info.ind.ene_coal' },
      { value: '有色金属', labelKey: 'account_info.ind.ene_nonferrous' },
      { value: '钢铁', labelKey: 'account_info.ind.ene_steel' },
      { value: '其他', labelKey: 'account_info.ind.ene_other' }
    ]
  },
  {
    value: '农林渔牧',
    labelKey: 'account_info.ind.grp_agri',
    children: [
      { value: '农林渔牧', labelKey: 'account_info.ind.agri_general' },
      { value: '其他', labelKey: 'account_info.ind.agri_other' }
    ]
  },
  {
    value: '其他行业',
    labelKey: 'account_info.ind.grp_other_sector',
    children: [
      {
        value: '科学研究和技术服务业',
        labelKey: 'account_info.ind.os_sci_tech'
      },
      { value: '社会组织', labelKey: 'account_info.ind.os_org' },
      {
        value: '水利和环境管理',
        labelKey: 'account_info.ind.os_water_env'
      },
      { value: '国际组织', labelKey: 'account_info.ind.os_intl' },
      { value: '其他', labelKey: 'account_info.ind.os_other' }
    ]
  }
];

export const ACCOUNT_SCALE_META: Array<{ value: string; labelKey: string }> = [
  { value: '1-50人', labelKey: 'account_info.scale.s1_50' },
  { value: '51-100人', labelKey: 'account_info.scale.s51_100' },
  { value: '101-200人', labelKey: 'account_info.scale.s101_200' },
  { value: '201-500人', labelKey: 'account_info.scale.s201_500' },
  { value: '501-1000人', labelKey: 'account_info.scale.s501_1000' },
  { value: '1000及以上人', labelKey: 'account_info.scale.s1000_up' }
];
