import { emitFunc, updateModelEmit } from "@/utils/vue-utils/emit-utils";
import { PropUtils } from "@/utils/vue-utils/props-utils";

export const dialogProps = () => ({
  /**
   * 弹层显示状态
   */
  modelValue: PropUtils.bool.def(false),
  /**
   * 标题
   */
  title: PropUtils.string.def(''),
  /**
   * 弹层宽度
   */
  width: PropUtils.oneOfType<string | number>([String, Number]).def(680),
  /**
   * 是否显示返回
   */
  showBack: PropUtils.bool.def(false),
  /**
   * 当关闭 Dialog 时，销毁其中的元素
   */
  destroyOnClose: PropUtils.bool.def(false),
  /**
   * 是否水平垂直对齐对话框
   */
  alignCenter: PropUtils.bool.def(true),
});

export const dialogEmits = () => ({
  ...updateModelEmit<'modelValue', boolean>('modelValue'),
  'click-back': emitFunc<void>(),
  'closed': emitFunc<void>(),
});
