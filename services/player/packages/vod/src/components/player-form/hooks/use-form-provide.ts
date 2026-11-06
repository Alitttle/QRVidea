import { getContext } from 'svelte';
import type { Readable, Writable } from 'svelte/store';
import type { FormValidateOptions } from '../types';

/** 表单容器注入信息 */
export interface FormWrapInjectData {
  /** 表单数据 */
  formData: Writable<Record<string, any>>;
  /** 表单规则 */
  formRules: Writable<Record<string, any>>;
  /** 插入 <form-item> */
  addFormItem(item: FormItemInjectData): void;
  /** 移除 <form-item> */
  removeFormItem(item: FormItemInjectData): void;
  /** 验证当前表单 */
  validateCurrentForm(options: FormValidateOptions): Promise<void>;
}

export const FORM_WRAP_PROVIDE_KEY = Symbol('formWrapProvideKey');

export const getFormWrapInjectData = () => {
  return getContext<FormWrapInjectData | undefined>(FORM_WRAP_PROVIDE_KEY);
};

/** 表单节点注入信息 */
export interface FormItemInjectData {
  /** 节点异常信息 */
  itemErrorMessage: Writable<string | undefined>;
  /** 节点是否异常 */
  formItemIsError: Readable<boolean>;
  /** 设置异常提示 */
  setErrorMessage(message: string | undefined): void;
  /** 移除异常提示 */
  removeErrorMessage(): void;
  /** 验证表单节点 */
  validateFormItem(validateOptions?: FormValidateOptions): Promise<void>;
}

export const FORM_ITEM_PROVIDE_KEY = Symbol('formItemProvideKey');

export const getFormItemInjectData = () => {
  return getContext<FormItemInjectData>(FORM_ITEM_PROVIDE_KEY);
};
