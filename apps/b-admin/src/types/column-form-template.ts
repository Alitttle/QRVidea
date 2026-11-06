export type FormFieldType =
  | 'name'
  | 'text'
  | 'textarea'
  | 'phone'
  | 'email'
  | 'radio'
  | 'checkbox'
  | 'region'
  | 'image';

export interface FormField {
  fieldKey: string;
  fieldLabel: string;
  fieldType: FormFieldType;
  required?: boolean;
  maxLength?: number;
  placeholder?: string;
  options?: string[];
}

export interface FormTemplate {
  id: number;
  name: string;
  description?: string;
  fields: FormField[];
  yesterdaySubmitCount?: number;
  submitCount?: number;
  referencedCount?: number;
  created_at: string;
  updated_at: string;
}

export type FormRecordStatus = 0 | 1 | 2;

export interface ViewerInfo {
  id: string;
  nickname: string;
  realName?: string;
  phone?: string;
  avatar?: string;
  weixinOpenId?: string | null;
}

export interface ViewerFormRecord {
  id: number;
  viewerId: string;
  columnId: number;
  formTemplateId: number;
  status: FormRecordStatus;
  reviewNote?: string;
  formData?: Record<string, unknown>;
  formTemplate?: Pick<FormTemplate, 'id' | 'name' | 'fields'>;
  viewer: ViewerInfo;
  created_at: string;
  updated_at: string;
}

export interface TemplateColumnItem {
  columnId: number;
  rid: string;
  columnName: string;
  coverUrl: string;
  shelfStatus: number;
  shelfAt: string | null;
  submitCount: number;
}

export interface FormSetting {
  formTemplateId: number | null;
  formNeedReview: boolean;
  formShowBeforeSubscribe: boolean;
}

export interface CreateFormTemplateParams {
  name: string;
  description?: string;
  fields: FormField[];
}

export interface UpdateFormTemplateParams {
  name?: string;
  description?: string;
  fields?: FormField[];
}

export interface GetFormTemplateListParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
}

export interface GetFormTemplateListResponse {
  list: FormTemplate[];
  total: number;
}

export interface GetFormRecordsParams {
  page?: number;
  pageSize?: number;
  status?: FormRecordStatus;
  keyword?: string;
}

export interface GetFormRecordsResponse {
  list: ViewerFormRecord[];
  total: number;
  pendingReviewCount: number;
}

export interface GetTemplateColumnsParams {
  page?: number;
  pageSize?: number;
}

export interface GetTemplateColumnsResponse {
  list: TemplateColumnItem[];
  total: number;
}

export interface ReviewFormRecordParams {
  status: 1 | 2;
  reviewNote?: string;
}

export interface DownloadFormRecordsParams {
  templateId: number;
  columnId?: number;
}

export interface BatchDeleteFormTemplateParams {
  ids: number[];
}

export interface BatchDeleteFormTemplateResponse {
  deletedCount: number;
}

export const UNIQUE_FIELD_TYPES: FormFieldType[] = ['name', 'email', 'phone'];

export const FIELD_TYPE_CONFIG: Record<
  FormFieldType,
  { label: string; icon: string; defaultPlaceholder: string }
> = {
  name: { label: '姓名', icon: 'user.svg', defaultPlaceholder: '请输入姓名' },
  email: {
    label: '邮箱',
    icon: 'email.svg',
    defaultPlaceholder: '请输入邮箱'
  },
  phone: {
    label: '手机号码',
    icon: 'phone-number.svg',
    defaultPlaceholder: '请输入手机号码'
  },
  radio: { label: '单选', icon: 'single-select.svg', defaultPlaceholder: '' },
  checkbox: {
    label: '多选',
    icon: 'multi-select.svg',
    defaultPlaceholder: ''
  },
  region: {
    label: '地域',
    icon: 'adress.svg',
    defaultPlaceholder: '请选择地址'
  },
  text: { label: '文本', icon: 'text.svg', defaultPlaceholder: '请输入文本' },
  textarea: {
    label: '长文本',
    icon: 'long-text.svg',
    defaultPlaceholder: '请输入长文本'
  },
  image: { label: '图片', icon: 'image.svg', defaultPlaceholder: '' }
};

export const REVIEW_STATUS_COLOR: Record<FormRecordStatus, string> = {
  0: '#3662ec',
  1: '#52c41a',
  2: '#ff4d4f'
};

/** 与后端 viewer_form_record.status / ViewerFormRecordStatus 一致：0 待审 1 通过 2 拒绝 */
export const REVIEW_STATUS_MAP: Record<
  FormRecordStatus,
  { label: string; color: string }
> = {
  0: { label: '待审核', color: REVIEW_STATUS_COLOR[0] },
  1: { label: '已通过', color: REVIEW_STATUS_COLOR[1] },
  2: { label: '已拒绝', color: REVIEW_STATUS_COLOR[2] }
};
