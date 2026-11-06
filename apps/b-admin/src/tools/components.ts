import Vue from 'vue';
import { Confirm } from '@polyv/polyv-ui/lib-admin'; // 路径按实际调整
import { i18n } from '@/intl/i18n';

/** Polyv Confirm 默认标题、按钮随系统语言；调用方可传入 title / confirmText / cancelText 覆盖 */
function mergePlvConfirmOptions(options: ConfirmOptions): ConfirmOptions {
  return {
    ...options,
    title:
      options.title != null && options.title !== ''
        ? options.title
        : i18n.t('common.dialog_title_tip'),
    confirmText: options.confirmText ?? i18n.t('common.btn_confirm'),
    cancelText: options.cancelText ?? i18n.t('common.btn_cancel')
  };
}

export function plvConfirm(options: ConfirmOptions) {
  const propsData = mergePlvConfirmOptions(options);
  // 1. 创建组件构造器
  const ConfirmConstructor = Vue.extend(Confirm);

  // 2. 创建实例
  const instance = new ConfirmConstructor<ConfirmOptions>({
    propsData
  });

  // 3. 挂载到 DOM
  instance.$mount();
  document.body.appendChild(instance.$el);

  // 4. 返回 promise
  const promise = instance.confirm();

  // 5. 销毁和清理（nextTick 后再摘 DOM，避免路由已切换时遮罩仍残留在 body 上）
  promise.finally(() => {
    instance.$destroy();
    Vue.nextTick(() => {
      if (instance.$el && instance.$el.parentNode) {
        instance.$el.parentNode.removeChild(instance.$el);
      }
    });
  });

  return promise;
}
