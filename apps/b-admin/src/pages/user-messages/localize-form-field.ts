/** Canonical zh_CN defaults stored on templates created in Chinese. */

export const ZH_FIELD_TYPE_DEFAULTS: Record<
  string,
  { label: string; placeholder: string }
> = {
  name: { label: '姓名', placeholder: '请输入姓名' },
  email: { label: '邮箱', placeholder: '请输入邮箱' },
  phone: { label: '手机号码', placeholder: '请输入手机号码' },
  radio: { label: '单选', placeholder: '' },
  checkbox: { label: '多选', placeholder: '' },
  region: { label: '地域', placeholder: '请选择地址' },
  text: { label: '文本', placeholder: '请输入文本' },
  textarea: { label: '长文本', placeholder: '请输入长文本' },
  image: { label: '图片', placeholder: '' }
};

const ZH_OPTION_RE = /^选项(\d+)$/;
const PLACEHOLDER_TYPES = new Set([
  'name',
  'text',
  'textarea',
  'phone',
  'email',
  'region'
]);

type Translate = (
  key: string,
  params?: Record<string, string | number>
) => string;

export type LocalizableFormField = {
  fieldType: string;
  fieldLabel: string;
  placeholder?: string;
  options?: string[];
};

export function isZhDefaultFieldLabel(field: LocalizableFormField): boolean {
  return field.fieldLabel === ZH_FIELD_TYPE_DEFAULTS[field.fieldType]?.label;
}

export function isZhDefaultPlaceholder(field: LocalizableFormField): boolean {
  const zh = ZH_FIELD_TYPE_DEFAULTS[field.fieldType];
  if (!zh) return false;
  if (!field.placeholder) return true;
  if (field.placeholder === zh.placeholder) return true;
  if (zh.label && field.placeholder === `请输入${zh.label}`) return true;
  if (field.fieldType === 'region' && field.placeholder === '请选择地区') {
    return true;
  }
  return false;
}

export function localizeFormField<T extends LocalizableFormField>(
  field: T,
  t: Translate
): T {
  const typeLabel = t(`user_messages_create.field_type_${field.fieldType}`);
  const next: T = { ...field };

  if (isZhDefaultFieldLabel(field)) {
    next.fieldLabel = typeLabel;
  }

  if (PLACEHOLDER_TYPES.has(field.fieldType) && isZhDefaultPlaceholder(field)) {
    next.placeholder =
      field.fieldType === 'region'
        ? t('user_messages_create.preview_placeholder_region')
        : t('user_messages_create.preview_placeholder_input', {
            label: next.fieldLabel
          });
  }

  if (next.options) {
    next.options = next.options.map((opt) => {
      const m = ZH_OPTION_RE.exec(opt);
      if (!m) return opt;
      return t('user_messages_create.default_option', { index: Number(m[1]) });
    });
  }

  return next;
}

export function localizeFormFields<T extends LocalizableFormField>(
  fields: T[],
  t: Translate
): T[] {
  return fields.map((field) => localizeFormField(field, t));
}
