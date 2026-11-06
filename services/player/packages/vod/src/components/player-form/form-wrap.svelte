<script lang="ts">
	import { setContext } from "svelte"
	import { get, writable, type Writable } from "svelte/store"
	import { FORM_WRAP_PROVIDE_KEY, type FormItemInjectData, type FormWrapInjectData } from "./hooks/use-form-provide"
	import type { FormValidateOptions } from "./types"
	import type { Optional } from "@/types"

  /** 表单数据 */
  export let formData: Writable<Record<string, any>> = writable({});
  /** 表单验证 */
  export let formRules: Writable<Record<string, any>> = writable({});
  /** 是否正在提交 */
  export let isSubmiting = false;
  /** 提交操作 */
  export let submitAction: Optional<(formData: Record<string, any>) => Promise<unknown>> = undefined;

  const formItems: FormItemInjectData[] = [];

  function addFormItem(item: FormItemInjectData) {
    if (formItems.includes(item)) {
      return;
    }
    formItems.push(item);
  }

  function removeFormItem(item: FormItemInjectData) {
    const index = formItems.indexOf(item);
    formItems.splice(index, 1);
  }

  /** 验证当前表单 */
  export async function validateCurrentForm(validateOptions: FormValidateOptions = {}): Promise<void> {
    if (formItems.length === 0) {
      return;
    }

    let validatePromiseFns: Promise<void>[] = [];

    for (let i = 0; i < formItems.length; i++) {
      const instance = formItems[i];
      validatePromiseFns.push(instance.validateFormItem(validateOptions));
    }

    await Promise.all(validatePromiseFns);
  }

  export async function callbackSubmit() {
    if (isSubmiting) {
      return;
    }
    await validateCurrentForm({
      syncValidate: true,
    });

    if (submitAction) {
      try {
        isSubmiting = true;
        await submitAction(get(formData));
      } finally {
        isSubmiting = false;
      }
    }
  }
  
  setContext<FormWrapInjectData>(FORM_WRAP_PROVIDE_KEY, {
    formData,
    formRules,
    addFormItem,
    removeFormItem,
    validateCurrentForm,
  });
</script>

<div class="kwplayer-form-wrap">
  <slot></slot>
</div>
