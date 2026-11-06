/**
 * 询盘表单配置
 */
export interface InquiryFormConfig {
  /** 表单 id */
  formId: number;
  /** 开关 */
  isInquiry?: boolean;
  /** 表单提示 */
  title: string;

  /** 模板 */
  template?: InquiryFormTemplate;
  /** 头像地址 */
  avatarUrl?: string;
  /** 信息 */
  introduction?: string;
  /** 隐私文本 */
  privacyText?: string;

  /** 点击按钮后显示 */
  isClickShow: boolean;
  /** 播放完成后是否显示 */
  isCompleteShow: boolean;
  /** 暂停视频时是否显示 */
  isPauseShow: boolean;
  /** 是否某个时间点显示 */
  isPopShow: boolean;
  /** 显示的时间点 */
  popTime: number;

  /** 触发按钮文案 */
  clickText: string;
  /** 触发按钮背景色 */
  clickButtonColor: string;
  /** 触发按钮字体色 */
  clickButtonTextColor: string;

  /** 提交按钮文案 */
  buttonText: string;
  /** 提交按钮背景色 */
  submitButtonColor: string;
  /** 提交按钮字体色 */
  submitButtonTextColor: string;

  formFields: InquiryFormField[];
}

export enum InquiryFormTemplate {
  /** 无模板 */
  None = 'none',
  /** 右侧人物 */
  RightPerson = 'right-person',
}

/** 表单字段类型 */
export enum InquiryFormFieldType {
  /** 单行文本 */
  Text = 'text',
  /** 多行文本 */
  Textarea = 'textarea',
  /** 单选 */
  Radio = 'radio',
  /** 多选 */
  Checkbox = 'checkbox',
}

/**
 * 询盘表单字段
 */
export interface InquiryFormField {
  /** 字段 id */
  fieldId: number;
  /** 字段名称 */
  fieldName: string;
  /** 字段类型 */
  fieldType: InquiryFormFieldType;
  /** 是否必填 */
  isRequire: boolean;
  /** 是否开启 */
  isOpen: boolean;
  /** 是否可更新 */
  isUpdatable: boolean;
  /** 选项 */
  options?: string[];
}
