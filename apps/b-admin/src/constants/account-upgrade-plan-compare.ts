/** Full-width plan comparison grid (#plan-compare); copy via plan_compare.grid.* i18n keys. */

export type ComparePlanColumn = 'standard' | 'premium';

export type CompareCellDef =
  | { kind: 'text'; i18nKey: string }
  | { kind: 'html'; i18nKey: string }
  | { kind: 'check'; value: boolean };

export interface CompareTableRow {
  id: string;
  labelKey: string;
  tooltipKey?: string;
  standard: CompareCellDef;
  premium: CompareCellDef;
}

export interface CompareTableSection {
  id: string;
  titleKey: string;
  rows: CompareTableRow[];
}

const GRID = 'plan_compare.grid';

export const PLAN_COMPARE_SECTIONS: CompareTableSection[] = [
  {
    id: 'basic_config',
    titleKey: 'plan_compare.sections.basic_config',
    rows: [
      {
        id: 'storage',
        labelKey: `${GRID}.storage_label`,
        tooltipKey: `${GRID}.storage_tooltip`,
        standard: { kind: 'text', i18nKey: `${GRID}.storage_standard` },
        premium: { kind: 'text', i18nKey: `${GRID}.storage_premium` }
      },
      {
        id: 'traffic_month',
        labelKey: `${GRID}.traffic_month_label`,
        tooltipKey: `${GRID}.traffic_month_tooltip`,
        standard: { kind: 'text', i18nKey: `${GRID}.traffic_month_standard` },
        premium: { kind: 'text', i18nKey: `${GRID}.traffic_month_premium` }
      },
      {
        id: 'traffic_year',
        labelKey: `${GRID}.traffic_year_label`,
        tooltipKey: `${GRID}.traffic_year_tooltip`,
        standard: {
          kind: 'html',
          i18nKey: `${GRID}.traffic_year_standard_html`
        },
        premium: { kind: 'html', i18nKey: `${GRID}.traffic_year_premium_html` }
      },
      {
        id: 'estimated_views',
        labelKey: `${GRID}.estimated_views_label`,
        tooltipKey: `${GRID}.estimated_views_tooltip`,
        standard: {
          kind: 'html',
          i18nKey: `${GRID}.estimated_views_standard_html`
        },
        premium: { kind: 'text', i18nKey: `${GRID}.estimated_views_premium` }
      },
      {
        id: 'playback',
        labelKey: `${GRID}.playback_label`,
        standard: { kind: 'check', value: true },
        premium: { kind: 'check', value: true }
      },
      {
        id: 'custom_footer',
        labelKey: `${GRID}.custom_footer_label`,
        tooltipKey: `${GRID}.custom_footer_tooltip`,
        standard: { kind: 'check', value: true },
        premium: { kind: 'check', value: true }
      }
    ]
  },
  {
    id: 'general',
    titleKey: 'plan_compare.sections.general',
    rows: [
      {
        id: 'quality',
        labelKey: 'plan_compare.table.quality',
        standard: {
          kind: 'text',
          i18nKey: 'plan_compare.plans.standard.quality_cuplayer'
        },
        premium: {
          kind: 'text',
          i18nKey: 'plan_compare.plans.premium.quality_cuplayer'
        }
      },
      {
        id: 'compress',
        labelKey: 'plan_compare.table.compress_heading',
        standard: { kind: 'check', value: true },
        premium: { kind: 'check', value: true }
      },
      {
        id: 'large_upload',
        labelKey: 'plan_compare.table.upload_heading',
        standard: { kind: 'check', value: true },
        premium: { kind: 'check', value: true }
      },
      {
        id: 'upload_detail',
        labelKey: `${GRID}.upload_detail_label`,
        standard: {
          kind: 'html',
          i18nKey: 'plan_compare.plans.standard.upload_cuplayer_html'
        },
        premium: {
          kind: 'text',
          i18nKey: `${GRID}.upload_detail_premium`
        }
      }
    ]
  }
];
